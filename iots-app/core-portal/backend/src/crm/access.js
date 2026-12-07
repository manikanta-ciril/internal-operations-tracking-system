const {requireThat}=require("./collection-policy");
const {randomUUID}=require("node:crypto");
// Keep old, disabled month grants inactive; only new month grants use this scope.
const MONTH_SCOPE="month-v2";
const limited=user=>!!user?.lead && !user.manage && !user.chairman;
const scopeMatch=(alias="l")=>`((g.scope_type='lead' AND g.scope_value=${alias}.id) OR (g.scope_type='${MONTH_SCOPE}' AND g.scope_value=DATE_FORMAT(${alias}.created_date,'%Y-%m')))`;
function grantClause(alias="l") {
 return `EXISTS (SELECT 1 FROM crm_lead_grants g WHERE g.employee_id=? AND g.revoked_at IS NULL AND ${scopeMatch(alias)})`;
}
async function lockLeadAccess(connection,user,leadId){
 if(!limited(user))return;
 const source=require("./sync").sourceKey();
 const [grants]=await connection.execute("SELECT g.id FROM crm_lead_grants g JOIN crm_synced_leads l ON l.id=? AND l.source_key=? AND l.generation=(SELECT generation FROM crm_sync_state WHERE source_key=?) WHERE g.employee_id=? AND g.revoked_at IS NULL AND "+scopeMatch()+" FOR UPDATE",[leadId,source,source,user.id]);
 requireThat(grants.length,"Lead unavailable or not granted. Ask GM/SM for access.",404);
}
function monthDates(value){
 requireThat(typeof value==="string"&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(value),"Choose a valid month and year.");
 const [year,month]=value.split("-").map(Number);
 return {from:value+"-01",to:new Date(Date.UTC(year,month,0)).toISOString().slice(0,10)};
}
async function accessActor(pool,req) {
 const [rows]=await pool.execute("SELECT er.role_code,e.name FROM employee_roles er JOIN employees e ON e.id=er.employee_id WHERE er.employee_id=?",[req.session.employee_id]);
 const roles=rows.map(row=>row.role_code);
 const user={id:req.session.employee_id,name:rows[0]?.name,manage:roles.some(r=>["general-manager","senior-manager"].includes(r)),lead:roles.includes("lead-manager"),chairman:roles.includes("chairman")};
 requireThat(user.manage||user.lead||user.chairman,"Your role does not have CRM access.",403);return user;
}
function registerAccess(router,{pool}) {
 function endpoint(method,path,handler){router[method](path,async(req,res)=>{try{await handler(req,res);}catch(e){res.status(e.status||503).json({message:e.status?e.message:"Lead access could not be updated. Retry shortly."});}});}
 endpoint("get","/api/auth/crm/access",async(req,res)=>{
  const user=await accessActor(pool,req);
  const [grants]=await pool.execute("SELECT g.id,g.employee_id,g.scope_type,g.scope_value,g.reason,g.created_at,e.name AS employee_name,m.name AS granted_name FROM crm_lead_grants g JOIN employees e ON e.id=g.employee_id JOIN employees m ON m.id=g.granted_by WHERE g.revoked_at IS NULL AND g.scope_type IN ('lead','"+MONTH_SCOPE+"')"+(user.manage||user.chairman?"":" AND g.employee_id=?")+" ORDER BY g.created_at DESC",user.manage||user.chairman?[]:[user.id]);
  const [employees]=user.manage?await pool.execute("SELECT e.id,e.name FROM employees e JOIN employee_roles er ON er.employee_id=e.id WHERE er.role_code='lead-manager' ORDER BY e.name"): [[]];
  res.set("Cache-Control","no-store").json({permissions:user,grants:grants.map(grant=>({...grant,scope_type:grant.scope_type===MONTH_SCOPE?"month":grant.scope_type})),employees});
 });
 endpoint("post","/api/auth/crm/access",async(req,res)=>{
  const user=await accessActor(pool,req);requireThat(user.manage,"Only GM/SM may grant or revoke lead access.",403);
  const body=req.body||{};requireThat(typeof body.reason==="string"&&body.reason.trim().length>=3&&body.reason.length<=2000,"Enter the reason for this access change.");
  if(body.action==="revoke") {
   requireThat(typeof body.id==="string"&&/^[0-9a-f-]{36}$/i.test(body.id),"Choose a valid access grant.");
   const [result]=await pool.execute("UPDATE crm_lead_grants SET revoked_at=NOW(3),revoked_by=?,revoke_reason=? WHERE id=? AND revoked_at IS NULL",[user.id,body.reason.trim(),body.id]);
   requireThat(result.affectedRows===1,"Access was already removed. Reload the list.",409);
  }else{
   requireThat(body.action==="grant","Choose grant or revoke.");
   requireThat(["lead","month"].includes(body.scope),"Choose a specific lead or an entire month.");
   const value=String(body.value||"");
   if(body.scope==="month"){
    const snapshot=await require("./snapshot").readSnapshot(pool,null,monthDates(value));
    requireThat(snapshot.meta.total>0,"No synced leads were created in this month. Choose another month.");
   }else{
    requireThat(/^\d+$/.test(value),"Enter a valid lead ID.");await require("./snapshot").readSnapshot(pool,value,{});
   }
   const scope=body.scope==="month"?MONTH_SCOPE:"lead",connection=await pool.getConnection();
   try{
    await connection.beginTransaction();
    const [[employee]]=await connection.execute("SELECT employee_id FROM employee_roles WHERE employee_id=? AND role_code='lead-manager' FOR UPDATE",[body.employeeId||""]);
    requireThat(employee,"Choose an employee with the Lead Manager role.");
    const [[existing]]=await connection.execute("SELECT id FROM crm_lead_grants WHERE employee_id=? AND scope_type=? AND scope_value=? AND revoked_at IS NULL",[body.employeeId,scope,value]);
    requireThat(!existing,"This access is already active for this Lead Manager.",409);
    await connection.execute("INSERT INTO crm_lead_grants(id,employee_id,scope_type,scope_value,granted_by,reason) VALUES (?,?,?,?,?,?)",[randomUUID(),body.employeeId,scope,value,user.id,body.reason.trim()]);
    await connection.commit();
   }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  }
  res.json({saved:true});
 });
}
module.exports={limited,grantClause,accessActor,registerAccess,monthDates,MONTH_SCOPE,lockLeadAccess};
