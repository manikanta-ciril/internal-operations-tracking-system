const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const royalty=require('../src/crm/royalty-coordination'),membership=require('../src/crm/membership-policy');
const manager={id:2,name:'GM',manage:true},lead={id:3,lead:true},chairman={id:1,chairman:true};
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const record=()=>({expectedCents:null,receipts:[],audit:[],year:Number(today.slice(0,4))});
test('CRM shares calculate royalty; accounts payments do not require Chairman approval',()=>{
 const r=record();royalty.apply(r,{action:'royaltyShares',lgShare:'60000',lrShare:'140000',percentage:'8',date:today,reason:'Agreed royalty terms'},manager);
 assert.equal(r.memberRevenueCents,20000000);assert.equal(r.expectedCents,1600000);
 const payment={action:'accountsPayment',id:randomUUID(),amount:'6000',date:today,reference:'Kolkata statement November',note:'Verified against statement'};
 assert.throws(()=>royalty.apply(r,payment,lead),{status:403});assert.throws(()=>royalty.apply(r,payment,chairman),{status:403});
 royalty.apply(r,payment,manager);assert.equal(r.receipts[0].status,'Approved');assert.equal(r.expectedCents-r.receipts[0].amountCents,1000000);
 assert.throws(()=>royalty.apply(r,payment,manager),{status:409});
 assert.throws(()=>royalty.apply(r,{action:'paymentStatus',invoiceId:'INV-001',paymentStatus:'Payment cleared',note:'Status update'},manager));
 royalty.apply(r,{action:'paymentStatus',invoiceId:'INV-001',paymentStatus:'Awaiting royalty from LR',note:'Receiver payment pending'},manager);assert.equal(r.invoiceId,'INV-001');
});
test('membership finance is management-owned; legacy claims cannot be submitted',()=>{
 const r=record(),expect={action:'expectation',amount:'10000',date:today,reason:'Annual fee'};
 assert.throws(()=>membership.apply(r,expect,lead),{status:403});membership.apply(r,expect,manager);
 for(const actor of [lead,chairman])assert.throws(()=>membership.apply(r,{action:'raise'},actor),{status:403});
 assert.throws(()=>membership.apply(r,{action:'receipt'},manager),{status:400});
 membership.apply(r,{action:'accountsPayment',id:randomUUID(),amount:'10000',date:today,reference:'Statement line 12',note:'Accounts confirmed full payment'},manager);assert.equal(r.paymentStatus,'Payment cleared');
});
test('signatures cannot be reset by resending; completed signatures remove signature action',()=>{
 const policy=require('../src/crm/signature-workflow'),r={status:'Partially signed',assignedTo:3,signatures:{member:{},chairman:{}},documents:[]};
 assert(!policy.actions(r,lead).includes('sent'));assert(!policy.actions(r,lead).includes('recordSignature'));assert(!policy.actions(r,chairman).includes('recordSignature'));assert(policy.actions(r,lead).includes('uploadSigned'));
});
test('new DBMS coordination has only interest, discussion and remarks beyond office and follow-up',()=>{
 const policy=require('../src/operations/policy'),defs=require('../src/operations/definitions').definitions;
 assert.equal(Object.keys(defs['dbms-subscriptions'].types).find(key=>!defs['dbms-subscriptions'].types[key].legacy),'coordination');
 const r=policy.create({module:'dbms-subscriptions',type:'coordination',title:'Office discussion',dueDate:today,values:{interest:'Interested',discussionDate:today,remarks:'Member requested a demonstration'}},lead,{id:3,name:'Lead'},{id:1001,name:'Office'});
 assert.deepEqual(Object.keys(r.values),['interest','discussionDate','remarks']);assert.equal(r.stage,'Open');assert(!policy.actions(r,chairman).includes('chairApprove'));
});

test('post-payment work rejects missing or partial accounts payments',async()=>{
 const gate=require('../src/crm/membership-payment-gate').requirePaidMembership;
 const state={expectedCents:1000000,receipts:[{status:'Approved',amountCents:600000}]};
 const pool={execute:async()=>[[{payload:state}]]};
 await assert.rejects(()=>gate(pool,'1001','2026'),/full accounts-verified/);
 state.receipts.push({status:'Approved',amountCents:400000});assert.equal(await gate(pool,'1001','2026'),'1001-2026');
});
test('new annual report needs current vendor review by three distinct people and three book PDFs',async()=>{
 const policy=require('../src/operations/policy'),production=require('../src/operations/report-production');
 const r=policy.create({module:'market-reports',type:'annualCycle',title:'Annual report',dueDate:today,values:{reportYear:'2026',expectedOfficeIds:['1001'],coordinatorId:'6',minimumRule:'Policy not confirmed',thirdReviewerId:'5'}},lead,{id:3,name:'Lead'},null);r.id=randomUUID();r.stage='Vendor draft review';r.documents=[];
 await assert.rejects(()=>production.validateProgress({},r,{nextStage:'Design coordination'}),/vendor draft/);
 r.documents=[{id:'vendor-v1',category:'Vendor draft'}];
 const command=()=>({action:'confirmDraftReview',eventId:randomUUID(),note:'Checked city data and corrections.'});
 policy.apply(r,command(),{...lead,name:'Lead'});policy.apply(r,command(),manager);
 await assert.rejects(()=>production.validateProgress({},r,{nextStage:'Design coordination'}),/each review/);
 policy.apply(r,command(),{id:5,name:'Additional reviewer'});await production.validateProgress({},r,{nextStage:'Design coordination'});
 r.stage='Design coordination';r.approvedStages['Content review']={at:'2026-11-01T00:00:00Z',actor:2,documentIds:[]};r.designTaskId=randomUUID();
 const task={id:r.designTaskId,module:'design-work',stage:'Completed',values:{reportProjectId:r.id},createdAt:'2026-11-02T00:00:00Z',documents:[{id:'office',category:'Office final PDF',mime:'application/pdf'}]};
 const repo={read:async()=>task};await assert.rejects(()=>production.designContext({},r,{action:'adoptDesign'},lead,repo),/Retail final PDF, Logistic And Warehouse final PDF/);
 task.documents.push({id:'retail',category:'Retail final PDF',mime:'application/pdf'},{id:'lw',category:'Logistic And Warehouse final PDF',mime:'application/pdf'});
 const result=await production.designContext({},r,{action:'adoptDesign'},lead,repo);assert.equal(result.documents.length,3);
 r.stage='Vendor draft review';r.documents.push({id:'vendor-v2',category:'Vendor draft'});await assert.rejects(()=>production.validateProgress({},r,{nextStage:'Design coordination'}),/each review/);
});

test('quarterly summaries retain more than 100 loaded lead IDs during edits',()=>{
 const policy=require('../src/operations/policy'),def=require('../src/operations/definitions').definitions['lead-exchange'].types.summary;
 const values=policy.valuesFor(def,{financialYear:'2026',quarter:'Q3 (Oct-Dec)',receivingOfficeIds:['1001'],relatedLeadIds:Array.from({length:150},(_,index)=>String(index+1))});
 assert.equal(values.relatedLeadIds.length,150);
});

test('raising royalty after payment cleared reopens payment status to pending',()=>{
 const r=record();
 royalty.apply(r,{action:'expectation',amount:'1000',date:today,reason:'Initial royalty'},manager);
 royalty.apply(r,{action:'accountsPayment',id:randomUUID(),amount:'1000',date:today,reference:'Statement 1',note:'Paid in full'},manager);
 assert.equal(r.paymentStatus,'Payment cleared');
 royalty.apply(r,{action:'expectation',amount:'1500',date:today,reason:'Revised royalty'},manager);
 assert.equal(r.paymentStatus,'Payments pending');
 assert.equal(r.audit.at(-1).after.paymentStatus,'Payments pending');

 const s=record();
 royalty.apply(s,{action:'royaltyShares',lgShare:'50000',lrShare:'50000',percentage:'10',date:today,reason:'Initial share'},manager);
 royalty.apply(s,{action:'accountsPayment',id:randomUUID(),amount:'10000',date:today,reference:'Statement 2',note:'Paid full share'},manager);
 assert.equal(s.paymentStatus,'Payment cleared');
 royalty.apply(s,{action:'royaltyShares',lgShare:'60000',lrShare:'60000',percentage:'10',date:today,reason:'Higher transaction'},manager);
 assert.equal(s.paymentStatus,'Payments pending');
 assert.equal(s.audit.at(-1).after.paymentStatus,'Payments pending');
});

test('royaltyBreakdown computes LG and LR royalty whole-rupee split summing to exact expectedCents',()=>{
 const r=record();
 assert.deepEqual(royalty.royaltyBreakdown(r),{lgRoyaltyCents:null,lrRoyaltyCents:null});
 royalty.apply(r,{action:'royaltyShares',lgShare:'30000',lrShare:'70000',percentage:'7.5',date:today,reason:'7.5% split check'},manager);
 assert.equal(r.expectedCents,750000);
 assert.equal(r.lgRoyaltyCents,225000);
 assert.equal(r.lrRoyaltyCents,525000);
 assert.deepEqual(royalty.royaltyBreakdown(r),{lgRoyaltyCents:225000,lrRoyaltyCents:525000});
 const odd=record();
 royalty.apply(odd,{action:'royaltyShares',lgShare:'33334',lrShare:'33334',percentage:'7.5',date:today,reason:'Whole-rupee rounding preservation'},manager);
 const split=royalty.royaltyBreakdown(odd);
 assert.equal(odd.expectedCents,Math.round((3333400+3333400)*7.5/100/100)*100);
 assert.equal(split.lgRoyaltyCents+split.lrRoyaltyCents,odd.expectedCents);
 assert.equal(split.lgRoyaltyCents%100,0);
 assert.equal(split.lrRoyaltyCents%100,0);
});
