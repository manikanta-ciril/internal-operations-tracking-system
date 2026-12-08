process.env.CRM_API_BASE_URL='http://127.0.0.1:8080/api/integration/';process.env.CRM_API_TOKEN='fixture-token';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {apply,actions,owner,canRead}=require('../src/crm/agreement-policy');
const lead={id:3,name:'Lead & Operations Manager',lead:true},manager={id:2,name:'GM/SM',manage:true},chairman={id:1,name:'Chairman',chairman:true};
const fresh=()=>({assignedTo:3,assignedName:lead.name,status:'Preparation',documents:[],history:[]});
function move(record,action,user,extra={},document){return apply(record,{action,eventId:randomUUID(),note:'Reviewed the document and recorded the next step.',dueDate:'2026-12-12',...extra},user,null,document);}
const doc={id:'file',name:'agreement.pdf',url:'/file',type:'application/pdf'};
test('annual membership dates handle anniversaries and leap years and reject monthly terms',async()=>{
 const {annualPeriod}=require('../src/crm/agreement-period');
 const {annualEnd,nextRenewal}=await import('../../frontend/src/features/crm/agreement-period.js');
 for(const [start,end,renewal] of [['2026-01-01','2026-12-31','2027-01-01'],['2026-12-08','2027-12-07','2027-12-08'],['2024-02-29','2025-02-28','2025-03-01'],['2023-03-01','2024-02-29','2024-03-01']]){
  assert.deepEqual(annualPeriod(start,end),{startDate:start,endDate:end});
  assert.equal(annualEnd(start),end);assert.equal(nextRenewal(end),renewal);
 }
 assert.throws(()=>annualPeriod('2026-12-08','2027-01-07'),{status:422});
 assert.throws(()=>annualPeriod('2026-02-30'));
 assert.equal(annualEnd(''),'');assert.equal(nextRenewal(''),'');
});
test('agreement requires GM approval then final Chairman approval before sending and completion',()=>{
 const record=fresh();assert.throws(()=>move(record,'submit',lead));
 move(record,'uploadDraft',lead,{},doc);move(record,'submit',lead);assert.equal(owner(record),'GM/SM');
 assert.throws(()=>move(record,'approve',lead),{status:403});assert.deepEqual(actions(record,chairman),['assign']);
 move(record,'approve',manager);assert.equal(record.status,'Chairman decision');move(record,'chairmanApprove',chairman);move(record,'sent',lead,{contact:'Member contact',sentDate:'2026-12-07'});
 move(record,'partial',lead);move(record,'uploadSigned',lead,{},doc);assert.equal(record.status,'Signed copy under review');
 move(record,'approve',manager);assert.equal(record.status,'Chairman decision');move(record,'chairmanApprove',chairman);assert.equal(record.status,'Fully signed');assert.equal(owner(record),'No open action');
 assert.equal(record.documents.length,2);move(record,'archive',manager);assert.equal(record.status,'Archived');
});
test('returned drafts require a new version and another employee cannot edit the assignment',()=>{
 const record=fresh();move(record,'uploadDraft',lead,{},doc);move(record,'submit',lead);move(record,'return',manager);
 assert.throws(()=>move(record,'submit',lead));assert.throws(()=>move(record,'uploadDraft',{...lead,id:4},{},doc),{status:403});
 move(record,'uploadDraft',lead,{},doc);move(record,'submit',lead);assert.equal(record.status,'Internal review');
 assert.equal(record.documents[1].version,2);assert(!canRead(record,{lead:true,id:4}));
});
test('signed-copy corrections retain signed review and require reupload',()=>{
 const record={...fresh(),status:'Signed copy under review',documents:[{...doc,kind:'Signed copy',version:1}]};
 move(record,'return',manager);assert(actions(record,lead).includes('uploadSigned'));assert(!actions(record,lead).includes('submit'));
 move(record,'uploadSigned',lead,{},doc);assert.equal(record.status,'Signed copy under review');
});
test('Chairman escalation returns to GM/SM; holding does not lose the original review stage',()=>{
 const record={...fresh(),status:'Signed copy under review'};
 move(record,'escalate',manager);assert.equal(owner(record),'Chairman');
 move(record,'hold',manager);move(record,'resume',manager);assert.equal(record.status,'Chairman decision');
 move(record,'chairmanApprove',chairman);assert.equal(record.status,'Signed copy under review');assert.equal(owner(record),'GM/SM');
 move(record,'escalate',manager);move(record,'chairmanReturn',chairman);assert.equal(record.status,'Signed copy under review');
});
test('Legal review stays coordinated by GM/SM and preserves signed-copy correction scope',()=>{
 const record={...fresh(),status:'Signed copy under review'};move(record,'legal',manager);assert.equal(owner(record),'GM/SM');
 assert.throws(()=>move(record,'legalComplete',lead),{status:403});move(record,'legalComplete',manager);assert.equal(record.status,'Signed copy under review');
 move(record,'legal',manager);move(record,'return',manager);assert.equal(record.correctionKind,'Signed copy');
});
test('dates, notes and member sending details are validated',()=>{
 const record={...fresh(),status:'Ready to send'};
 assert.throws(()=>move(record,'sent',lead,{contact:'x',sentDate:'2026-12-07'}));
 assert.throws(()=>move(fresh(),'edit',lead,{reference:'AGR-01',startDate:'2027-01-01',endDate:'2026-01-01'}));
 assert.throws(()=>move(fresh(),'uploadDraft',lead,{note:''},doc));
});
test('supporting documents retain the stage and cannot substitute a draft or corrected version',()=>{
 const record=fresh();move(record,'uploadSupporting',lead,{documentTitle:'Legal notes'},doc);
 assert.equal(record.status,'Preparation');assert.equal(record.documents[0].title,'Legal notes');
 assert.throws(()=>move(record,'submit',lead));
 move(record,'uploadDraft',lead,{},doc);move(record,'uploadSupporting',lead,{},doc);move(record,'submit',lead);
 move(record,'return',manager);move(record,'uploadSupporting',lead,{},doc);assert.throws(()=>move(record,'submit',lead));
 move(record,'uploadDraft',lead,{},doc);move(record,'submit',lead);assert.equal(record.status,'Internal review');
});
test('supporting evidence can be attached to a signed agreement without reopening it; archived records remain sealed',()=>{
 const record={...fresh(),status:'Fully signed'};move(record,'uploadSupporting',lead,{},doc);assert.equal(record.status,'Fully signed');
 assert.throws(()=>move(record,'uploadSupporting',{lead:true,id:4},{},doc),{status:403});
 assert.throws(()=>move(record,'uploadSupporting',chairman,{},doc),{status:403});
 move(record,'archive',manager);assert.throws(()=>move(record,'uploadSupporting',manager,{},doc),{status:403});
});
test('agreement assignments, reviews and dated own activity use the shared inbox without duplicate task copies',async()=>{
 const {readInbox}=require('../src/workspace/work-inbox');
 const record={...fresh(),officeName:'Member office',reference:'AGR-01',dueDate:'2026-12-12'};
 move(record,'uploadDraft',lead,{},doc);move(record,'submit',lead);
 const pool={execute:async sql=>{
  if(sql.includes('FROM membership_agreements'))return [[{id:'agreement-1',payload:record}]];
  return [[]];
 }};
 assert.equal((await readInbox(pool,lead)).items[0].status,'In review');
 const gm=await readInbox(pool,manager);assert.equal(gm.items.length,1);assert.equal(gm.items[0].path,'/crm/membership-agreements/agreement-1');
 assert.equal(gm.alerts.length,0);assert(gm.notifications.some(event=>event.title==='Agreement submitted for review'));
 assert.equal((await readInbox(pool,{id:4,lead:true})).alerts.length,0);
 move(record,'escalate',manager);assert.equal((await readInbox(pool,chairman)).items.length,1);
 move(record,'chairmanReturn',chairman);assert.equal((await readInbox(pool,chairman)).items.length,0);
 move(record,'return',manager);assert.equal((await readInbox(pool,lead)).items[0].status,'Changes requested');
 assert.equal((await readInbox(pool,lead)).activity.length,2);
});
test('update route rejects stale writes and access violations before persisting',async()=>{
 const register=require('../src/crm/agreements');const routes={};let written=0,rolledBack=0;
 const record={...fresh(),status:'Internal review'};
 const connection={beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{rolledBack++;},release:()=>{},execute:async sql=>{if(sql.startsWith('SELECT revision'))return [[{revision:4,payload:record}]];written++;return [[]];}};
 let roles=[{role_code:'general-manager',name:'GM/SM'}];
 const pool={execute:async()=>[roles],getConnection:async()=>connection};
 register({get:(url,fn)=>routes['get '+url]=fn,post:(url,fn)=>routes['post '+url]=fn},{pool});
 const response=()=>({code:200,set(){return this;},status(code){this.code=code;return this;},json(body){this.body=body;return this;}});
 const request={session:{employee_id:2},params:{id:randomUUID()},body:{revision:3,eventId:randomUUID(),action:'approve',note:'Approved current draft'}};
 let res=response();await routes['post /api/auth/crm/membership-agreements/:id'](request,res);assert.equal(res.code,409);assert.equal(written,0);
 roles=[{role_code:'lead-manager',name:'Other lead manager'}];request.body.revision=4;request.session.employee_id=4;
 res=response();await routes['post /api/auth/crm/membership-agreements/:id'](request,res);assert.equal(res.code,403);assert.equal(written,0);assert.equal(rolledBack,2);
});

test('linked renewal keeps the previous annual chain and type during edits',()=>{
 const record={...fresh(),previousAgreementId:'prior',startDate:'2027-01-01',endDate:'2027-12-31',agreementType:'Renewal'};
 assert.throws(()=>move(record,'edit',lead,{reference:'Renewal 2027',startDate:'2027-02-01',endDate:'2028-01-31',agreementType:'Renewal'}));
 assert.throws(()=>move(record,'edit',lead,{reference:'Renewal 2027',startDate:record.startDate,endDate:record.endDate,agreementType:'New membership'}));
 move(record,'edit',lead,{reference:'Renewal 2027',startDate:record.startDate,endDate:record.endDate,agreementType:'Renewal'});assert.equal(record.agreementType,'Renewal');
});
test('consumed draft approval cannot approve a later signed-copy escalation',()=>{
 const record=fresh();move(record,'uploadDraft',lead,{},doc);move(record,'submit',lead);move(record,'approve',manager);move(record,'chairmanApprove',chairman);
 assert.equal(record.managerApproval,undefined);assert.equal(record.status,'Ready to send');
 move(record,'sent',lead,{contact:'Member office',sentDate:'2026-12-07'});move(record,'uploadSigned',lead,{},doc);move(record,'escalate',manager);move(record,'chairmanApprove',chairman);
 assert.equal(record.status,'Signed copy under review');assert.equal(record.finalDocumentId,undefined);
});
