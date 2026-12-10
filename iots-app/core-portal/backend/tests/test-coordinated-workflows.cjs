const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const policy=require('../src/operations/policy'),{harness}=require('./operations-harness.cjs'),quantities=require('../src/operations/report-quantities');
const lead={id:3,name:'LM',lead:true},manager={id:2,name:'GM',manage:true},coordinator={id:6,name:'Coordinator',coordinate:true},designer={id:4,name:'Designer'},chairman={id:1,name:'Chairman',chairman:true};
const today=policy.today(),pdf={name:'final.pdf',data:Buffer.from('%PDF-1.4\nworkflow test').toString('base64')};
function command(action,more={}){return {action,eventId:randomUUID(),note:'Recorded the actual work outcome.',dueDate:today,...more};}
function report(){const r=policy.create({module:'market-reports',type:'annualCycle',title:'Annual market report',dueDate:today,values:{reportYear:'2026',minimumRule:'Policy not confirmed',expectedOfficeIds:['1001'],coordinatorId:'6'}},lead,lead,null);r.id=randomUUID();delete r.coordinationVersion;return r;}

test('annual report API creates office inputs and gates the GM content handoff',async()=>{
 const app=harness();const created=await app.request('POST','/api/auth/operations/records',3,{...command('create'),module:'market-reports',type:'annualCycle',title:'Annual report',values:{reportYear:'2026',minimumRule:'Policy not confirmed',expectedOfficeIds:['1001','1002'],coordinatorId:'6'}});
 assert.equal(created.statusCode,201,JSON.stringify(created.body));assert.equal(app.state.records.size,3);
 const id=created.body.id;delete app.state.records.get(id).payload.coordinationVersion;const before=await app.request('GET','/api/auth/operations/records/'+id,6);assert.equal(before.statusCode,404);
 const result=await app.request('POST','/api/auth/operations/records/'+id,3,{...command('advance',{nextStage:'Content review'}),revision:0});assert.equal(result.statusCode,422);
 for(const row of app.state.records.values())if(row.payload.type==='annualInput'){row.payload.stage='Accepted';row.payload.completedAt=new Date().toISOString();}
 let r=app.state.records.get(id).payload;r.documents.push({id:randomUUID(),category:'Refined content',name:'inputs.xlsx'});
 let response=await app.request('POST','/api/auth/operations/records/'+id,3,{...command('advance',{nextStage:'Content review'}),revision:0});assert.equal(response.statusCode,200,JSON.stringify(response.body));
 response=await app.request('POST','/api/auth/operations/records/'+id,3,{...command('submit'),revision:1});assert.equal(response.statusCode,200);
 response=await app.request('POST','/api/auth/operations/records/'+id,6,{...command('assignDesign',{designerId:4,brief:'Prepare the three report PDFs'}),revision:2});assert.equal(response.statusCode,404);
 response=await app.request('POST','/api/auth/operations/records/'+id,2,{...command('approve'),revision:2});assert.equal(response.statusCode,200);
 assert.equal(app.state.records.get(id).payload.review,null);assert(app.state.records.get(id).payload.approvedStages['Content review']);
 response=await app.request('POST','/api/auth/operations/records/'+id,3,{...command('advance',{nextStage:'Design coordination'}),revision:3});assert.equal(response.statusCode,200);
 response=await app.request('POST','/api/auth/operations/records/'+id,6,{...command('assignDesign',{designerId:4,brief:'Prepare checked three-publication final PDF'}),revision:4});assert.equal(response.statusCode,200,JSON.stringify(response.body));
 const designId=app.state.records.get(id).payload.designTaskId;assert(designId);assert.equal(app.state.records.get(designId).payload.ownerId,4);
 response=await app.request('POST','/api/auth/operations/records/'+id,6,{...command('assignDesign',{designerId:4,brief:'Duplicate design work'}),revision:5});assert.equal(response.statusCode,422);
 assert.equal((await app.request('GET','/api/auth/operations/records/'+designId,5)).statusCode,404);
 const work=app.state.records.get(designId).payload;work.stage='Submitted';work.documents.push({id:randomUUID(),category:'Design output',mime:'application/pdf',name:'designed.pdf',url:'/test.pdf'});
 response=await app.request('POST','/api/auth/operations/records/'+designId,4,{...command('submit'),revision:0});assert.equal(response.statusCode,200);assert.equal(app.state.records.get(designId).payload.review,'Coordinator');
 response=await app.request('POST','/api/auth/operations/records/'+designId,6,{...command('return'),revision:1});assert.equal(response.statusCode,200);
 response=await app.request('POST','/api/auth/operations/records/'+designId,4,{...command('submit'),revision:2});assert.equal(response.statusCode,200);
 response=await app.request('POST','/api/auth/operations/records/'+designId,6,{...command('approve'),revision:3});assert.equal(response.statusCode,200);
 response=await app.request('POST','/api/auth/operations/records/'+designId,4,{...command('advance',{nextStage:'Completed'}),revision:4});assert.equal(response.statusCode,200);
 response=await app.request('POST','/api/auth/operations/records/'+id,3,{...command('adoptDesign'),revision:5});assert.equal(response.statusCode,200,JSON.stringify(response.body));
 assert.equal(app.state.records.get(id).payload.documents.at(-1).sourceRecordId,designId);
});

test('minimum quantities support each publication and combined allocation; distribution cannot conceal shortages',()=>{
 const r=report();r.values.minimumCopies='10';r.values.minimumRule='Each publication';r.quantities=[2,4,6].map(verticalId=>({officeId:'1001',verticalId,ordered:10,dispatched:10,delivered:10,damaged:0,dispatchDate:today,deliveryDate:today}));
 assert(quantities.ready(r,true));r.quantities[0].ordered=5;assert.throws(()=>quantities.ready(r));r.quantities[0]={...r.quantities[0],dispatched:5,delivered:5};r.values.minimumRule='Combined total';assert(quantities.ready(r));
 r.quantities[1].damaged=1;assert.throws(()=>quantities.ready(r,true));r.values.minimumRule='Policy not confirmed';assert.throws(()=>quantities.ready(r));
 assert.throws(()=>quantities.validate([{officeId:'999',verticalId:2,ordered:10}],['1001']));assert.throws(()=>quantities.validate([{officeId:'1001',verticalId:2,ordered:1.5}],['1001']));
});

test('final PDF approval belongs to Chairman and replacement returns to the exact review gate',()=>{
 const r=report();r.stage='Final PDF approval';r.documents=[{id:'pdf-v1',category:'Final report',mime:'application/pdf'}];
 policy.apply(r,command('submit'),lead);assert.equal(r.review,'Chairman');assert.throws(()=>policy.apply(r,command('approve'),manager),{status:403});
 policy.apply(r,command('chairReturn'),chairman);assert.equal(r.review,null);assert(r.returnReason);
 policy.apply(r,command('submit'),lead);policy.apply(r,command('chairApprove'),chairman);assert.deepEqual(r.approvedStages['Final PDF approval'].documentIds,['pdf-v1']);
 policy.apply(r,command('advance',{nextStage:'Quantity confirmation'}),lead);
 policy.apply(r,command('upload'),lead,{document:{id:'pdf-v2',category:'Final report',mime:'application/pdf'}});assert.equal(r.stage,'Final PDF approval');assert(!r.approvedStages['Final PDF approval']);
});

test('routine audit review closes with GM/SM; existing unversioned records keep their original review path',()=>{
 const r=policy.create({module:'member-audits',type:'stationery',title:'Office check',dueDate:today,values:{auditDate:today,frequency:'Manual'}},lead,lead,{id:'1001',name:'Office'});r.stage='Verification pending';r.documents=[{category:'Recheck evidence'}];r.values.recheckNotes='Checked corrections';r.checklist=Object.fromEntries(policy.schema(r).checklist.map(label=>[label,{result:'Pass',note:'Checked'}]));
 policy.apply(r,command('submit'),lead);policy.apply(r,command('approve'),manager);assert.equal(r.review,null);assert(r.approvedStages['Verification pending']);
 delete r.workflowVersion;assert.equal(policy.schema(r).reviewTargets,undefined);
});

test('BDE owns outreach but cannot perform the management onboarding transition',()=>{
 const bde={id:7,name:'BDE',bde:true},r=policy.create({module:'membership-expansion',type:'prospect',title:'Prospect office',dueDate:today,values:{organisation:'Prospect',city:'Hyderabad',contactPerson:'Representative',contactDetails:'example contact',source:'Referral'}},bde,bde,null);
 r.stage='Interested';policy.apply(r,command('submit'),bde);policy.apply(r,command('approve'),manager);assert.equal(r.review,null);assert.equal(r.stage,'GM/SM discussion');assert.throws(()=>policy.apply(r,command('advance',{nextStage:'Onboarding'}),bde),{status:403});assert(!policy.actions(r,bde).includes('advance'));assert(policy.actions(r,manager).includes('advance'));
});

test('configured meeting patterns validate Land and Logistic And Warehouse on fourth Saturday',()=>{
 const schedule=require('../src/operations/meeting-schedule');assert(schedule.matches('2026-12-26','Land and Logistic And Warehouse: fourth Saturday'));assert(!schedule.matches('2026-12-19','Land and Logistic And Warehouse: fourth Saturday'));
});

test('versioned agreement separates member and Chairman signatures from collection approvals',()=>{
 const s=require('../src/crm/signature-workflow'),r={workflowVersion:2,status:'Preparation',assignedTo:3,assignedName:'LM',documents:[{id:'draft',kind:'Draft'}],history:[],signatures:{}};
 assert(!s.actions(r,lead).includes('handoffSignatures'));s.apply(r,command('handoffSignatures',{legalPreparedDate:today}),manager);assert.equal(r.status,'Ready to send');
 s.apply(r,command('sent',{contact:'Member representative',sentDate:today}),lead);r.documents.push({id:'proof',kind:'Supporting document'});
 s.apply(r,command('recordSignature',{signer:'member',signedDate:today,documentId:'proof'}),lead);assert(!s.actions(r,lead).includes('uploadSigned'));
 assert.throws(()=>s.apply(r,command('recordSignature',{signer:'member',signedDate:today,documentId:'proof'}),chairman));
 s.apply(r,command('recordSignature',{signer:'chairman',signedDate:today,documentId:'proof'}),chairman);assert(s.actions(r,lead).includes('uploadSigned'));
 s.apply(r,command('uploadSigned'),lead,null,{id:'signed',name:'signed.pdf'});s.apply(r,command('approve'),manager);assert.equal(r.status,'Fully signed');assert.equal(r.finalDocumentId,'signed');
});
test('financial-year quarter ranges and office/vertical matching do not invent unlinked leads',()=>{
 const {range,reference}=require('../src/operations/quarter-leads');assert.deepEqual(range('2026','Q4 (Jan-Mar)'),{from:'2027-01-01',to:'2027-03-31'});assert.deepEqual(range('2026','Q1 (Apr-Jun)'),{from:'2026-04-01',to:'2026-06-30'});
 const record={verticalId:4,officeName:'First Member Office'},lead={id:42,created_at:'2026-05-01',requirements_details:[{selectRequirement:'Retail'}],created_by:{organisation_name:' first member office '},organisation:{companyName:'Receiver office'}};assert.equal(reference(lead,record).id,'42');assert.equal(reference(lead,{...record,verticalId:3}),null);assert.equal(reference(lead,{...record,officeName:'Unlinked office'}),null);
});


test('refined content replacement invalidates all downstream annual report approvals',()=>{
 const r=report();r.stage='Printing';
 for(const stage of ['Content review','Draft review','Final PDF approval'])r.approvedStages[stage]={at:new Date().toISOString(),actor:2,documentIds:[]};
 policy.apply(r,command('upload'),lead,{document:{id:randomUUID(),category:'Refined content',name:'revised.pdf',mime:'application/pdf'}});
 assert.equal(r.stage,'Content review');assert.deepEqual(r.approvedStages,{});
});

test('audit timing stays explicitly configurable without inferred recurring assignments',()=>{
 const defs=require('../src/operations/definitions').definitions;
 for(const def of Object.values(defs['member-audits'].types)){
  const frequency=def.fields.find(field=>field.key==='frequency');
  assert(frequency.options.includes('Manual'));assert(def.fields.some(field=>field.key==='nextAuditDate'));
 }
});

test('editing annual report offices creates only missing inputs and preserves removed office history',async()=>{
 const app=harness(),body={...command('create'),module:'market-reports',type:'annualCycle',title:'Office scope changes',values:{reportYear:'2026',minimumRule:'Policy not confirmed',expectedOfficeIds:['1001'],coordinatorId:'6'}};
 const created=await app.request('POST','/api/auth/operations/records',3,body),id=created.body.id;
 assert.equal(created.statusCode,201);
 const original=[...app.state.records.values()].find(row=>row.payload.type==='annualInput');
 for(const offices of [['1001','1002'],['1002'],['1001','1002']]){
  const row=app.state.records.get(id);
  const result=await app.request('POST','/api/auth/operations/records/'+id,3,{...command('edit'),revision:row.revision,title:row.payload.title,values:{...row.payload.values,expectedOfficeIds:offices}});
  assert.equal(result.statusCode,200,JSON.stringify(result.body));
 }
 const inputs=[...app.state.records.values()].filter(row=>row.payload.type==='annualInput');
 assert.equal(inputs.length,2);assert(inputs.some(row=>row.id===original.id));
 assert(inputs.every(row=>row.payload.stage==='To request'));
});

test('report cannot adopt or advance with design from an earlier content approval',async()=>{
 const production=require('../src/operations/report-production'),r=report();
 r.stage='Design coordination';r.approvedStages['Content review']={at:'2026-11-01T10:00:00.000Z',actor:2,documentIds:['content-v1']};
 const task={id:randomUUID(),module:'design-work',stage:'Completed',values:{reportProjectId:r.id},createdAt:'2026-11-01T11:00:00.000Z',sourceContentApproval:JSON.stringify(['2026-11-01T10:00:00.000Z',2,['content-v1']]),documents:[{id:'design-v1',category:'Design output',mime:'application/pdf'}]};
 r.designTaskId=task.id;
 const repository={read:async()=>task},pool={execute:async()=>[[{payload:task}]]};
 assert.equal((await production.designContext(pool,r,{action:'adoptDesign'},lead,repository)).document.id,'design-v1');
 await production.validateProgress(pool,r,{nextStage:'Draft review'});
 r.approvedStages['Content review']={at:'2026-11-02T10:00:00.000Z',actor:2,documentIds:['content-v1','content-v2']};
 await assert.rejects(()=>production.designContext(pool,r,{action:'adoptDesign'},lead,repository),/content changed/);
 await assert.rejects(()=>production.validateProgress(pool,r,{nextStage:'Draft review'}),/content changed/);
 delete task.sourceContentApproval;
 await assert.rejects(()=>production.designContext(pool,r,{action:'adoptDesign'},lead,repository),/content changed/);
});
