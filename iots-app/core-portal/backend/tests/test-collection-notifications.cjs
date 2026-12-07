const {test}=require("node:test"),assert=require("node:assert/strict");
require("../src/crm/sync").sourceKey=()=>"test-source";
const {notifyCollection}=require("../src/crm/collection-notifications");
test("proof updates notify managers, Chairman and originating Lead Manager with access checks",async()=>{
 const notifications=[];
 const connection={execute:async(sql,args)=>{
  if(sql.startsWith("SELECT DISTINCT"))return [[{employee_id:sql.includes("senior-manager")?"manager":"chairman"}]];
  assert.match(sql,/INSERT INTO employee_notifications/);assert.match(sql,/employee_roles/);assert.match(sql,/revoked_at IS NULL/);assert.match(sql,/l.source_key=\?/);assert.match(sql,/month-v2/);
  notifications.push({title:args[0],message:args[1],recipient:args[2]});return [{affectedRows:1}];
 }};
 const receipt={id:"receipt",amountCents:10000,submittedBy:"lead",submittedName:"Lead Manager",submittedRole:"lead-manager",forwardedBy:"manager",status:"Manager review"},record={receipts:[receipt]};
 async function send(action,id,name){await notifyCollection(connection,{record,command:{action,id:"receipt"},actor:{id,name},leadId:"5953"});}
 await send("raise","lead","Lead Manager");assert.equal(notifications.at(-1).recipient,"manager");assert.match(notifications.at(-1).title,/GM\/SM verification/);
 await send("forward","manager","General Manager");assert.equal(notifications.at(-2).recipient,"chairman");assert.equal(notifications.at(-1).recipient,"lead");assert.match(notifications.at(-1).message,/Awaiting final approval/);
 receipt.status="Approved";receipt.reviewNote="Proof checked and accepted";await send("review","chairman","Chairman");assert.deepEqual(notifications.slice(-2).map(n=>n.recipient),["manager","lead"]);assert(notifications.slice(-2).every(n=>n.title==="Collection reviewed: Chairman approved"));
 receipt.status="Changes requested";await send("review","chairman","Chairman");assert(notifications.slice(-2).every(n=>n.title.includes("changes requested")));
});
