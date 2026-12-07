const {test}=require("node:test");const assert=require("node:assert/strict");const {randomUUID}=require("node:crypto");
test("local MySQL lead grants enforce default denial, individual scope, ignored legacy month grants and revocation",{skip:process.env.IOTS_RUN_LOCAL_DB_TESTS!=="1"},async()=>{
 const pool=require("../src/database/connection"),{readSnapshot}=require("../src/crm/snapshot");
 const employee="access-test-"+randomUUID(),leadGrant=randomUUID(),monthGrant=randomUUID(),user={id:employee,lead:true};
 try{
  const baseline=await readSnapshot(pool,"5953",{}),month=baseline.data.created_at.slice(0,7);
  assert.equal((await readSnapshot(pool,null,{},user)).meta.total,0);await assert.rejects(readSnapshot(pool,"5953",{},user),{status:404});
  await pool.execute("INSERT INTO crm_lead_grants(id,employee_id,scope_type,scope_value,granted_by,reason) VALUES (?,?,'lead','5953','local-test','Temporary access test')",[leadGrant,employee]);
  const individual=await readSnapshot(pool,null,{},user);assert.equal(individual.meta.total,1);assert.equal(String(individual.data[0].id),"5953");
  await pool.execute("UPDATE crm_lead_grants SET revoked_at=NOW() WHERE id=?",[leadGrant]);await assert.rejects(readSnapshot(pool,"5953",{},user),{status:404});
  await pool.execute("INSERT INTO crm_lead_grants(id,employee_id,scope_type,scope_value,granted_by,reason) VALUES (?,?,'month',?,'local-test','Temporary month test')",[monthGrant,employee,month]);
  const scoped=await readSnapshot(pool,null,{per_page:"100"},user);assert.equal(scoped.meta.total,0);await assert.rejects(readSnapshot(pool,"5953",{},user),{status:404});assert.equal(scoped.sync.total,undefined);
  await pool.execute("UPDATE crm_lead_grants SET revoked_at=NOW() WHERE id=?",[monthGrant]);assert.equal((await readSnapshot(pool,null,{},user)).meta.total,0);
 }finally{await pool.execute("DELETE FROM crm_lead_grants WHERE id IN (?,?) AND employee_id=?",[leadGrant,monthGrant,employee]);await pool.end();}
});
