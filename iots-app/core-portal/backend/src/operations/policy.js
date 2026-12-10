const {createHash}=require('node:crypto');
const {date,requireThat}=require('../crm/collection-policy');
const {definitions,verticals}=require('./definitions');
const same=(a,b)=>String(a)===String(b);
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function schema(record){const value=definitions[record.module]?.types[record.type];requireThat(value,'Choose a valid operational record type.',400);return record.workflowVersion!==2&&!value.workflowVersion&&value.reviewTargets?{...value,reviewTargets:undefined}:value;}
function canRead(record,user){return user.manage||user.chairman||same(record.ownerId,user.id)||same(record.createdBy,user.id)||same(record.values?.coordinatorId,user.id)&&!!record.approvedStages?.['Content review']||same(record.values?.thirdReviewerId,user.id)||same(record.values?.reviewerId,user.id)||record.readers?.some(id=>same(id,user.id))||record.contributors?.some(id=>same(id,user.id));}
function canWork(record,user){return user.manage||same(record.ownerId,user.id)||record.contributors?.some(id=>same(id,user.id))||user.lead&&same(record.createdBy,user.id);}
function isClosed(record){return schema(record).finalStages.includes(record.stage);}
function currentOwner(record){return isClosed(record)?'Completed':record.hold?'GM/SM':record.review==='GM/SM'?'GM/SM':record.review==='Chairman'?'Chairman':record.review==='Coordinator'?'Coordinator & Executive':record.module==='market-reports'&&record.type==='annualCycle'&&record.stage==='Design coordination'?'Coordinator & Executive':record.module==='membership-expansion'&&['GM/SM discussion','Onboarding'].includes(record.stage)?'GM/SM':record.ownerName;}
function cleanText(value,label,max=2000){requireThat(typeof value==='string'&&value.trim().length>=2&&value.length<=max,`Enter ${label} (2-${max} characters).`);return value.trim();}
function valuesFor(def,input){
 requireThat(input&&typeof input==='object'&&!Array.isArray(input),'Enter record details.');
 const result={};
 for(const field of def.fields){
  let value=input[field.key];
  if(value===undefined||value===null||value===''){requireThat(!field.required,`Enter ${field.label}.`);continue;}
  if(['offices','records','leads','verticals'].includes(field.type)){
   if(typeof value==='string')value=value.split(/[\s,]+/).filter(Boolean);
   requireThat(Array.isArray(value)&&value.length<=(field.maxItems||100),`Select up to ${field.maxItems||100} ${field.label}.`);
   value=[...new Set(value.map(String))];
   if(field.type==='verticals')requireThat(value.every(id=>verticals.some(item=>String(item.id)===id)),`Select CRM master verticals for ${field.label}.`);
   requireThat(value.every(id=>['verticals','offices'].includes(field.type)||field.type==='leads'?/^\d{1,32}$/.test(id):uuid(id)),`Choose valid ${field.label}.`);
   requireThat(!field.required||value.length,`Select ${field.label}.`);
  }else{
   requireThat(typeof value==='string'&&value.length<=5000,`Enter valid ${field.label}.`);value=value.trim();
   if(field.type==='date'){
    date(value);
    if(['receivedDate','requestDate','dispatchDate','deliveryDate','forwardedDate','vendorHandoffDate','meetingHeldDate','discussionDate','sharedDate','publishedDate','actualDelivery','confirmationDate','acknowledgedDate','responseDate','clientRepliedDate','uploadDate','confirmedDate','orderDate','distributionDate','deliveryDate','detailsSharedDate','requestDate','signedDate'].includes(field.key))requireThat(value<=today(),`${field.label} cannot be in the future.`);
   }
   if(field.type==='year')requireThat(/^20\d{2}$/.test(value),`Enter a year from 2000 to 2099 for ${field.label}.`);
   if(['integer','employee'].includes(field.type))requireThat(/^\d{1,9}$/.test(value)&&Number.isSafeInteger(Number(value)),`Enter a whole number for ${field.label}.`);
   if(field.type==='number')requireThat(/^\d{1,9}(\.\d{1,3})?$/.test(value),`Enter a non-negative number for ${field.label}.`);
   if(field.type==='money')requireThat(/^\d{1,9}(\.\d{1,2})?$/.test(value),`Enter a non-negative INR amount for ${field.label}.`);
   if(field.type==='select')requireThat(field.options.includes(value),`Select ${field.label}.`);
   if(field.type==='url'){let url;try{url=new URL(value);}catch{}requireThat(url&&['https:','http:'].includes(url.protocol)&&!url.username&&!url.password,`Enter a valid HTTP(S) URL for ${field.label}.`);}
   if(field.type==='email')requireThat(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),`Enter a valid email for ${field.label}.`);
   if(field.type==='office')requireThat(/^\d{1,32}$/.test(value),`Select ${field.label}.`);
   if(field.type==='record')requireThat(uuid(value),`Select ${field.label}.`);
  }
  result[field.key]=value;
 }
 if(result.subscriptionStart||result.subscriptionEnd){
  requireThat(result.subscriptionStart&&result.subscriptionEnd,'Record both annual subscription dates.');
  requireThat(require('../crm/agreement-period').annualPeriod(result.subscriptionStart).endDate===result.subscriptionEnd,'DBMS renewal dates must describe an annual term.');
 }
 if(result.deliveredQuantity&&result.damagedQuantity)requireThat(Number(result.damagedQuantity)<=Number(result.deliveredQuantity),'Damaged quantity cannot exceed delivered quantity.');
 if(def===definitions['market-reports'].types.request&&result.periodType==='Month')requireThat(/^20\d{2}-(0[1-9]|1[0-2])$/.test(result.period||''),'Use YYYY-MM for a monthly report period.');
 if(def===definitions.enquiries.types.conversation)requireThat(result.callDate<=today(),'Contact date cannot be in the future.');
 if(def===definitions.listings.types.posted){const url=new URL(result.portalUrl);requireThat(url.protocol==='https:'&&url.hostname==='officespace.ciril.in','Enter the published officespace.ciril.in listing URL.');}
 return result;
}
function nextStages(record){
 const def=schema(record);
 if(record.type==='annualCycle'&&record.coordinationVersion!==3&&record.stage==='Content review')return ['Design coordination'];
 if(def.branches?.[record.stage])return def.branches[record.stage];
 const branches={
  submission:{Received:['Verification','Clarification required'],'Clarification required':['Verification']},
  project:{Proofreading:['Finalisation','Corrections']},
  vertical:{'Contact attempted':['Follow-up','Outcome recorded']},
  client:{'Office coordination':['Follow-up','Outcome recorded']}
 };
 if(record.module==='member-audits'&&record.stage==='Findings recorded')return ['Verification pending','Corrections requested'];
 if(record.module==='conferences'&&['annual','zonal'].includes(record.type)&&record.stage==='Review')return ['Final approval','Corrections'];
 if(branches[record.type]?.[record.stage])return branches[record.type][record.stage];
 const index=def.stages.indexOf(record.stage);return index>=0&&index<def.stages.length-1?[def.stages[index+1]]:[];
}
function missing(record){
 const def=schema(record),fields=def.gates[record.stage]||[];
 const result=fields.filter(key=>key==='@Design output'&&record.module==='design-work'&&record.values.reportProjectId&&['Office final PDF','Retail final PDF','Logistic And Warehouse final PDF'].every(category=>record.documents.some(doc=>doc.category===category))?false:key==='@Final report'&&record.coordinationVersion===3?!['Office final PDF','Retail final PDF','Logistic And Warehouse final PDF'].every(category=>record.documents.some(doc=>doc.category===category)):key.startsWith('@')?!record.documents.some(doc=>doc.category===key.slice(1)):!record.values[key]||Array.isArray(record.values[key])&&!record.values[key].length).map(key=>key.startsWith('@')?`Attach ${key.slice(1)}`:def.fields.find(field=>field.key===key)?.label||key);
 if(def.checklist&&record.stage==='Verification pending'){
  for(const label of def.checklist){if(!['Pass','Not applicable'].includes(record.checklist?.[label]?.result))result.push(`Recheck: ${label}`);}
 }
 return result;
}
function actions(record,user){
 if(!canRead(record,user))return [];
 const result=[];
 if(isClosed(record)){if(user.manage)result.push('reopen');if(record.module==='lead-exchange'&&record.chairmanSharedAt&&user.chairman)result.push('boardFeedback');return result;}
 if(user.manage||user.chairman||user.coordinate&&record.module==='design-work'&&same(record.createdBy,user.id))result.push('assign');
 if(canWork(record,user)){result.push('communicate');if(record.followup)result.push('resolveFollowup');}
 if(canWork(record,user)&&record.module==='enquiries'&&record.type==='enquiry'&&!record.review)result.push('route');
 if(record.review==='GM/SM'&&user.manage)result.push('approve','return',...(schema(record).reviewTargets?[]:['escalate']));
 if(record.review==='Coordinator'&&user.coordinate&&same(record.values.reviewerId,user.id)&&!same(record.ownerId,user.id))result.push('approve','return');
 if(record.review==='Chairman'&&user.chairman)result.push('chairApprove','chairReturn');
 if(record.hold){if(user.manage)result.push('resume');return result;}
 if(canWork(record,user)&&!record.review){result.push('edit','upload');if(schema(record).exceptions.includes(record.stage))result.push('resolveException');else if(schema(record).reviews.includes(record.stage)&&!record.approvedStages?.[record.stage])result.push('submit');else if(nextStages(record).length)result.push('advance');if(schema(record).exceptions.length)result.push('exception');}
 if(record.module==='market-reports'&&record.type==='annualCycle'&&!record.review&&!record.hold){
  if((user.manage||user.coordinate&&same(record.values.coordinatorId,user.id))&&record.stage==='Design coordination')result.push('assignDesign');
  if(record.designTaskId&&(canWork(record,user)||user.coordinate&&same(record.values.coordinatorId,user.id))&&record.stage==='Design coordination')result.push('adoptDesign');
  if(canWork(record,user))result.push('quantities');
 }
 if(record.type==='annualCycle'&&record.stage==='Vendor draft review'&&!record.review&&(user.manage||same(record.ownerId,user.id)||same(record.values.thirdReviewerId,user.id)))result.push('confirmDraftReview');
 if(record.type==='annualCycle'&&['Vendor draft','Vendor draft review'].includes(record.stage)&&!user.manage)return result.filter(action=>!['advance','edit','upload'].includes(action));
 if(user.manage&&!record.review)result.push('hold');
 if(canWork(record,user)&&record.module==='lead-exchange'&&!record.review&&!record.hold){result.push('loadQuarter');if(Object.keys(record.approvedStages||{}).length)result.push('shareChairman');}
 if(record.module==='lead-exchange'&&record.chairmanSharedAt&&user.chairman)result.push('boardFeedback');
 if(canWork(record,user)&&record.module==='lead-exchange'&&!record.review&&!record.hold&&record.leadReferences?.length)result.push('generateReport');
 if(record.module==='membership-expansion'&&['GM/SM discussion','Onboarding'].includes(record.stage)&&!user.manage)return result.filter(action=>!['edit','advance','exception'].includes(action));
 return result;
}
function invalidateApprovals(record,{previous,category}={}){
 if(record.type==='annualCycle'&&record.coordinationVersion===3&&category==='Vendor draft'){
  if(schema(record).stages.indexOf(record.stage)>schema(record).stages.indexOf('Vendor draft review'))record.stage='Vendor draft review';
  delete record.approvedStages['Draft review'];delete record.approvedStages['Final PDF approval'];return;
 }
 if(category?.endsWith('final PDF'))category='Final report';
 const downstream=new Set(['forwardedDate','forwardedTo','forwardedChannel','acknowledgedDate','memberResponse','responseDate','clientRepliedDate','finalOutcome','sharedDate','sharedRecipients','distributionDate','distributionRecipients','printOrderId','printOrderIds','deliveredQuantity','damagedQuantity','qualityNotes','expectedDelivery','actualDelivery','confirmationDate','invoiceReference','deliveryDate','driveUrl','uploadDate','pictureArchiveUrl','portalReference','portalUrl','publishedDate','expiryDate','externalDues','vendorName','vendorContact','printInstructions','minimumRule','minimumCopies','vendorHandoffDate','memberOfficeId']);
 const changed=previous&&Object.keys({...previous.values,...record.values}).filter(key=>JSON.stringify(previous.values[key])!==JSON.stringify(record.values[key]));
 const sensitive=category?/Refined content|Final|Draft|Quarterly report|Source|Print proof|Approved artwork|Creative|Deliverable|Property photo|Property document/i.test(category):previous&&(previous.title!==record.title||JSON.stringify(previous.checklist)!==JSON.stringify(record.checklist)||changed.some(key=>!downstream.has(key)));
 const def=schema(record),position=def.stages.indexOf(record.stage);
 const approvals=def.reviews.filter(stage=>record.approvedStages[stage]&&def.stages.indexOf(stage)<=position&&!(record.type==='annualCycle'&&['Final report','Draft report'].includes(category)&&stage==='Content review'));
 if(!approvals.length)return;
 const contentChanged=record.type==='annualCycle'&&(category==='Refined content'||previous&&changed.some(key=>!downstream.has(key)));
 const latest=contentChanged&&record.approvedStages['Content review']?'Content review':record.type==='annualCycle'&&record.approvedStages['Final PDF approval']&&sensitive?'Final PDF approval':approvals.at(-1);
 if(sensitive||def.reviews.includes(record.stage)&&changed?.length){
  if(def.stages.indexOf(latest)<position)record.stage=latest;
  for(const stage of def.reviews)if(def.stages.indexOf(stage)>=def.stages.indexOf(latest))delete record.approvedStages[stage];
 }
}
function create(body,user,owner,office){
 const record={module:body.module,type:body.type};if(body.module==='market-reports'&&body.type==='annualCycle')record.coordinationVersion=3;const def=schema(record);
 requireThat(canCreate(record,user),'Your role cannot create this kind of operational work.',403);
 requireThat(!def.managementCreate||user.manage||user.chairman,'Only management may issue an instruction.',403);
 requireThat(owner,'Choose an active employee to own this work.');
 requireThat(!def.officeRequired||office,'Select the member office.');
 requireThat(!def.verticalRequired||verticals.some(item=>item.id===Number(body.verticalId)),'Select the CRM vertical.');
 if(body.verticalId)requireThat(verticals.some(item=>item.id===Number(body.verticalId)),'Select a valid CRM master vertical.');
 if(def.allowedVerticals)requireThat(def.allowedVerticals.includes(Number(body.verticalId)),'Quarterly lead exchange covers Land, Retail and Logistic And Warehouse.');
 Object.assign(record,{workflowVersion:2,title:cleanText(body.title,'record title',300),officeId:office?String(office.id):null,officeName:office?.name||'General',verticalId:body.verticalId?Number(body.verticalId):null,ownerId:owner.id,ownerName:owner.name,createdBy:user.id,createdName:user.name,createdAt:new Date().toISOString(),dueDate:date(body.dueDate),stage:def.stages[0],values:valuesFor(def,body.values||{}),checklist:{},documents:[],communications:[],distributions:[],events:[],approvedStages:{},review:null,hold:false,contributors:[]});
 if(record.module==='market-reports'&&record.type==='request'&&body.initialStage!=='Received')requireThat(record.values.requestDate,'Record when CIRIL requested the report.');
 if(record.module==='market-reports'&&record.type==='request'&&body.initialStage==='Received'){requireThat(record.values.receivedDate,'Record when CIRIL received the report.');record.stage='Received';}
 if(record.type==='annualCycle'&&record.values.minimumRule!=='Policy not confirmed')requireThat(Number(record.values.minimumCopies)>0,'Set the minimum copies for this rule.');
 if(record.type==='meeting'&&record.values.meetingType==='One-to-one')requireThat(office,'Select the member office for a one-to-one meeting.');
 if(record.type==='meeting'&&record.values.scheduleRule&&record.values.scheduleRule!=='Custom date')requireThat(require('./meeting-schedule').matches(record.values.meetingDate,record.values.scheduleRule),'Meeting date does not match the selected monthly pattern.');
 if(record.module==='enquiries'&&record.type==='conversation')requireThat(record.values.clientType!=='Member office'||office,'Select the member office for a member enquiry.');
 if(def.checklist&&body.checklist){
  for(const label of def.checklist){const item=body.checklist[label];if(item){requireThat(['Pass','Needs correction','Not applicable','Not checked'].includes(item.result)&&typeof item.note==='string'&&item.note.length<=2000,'Enter a valid audit checklist response.');record.checklist[label]={result:item.result,note:item.note.trim()};}}
 }
 return record;
}
function canCreate(record,user){
 const def=schema(record);
 if(user.manage)return true;
 if(def.managementCreate&&!user.chairman)return false;
 if(def.createRoles)return def.createRoles.some(role=>user.roles?.includes(role)||role==='business-development-executive'&&user.bde||['coordinator','executive'].includes(role)&&user.coordinate);
 return !!(user.lead||user.chairman&&def.managementCreate);
}
function dedupeKey(record){
 let values;
 if(record.module==='market-reports'&&record.type==='annualCycle')values=[record.values.reportYear];
 if(record.module==='market-reports'&&record.type==='annualInput')values=[record.values.reportProjectId,record.officeId];
 if(record.module==='market-reports'&&record.type==='request')values=[record.officeId,record.values.periodType,record.values.period.toLowerCase()];
 if(record.module==='market-reports'&&record.type==='submission')values=[record.values.reportProjectId,record.officeId,record.verticalId];
 if(record.module==='lead-exchange')values=[record.values.financialYear,record.values.quarter,record.officeId,record.verticalId];
 if(record.module==='enquiries'&&record.type==='enquiry')values=[record.values.portalReference.toLowerCase()];
 return values?createHash('sha256').update(JSON.stringify([record.module,...values])).digest('hex'):null;
}
const eventLabels={create:'Work recorded',edit:'Details updated',communicate:'Communication recorded',resolveFollowup:'Follow-up completed',advance:'Stage completed',submit:'Sent to GM/SM',approve:'GM/SM approval recorded',return:'Returned for correction',escalate:'Sent to Chairman',chairApprove:'Chairman approved decision',chairReturn:'Chairman returned decision',assign:'Work assigned',upload:'Document added'};
function event(record,body,user,previous){
 record.events.push({id:body.eventId,action:body.action,title:body.eventTitle||`${definitions[record.module].title}: ${eventLabels[body.action]||body.action}`,actor:user.id,name:user.name,at:new Date().toISOString(),note:cleanText(body.note,'update / decision notes')+(body.action==='communicate'?` / ${body.contactDate}: ${body.channel}, ${body.contact}, ${body.outcome}`:''),stage:record.stage,review:record.review,ownerId:record.ownerId,ownerName:record.ownerName,dueDate:record.dueDate,...(['create','edit','communicate'].includes(body.action)?{recordDetails:{office:record.officeName,values:Object.fromEntries(schema(record).fields.filter(field=>record.values[field.key]).map(field=>[field.label,structuredClone(record.values[field.key])]))}}:{}),...(previous?{changes:previous}:{} )});
}
function apply(record,body,user,context={}){
 requireThat(uuid(body.eventId),'Invalid update identifier.',400);
 const repeated=record.events.find(item=>item.id===body.eventId);
 if(repeated){requireThat(same(repeated.actor,user.id),'This update belongs to another employee.',403);return false;}
 requireThat(actions(record,user).includes(body.action),'This action is not available to your role at this stage.',403);
 cleanText(body.note,'update / decision notes');
 let previous;
 switch(body.action){
  case 'edit':{
   previous={values:record.values,checklist:record.checklist,title:record.title,dueDate:record.dueDate};
   record.title=cleanText(body.title,'record title',300);record.dueDate=date(body.dueDate);record.values=valuesFor(schema(record),body.values||{});
   if(schema(record).checklist){
    requireThat(body.checklist&&typeof body.checklist==='object','Complete the audit checklist.');const next={};
    for(const label of schema(record).checklist){const item=body.checklist[label];if(item){requireThat(['Pass','Needs correction','Not applicable','Not checked'].includes(item.result)&&typeof item.note==='string'&&item.note.length<=2000,`Enter a valid checklist response for ${label}.`);next[label]={result:item.result,note:item.note.trim()};}}
    record.checklist=next;
   }
   if(record.type==='meeting'&&record.values.scheduleRule&&record.values.scheduleRule!=='Custom date')requireThat(require('./meeting-schedule').matches(record.values.meetingDate,record.values.scheduleRule),'Meeting date does not match the selected monthly pattern.');
   invalidateApprovals(record,{previous});break;
  }
  case 'generateReport':case 'upload':requireThat(context.document,'Attach a document.');record.documents.push({...context.document,version:record.documents.length+1,at:new Date().toISOString(),by:user.name});invalidateApprovals(record,{category:context.document.category});break;
  case 'communicate':{
   requireThat(['Call','Email','WhatsApp','Meeting','Portal','Drive','Other'].includes(body.channel),'Choose a communication channel.');
   const item={id:body.eventId,at:new Date().toISOString(),date:date(body.contactDate),channel:body.channel,contact:cleanText(body.contact,'recipient / contact',300),outcome:cleanText(body.outcome,'outcome',500),note:body.note.trim(),actor:user.id,name:user.name};
   requireThat(item.date<=today(),'Communication date cannot be in the future.');
   if(record.module==='market-reports'&&['request','annualInput'].includes(record.type))requireThat(!body.distributionOfficeId&&!body.acknowledged,'Market reports track requests to and reports received by CIRIL, not distribution.');
   if(body.nextAction){item.nextAction=cleanText(body.nextAction,'next action',500);item.dueDate=date(body.dueDate);requireThat(item.dueDate>=item.date,'Follow-up date must be on or after contact.');record.followup={nextAction:item.nextAction,dueDate:item.dueDate};record.dueDate=item.dueDate;}
   record.communications.push(item);
   if(record.module==='call-coordination'&&['vertical','client'].includes(record.type)){
    const outcomeField=schema(record).fields.find(field=>field.key==='outcome');
    if(outcomeField.options.includes(body.outcome))record.values.outcome=body.outcome;
    record.values.contactPerson=item.contact;record.values.callDate=item.date;
    if(record.type==='vertical')record.values.informationReceived=item.note;
    record.values.actionItems=item.nextAction||item.outcome;
   }
   if(record.module==='enquiries'&&record.type==='conversation'){record.values.callDate=item.date;record.values.channel=item.channel;record.values.outcome=item.outcome;}
   if(record.module==='dbms-subscriptions'&&record.stage==='Not discussed'){record.values.contactPerson=item.contact;record.values.discussionDate=item.date;}
   if(record.module==='enquiries'&&body.acknowledged===true&&(!body.distributionOfficeId||same(body.distributionOfficeId,record.officeId)))record.values.acknowledgedDate=item.date;
   if(body.distributionOfficeId){requireThat(context.distributionOffice,'Select an authorised recipient office.');record.distributions.push({...item,officeId:String(context.distributionOffice.id),officeName:context.distributionOffice.name,acknowledged:body.acknowledged===true});}
   break;
  }
  case 'resolveFollowup':previous={followup:record.followup};record.followup=null;break;
  case 'submit':requireThat(!missing(record).length,'Complete before review: '+missing(record).join(', '));record.review=schema(record).reviewTargets?.[record.stage]||'GM/SM';break;
  case 'approve':if(schema(record).reviewTargets){requireThat(!same(record.ownerId,user.id),'The assigned employee cannot approve their own work.',403);record.approvedStages[record.stage]={at:new Date().toISOString(),actor:user.id,documentIds:record.documents.map(doc=>doc.id)};record.review=null;if(record.module==='membership-expansion'&&record.stage==='Interested')record.stage='GM/SM discussion';break;}record.managerApproval={stage:record.stage,at:new Date().toISOString(),actor:user.id,documentIds:record.documents.map(doc=>doc.id)};record.review='Chairman';break;
  case 'return':record.review=null;record.returnReason=body.note.trim();record.dueDate=date(body.dueDate);record.approvedStages={};break;
  case 'escalate':record.review='Chairman';record.escalatedBy=user.id;break;
  case 'chairApprove':case 'chairReturn':requireThat(!same(record.ownerId,user.id),'The assigned employee cannot decide their own work.',403);record.review=body.action==='chairApprove'?null:schema(record).reviewTargets?null:'GM/SM';if(body.action==='chairReturn')record.returnReason=body.note.trim();record.chairmanDecision={decision:body.action==='chairApprove'?'Approved':'Returned',note:body.note.trim(),at:new Date().toISOString(),by:user.name};if(body.action==='chairApprove')record.approvedStages[record.stage]={at:new Date().toISOString(),actor:user.id,documentIds:record.documents.map(doc=>doc.id)};break;
  case 'loadQuarter':record.values.relatedLeadIds=context.quarterLeads.map(item=>String(item.id));record.leadReferences=context.quarterLeads;record.sourceScope=context.sourceScope;break;
  case 'quantities':record.quantities=require('./report-quantities').validate(body.rows,record.values.expectedOfficeIds||[]);break;
  case 'shareChairman':record.chairmanSharedAt=new Date().toISOString();break;
  case 'boardFeedback':record.values.boardFeedback=body.note.trim();break;
  case 'confirmDraftReview':{const draft=[...record.documents].reverse().find(doc=>doc.category==='Vendor draft');requireThat(draft,'Attach the current vendor draft.');record.draftReviews||=[];requireThat(!record.draftReviews.some(item=>same(item.actor,user.id)&&item.documentId===draft.id),'You already reviewed this draft.',409);record.draftReviews.push({actor:user.id,name:user.name,manager:!!user.manage,documentId:draft.id,note:body.note.trim(),at:new Date().toISOString()});break;}
  case 'assignDesign':record.designTaskId=context.designTaskId;break;
  case 'adoptDesign':requireThat(context.document||context.documents,'The approved design PDF is unavailable.');for(const doc of context.documents||[{...context.document,category:'Final report'}])record.documents.push({...doc,version:record.documents.length+1,at:new Date().toISOString(),by:user.name});invalidateApprovals(record,{category:'Final report'});break;
  case 'advance':{
   if(record.type==='annualInput'&&body.nextStage==='Requested'){const requested=date(body.requestDate||record.values.requestDate);requireThat(requested<=today(),'Request date cannot be in the future.');record.values.requestDate=requested;}
   if(record.module==='market-reports'&&record.type==='request'&&body.nextStage==='Received'){const received=date(body.receivedDate||record.values.receivedDate);requireThat(received<=today(),'Received date cannot be in the future.');record.values.receivedDate=received;}
   requireThat(nextStages(record).includes(body.nextStage),'Choose the next permitted stage.');
   requireThat(!missing(record).length,'Complete before progressing: '+missing(record).join(', '));
   if(record.workflowVersion===2&&schema(record).finalStages.includes(body.nextStage))requireThat(!record.followup,'Complete the open follow-up before closing this record.');
   record.stage=body.nextStage;delete record.returnReason;
   if(record.module==='dbms-subscriptions'&&['Confirmed','Active'].includes(record.stage)&&record.values.subscriptionEnd){const next=new Date(record.values.subscriptionEnd+'T00:00:00Z');next.setUTCDate(next.getUTCDate()+1);record.dueDate=next.toISOString().slice(0,10);record.followup={nextAction:'Coordinate annual DBMS renewal',dueDate:record.dueDate};}
   if(isClosed(record)){record.followup=null;record.completedAt=new Date().toISOString();const finalDocument=[...record.documents].reverse().find(doc=>/Final|Deliverable|report/i.test(doc.category));if(finalDocument)record.finalDocumentId=finalDocument.id;}
   break;
  }
  case 'assign':requireThat(context.owner,'Choose an active employee.');previous={ownerId:record.ownerId,ownerName:record.ownerName};record.ownerId=context.owner.id;record.ownerName=context.owner.name;record.dueDate=date(body.dueDate);break;
  case 'route':requireThat(context.office,'Choose the receiving office.');previous={officeId:record.officeId,officeName:record.officeName};record.officeId=String(context.office.id);record.officeName=context.office.name;record.routingOverride=body.note.trim();record.stage='Verification pending';record.approvedStages={};break;
  case 'exception':requireThat(schema(record).exceptions.includes(body.exception),'Choose a valid exception.');record.previousStage=record.stage;record.stage=body.exception;record.returnReason=body.note.trim();break;
  case 'resolveException':record.stage=record.previousStage||schema(record).stages[0];record.approvedStages={};delete record.returnReason;break;
  case 'hold':record.hold=true;break;
  case 'resume':record.hold=false;break;
  case 'reopen':record.stage=schema(record).stages[0];record.review=null;record.hold=false;record.approvedStages={};record.dueDate=date(body.dueDate);delete record.completedAt;break;
  default:requireThat(false,'Unknown operational action.',400);
 }
 event(record,body,user,previous);return true;
}
function present(record,user){return {...record,currentOwner:currentOwner(record),closed:isClosed(record),actions:actions(record,user),reviewTarget:schema(record).reviewTargets?.[record.stage]||null,nextStages:nextStages(record),missing:missing(record)};}
module.exports={uuid,today,schema,actions,canRead,canWork,isClosed,currentOwner,valuesFor,create,dedupeKey,event,apply,present,missing,nextStages,canCreate};
