const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const policy=require('../src/operations/policy'),{definitions}=require('../src/operations/definitions');
const lead={id:3,name:'Lead & Operations Manager',lead:true},manager={id:2,name:'GM/SM',manage:true},chairman={id:1,name:'Chairman',chairman:true},designer={id:4,name:'Designer'},coordinator={id:6,name:'Coordinator',coordinate:true,roles:['coordinator']},bde={id:7,name:'BDE',bde:true,roles:['business-development-executive']};
const reference=randomUUID(),member={id:'1001',name:'Member office'},date=policy.today();
function fields(def){return Object.fromEntries(def.fields.map(field=>[field.key,field.type==='date'?date:field.type==='year'?'2026':field.type==='employee'?'6':field.type==='integer'?'10':field.type==='select'?field.options[0]:field.type==='office'?'1001':field.type==='offices'?['1001']:field.type==='verticals'?['2','6']:field.type==='record'?reference:field.type==='records'?[reference]:field.type==='leads'?['42']:field.type==='url'?'https://example.test/record':field.type==='email'?'office@example.test':['number','money'].includes(field.type)?'2':'Recorded requirement']).map(([key,value])=>[key,key==='period'?'2026-11':key==='portalUrl'?'https://officespace.ciril.in/Bengaluru/office-spaces/HMTowers/433':key==='subscriptionEnd'?require('../src/crm/agreement-period').annualPeriod(date).endDate:value]));}
function fixture(module,type){const def=definitions[module].types[type];const creator=module==='design-work'?coordinator:module==='membership-expansion'?bde:def.managementCreate?manager:lead;const worker=module==='design-work'?designer:module==='membership-expansion'?bde:lead;const record=policy.create({module,type,title:'Operational fixture',officeId:member.id,verticalId:def.allowedVerticals?.[0]||2,dueDate:date,values:fields(def)},creator,worker,member);record.id=randomUUID();record.documents=def.categories.map((category,index)=>({id:randomUUID(),name:'fixture.pdf',category,version:index+1}));record.checklist=Object.fromEntries((def.checklist||[]).map(label=>[label,{result:'Pass',note:'Evidence reviewed'}]));record.leadReferences=[{id:'42'}];return record;}
function command(action,extra={}){return {action,eventId:randomUUID(),note:'Recorded the review and next action.',dueDate:date,...extra};}
for(const [module,definition] of Object.entries(definitions))for(const type of Object.keys(definition.types))test(`${module}/${type}: complete workflow retains reviews and history`,()=>{
 const record=fixture(module,type);const worker=module==='design-work'?designer:module==='membership-expansion'?bde:lead;let iterations=0;
 while(!policy.isClosed(record)&&iterations++<30){
  if(policy.actions(record,worker).includes('submit')){
   policy.apply(record,command('submit'),worker);
   assert.throws(()=>policy.apply(record,command('approve'),lead),{status:403});
   if(record.review==='Chairman')policy.apply(record,command('chairApprove'),chairman);else{policy.apply(record,command('approve'),record.review==='Coordinator'?coordinator:manager);if(record.review==='Chairman')policy.apply(record,command('chairApprove'),chairman);}
  }
  const next=policy.nextStages(record)[0];if(record.followup&&policy.schema(record).finalStages.includes(next)){assert.throws(()=>policy.apply(record,command('advance',{nextStage:next}),worker));policy.apply(record,command('resolveFollowup'),worker);}assert(next,`No progression from ${record.stage}`);
  policy.apply(record,command('advance',{nextStage:next}),module==='membership-expansion'&&['GM/SM discussion','Onboarding'].includes(record.stage)||record.type==='annualCycle'&&['Vendor draft','Vendor draft review'].includes(record.stage)?manager:worker);
 }
 assert(policy.isClosed(record));assert(record.completedAt);assert(record.events.length);assert.equal(policy.currentOwner(record),'Completed');
});
test('review returns, Chairman decisions, assignment, holds and document changes preserve authority',()=>{
 const record=fixture('instructions','instruction');record.stage='Submitted';
 policy.apply(record,command('submit'),lead);policy.apply(record,command('return'),manager);
 assert(record.returnReason);policy.apply(record,command('submit'),lead);policy.apply(record,command('escalate'),manager);assert.equal(policy.currentOwner(record),'Chairman');
 assert.throws(()=>policy.apply(record,command('chairApprove'),lead),{status:403});
 policy.apply(record,command('chairReturn'),chairman);assert.equal(record.review,'GM/SM');policy.apply(record,command('return'),manager);
 policy.apply(record,command('assign'),manager,{owner:designer});assert(policy.canRead(record,designer));assert(policy.canWork(record,designer));
 policy.apply(record,command('hold'),manager);assert(!policy.actions(record,designer).includes('advance'));policy.apply(record,command('resume'),manager);
 policy.apply(record,command('submit'),designer);if(record.review==='Chairman')policy.apply(record,command('chairApprove'),chairman);else{policy.apply(record,command('approve'),record.review==='Coordinator'?coordinator:manager);if(record.review==='Chairman')policy.apply(record,command('chairApprove'),chairman);}
 policy.apply(record,command('upload'),designer,{document:{id:randomUUID(),category:'Deliverable',name:'updated.pdf'}});assert(!record.approvedStages.Review);
 assert(!policy.canRead(record,{id:9}));
});
test('stage gates reject incomplete evidence, unresolved audits, invalid numbers and unknown fields',()=>{
 const record=fixture('listings','listing');record.stage='Information check';record.documents=[];
 assert.throws(()=>policy.apply(record,command('advance',{nextStage:'Ready for upload'}),lead));
 assert.throws(()=>policy.apply(record,command('advance',{nextStage:'Published'}),lead));
 const audit=fixture('member-audits','website');audit.stage='Verification pending';audit.checklist['Broken links']={result:'Needs correction',note:'Broken contact page'};
 assert.throws(()=>policy.apply(audit,command('submit'),lead));
 const def=definitions['printing-conferences'].types.order;assert.throws(()=>policy.valuesFor(def,{...fields(def),quantity:'-1'}));
 assert.equal(policy.valuesFor(def,{...fields(def),verifiedRoyalty:'9999'}).verifiedRoyalty,undefined);
});
test('communications, distribution and deduplication retain events without inventing a successful deal',()=>{
 const record=fixture('enquiries','enquiry'),body=command('communicate',{contactDate:date,channel:'Email',contact:'Member representative',outcome:'Received enquiry',nextAction:'Request client response',dueDate:date,distributionOfficeId:member.id,acknowledged:true});
 policy.apply(record,body,lead,{distributionOffice:member});assert.equal(record.stage,'New');assert.equal(record.communications.length,1);assert(record.distributions[0].acknowledged);
 assert.equal(policy.apply(record,body,lead),false);assert.equal(record.events.length,1);
 assert.throws(()=>policy.apply(record,body,{...lead,id:8}),{status:403});
 const same=fixture('enquiries','enquiry');same.values.portalReference=record.values.portalReference;assert.equal(policy.dedupeKey(record),policy.dedupeKey(same));
});
test('routed enquiries retain the previous office and require a reason',()=>{
 const record=fixture('enquiries','enquiry');policy.apply(record,command('route'),lead,{office:{id:'1002',name:'Second office'}});
 assert.equal(record.stage,'Verification pending');assert.equal(record.officeId,'1002');assert.equal(record.events[0].changes.officeId,'1001');assert(record.routingOverride);
});
test('document validation rejects disguised files and retains a stable content digest',()=>{
 const {validate}=require('../src/operations/files');const data=Buffer.from('%PDF-1.4\nfixture').toString('base64');
 assert.equal(validate({name:'proof.pdf',data}).mime,'application/pdf');assert.equal(validate({name:'proof.pdf',data}).sha256,validate({name:'copy.pdf',data}).sha256);
 assert.throws(()=>validate({name:'photo.png',data}));assert.throws(()=>validate({name:'script.exe',data}));assert.throws(()=>validate({name:'empty.pdf',data:''}));
});
test('market consolidation refuses missing member submissions and enquiry verification checks office routing',async()=>{
 const {validateProgress}=require('../src/operations/repository');const project=fixture('market-reports','project');
 const pool={execute:async()=>[[]]};await assert.rejects(()=>validateProgress(pool,project,{action:'advance'},lead));
 const enquiry=fixture('enquiries','enquiry');enquiry.stage='Verification pending';
 const listing={...fixture('listings','listing'),officeId:'another'};
 const other={execute:async()=>[[{id:listing.id,revision:0,payload:listing}]]};
 await assert.rejects(()=>validateProgress(other,enquiry,{action:'advance'},lead));enquiry.routingOverride='Office confirmed rerouting';await validateProgress(other,enquiry,{action:'advance'},lead);
});

 test('critical replacement after review returns to the review gate',()=>{
 const record=fixture('conferences','deliverable');record.stage='Review';
 policy.apply(record,command('submit'),lead);if(record.review==='Chairman')policy.apply(record,command('chairApprove'),chairman);else{policy.apply(record,command('approve'),record.review==='Coordinator'?coordinator:manager);if(record.review==='Chairman')policy.apply(record,command('chairApprove'),chairman);}
 policy.apply(record,command('advance',{nextStage:'Approved'}),lead);
 policy.apply(record,command('upload'),lead,{document:{id:randomUUID(),category:'Deliverable',name:'replacement.pdf'}});
 assert.equal(record.stage,'Review');assert(!record.approvedStages.Review);
 assert.throws(()=>policy.apply(record,command('advance',{nextStage:'Approved'}),lead));
 });
 test('reassigned employees retain existing parent links without acquiring parent access',async()=>{
 const record=fixture('conferences','deliverable'),parent=fixture('conferences','annual');parent.id=record.values.conferenceId;
 record.ownerId=designer.id;record.values={conferenceId:parent.id,deliverableType:'Presentation'};
 const pool={execute:async()=>[[{id:parent.id,revision:0,payload:parent}]]};
 const {validateLinks}=require('../src/operations/repository');
 assert(!policy.canRead(parent,designer));
 await validateLinks(pool,record,designer,structuredClone(record));
 await assert.rejects(()=>validateLinks(pool,record,designer));
 });

test('callbacks survive intermediate stages until explicitly resolved',()=>{
 const record=fixture('call-coordination','vertical');
 policy.apply(record,command('communicate',{contactDate:date,channel:'Call',contact:'Member contact',outcome:'Connected',nextAction:'Confirm available locations',dueDate:date}),lead);
 policy.apply(record,command('advance',{nextStage:'Contact attempted'}),lead);
 assert.equal(record.followup.nextAction,'Confirm available locations');
 policy.apply(record,command('resolveFollowup'),lead);assert.equal(record.followup,null);
 assert(record.events.at(-1).changes.followup);
});

test('audit observations entered at creation are retained',()=>{
 const def=definitions['member-audits'].types.stationery,label=def.checklist[0];
 const record=policy.create({module:'member-audits',type:'stationery',title:'Office audit',officeId:member.id,dueDate:date,values:fields(def),checklist:{[label]:{result:'Needs correction',note:'Outdated contact'}}},lead,lead,member);
 assert.equal(record.checklist[label].note,'Outdated contact');assert.equal(record.checklist[label].result,'Needs correction');
});
