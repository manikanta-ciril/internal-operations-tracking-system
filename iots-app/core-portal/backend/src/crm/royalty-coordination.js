const {randomUUID}=require('node:crypto');
const {requireThat,cents,date,apply:applyCollection}=require('./collection-policy');
const statuses=['Payment cleared','Payments pending','Awaiting payment from LG','Awaiting royalty from LR'];
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function notes(value){requireThat(typeof value==='string'&&value.trim().length>=3&&value.length<=2000,'Enter verification notes (3-2000 characters).');return value.trim();}
function royaltyBreakdown(record){
 const expected=record?.expectedCents,lg=record?.lgShareCents,lr=record?.lrShareCents,rate=Number(record?.royaltyPercent);
 if(expected===null||expected===undefined||lg===null||lg===undefined||lr===null||lr===undefined||!Number.isFinite(rate)){
  return {lgRoyaltyCents:null,lrRoyaltyCents:null};
 }
 const computedExpected=Math.round((lg+lr)*rate/100/100)*100;
 const lgRoyaltyCents=computedExpected===expected
  ?Math.round(lg*rate/100/100)*100
  :(lg+lr>0?Math.round(expected*(lg/(lg+lr))/100)*100:0);
 return {lgRoyaltyCents,lrRoyaltyCents:expected-lgRoyaltyCents};
}
function reopenIfShort(record){
 const paid=(record.receipts||[]).filter(item=>item.status==='Approved').reduce((sum,item)=>sum+item.amountCents,0);
 if(record.expectedCents!==null&&record.expectedCents>paid&&record.paymentStatus==='Payment cleared')record.paymentStatus='Payments pending';
}
function apply(record,command,actor){
 requireThat(actor.manage,'GM/SM records accounts-verified payments. Lead Managers record communication in lead follow-ups; Chairman has viewing access.',403);
 if(command.action==='expectation'){
  const beforeStatus=record.paymentStatus;
  const changed=applyCollection(record,command,actor);
  reopenIfShort(record);
  Object.assign(record,royaltyBreakdown(record));
  if(record.audit.at(-1)){
   record.audit.at(-1).before.paymentStatus=beforeStatus;
   record.audit.at(-1).after.paymentStatus=record.paymentStatus;
  }
  return changed;
 }
 if(command.action==='royaltyShares'){
  const beforeStatus=record.paymentStatus;
  const lg=cents(command.lgShare),lr=cents(command.lrShare),percentage=Number(command.percentage);
  requireThat(Number.isFinite(percentage)&&percentage>=7.5&&percentage<=100,'Royalty percentage must be between 7.5 and 100.');
  const expected=Math.round((lg+lr)*percentage/100/100)*100;
  applyCollection(record,{...command,action:'expectation',amount:(expected/100).toFixed(2)},actor);
  record.lgShareCents=lg;record.lrShareCents=lr;record.memberRevenueCents=lg+lr;
  Object.assign(record,royaltyBreakdown(record));
  reopenIfShort(record);
  if(record.audit.at(-1)){
   record.audit.at(-1).before.paymentStatus=beforeStatus;
   Object.assign(record.audit.at(-1).after,{lgShareCents:lg,lrShareCents:lr,memberRevenueCents:lg+lr,lgRoyaltyCents:record.lgRoyaltyCents,lrRoyaltyCents:record.lrRoyaltyCents,paymentStatus:record.paymentStatus});
  }
  return true;
 }
 requireThat(['accountsPayment','paymentStatus'].includes(command.action),'Use accounts verification or payment status; Chairman receipt approval is no longer required.',400);
 const note=notes(command.note),before={paymentStatus:record.paymentStatus,invoiceId:record.invoiceId};
 if(command.action==='paymentStatus'){
  requireThat(statuses.includes(command.paymentStatus),'Choose a payment status.');
  requireThat(typeof command.invoiceId==='string'&&command.invoiceId.trim().length<=100,'Enter an invoice ID up to 100 characters.');
  const due=record.expectedCents===null?null:record.expectedCents-record.receipts.filter(item=>item.status==='Approved').reduce((sum,item)=>sum+item.amountCents,0);
  requireThat(command.paymentStatus!=='Payment cleared'||due!==null&&due<=0,'Record accounts-verified payments before marking payment cleared.');
  record.paymentStatus=command.paymentStatus;record.invoiceId=command.invoiceId.trim();
 }else{
  requireThat(typeof command.id==='string'&&/^[0-9a-f-]{36}$/i.test(command.id),'Invalid payment identifier.');
  const existing=record.receipts.find(item=>item.id===command.id);
  if(existing)before.receipt=structuredClone(existing);
  requireThat(!existing||existing.status!=='Approved','Payment already recorded.',409);
  const amount=cents(command.amount),received=date(command.date);
  requireThat(amount>0&&received<=today(),'Enter a positive payment and a received date no later than today.');
  const paid=record.receipts.filter(item=>item.status==='Approved').reduce((sum,item)=>sum+item.amountCents,0);
  requireThat(record.expectedCents!==null&&paid+amount<=record.expectedCents,'Verified payments cannot exceed expected royalty.');
  requireThat(typeof command.reference==='string'&&command.reference.trim().length>=3&&command.reference.length<=2000,'Record the Kolkata accounts statement or payment reference.');
  const payment={id:command.id,amountCents:amount,date:received,reference:command.reference.trim(),note,status:'Approved',verificationSource:'Kolkata accounts statement',submittedBy:actor.id,submittedName:actor.name,submittedRole:'manager',reviewedBy:actor.id,reviewedName:actor.name,reviewedAt:new Date().toISOString(),at:new Date().toISOString()};
  if(existing)Object.assign(existing,payment);else record.receipts.push(payment);
  record.paymentStatus=paid+amount===record.expectedCents?'Payment cleared':'Payments pending';
 }
 record.audit.push({id:randomUUID(),action:command.action,actor:actor.id,name:actor.name,at:new Date().toISOString(),reason:note,collection:command.action==='accountsPayment'?{amountCents:record.receipts.find(item=>item.id===command.id).amountCents,status:'Approved'}:null,receiptId:command.id||null,before,after:{paymentStatus:record.paymentStatus,invoiceId:record.invoiceId}});
 return true;
}
module.exports={apply,statuses,royaltyBreakdown};
