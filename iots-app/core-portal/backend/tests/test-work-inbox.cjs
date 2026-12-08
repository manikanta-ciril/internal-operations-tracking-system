process.env.CRM_API_BASE_URL='http://127.0.0.1:8080/api/integration/';process.env.CRM_API_TOKEN='fixture-token';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {buildEvents,readInbox}=require('../src/workspace/work-inbox');
test('stable event keys distinguish events and actors; own activity is not an incoming alert',()=>{
 const args={source:'membership:1-2026',title:'Office',path:'/crm/member-offices/1/2026',actor:{id:3},events:[{id:'e',actor:3,action:'update',at:'2026-12-07T09:00:00Z',note:'Contacted member'}]};
 const first=buildEvents(args)[0];assert(first.own);assert.match(first.id,/^[a-f0-9]{64}$/);assert.equal(buildEvents(args)[0].id,first.id);
 assert.notEqual(buildEvents({...args,events:[{...args.events[0],id:'e2'}]})[0].id,first.id);
 assert(!buildEvents({...args,actor:{id:2}})[0].own);
});
test('assigned work stays scoped, manager/Chairman review owners differ, acknowledgements remove alerts',async()=>{
 const cycle='9300000000000001-2026';let ack=[];
 const flag={assignedTo:3,assignedName:'Lead Manager',status:'Open',type:'Payment due',dueDate:'2026-12-08',history:[{id:'assignment',action:'assign',actor:2,name:'GM/SM',at:'2026-12-07T08:00:00Z',note:'Follow up'}]};
 const record={receipts:[{id:'r',status:'Manager review',submittedBy:3}],audit:[{actor:3,action:'raise',at:'2026-12-07T09:00:00Z',reason:'Payment reported'}]};
 const pool={execute:async(sql)=>{
  if(sql.includes('FROM work_tasks'))return [[]];
  if(sql.includes('FROM operations_records'))return [[]];
  if(sql.includes('FROM crm_dbms_collections'))return [[]];
  if(sql.includes('SELECT id,name,contacts FROM member_offices'))return [[]];
  if(sql.includes('FROM membership_agreements'))return [[]];
  if(sql.includes('FROM crm_lead_followups'))return [[]];
  if(sql.includes('FROM membership_followups'))return [[{cycle_id:cycle,name:'Test office',payload:flag}]];
  if(sql.includes('FROM crm_synced_leads'))return [[{id:'42',payload:{status:'Open',client_details:[{companyname:'Sample client'}]}}]];
  if(sql.includes('FROM crm_lead_grants'))return [[]];
  if(sql.includes('FROM crm_membership_collections'))return [[{lead_id:cycle,payload:record}]];
  if(sql.includes('FROM crm_collections'))return [[]];
  if(sql.includes('FROM work_acknowledgements'))return [ack];
  throw Error('Unexpected query');
 }};
 const lead=await readInbox(pool,{id:3,lead:true});assert(lead.items.some(item=>item.kind==='Assigned CRM lead'));assert(lead.items.some(item=>item.kind==='Membership follow-up'));assert.equal(lead.alerts.length,1);assert.equal(lead.activity.length,1);
 ack=lead.alerts.map(alert=>({event_key:alert.id}));assert.equal((await readInbox(pool,{id:3,lead:true})).alerts.length,0);ack=[];
 const other=await readInbox(pool,{id:4});assert.equal(other.items.length,0);assert.equal(other.alerts.length,0);
 const manager=await readInbox(pool,{id:2,manage:true});assert(manager.items.some(item=>item.kind==='Membership review'));
 const chairman=await readInbox(pool,{id:1,chairman:true});assert.equal(chairman.items.length,0);
 record.receipts[0].status='Pending';assert((await readInbox(pool,{id:1,chairman:true})).items.some(item=>item.kind==='Membership review'));
 record.receipts[0].status='Changes requested';record.receipts[0].returnTo='Lead Manager';assert((await readInbox(pool,{id:3,lead:true})).items.some(item=>item.kind==='Membership review'));
});
const register=require('../src/workspace/work-inbox');
test('acknowledgement belongs only to the signed-in employee and invalid keys are rejected',async()=>{
 const routes={},writes=[];
 register({get:(path,handler)=>{routes.get=handler;},post:(path,handler)=>{routes.post=handler;}},{pool:{execute:async(sql,args)=>{writes.push({sql,args});return [[]];}}});
 const response=()=>({code:200,status(code){this.code=code;return this;},set(){return this;},json(body){this.body=body;}});
 let res=response();await routes.post({session:{employee_id:3},body:{id:'a'.repeat(64),employeeId:2}},res);assert.equal(res.code,200);assert.equal(writes[0].args[0],3);
 res=response();await routes.post({session:{employee_id:3},body:{id:'invalid'}},res);assert.equal(res.code,400);assert.equal(writes.length,1);
});
test('directory work and separate DBMS receipt events feed own daily activity and correct review owners',async()=>{
 const id='12345678-1234-1234-1234-123456789012',at='2026-12-08T03:00:00Z';
 const source={module:'dbms-subscriptions',type:'subscription',officeName:'Member office',ownerId:3,ownerName:'Lead manager',createdBy:3,createdAt:at,stage:'Payment pending',dueDate:'2026-12-08',values:{},events:[]};
 const ledger={receipts:[{id:'receipt',status:'Manager review',submittedBy:3}],audit:[{action:'raise',actor:3,at,reason:'Reported subscription payment',collection:{amountCents:100000,status:'Manager review'}}]};
 const pool={execute:async sql=>{
  if(sql.includes('FROM operations_records'))return [[{id,payload:source}]];
  if(sql.includes('SELECT id,name,contacts FROM member_offices'))return [[{id:'1001',name:'Member office',contacts:{directoryCreated:{by:3,at},directoryEdits:[{by:4,at,after:{location:'Another city'}}]}}]];
  if(sql.includes('FROM crm_dbms_collections'))return [[{lead_id:id,payload:ledger}]];
  return [[]];
 }};
 const employee=await readInbox(pool,{id:3,lead:true});
 assert(employee.activity.some(item=>item.path==='/crm/offices-directory/1001'));
 assert(employee.activity.some(item=>item.path==='/crm/dbms-subscriptions/'+id&&item.message.includes('1,000')));
 assert.equal(employee.items.find(item=>item.kind==='DBMS payment').owner,'GM/SM');
 assert((await readInbox(pool,{id:2,manage:true})).items.some(item=>item.kind==='DBMS payment'&&item.owner==='You'));
 ledger.receipts[0].status='Pending';assert((await readInbox(pool,{id:1,chairman:true})).items.some(item=>item.kind==='DBMS payment'&&item.owner==='You'));
});
