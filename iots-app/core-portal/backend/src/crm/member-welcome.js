const {randomUUID}=require('node:crypto');
const {requireThat,date}=require('./collection-policy');
const {accessActor}=require('./access');
const {parse}=require('./membership-followups');
const {serialize}=require('./office-directory');
const {requirePaidMembership}=require('./membership-payment-gate');
const operations=require('../operations/policy');
const base='/api/auth/crm/member-welcome';
const same=(a,b)=>String(a)===String(b);
const businessDate=operations.today;
const clean=(value,max=2000)=>typeof value==='string'?value.trim().slice(0,max):'';
const inductionStatuses=['Pending','Scheduled','Completed'];
const inductionPlatforms=['','Zoom','Google Meet','Phone','In-Person','Other'];
function httpUrl(value){
 const trimmed=clean(value,500);
 if(!trimmed)return '';
 let parsed;
 try{parsed=new URL(trimmed);}catch{}
 requireThat(parsed&&['https:','http:'].includes(parsed.protocol)&&!parsed.username&&!parsed.password,'Enter a valid HTTP(S) meeting URL.');
 return trimmed;
}
function past(value){
 if(!value)return '';
 requireThat(date(value)<=businessDate(),'Completion dates cannot be in the future.');
 return value;
}
function progress(record,agreement,orders){
 const fields=record.checklist||{};
 return [
  !!fields.explainedDate,
  !!(fields.formattedName&&fields.formattedDate),
  !!(fields.groupName&&fields.whatsappDate),
  ['Signed copy under review','Fully signed','Archived'].includes(agreement?.status),
  fields.stationeryMode==='stock'?!!(fields.stockDate&&fields.stockItems):
   fields.stationeryMode==='waived'?!!record.waiver:
   orders.length>0&&orders.every(order=>order.stage==='Closed'&&order.values?.actualDelivery)
 ];
}
async function sources(db,officeId,cycle,user){
 const [agreements]=await db.execute("SELECT id,payload FROM membership_agreements WHERE JSON_UNQUOTE(JSON_EXTRACT(payload,'$.officeId'))=?",[officeId]);
 const [operationsRows]=await db.execute("SELECT id,payload FROM operations_records WHERE JSON_UNQUOTE(JSON_EXTRACT(payload,'$.module'))='printing-conferences'");
 const vendors=new Map();
 const orders=[];
 for(const row of operationsRows){
  const value=parse(row.payload);
  if(value.type==='vendor'){vendors.set(String(row.id),value.values?.vendorName||value.title||'');continue;}
  if(value.type!=='order'||!operations.canRead(value,user))continue;
  if(value.officeId&&!same(value.officeId,officeId))continue;
  orders.push({id:row.id,title:value.title,stage:value.stage,officeId:value.officeId||'',officeMatch:same(value.officeId,officeId),vendorId:value.values?.vendorId||'',values:{materialType:value.values?.materialType||'',quantity:value.values?.quantity??null,deliveredQuantity:value.values?.deliveredQuantity??null,damagedQuantity:value.values?.damagedQuantity??null,expectedDelivery:value.values?.expectedDelivery||'',actualDelivery:value.values?.actualDelivery||''}});
 }
 orders.sort((a,b)=>Number(b.officeMatch)-Number(a.officeMatch)||a.title.localeCompare(b.title));
 for(const order of orders)order.values.vendorName=vendors.get(String(order.vendorId))||'';
 return {
  agreements:agreements.flatMap(row=>{
   const value=parse(row.payload);
   if(value.agreementType==='Renewal'||(value.paymentCycleId||officeId+'-'+value.startDate?.slice(0,4))!==cycle)return [];
   return [{id:row.id,reference:value.reference,status:value.status,signatureDates:{member:value.signatures?.member?.date,chairman:value.signatures?.chairman?.date},assignedTo:value.assignedTo,assignedName:value.assignedName||''}];
  }),
  orders
 };
}
function stationeryLabel(record,steps,orders){
 const mode=record.checklist?.stationeryMode;
 if(mode==='stock')return steps[4]?'Issued from stock':'Stock issue pending';
 if(mode==='waived')return record.waiver?'Waived':'Waiver pending';
 return orders.length?orders.map(order=>order.stage).join(', '):'';
}
function details(record,linked,user){
 const agreement=linked.agreements.find(item=>item.id===record.agreementId);
 const linkedOrders=(record.checklist?.printOrderIds||[]).map(id=>linked.orders.find(item=>item.id===id)||{id,stage:'Unavailable'});
 const induction={inductionStatus:'Pending',inductionDate:'',virtualPlatform:'',meetingLink:'',memberTeamPresent:'',sopPackShared:false,inductionNotes:'',...(record.induction||{})};
 return {...record,induction,agreement:agreement&&{...agreement,canOpen:user.manage||user.chairman||same(agreement.assignedTo,user.id)},orders:linkedOrders,steps:progress(record,agreement,linkedOrders),choices:user.manage||user.lead?{agreements:linked.agreements.map(({id,reference,assignedTo,assignedName})=>({id,reference,assignedTo,assignedName})),orders:linked.orders}:undefined};
}
function transition(record,body,user,linked){
 const manage=user.manage,assigned=user.lead&&same(record.assignedTo,user.id);
 const message=clean(body.note);
 if(body.action==='update'){
  requireThat(assigned&&['Assigned','In coordination','Returned'].includes(record.stage),'Only the assigned Lead Manager can update an open checklist.',403);
  const input=body.checklist||{};
  requireThat(['','order','stock','waived'].includes(input.stationeryMode),'Choose a stationery option.');
  const ids=Array.isArray(input.printOrderIds)?[...new Set(input.printOrderIds)]:[];
  requireThat(ids.every(id=>linked.orders.some(order=>order.id===id)),'Choose print orders from this office or untagged print orders.');
  requireThat(input.stationeryMode!=='waived'||!record.waiver||record.checklist.stationeryMode==='waived','Ask GM/SM to confirm the waiver again.');
  if(input.stationeryMode!=='waived')delete record.waiver;
  if(body.agreementId){
   requireThat(linked.agreements.some(item=>item.id===body.agreementId),'Choose an agreement for the original membership cycle.');
   requireThat(!record.agreementId||record.agreementId===body.agreementId,'Ask GM/SM to change the linked agreement.');
   record.agreementId=body.agreementId;
  }
  record.checklist={explainedDate:past(input.explainedDate),explainedTo:clean(input.explainedTo,300),explanationNotes:clean(input.explanationNotes,2000),formattedName:clean(input.formattedName,500),formattedDate:past(input.formattedDate),
   groupName:clean(input.groupName,300),whatsappDate:past(input.whatsappDate),addedMemberPhone:clean(input.addedMemberPhone,300),whatsappNotes:clean(input.whatsappNotes,2000),stationeryMode:input.stationeryMode,
   printOrderIds:input.stationeryMode==='order'?ids:[],stockDate:input.stationeryMode==='stock'?past(input.stockDate):'',stockItems:input.stationeryMode==='stock'?clean(input.stockItems):''};
  record.stage='In coordination';
 }else if(body.action==='submit'){
  requireThat(assigned&&['Assigned','In coordination','Returned'].includes(record.stage),'Only the assigned Lead Manager can send this checklist for review.',403);
  requireThat(details(record,linked,user).steps.every(Boolean),'Complete the checklist before sending it for review.');
  record.stage='Ready for review';
 }else if(body.action==='complete'){
  requireThat(manage&&record.stage==='Ready for review','GM/SM can close a checklist that is ready for review.',403);
  const current=details(record,linked,user);
  requireThat(current.steps.every(Boolean)&&['Fully signed','Archived'].includes(current.agreement?.status),'Finish the checklist and approve the linked agreement before closing.');
  record.stage='Completed';
 }else if(body.action==='changes'){
  requireThat(manage&&record.stage==='Ready for review','GM/SM can return a checklist that is ready for review.',403);
  requireThat(message,'Enter the correction needed.');
  record.dueDate=date(body.dueDate);
  record.stage='Returned';
 }else if(body.action==='waive'||body.action==='link'){
  requireThat(manage&&record.stage!=='Completed','Only GM/SM can make this change on an open welcome.',403);
  if(body.action==='waive'){
   requireThat(message,'Enter the reason for waiving stationery.');
   record.waiver=message;
   record.checklist={...record.checklist,stationeryMode:'waived',printOrderIds:[]};
  }else{
   requireThat(linked.agreements.some(item=>item.id===body.agreementId),'Choose an agreement for the original membership cycle.');
   record.agreementId=body.agreementId;
  }
 }else if(body.action==='note'){
  requireThat(assigned&&!['Completed','Ready for review'].includes(record.stage),'Only the assigned Lead Manager can log contact on an open checklist.',403);
  requireThat(message&&['Call','WhatsApp','Email'].includes(body.channel),'Choose a channel and record the outcome.');
 }else if(body.action==='induction'){
  requireThat(manage,'Only GM/SM can update the virtual team SOP induction.',403);
  const status=clean(body.inductionStatus,40)||'Pending';
  requireThat(inductionStatuses.includes(status),'Choose a valid induction status.');
  const virtualPlatform=clean(body.virtualPlatform,80);
  requireThat(inductionPlatforms.includes(virtualPlatform),'Choose a valid virtual platform.');
  const rawDate=clean(body.inductionDate,32);
  const inductionDate=status==='Completed'?past(rawDate):rawDate?date(rawDate):'';
  const meetingLink=httpUrl(body.meetingLink);
  const memberTeamPresent=clean(body.memberTeamPresent,500);
  const sopPackShared=body.sopPackShared===true||body.sopPackShared==='true'||body.sopPackShared==='on';
  const inductionNotes=clean(body.inductionNotes,2000);
  if(status==='Scheduled')requireThat(inductionDate&&virtualPlatform,'Enter the scheduled date and platform for the SOP induction.');
  if(status==='Completed')requireThat(inductionDate&&virtualPlatform&&memberTeamPresent&&sopPackShared,'Record the completed date, platform, attending member team and confirm the SOP pack was shared.');
  record.induction={inductionStatus:status,inductionDate,virtualPlatform,meetingLink,memberTeamPresent,sopPackShared,inductionNotes,updatedAt:new Date().toISOString(),updatedBy:user.name};
 }else requireThat(false,'Choose a welcome action.',400);
}
async function syncDirectoryName(db,office,formattedName,user){
 const cleanName=clean(formattedName,500);
 if(!cleanName||cleanName===office.name)return;
 const contacts=parse(office.contacts)||{};
 const before=serialize(office);
 const nextContacts={...contacts,directoryEdits:[...(contacts.directoryEdits||[]),{by:user.id,at:new Date().toISOString(),before,after:{name:cleanName}}].slice(-100)};
 await db.execute('UPDATE member_offices SET name=?,contacts=? WHERE id=?',[cleanName,JSON.stringify(nextContacts),office.id]);
}
async function syncAgreementAssignment(db,agreementId,record,user){
 if(!agreementId)return;
 const [[row]]=await db.execute('SELECT id,payload FROM membership_agreements WHERE id=? FOR UPDATE',[agreementId]);
 if(!row)return;
 const payload=parse(row.payload);
 if(same(payload.assignedTo,record.assignedTo))return;
 const updated={...payload,assignedTo:record.assignedTo,assignedName:record.assignedName,history:[...(payload.history||[]),{id:randomUUID(),action:'assign',title:'Membership agreement assigned',actor:user.id,name:user.name,at:new Date().toISOString(),note:`Synced with Member Welcome handover to ${record.assignedName}.`,status:payload.status,assignedTo:record.assignedTo,dueDate:payload.dueDate||record.dueDate}]};
 await db.execute('UPDATE membership_agreements SET payload=?,revision=revision+1 WHERE id=?',[JSON.stringify(updated),agreementId]);
}
async function summaries(db){
 const [welcomes]=await db.execute('SELECT office_id,payload FROM crm_member_welcome');
 if(!welcomes.length)return new Map();
 const [agreementRows]=await db.execute('SELECT id,payload FROM membership_agreements');
 const [orderRows]=await db.execute("SELECT id,payload FROM operations_records WHERE JSON_UNQUOTE(JSON_EXTRACT(payload,'$.module'))='printing-conferences' AND JSON_UNQUOTE(JSON_EXTRACT(payload,'$.type'))='order'");
 const agreements=new Map(agreementRows.map(row=>[row.id,parse(row.payload)]));
 const orders=new Map(orderRows.map(row=>[row.id,parse(row.payload)]));
 return new Map(welcomes.map(row=>{
  const item=parse(row.payload),checks=item.checklist||{};
  const agreement=item.agreementId?agreements.get(item.agreementId):null;
  const linkedOrders=(checks.printOrderIds||[]).map(id=>orders.get(id)).filter(Boolean);
  const steps=progress(item,agreement,linkedOrders);
  return [row.office_id,{stage:item.stage,stationeryStatus:stationeryLabel(item,steps,linkedOrders)||'Stationery pending',whatsappDate:checks.whatsappDate||'',formattedName:checks.formattedName||'',doneCount:steps.filter(Boolean).length,inductionStatus:item.induction?.inductionStatus||'Pending',inductionDate:item.induction?.inductionDate||''}];
 }));
}
function register(router,{pool}){
 function endpoint(method,path,handler){
  router[method](base+path,async(req,res)=>{
   try{await handler(req,res,await accessActor(pool,req));}
   catch(error){res.status(error.status||503).json({message:error.status?error.message:'Member welcome could not be loaded or saved. Retry shortly.'});}
  });
 }
 endpoint('get','',async(req,res,user)=>{
  const [rows]=await pool.execute('SELECT w.revision,w.payload,o.id,o.name,o.zone,o.location,o.contacts,o.active FROM crm_member_welcome w JOIN member_offices o ON o.id=w.office_id'+(user.manage||user.chairman?'':' WHERE JSON_UNQUOTE(JSON_EXTRACT(w.payload,\'$.assignedTo\'))=?')+' ORDER BY o.name',user.manage||user.chairman?[]:[String(user.id)]);
  const selected=typeof req.query.officeId==='string'?req.query.officeId:null;
  const records=await Promise.all(rows.map(async row=>{
   const record=parse(row.payload);
   const linked=await sources(pool,row.id,record.paymentCycleId,{...user,lead:true});
   const office=serialize(row);
   const result=details(record,linked,user);
   if(user.chairman&&!user.manage)return {office:{id:office.id,name:office.name,zone:office.zone,location:office.location},stage:record.stage,steps:result.steps,inductionStatus:record.induction?.inductionStatus||'Pending'};
   return selected===row.id?{...result,office,revision:row.revision}:{office:{id:office.id,name:office.name,zone:office.zone,location:office.location},stage:record.stage,steps:result.steps,stationeryStatus:stationeryLabel(record,result.steps,result.orders),dueDate:record.dueDate,assignedName:record.assignedName,formattedName:record.checklist?.formattedName,contactNames:office.contactNames,whatsappDate:record.checklist?.whatsappDate,inductionStatus:record.induction?.inductionStatus||'Pending',inductionDate:record.induction?.inductionDate||'',sopPackShared:Boolean(record.induction?.sopPackShared)};
  }));
  const [employees]=user.manage?await pool.execute("SELECT e.id,e.name FROM employees e JOIN employee_roles r ON r.employee_id=e.id WHERE r.role_code='lead-manager' ORDER BY e.name"):[[]];
  res.set('Cache-Control','no-store').json({records,employees,permissions:user});
 });
 endpoint('post','/:id',async(req,res,user)=>{
  const officeId=req.params.id,body=req.body||{};
  requireThat(/^[a-zA-Z0-9_-]{1,32}$/.test(officeId)&&operations.uuid(body.eventId),'Invalid welcome update.',400);
  const db=await pool.getConnection();
  try{
   await db.beginTransaction();
   const [[office]]=await db.execute('SELECT * FROM member_offices WHERE id=? FOR UPDATE',[officeId]);
   requireThat(office,'Member office not found.',404);
   const [[row]]=await db.execute('SELECT revision,payload FROM crm_member_welcome WHERE office_id=? FOR UPDATE',[officeId]);
   let record=row&&parse(row.payload);
   const repeated=record?.history.find(event=>event.id===body.eventId);
   if(repeated){
    requireThat(same(repeated.actor,user.id),'This update belongs to another employee.',403);
   }else{
    if(body.action==='assign'){
     requireThat(user.manage,'Only GM/SM can hand over a member.',403);
     requireThat(!record,'This office already has a welcome record.',409);
     const joinedDate=serialize(office).joinedDate;
     const year=joinedDate?.slice(0,4);
     requireThat(/^20\d{2}$/.test(year)&&joinedDate<=businessDate()&&same(year,body.year),'Choose the original joining year in Office Memberships. Record the joining date in Offices Directory first.');
     const paymentCycleId=await requirePaidMembership(db,officeId,year);
     const [[employee]]=await db.execute("SELECT e.id,e.name FROM employees e JOIN employee_roles r ON r.employee_id=e.id WHERE e.id=? AND r.role_code='lead-manager'",[clean(body.employeeId,64)]);
     requireThat(employee&&clean(body.note),'Choose a Lead Manager and enter handover instructions.');
     record={paymentCycleId,onboardingYear:year,assignedTo:employee.id,assignedName:employee.name,assignedBy:user.name,handedOverAt:new Date().toISOString(),handoffNote:clean(body.note),dueDate:date(body.dueDate),stage:'Assigned',checklist:{},history:[]};
    }else{
     requireThat(record&&(user.manage||user.lead&&same(user.id,record.assignedTo)),'Welcome record unavailable.',404);
     requireThat(body.revision===row.revision,'This checklist changed. Reload before saving.',409);
     const linked=await sources(db,officeId,record.paymentCycleId,{...user,lead:user.lead||user.manage});
     transition(record,body,user,linked);
     if(body.action==='update'&&body.syncDirectory)await syncDirectoryName(db,office,record.checklist.formattedName,user);
     if(body.action==='link'&&body.assignAgreement===true)await syncAgreementAssignment(db,record.agreementId,record,user);
    }
    record.history.push({id:body.eventId,action:body.action,actor:user.id,name:user.name,assignedTo:record.assignedTo,at:new Date().toISOString(),title:({assign:'Member welcome assigned',update:'Welcome checklist updated',submit:'Welcome ready for GM/SM review',complete:'Member welcome completed',changes:'Welcome returned for correction',link:'Welcome agreement linked',waive:'Welcome stationery waived',note:'Member contact logged',induction:'Virtual team SOP induction updated'})[body.action],note:clean(body.note),channel:body.action==='note'?body.channel:undefined,stage:record.stage});
    if(row)await db.execute('UPDATE crm_member_welcome SET payload=?,revision=revision+1 WHERE office_id=?',[JSON.stringify(record),officeId]);
    else await db.execute('INSERT INTO crm_member_welcome (office_id,payload) VALUES (?,?)',[officeId,JSON.stringify(record)]);
   }
   await db.commit();
   res.json({saved:true});
  }catch(error){await db.rollback();throw error;}
  finally{db.release();}
 });
}
module.exports={register,transition,progress,summaries};
