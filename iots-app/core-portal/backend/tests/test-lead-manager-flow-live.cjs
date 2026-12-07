const {test}=require("node:test"),assert=require("node:assert/strict"),{randomUUID,createHash}=require("node:crypto");

test("isolated SQL records: month/lead grants, proof verification, final approval and notifications",{skip:process.env.IOTS_RUN_LOCAL_DB_TESTS!=="1"},async()=>{
 const pool=require("../src/database/connection");
 assert.equal(process.env.DB_NAME,"iots_auth_temp");assert.equal(Number(process.env.DB_PORT),3307);assert(["localhost","127.0.0.1"].includes(process.env.DB_HOST));
 const source=createHash("sha256").update(randomUUID()).digest("hex"),generation=randomUUID();
 const users={};
 const ids=[1,2,3,4].map(i=>String(Date.now())+i),routes={},files=[];
 const sync=require("../src/crm/sync"),originalSource=sync.sourceKey;sync.sourceKey=()=>source;
 delete require.cache[require.resolve("../src/crm/snapshot")];
 const {readSnapshot}=require("../src/crm/snapshot");
 const router={get:(url,fn)=>routes["get "+url]=fn,post:(url,fn)=>routes["post "+url]=fn};
 require("../src/crm/access").registerAccess(router,{pool});require("../src/crm/collections")(router,{pool});
 let record;
 async function call(method,url,who,body={},extra={}){
  let status=200,value;const headers={};
  await routes[method+" "+url]({session:{employee_id:users[who]},body,params:{id:ids[0]},query:{},...extra},{set(key,value){if(typeof key==="string")headers[key]=value;else Object.assign(headers,key);return this;},status(code){status=code;return this;},json(body){value=body;},send(body){value=body;}});
  return {status,value,headers};
 }
 async function access(who,body){return call("post","/api/auth/crm/access",who,body);}
 async function command(who,body){const result=await call("post","/api/auth/crm/collections/:id",who,{revision:record?.revision||0,...body});if(result.status===200)record=result.value.record;return result;}
 async function addLead(id,date){await pool.execute("INSERT INTO crm_synced_leads(source_key,generation,id,created_date,ready,payload) VALUES (?,?,?,?,1,?)",[source,generation,id,date,JSON.stringify({id,created_at:date+"T12:00:00Z",brokerage:[{cirilRoyalty:"1000"}]})]);}
 try{
  for(const role of ["manager","lead","chairman"]){
   const [created]=await pool.execute("INSERT INTO employees(username,name,password_hash) VALUES (?,?,?)",["flow-test-"+randomUUID(),"Disposable "+role,"disabled-test-password"]);
   const id=created.insertId;users[role]=id;
   await pool.execute("INSERT INTO employee_roles(employee_id,role_code) VALUES (?,?)",[id,role==="manager"?"general-manager":role==="lead"?"lead-manager":"chairman"]);
  }
  await pool.execute("INSERT INTO crm_sync_state(source_key,generation,status) VALUES (?,?,'ready')",[source,generation]);
  await addLead(ids[0],"2026-10-01");await addLead(ids[1],"2026-10-31");await addLead(ids[2],"2026-11-01");
  const user={id:users.lead,lead:true};
  assert.equal((await readSnapshot(pool,null,{},user)).meta.total,0);
  const grant={action:"grant",scope:"month",value:"2026-10",employeeId:users.lead,reason:"Disposable workflow check"};
  assert.equal((await access("lead",grant)).status,403);assert.equal((await access("manager",grant)).status,200);
  const monthly=await readSnapshot(pool,null,{},user);
  assert.equal(monthly.meta.total,2);await assert.rejects(readSnapshot(pool,ids[2],{},user),{status:404});
  await addLead(ids[3],"2026-10-15");assert.equal((await readSnapshot(pool,null,{},user)).meta.total,3);
  assert.equal((await access("manager",{...grant,scope:"lead",value:ids[2]})).status,200);
  let grants=(await call("get","/api/auth/crm/access","manager")).value.grants.filter(g=>String(g.employee_id)===String(users.lead));
  assert.equal(grants.length,2);assert.equal(grants.filter(g=>g.scope_type==="month").length,1);
  assert.equal((await access("manager",{action:"revoke",id:grants.find(g=>g.scope_type==="month").id,reason:"Remove month only"})).status,200);
  assert.equal((await readSnapshot(pool,null,{},user)).meta.total,1);assert.equal((await readSnapshot(pool,ids[2],{},user)).data.id,ids[2]);
  assert.equal((await access("manager",grant)).status,200);
  const concurrent=await Promise.all([access("manager",{...grant,value:"2026-11"}),access("manager",{...grant,value:"2026-11"})]);assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
  await pool.execute("INSERT INTO crm_lead_grants(id,employee_id,scope_type,scope_value,granted_by,reason) VALUES (?,?,'month','2026-09',?,'Disabled legacy grant')",[randomUUID(),users.lead,users.manager]);
  assert((await call("get","/api/auth/crm/access","lead")).value.grants.every(g=>g.scope_value!=="2026-09"));
  record=(await call("get","/api/auth/crm/collections/:id","lead")).value.record;
  assert.equal((await command("manager",{action:"expectation",amount:"1000",percentage:"8",date:"2026-12-31",reason:"Disposable collection expectation"})).status,200);
  const receiptId=randomUUID(),raise={action:"raise",id:receiptId,amount:"100",date:"2026-01-01",hasProof:true,communication:"Member confirmed payment in test",note:"Disposable payment update",file:{name:"test-proof.pdf",data:Buffer.from("%PDF-1.7 disposable test proof").toString("base64")}};
  assert.equal((await command("lead",raise)).status,200);files.push(record.receipts[0].evidence.id);assert.equal(record.receipts[0].status,"Manager review");
  assert.equal((await command("chairman",{action:"review",id:receiptId,decision:"Approved",note:"Cannot skip manager"})).status,409);
  const forward={action:"forward",id:receiptId,reference:"TEST-REF-001",note:"Manager checked proof; please review"};
  assert.equal((await command("manager",forward)).status,200);assert.equal(record.receipts[0].status,"Pending");
  assert.equal((await command("chairman",{action:"review",id:receiptId,decision:"Changes requested",note:"Please clarify the reference"})).status,200);
  assert.equal((await command("manager",{...forward,note:"Reference checked and clarified"})).status,200);
  const approval={action:"review",id:receiptId,decision:"Approved",note:"Proof and notes checked",confirmation:"i checked and approve this proof"};
  assert.equal((await command("manager",approval)).status,403);assert.equal((await command("chairman",approval)).status,422);
  const preview=await call("get","/api/auth/crm/collections/:id/evidence/:file","chairman",{},{params:{id:ids[0],file:files[0]},query:{preview:"1"}});
  assert.equal((await command("chairman",{...approval,previewToken:preview.headers["X-Proof-Preview"]})).status,200);assert.equal(record.receipts[0].status,"Approved");
  for(const who of ["manager","lead"]){
   const result=await call("get","/api/auth/crm/collections/overview",who,{},{query:{month:"2026-12"}});
   assert(result.value.reviewedCollections.some(r=>r.leadId===ids[0]));
   const [notices]=await pool.execute("SELECT title FROM employee_notifications WHERE employee_id=?",[users[who]]);assert(notices.some(n=>n.title==="Collection reviewed: Chairman approved"));
  }
  const [[before]]=await pool.execute("SELECT COUNT(*) total FROM employee_notifications WHERE employee_id=?",[users.lead]);
  assert.equal((await command("lead",raise)).status,200);
  assert.equal((await pool.execute("SELECT COUNT(*) total FROM employee_notifications WHERE employee_id=?",[users.lead]))[0][0].total,before.total);
  await pool.execute("UPDATE crm_lead_grants SET revoked_at=NOW() WHERE employee_id=?",[users.lead]);
  assert.equal((await call("get","/api/auth/crm/collections/:id/evidence/:file","lead",{},{params:{id:ids[0],file:files[0]}})).status,404);
  await require("../src/crm/collection-notifications").notifyCollection(pool,{record,command:{action:"review",id:receiptId},actor:{id:users.chairman,name:"Chairman"},leadId:ids[0]});
  assert.equal((await pool.execute("SELECT COUNT(*) total FROM employee_notifications WHERE employee_id=?",[users.lead]))[0][0].total,before.total);
 }finally{
  for(const file of files)await require("../src/crm/collection-evidence").removeEvidence(file);
  await pool.execute("DELETE FROM crm_collections WHERE lead_id=?",[ids[0]]);
  if(users.lead)await pool.execute("DELETE FROM crm_lead_grants WHERE employee_id=?",[users.lead]);
  for(const id of Object.values(users)){await pool.execute("DELETE FROM employee_notifications WHERE employee_id=?",[id]);await pool.execute("DELETE FROM employee_roles WHERE employee_id=?",[id]);await pool.execute("DELETE FROM employees WHERE id=?",[id]);}
  await pool.execute("DELETE FROM crm_synced_leads WHERE source_key=?",[source]);await pool.execute("DELETE FROM crm_sync_state WHERE source_key=?",[source]);sync.sourceKey=originalSource;await pool.end();
 }
});
