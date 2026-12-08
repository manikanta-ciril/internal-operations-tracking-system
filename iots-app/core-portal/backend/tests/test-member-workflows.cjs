const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const policy=require('../src/operations/policy'),{harness}=require('./operations-harness.cjs');
const payments=require('../src/operations/dbms-payments');
const lead={id:3,name:'Lead manager',lead:true},manager={id:2,name:'GM/SM',manage:true},chairman={id:1,name:'Chairman',chairman:true};
const today=policy.today(),office={id:'1001',name:'First office'};
const create=(module,type,values,extra={})=>policy.create({module,type,title:'Recorded office work',officeId:office.id,dueDate:today,values,...extra},lead,lead,office);
test('monthly reports mean CIRIL requests or receives one office report; creation time and source snapshots stay immutable',()=>{
 const record=create('market-reports','request',{periodType:'Month',period:'2026-11',requestDate:today});record.id=randomUUID();
 const created=record.createdAt;
 policy.event(record,{action:'create',eventId:randomUUID(),note:'CIRIL requested the November report.'},lead);
 assert.equal(record.events[0].recordDetails.values['Report period'],'2026-11');
 assert.throws(()=>create('market-reports','request',{periodType:'Month',period:'November'}));
 assert.throws(()=>policy.apply(record,{action:'communicate',eventId:randomUUID(),note:'Requested a report',channel:'Call',contactDate:today,contact:'Member',outcome:'Requested',distributionOfficeId:'1001'},lead));
 policy.apply(record,{action:'edit',eventId:randomUUID(),note:'Received source report',title:record.title,dueDate:today,createdAt:'2000-01-01',values:{...record.values,receivedDate:today}},lead);
 assert.equal(record.createdAt,created);assert.equal(record.events[0].recordDetails.values['Report period'],'2026-11');
 assert.equal(create('market-reports','request',{periodType:'Month',period:'2026-11',receivedDate:today},{initialStage:'Received'}).stage,'Received');
});
test('manual listing logs validate the published portal; enquiries allow external and member contacts',()=>{
 const values={propertyReference:'HM Towers',publishedDate:today,portalUrl:'https://officespace.ciril.in/Bengaluru/office-spaces/HMTowers/433',propertyType:'Office',location:'Bengaluru',workPerformed:'Posted property details'};
 assert.equal(create('listings','posted',values).stage,'Recorded');
 assert.throws(()=>create('listings','posted',{...values,portalUrl:'https://example.test/fake'}));
 assert.equal(create('enquiries','conversation',{clientType:'External client',clientName:'Client representative',clientContact:'client@example.test',callDate:today,channel:'Call',requirement:'Office space',outcome:'Call completed'}).stage,'Open');
});
test('DBMS fee, returns and three-role receipt approval reuse the protected collection policy',()=>{
 const ledger={periodStart:'2026-04-01',periodEnd:'2027-03-31',expectedCents:null,receipts:[],audit:[]};
 assert.throws(()=>payments.apply(ledger,{action:'expectation',amount:'10000',date:today,reason:'Annual subscription'},lead),{status:403});
 payments.apply(ledger,{action:'expectation',amount:'10000',date:today,reason:'Annual subscription'},manager);
 const id=randomUUID();payments.apply(ledger,{action:'raise',id,amount:'6000',date:today,hasProof:false,note:'Member reported payment',communication:'Confirmed with member'},lead);
 assert.equal(ledger.receipts[0].status,'Manager review');
 payments.apply(ledger,{action:'return',id,note:'Confirm payment reference'},manager);
 payments.apply(ledger,{action:'resubmit',id,note:'Reference confirmed with member'},lead);
 payments.apply(ledger,{action:'forward',id,reference:'DBMS-2026-001',note:'Verified bank proof',evidence:{id:randomUUID(),name:'proof.pdf',url:'/proof'}},manager);
 assert.throws(()=>payments.apply(ledger,{action:'review',id,decision:'Approved',note:'Review done'},lead),{status:403});
 assert.throws(()=>payments.apply(ledger,{action:'review',id,decision:'Approved',note:'Review done'},chairman));
 payments.apply(ledger,{action:'review',id,decision:'Approved',note:'Reviewed bank proof',previewVerified:true,confirmation:'i checked and approve this proof'},chairman);
 assert.equal(ledger.receipts[0].status,'Approved');assert.equal(ledger.expectedCents-ledger.receipts[0].amountCents,400000);
});
test('DBMS source authorization, current ledger and activation require approved payment',async()=>{
 const app=harness(),created=await app.request('POST','/api/auth/operations/records',3,{eventId:randomUUID(),module:'dbms-subscriptions',type:'subscription',title:'Annual DBMS',officeId:'1001',dueDate:today,values:{subscriptionStart:'2026-04-01',subscriptionEnd:'2027-03-31'},note:'Coordinate office introduction'});
 assert.equal(created.statusCode,201);const id=created.body.id;
 let response=await app.request('GET','/api/auth/crm/dbms-collections/'+id,3);assert.equal(response.statusCode,200);
 response=await app.request('GET','/api/auth/crm/dbms-collections/'+id,5);assert.equal(response.statusCode,403);
 app.state.records.get(id).payload.stage='Interested';
 response=await app.request('POST','/api/auth/crm/dbms-collections/'+id,2,{revision:0,action:'expectation',amount:'10000',date:today,reason:'Annual DBMS term'});assert.equal(response.statusCode,200,JSON.stringify(response.body));
 const source=app.state.records.get(id).payload;source.stage='Payment pending';source.values.externalReference='DBMS-001';
 await assert.rejects(()=>require('../src/operations/repository').validateProgress(app.pool,{...source,id},{action:'advance',nextStage:'Active'},lead));
 app.state.payments.get(id).payload.receipts=[{id:randomUUID(),amountCents:1000000,status:'Approved'}];
 await require('../src/operations/repository').validateProgress(app.pool,{...source,id},{action:'advance',nextStage:'Active'},lead);
 const before=structuredClone(source);source.values.subscriptionEnd='2028-03-31';
 await assert.rejects(()=>require('../src/operations/repository').validateLinks(app.pool,{...source,id},lead,before));
});

test('manual enquiry is persisted through the API without a portal enquiry reference',async()=>{
 const app=harness(),response=await app.request('POST','/api/auth/operations/records',3,{eventId:randomUUID(),module:'enquiries',type:'conversation',title:'Client office enquiry',dueDate:today,values:{clientType:'External client',clientName:'Office client',clientContact:'client@example.test',callDate:today,channel:'Call',requirement:'Office space',outcome:'Requirements discussed'},note:'Spoke with the external client'});
 assert.equal(response.statusCode,201,JSON.stringify(response.body));
 const source=app.state.records.get(response.body.id).payload;assert(!policy.actions(source,lead).includes('route'));
});

test('new enquiry rejects future contact and DBMS activation schedules annual renewal',()=>{
 assert.throws(()=>create('enquiries','conversation',{clientType:'External client',clientName:'Client',clientContact:'client@example.test',callDate:'2099-01-01',channel:'Call',requirement:'Office',outcome:'Reached'}));
 const record=create('dbms-subscriptions','subscription',{subscriptionStart:'2026-04-01',subscriptionEnd:'2027-03-31'});record.stage='Payment pending';
 policy.apply(record,{action:'advance',nextStage:'Active',eventId:randomUUID(),note:'Access confirmed after approved payment'},lead);
 assert.equal(record.dueDate,'2027-04-01');assert.equal(record.followup.nextAction,'Coordinate annual DBMS renewal');
});
