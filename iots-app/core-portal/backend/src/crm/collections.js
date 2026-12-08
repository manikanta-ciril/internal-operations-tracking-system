const policy = require("./collection-policy");
const {royaltyDefaults} = require("./royalty-defaults");
const evidence = require("./collection-evidence");
const {limited,grantClause}=require("./access");
const {issuePreview,verifyPreview}=require("./proof-preview");
const {notifyCollection}=require("./collection-notifications");
module.exports = function registerCollections(router, {pool, ledger=null}) {
  const table=ledger?.table || (ledger ? "crm_membership_collections" : "crm_collections");
  const base=ledger?.base || (ledger ? "/api/auth/crm/membership-collections" : "/api/auth/crm/collections");
  const validId=ledger?.validId || (id=>ledger ? /^\d+-20\d{2}$/.test(id) : /^\d+$/.test(id));
  async function defaults(id,user){
    if(ledger){await ledger.authorize?.(user,id);return ledger.defaults(id);}
    const snapshot=await require("./snapshot").readSnapshot(pool,id,{},user);
    return royaltyDefaults(snapshot.data);
  }
  function merge(initial,record){
    const result={...initial,...record};
    if(!ledger && result.expectedCents===null && !result.audit.some(item=>item.action==="expectation")) result.expectedCents=initial.expectedCents;
    return result;
  }
  function endpoint(method,path,handler) {
    path=path.replace("/api/auth/crm/collections",base);
    router[method](path,async(req,res)=>{
      try {await handler(req,res);}
      catch(error){res.status([400,401,403,404,409,422,429,502,503].includes(error.status)?error.status:503).json({message:error.status?error.message:"Collections could not be saved. Retry shortly."});}
    });
  }
  async function actor(req) {
    const [rows] = await pool.execute("SELECT er.role_code,e.name FROM employee_roles er JOIN employees e ON e.id=er.employee_id WHERE er.employee_id=?", [req.session.employee_id]);
    const roles = rows.map(row => row.role_code);
    const value = {id:req.session.employee_id,name:rows[0]?.name,manage:roles.some(role => ["general-manager","senior-manager"].includes(role)),lead:roles.includes("lead-manager"),chairman:roles.includes("chairman")};
    policy.requireThat(value.manage || value.lead || value.chairman, "Your role cannot access collections.",403);

    return value;
  }
  const parse = row => typeof row.payload === "string" ? JSON.parse(row.payload) : row.payload;
  if(!ledger) endpoint("get","/api/auth/crm/collections/overview", async (req,res) => {
    const user = await actor(req);
    const allDates=limited(user);
    const month = allDates ? null : policy.date(req.query.month + "-01").slice(0,7);
    const [rows] = limited(user)
      ? await pool.execute("SELECT c.lead_id,c.payload FROM crm_collections c JOIN crm_synced_leads l ON l.id=c.lead_id AND l.source_key=? AND l.generation=(SELECT generation FROM crm_sync_state WHERE source_key=?) WHERE "+grantClause(),[require("./sync").sourceKey(),require("./sync").sourceKey(),user.id])
      : await pool.execute("SELECT lead_id,payload FROM crm_collections");
    const records = rows.map(row => ({...parse(row),leadId:row.lead_id}));
    const summary = {expectedCents:0,approvedCents:0,pendingCents:0,expectedLeadCount:0,pendingCount:0,dueCents:0};
    for (const record of records) {
      if (allDates || record.expectedMonth === month) {
        summary.expectedCents += record.expectedCents || 0;summary.expectedLeadCount++;
        const approved = record.receipts.filter(receipt => receipt.status === "Approved" && (allDates || receipt.date.slice(0,7) <= month)).reduce((sum,receipt) => sum+receipt.amountCents,0);
        summary.dueCents += Math.max(0,(record.expectedCents || 0)-approved);
      }
      for (const receipt of record.receipts) {
        if (!allDates && receipt.date.slice(0,7) !== month) continue;
        if (receipt.status === "Approved") summary.approvedCents += receipt.amountCents;
        if (["Pending","Manager review"].includes(receipt.status)) {summary.pendingCents += receipt.amountCents;summary.pendingCount++;}
      }
    }
    const reviewedCollections=records.flatMap(record=>record.receipts.filter(receipt=>receipt.status==="Approved"&&(receipt.submittedBy===user.id||receipt.forwardedBy===user.id)).map(receipt=>({leadId:record.leadId,id:receipt.id,amountCents:receipt.amountCents,status:receipt.status,submittedName:receipt.submittedName,reviewedName:receipt.reviewedName,reviewedAt:receipt.reviewedAt,date:receipt.date}))).sort((a,b)=>(b.reviewedAt||b.date).localeCompare(a.reviewedAt||a.date)).slice(0,12);
    res.set("Cache-Control","no-store").json({month,period:allDates?"all":"month",summary,permissions:user,reviewedCollections,reviewQueue:records.flatMap(record=>record.receipts.filter(receipt=>user.chairman ? receipt.status === "Pending" : user.manage ? ["Manager review","Changes requested"].includes(receipt.status) : receipt.submittedBy === user.id && ["Manager review","Pending","Changes requested"].includes(receipt.status)).map(receipt=>({leadId:record.leadId,id:receipt.id,amountCents:receipt.amountCents,status:receipt.status,submittedName:receipt.submittedName,date:receipt.date}))),records:records.filter(record => allDates || record.expectedMonth === month || record.receipts.some(receipt => receipt.date.slice(0,7) === month))});
  });
  endpoint("get","/api/auth/crm/collections/:id", async (req,res) => {
    const user = await actor(req);
    policy.requireThat(validId(req.params.id),"Choose a valid lead.",400);
    let initial = await defaults(req.params.id,user);
    const [[row]] = await pool.execute(`SELECT revision,payload FROM ${table} WHERE lead_id=?`,[req.params.id]);
    res.set("Cache-Control","no-store").json({record:row ? {...merge(initial,parse(row)),revision:row.revision} : {...initial,revision:0},permissions:user});
  });
  endpoint("get","/api/auth/crm/collections/:id/evidence/:file",async(req,res)=>{
    const user=await actor(req);
    policy.requireThat(validId(req.params.id) && /^[0-9a-f-]{36}$/.test(req.params.file),"Invalid evidence.",404);
    if(ledger)await ledger.authorize?.(user,req.params.id);
    else if(limited(user))await require("./snapshot").readSnapshot(pool,req.params.id,{},user);
    const [[row]] = await pool.execute(`SELECT payload FROM ${table} WHERE lead_id=?`,[req.params.id]);
    const file = row && parse(row).receipts.flatMap(item=>[item.evidence,...(item.previousEvidence||[])]).find(item=>item?.id === req.params.file);
    policy.requireThat(file,"Evidence not found.",404);
    const bytes = await require("node:fs/promises").readFile(require("node:path").join(evidence.root,file.id));
    const preview=req.query?.preview === "1";
    if(preview)res.set("X-Proof-Preview",issuePreview(user.id,req.params.id,file.id));
    res.set({"Content-Type":file.type,"Content-Disposition":(preview?"inline":"attachment")+"; filename*=UTF-8''"+encodeURIComponent(file.name),"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; frame-ancestors 'self'"}).send(bytes);
  });
  endpoint("post","/api/auth/crm/collections/:id", async (req,res) => {
    const user = await actor(req);
    policy.requireThat(validId(req.params.id),"Choose a valid lead.",400);
    policy.requireThat(req.body && Number.isInteger(req.body.revision),"Reload the collection record.",409);
    let initial = await defaults(req.params.id,user);
    let uploaded;
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      if(ledger){await ledger.authorize?.(user,req.params.id,connection,req.body);initial=await ledger.defaults(req.params.id,connection);}
      else await require("./access").lockLeadAccess(connection,user,req.params.id);
      await connection.execute(`INSERT IGNORE INTO ${table}(lead_id,payload) VALUES (?,?)`,[req.params.id,JSON.stringify(initial)]);
      const [[row]] = await connection.execute(`SELECT revision,payload FROM ${table} WHERE lead_id=? FOR UPDATE`,[req.params.id]);
      const record = merge(initial,parse(row));
      // Repeated receipt submissions return the original state after lost responses.
      const duplicate = ["receipt","raise"].includes(req.body.action) && record.receipts.some(receipt => receipt.id === req.body.id);
      if (duplicate) {
        policy.requireThat(user.manage || user.lead, "Your role cannot submit collections.",403);
        policy.requireThat(record.receipts.find(receipt => receipt.id === req.body.id).submittedBy === user.id, "This receipt belongs to another employee.",403);
      }
      if (!duplicate) {
        policy.requireThat(row.revision === req.body.revision,"This record changed. Reload before saving.",409);
        if((["receipt","forward"].includes(req.body.action)||(req.body.action==="raise"&&req.body.hasProof===true))) {
          policy.requireThat(user.manage||(user.lead&&req.body.action==="raise"),"Your role cannot attach this collection proof.",403);
          if(req.body.action!=="forward"||req.body.file)uploaded = await evidence.storeEvidence(req.body.file,req.params.id,base);
        }
        const receipt=record.receipts.find(item=>item.id === req.body.id);
        const previewVerified=!!receipt?.evidence && verifyPreview(req.body.previewToken,user.id,req.params.id,receipt.evidence.id);
        (ledger?.apply || policy.apply)(record,{...req.body,evidence:uploaded,previewVerified},user);
        if(!ledger)await notifyCollection(connection,{record,command:req.body,actor:user,leadId:req.params.id});
        await connection.execute(`UPDATE ${table} SET revision=revision+1,payload=? WHERE lead_id=?`,[JSON.stringify(record),req.params.id]);
      }
      await connection.commit();
      res.json({record:{...record,revision:row.revision+(duplicate?0:1)},permissions:user});
    } catch(error) {await connection.rollback();if(uploaded) await evidence.removeEvidence(uploaded.id);throw error;} finally {connection.release();}
  });
};
