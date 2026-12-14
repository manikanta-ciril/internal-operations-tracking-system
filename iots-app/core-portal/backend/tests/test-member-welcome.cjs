const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {register,summaries}=require('../src/crm/member-welcome');

test('verified original payment permits one welcome, with review before closure and no renewal duplicate',async()=>{
 const officeId='9300000000000001';
 const date='2026-01-02';
 const cycle=officeId+'-2026';
 let welcome,paid=0,agreementStatus='Signed copy under review';
 const office={id:officeId,name:'Example office',contacts:{joinedDate:date}};
 const db={
  beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{},
  execute:async(sql,args)=>{
   if(sql.includes('FROM member_offices'))return [[office]];
   if(sql.includes('SELECT revision,payload'))return [welcome?[welcome]:[]];
   if(sql.includes('FROM crm_membership_collections')){
    assert.equal(args[0],cycle);
    return [[{payload:{expectedCents:10000,receipts:[{status:'Approved',amountCents:paid}]}}]];
   }
   if(sql.includes('FROM employees'))return [[{id:3,name:'Lead Manager'}]];
   if(sql.includes('FROM membership_agreements'))return [[{id:'agreement',payload:{officeId,paymentCycleId:cycle,status:agreementStatus,assignedTo:3}}]];
   if(sql.includes('FROM operations_records'))return [[]];
   if(sql.startsWith('INSERT')){welcome={revision:0,payload:args[1]};return [];}
   if(sql.startsWith('UPDATE')){welcome={revision:welcome.revision+1,payload:args[0]};return [];}
   throw Error(sql);
  }
 };
 const employees={1:'general-manager',2:'chairman',3:'lead-manager'};
 const pool={getConnection:async()=>db,execute:async(sql,[id])=>[[{role_code:employees[id],name:employees[id]}]]};
 let post;
 register({get:()=>{},post:(_path,handler)=>{post=handler;}},{pool});
 async function send(employee_id,action,data={}){
  let status=200;
  await post({session:{employee_id},params:{id:officeId},body:{action,revision:welcome?.revision,eventId:randomUUID(),...data}},{status(code){status=code;return this;},json(){}});
  return status;
 }
 const assignment={year:2026,note:'Welcome the new member',employeeId:'3',dueDate:date};
 assert.equal(await send(1,'assign',assignment),422);
 paid=10000;
 assert.equal(await send(1,'assign',{...assignment,year:2027}),422);
 assert.equal(await send(1,'assign',assignment),200);
 const checklist={explainedDate:date,explainedTo:'Member Director',explanationNotes:'Discussed membership portal and stationery.',formattedName:'Example office',formattedDate:date,groupName:'Office group',whatsappDate:date,addedMemberPhone:'+91 90000 00001',whatsappNotes:'Added primary lead',stationeryMode:'stock',stockDate:date,stockItems:'Welcome kit'};
 assert.equal(await send(3,'update',{checklist,agreementId:'agreement'}),200);
 assert.equal(await send(3,'note',{channel:'WhatsApp',note:'Confirmed group addition and agreement schedule.'}),200);
 assert.equal(await send(3,'submit'),200);
 assert.equal(await send(2,'complete'),404);
 assert.equal(await send(1,'complete'),422);
 assert.equal(await send(1,'changes',{note:'Check stationery issue',dueDate:date}),200);
 assert.equal(await send(3,'submit'),200);
 agreementStatus='Fully signed';
 assert.equal(await send(1,'complete'),200);
 assert.equal(JSON.parse(welcome.payload).stage,'Completed');
 assert.equal(await send(1,'assign',{...assignment,year:2027}),409);
 assert.equal(await send(1,'assign',assignment),409);
});

test('untagged print orders, directory name sync, agreement assignment sync, waiver, and Chairman summary scope work cleanly',async()=>{
 const officeId='9300000000000002';
 const date='2026-01-10';
 const cycle=officeId+'-2026';
 let office={id:officeId,name:'Draft Office Name',zone:'South',location:'Hyderabad',contacts:{joinedDate:date,contactNames:'Priya'}};
 let welcome={revision:0,payload:JSON.stringify({paymentCycleId:cycle,onboardingYear:'2026',assignedTo:3,assignedName:'Lead Manager',assignedBy:'GM',handedOverAt:'2026-01-10T09:00:00Z',handoffNote:'Start setup',dueDate:date,stage:'Assigned',checklist:{},history:[]})};
 let agreement={id:'agr-1',payload:{officeId,paymentCycleId:cycle,reference:'CIRIL/HYD/2026',status:'Preparation',assignedTo:9,assignedName:'Existing Manager',history:[]}};
 let orderRow={id:'ord-untagged',payload:{module:'printing-conferences',type:'order',title:'Hyderabad Welcome Kit',stage:'Printing',ownerId:3,createdBy:3,values:{materialType:'Member stationery',quantity:20}}};
 const db={
  beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{},
  execute:async(sql,args)=>{
   if(sql.includes('FROM crm_member_welcome w JOIN member_offices'))return [[{revision:welcome.revision,payload:welcome.payload,id:office.id,name:office.name,zone:office.zone,location:office.location,contacts:office.contacts,active:1}]];
   if(sql.includes('SELECT office_id,payload FROM crm_member_welcome'))return [[{office_id:office.id,payload:welcome.payload}]];
   if(sql.includes('FROM member_offices'))return [[office]];
   if(sql.includes('UPDATE member_offices SET name=?')){office={...office,name:args[0],contacts:args[1]};return [];}
   if(sql.includes('SELECT revision,payload FROM crm_member_welcome'))return [[welcome]];
   if(sql.includes('FROM membership_agreements WHERE id=?'))return [[agreement]];
   if(sql.includes('UPDATE membership_agreements SET payload=?')){agreement={...agreement,payload:args[0]};return [];}
   if(sql.includes('FROM membership_agreements'))return [[{id:agreement.id,payload:typeof agreement.payload==='string'?JSON.parse(agreement.payload):agreement.payload}]];
   if(sql.includes('FROM operations_records'))return [[orderRow]];
   if(sql.startsWith('UPDATE crm_member_welcome'))return (welcome={revision:welcome.revision+1,payload:args[0]}),[];
   throw Error(sql);
  }
 };
 const employees={1:'general-manager',2:'chairman',3:'lead-manager'};
 const pool={execute:db.execute,getConnection:async()=>db};
 const rolePool={getConnection:async()=>db,execute:async(sql,args)=>sql.includes("role_code='lead-manager'")?[[{id:3,name:'Lead Manager'}]]:sql.includes('role_code')?[[{role_code:employees[args[0]],name:employees[args[0]]}]]:db.execute(sql,args)};
 const fresh={};
 register({get:(path,fn)=>{fresh['GET '+path]=fn;},post:(path,fn)=>{fresh['POST '+path]=fn;}},{pool:rolePool});
 async function send(employee_id,action,data={}){
  let status=200;
  await fresh['POST /api/auth/crm/member-welcome/:id']({session:{employee_id},params:{id:officeId},body:{action,revision:welcome.revision,eventId:randomUUID(),...data}},{status(code){status=code;return this;},json(){}});
  return status;
 }
 async function get(employee_id,officeQuery){
  let payload,status=200;
  await fresh['GET /api/auth/crm/member-welcome']({session:{employee_id},query:officeQuery?{officeId:officeQuery}:{}},{set(){return this;},status(code){status=code;return this;},json(body){payload=body;}});
  return {status,payload};
 }
 assert.equal(await send(1,'link',{agreementId:'agr-1',note:'Link without changing owner'}),200);
 const preserved=typeof agreement.payload==='string'?JSON.parse(agreement.payload):agreement.payload;
 assert.equal(preserved.assignedTo,9);
 const checklist={explainedDate:date,explainedTo:'Priya',formattedName:'CIRIL Hyderabad Office',formattedDate:date,groupName:'CIRIL Official',whatsappDate:date,stationeryMode:'order',printOrderIds:['ord-untagged']};
 assert.equal(await send(3,'update',{checklist,syncDirectory:true}),200);
 assert.equal(office.name,'CIRIL Hyderabad Office');
 const incompleteSummary=(await summaries(pool)).get(officeId);
 assert.equal(incompleteSummary.doneCount,3);
 assert.equal(incompleteSummary.stationeryStatus,'Printing');
 orderRow={id:'ord-untagged',payload:{...orderRow.payload,stage:'Closed',values:{...orderRow.payload.values,deliveredQuantity:20,actualDelivery:date}}};
 const lmDetail=await get(3,officeId);
 assert.equal(lmDetail.payload.records[0].orders[0].values.materialType,'Member stationery');
 assert.deepEqual(lmDetail.payload.records[0].steps,[true,true,true,false,true]);
 assert.equal((await summaries(pool)).get(officeId).doneCount,4);
 assert.equal(await send(1,'link',{agreementId:'agr-1',assignAgreement:true,note:'Explicitly reassign to welcome lead'}),200);
 assert.equal(JSON.parse(agreement.payload).assignedTo,3);
 assert.equal(await send(1,'waive',{note:'Issued directly at conference'}),200);
 assert.equal(JSON.parse(welcome.payload).checklist.stationeryMode,'waived');
 const chair=await get(2);
 assert.equal(chair.payload.records[0].assignedName,undefined);
 assert.equal(chair.payload.records[0].steps.length,5);
});

test('GM/SM records Virtual Team SOP Induction independently of Lead Manager 5 steps',async()=>{
 const officeId='9300000000000003';
 const date='2026-01-05';
 const cycle=officeId+'-2026';
 const office={id:officeId,name:'Pune Member Office',zone:'West',location:'Pune',contacts:{joinedDate:date}};
 let welcome={revision:0,payload:JSON.stringify({paymentCycleId:cycle,onboardingYear:'2026',assignedTo:3,assignedName:'Lead Manager',assignedBy:'GM',handedOverAt:'2026-01-05T09:00:00Z',handoffNote:'Begin welcome',dueDate:date,stage:'Assigned',checklist:{},history:[]})};
 const db={
  beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{},
  execute:async(sql,args)=>{
   if(sql.includes('FROM crm_member_welcome w JOIN member_offices'))return [[{revision:welcome.revision,payload:welcome.payload,id:office.id,name:office.name,zone:office.zone,location:office.location,contacts:office.contacts,active:1}]];
   if(sql.includes('SELECT office_id,payload FROM crm_member_welcome'))return [[{office_id:office.id,payload:welcome.payload}]];
   if(sql.includes('FROM member_offices'))return [[office]];
   if(sql.includes('SELECT revision,payload FROM crm_member_welcome'))return [[welcome]];
   if(sql.includes('FROM membership_agreements'))return [[]];
   if(sql.includes('FROM operations_records'))return [[]];
   if(sql.startsWith('UPDATE crm_member_welcome'))return (welcome={revision:welcome.revision+1,payload:args[0]}),[];
   throw Error(sql);
  }
 };
 const employees={1:'general-manager',2:'chairman',3:'lead-manager'};
 const rolePool={getConnection:async()=>db,execute:async(sql,args)=>sql.includes("role_code='lead-manager'")?[[{id:3,name:'Lead Manager'}]]:sql.includes('role_code')?[[{role_code:employees[args[0]],name:employees[args[0]]}]]:db.execute(sql,args)};
 const fresh={};
 register({get:(path,fn)=>{fresh['GET '+path]=fn;},post:(path,fn)=>{fresh['POST '+path]=fn;}},{pool:rolePool});
 async function send(employee_id,action,data={}){
  let status=200;
  await fresh['POST /api/auth/crm/member-welcome/:id']({session:{employee_id},params:{id:officeId},body:{action,revision:welcome.revision,eventId:randomUUID(),...data}},{status(code){status=code;return this;},json(){}});
  return status;
 }
 async function get(employee_id,officeQuery){
  let payload,status=200;
  await fresh['GET /api/auth/crm/member-welcome']({session:{employee_id},query:officeQuery?{officeId:officeQuery}:{}},{set(){return this;},status(code){status=code;return this;},json(body){payload=body;}});
  return {status,payload};
 }
 assert.equal(await send(3,'induction',{inductionStatus:'Scheduled',inductionDate:'2026-12-20',virtualPlatform:'Zoom'}),403);
 assert.equal(await send(1,'induction',{inductionStatus:'Completed',inductionDate:'2099-01-01',virtualPlatform:'Zoom',memberTeamPresent:'Ravi, Sneha',sopPackShared:true}),422);
 assert.equal(await send(1,'induction',{inductionStatus:'Scheduled',inductionDate:'2099-01-01',virtualPlatform:'Zoom',meetingLink:'https://zoom.us/j/123456',memberTeamPresent:'Ravi, Sneha',sopPackShared:false,inductionNotes:'Scheduled intro call'}),200);
 assert.equal(await send(1,'induction',{inductionStatus:'Completed',inductionDate:date,virtualPlatform:'Zoom',memberTeamPresent:'Ravi, Sneha',sopPackShared:false}),422);
 assert.equal(await send(1,'induction',{inductionStatus:'Completed',inductionDate:date,virtualPlatform:'Zoom',meetingLink:'https://zoom.us/j/123456',memberTeamPresent:'Ravi, Sneha',sopPackShared:true,inductionNotes:'Covered CIRIL SOPs and portal access.'}),200);
 const detail=await get(1,officeId);
 assert.equal(detail.payload.records[0].induction.inductionStatus,'Completed');
 assert.equal(detail.payload.records[0].induction.sopPackShared,true);
 assert.equal(detail.payload.records[0].steps.length,5);
 const sum=(await summaries(rolePool)).get(officeId);
 assert.equal(sum.inductionStatus,'Completed');
 assert.equal(sum.inductionDate,date);
});
