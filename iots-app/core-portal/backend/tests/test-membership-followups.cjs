const {test}=require("node:test"),assert=require("node:assert/strict"),{randomUUID}=require("node:crypto");
const {applyFollowup,authorize}=require("../src/crm/membership-followups");
const manager={id:"gm",name:"GM",manage:true},lead={id:"lm",name:"LM",lead:true},employee={id:"lm",name:"LM"};
const assign=()=>({id:randomUUID(),action:"assign",employeeId:"lm",type:"Agreement signatures",dueDate:"2026-11-25",note:"Contact member about renewal payment"});
test("GM/SM assignment, Lead Manager outcomes and manager closure preserve history and never approve money",()=>{
 const record={history:[]},command=assign();
 assert.throws(()=>applyFollowup(record,command,lead,employee),{status:403});
 assert.throws(()=>applyFollowup(record,command,manager,null),{status:422});
 applyFollowup(record,command,manager,employee);assert.equal(record.status,"Open");
 assert.equal(applyFollowup(record,command,manager,employee),false);assert.equal(record.history.length,1);
 const update={id:randomUUID(),action:"update",status:"Awaiting signature",dueDate:"2026-11-26",note:"Member reported a payment; receipt needs verification"};
 assert.throws(()=>applyFollowup(record,update,{id:"other",lead:true}),{status:403});
 applyFollowup(record,update,lead);assert.equal(record.status,"Awaiting signature");assert.equal(record.receipts,undefined);assert.equal(record.approvedCents,undefined);
 assert.throws(()=>applyFollowup(record,{...update,id:randomUUID(),action:"complete"},lead),{status:403});
 applyFollowup(record,{...update,id:randomUUID(),action:"complete"},manager);assert.equal(record.status,"Completed");
 assert.throws(()=>applyFollowup(record,{...update,id:randomUUID()},lead),{status:409});
 applyFollowup(record,{...assign(),employeeId:"new"},manager,{id:"new",name:"New LM"});
 assert.throws(()=>applyFollowup(record,{...update,id:randomUUID()},lead),{status:403});assert.equal(record.history.length,4);
});
test("membership reads, proof downloads and submissions require current office assignment",async()=>{
 let saved=null,sql;
 const pool={execute:async query=>{sql=query;return [saved?[{payload:saved}]:[]];}};
 await assert.rejects(authorize(pool,lead,"1000000000000001-2026"),{status:403});
 saved={assignedTo:"other",status:"Open"};await assert.rejects(authorize(pool,lead,"1000000000000001-2026"),{status:403});
 saved={assignedTo:"lm",status:"Open"};await authorize(pool,lead,"1000000000000001-2026",true);assert(sql.endsWith("FOR UPDATE"));
 saved.status="Cancelled";await assert.rejects(authorize(pool,lead,"1000000000000001-2026"),{status:403});
 await authorize(pool,manager,"1000000000000001-2026");
});
test("office reconciliation preserves existing IDs across punctuation changes and rejects ambiguous matches",()=>{
 const {reconcile}=require("../database/import-member-directory");
 const previous=[{id:"1000000000000001",name:"Office A Pvt. Ltd.",location:"New Delhi"}];
 const row={id:"1000000000000002",name:"Office A Pvt Ltd",location:"New Delhi",zone:"North",contactNames:"Office contact",emails:"office@example.test",phones:"12345",password:"SECRET"};
 const result=reconcile([row],previous);assert.equal(result[0].id,previous[0].id);assert(!JSON.stringify(result).includes("SECRET"));
 assert.throws(()=>reconcile([row,row],previous),{status:422});
 assert.throws(()=>reconcile([row],[...previous,{...previous[0],id:"1000000000000003"}]),{status:422});
});

test("directory and every membership ledger endpoint reject unassigned Lead Managers",async()=>{
 const endpoints={};let assigned=true;
 const cycle="1000000000000001-2026",flag=()=>({assignedTo:"lm",status:"Open",history:[]});
 const pool={execute:async(sql,args)=>{
  if(sql.includes("employee_roles"))return [[{role_code:"lead-manager",name:"LM"}]];
  if(sql.startsWith("SELECT payload FROM membership_followups"))return [assigned&&args[0]===cycle?[{payload:flag()}]:[]];
  if(sql.startsWith("SELECT id FROM member_offices"))return [[{id:args[0]}]];
  if(sql.includes("FROM member_offices ORDER"))return [[{id:"1000000000000001",name:"Assigned office",zone:"North",location:"Delhi",active:1,contacts:{},imported_at:new Date()},{id:"1000000000000002",name:"Other office",zone:"South",location:"Chennai",active:1,contacts:{},imported_at:new Date()}]];
  if(sql.includes("NOT LIKE"))return [[]];
  if(sql.startsWith("SELECT cycle_id"))return [assigned?[{cycle_id:cycle,revision:1,payload:flag()}]:[]];
  if(sql.includes("crm_membership_collections"))return [[]];
  throw Error("Unexpected query");
 }};
 require("../src/crm/member-offices")({get:(path,fn)=>endpoints["get "+path]=fn,post:(path,fn)=>endpoints["post "+path]=fn,patch:(path,fn)=>endpoints["patch "+path]=fn},{pool});
 async function call(key,id=cycle){let status=200,value;const res={status(n){status=n;return this;},set(){return this;},json(body){value=body;}};await endpoints[key]({session:{employee_id:"lm"},params:{id,file:"11111111-1111-4111-8111-111111111111"},query:{year:"2026"},body:{revision:0}},res);return {status,value};}
 const directory=await call("get /api/auth/crm/member-offices");assert.equal(directory.value.data.length,1);assert.equal(directory.value.data[0].name,"Assigned office");
 assert.equal((await call("get /api/auth/crm/membership-collections/:id")).status,200);
 for(const key of ["get /api/auth/crm/membership-collections/:id","post /api/auth/crm/membership-collections/:id","get /api/auth/crm/membership-collections/:id/evidence/:file"]){assert.equal((await call(key,"1000000000000002-2026")).status,403);}
 assigned=false;assert.equal((await call("get /api/auth/crm/member-offices")).value.data.length,0);assert.equal((await call("get /api/auth/crm/membership-collections/:id")).status,403);
});
