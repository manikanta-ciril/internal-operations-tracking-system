const {createHash}=require("node:crypto");
const {requireThat,date}=require("../crm/collection-policy");
const {grantClause}=require("../crm/access");
const parse=value=>typeof value==="string"?JSON.parse(value):value;
const same=(left,right)=>String(left)===String(right);
const key=value=>createHash("sha256").update(value).digest("hex");
const closed=status=>["Completed","Cancelled"].includes(status);
const day=at=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(at));
const labels={assign:"New work assigned",reassign:"Work reassigned",update:"Member contact updated",complete:"Follow-up completed",cancel:"Work cancelled",raise:"Payment update submitted to GM/SM",receipt:"Verified payment sent to Chairman",forward:"GM/SM verification recorded",review:"Chairman decision recorded",return:"Payment returned for correction",resubmit:"Corrected payment resubmitted",expectation:"Annual membership fee updated",submit:"Work submitted for review",changes:"Work returned for correction",approve:"Work approved",note:"Work progress updated"};
function buildEvents({source,title,path,events,actor,audience=true,assignedTo}){
 const latestAssignment=(events||[]).filter(event=>['assign','reassign'].includes(event.action)||event.action==='create'&&source.startsWith('operation:')).at(-1);
 return (events||[]).flatMap((event,index)=>{
  const employee=event.actor??event.actorId;
  if(!audience||!event.at)return [];
  const eventKey=key(`${source}:${event.id||index}:${event.at}:${employee}:${event.action}`);
  const target=event.assignedTo??event.ownerId??event.changes?.find?.(change=>change.field==='ownerId')?.after??assignedTo;
  const assignment=event===latestAssignment&&(['assign','reassign'].includes(event.action)||event.action==='create'&&source.startsWith('operation:'))&&same(target,actor.id)&&(assignedTo===undefined||same(assignedTo,actor.id));
  const approved=actor.lead&&event.approvalFor&&same(event.approvalFor,actor.id)&&(event.action==='chairApprove'||event.action==='chairmanApprove'&&event.finalApproval!==false||event.action==='review'&&event.collection?.status==='Approved');
  return [{id:eventKey,source,action:event.action,popupReason:assignment?'assignment':approved?'chairman-approval':null,title:event.title||labels[event.action]||"Work updated",recordTitle:title,path,at:event.at,actor:employee,actorName:event.name||event.actorName||event.by||"Work coordinator",message:[event.note||event.reason||event.detail||'Open the record to review the latest update.',event.recordDetails?event.recordDetails.office+' / '+Object.entries(event.recordDetails.values).filter(([,value])=>typeof value==='string'&&value).map(([field,value])=>`${field}: ${value}`).join(' / '):'',event.collection?.amountCents?new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(event.collection.amountCents/100):''].filter(Boolean).join(' ? '),own:same(employee,actor.id)}];
 });
}
async function actorFor(pool,id){
 const [rows]=await pool.execute("SELECT role_code FROM employee_roles WHERE employee_id=?",[id]);
 requireThat(rows.length,"Your employee account is unavailable.",403);
 const roles=rows.map(row=>row.role_code);
 return {id,roles,coordinate:roles.some(role=>['coordinator','executive'].includes(role)),bde:roles.includes('business-development-executive'),lead:roles.includes("lead-manager"),manage:roles.some(role=>["general-manager","senior-manager"].includes(role)),chairman:roles.includes("chairman")};
}
async function readInbox(pool,actor){
 const items=[],events=[];
 const operationsPolicy=require('../operations/policy'),operationDefinitions=require('../operations/definitions').definitions;
 const [operationRows]=await pool.execute('SELECT id,payload FROM operations_records');
 for(const row of operationRows){
  const record=parse(row.payload);if(!operationsPolicy.canRead(record,actor))continue;
  const path=`${operationDefinitions[record.module].route}/${row.id}`,title=record.title;
  const mine=record.review==='GM/SM'?actor.manage:record.review==='Chairman'?actor.chairman:record.review==='Coordinator'?actor.coordinate&&same(record.values.reviewerId,actor.id):record.hold?actor.manage:record.type==='annualCycle'&&record.stage==='Design coordination'?actor.coordinate&&same(record.values.coordinatorId,actor.id):record.module==='membership-expansion'&&['GM/SM discussion','Onboarding'].includes(record.stage)?actor.manage:same(record.ownerId,actor.id);
  const directoryRecord=['vendor','clientProfile'].includes(record.type);
  if(record.type==='annualCycle'&&record.stage==='Design coordination'&&mine&&!record.designTaskId){const handoff=[...record.events].reverse().find(event=>event.action==='approve'&&event.stage==='Content review');if(handoff)events.push(...buildEvents({source:`operation-handoff:${row.id}`,title,path,events:[{...handoff,action:'assign',assignedTo:actor.id,ownerId:actor.id}],actor,assignedTo:actor.id}));}
  if(!operationsPolicy.isClosed(record)&&(!directoryRecord||record.followup)&&(mine||same(record.ownerId,actor.id)))items.push({id:`operation:${row.id}`,kind:'Operational work',title,path,status:record.returnReason?'Changes requested':record.review&&!mine?'In review':'Open',dueDate:record.dueDate,assignedAt:record.createdAt,nextAction:record.followup?.nextAction||(record.review?`Review ${record.stage}`:`Progress ${record.stage}`),instructions:record.returnReason||record.events.at(-1)?.note,owner:mine?'You':operationsPolicy.currentOwner(record)});
  events.push(...buildEvents({source:`operation:${row.id}`,title,path,events:record.events.map(event=>({...event,approvalFor:event.ownerId})),actor,assignedTo:operationsPolicy.isClosed(record)?null:record.ownerId}));
 }
 if(actor.lead||actor.manage||actor.chairman){
  const [offices]=await pool.execute('SELECT id,name,contacts FROM member_offices WHERE active=TRUE');
  for(const office of offices){
   const contacts=parse(office.contacts||{}),updates=[...(contacts.directoryCreated?[{...contacts.directoryCreated,action:'create'}]:[]),...(contacts.directoryEdits||[]).map(update=>({...update,action:'edit'}))];
   const own=updates.filter(update=>same(update.by,actor.id)).map(update=>({id:key(`${office.id}:${update.at}:${update.by}`),actor:update.by,at:update.at,action:update.action,title:update.action==='create'?'Member office added':'Office details updated',note:update.action==='create'?'Added the member office to the directory.':'Updated directory details: '+Object.keys(update.after||{}).filter(field=>field!=='version').map(field=>({name:'office name',zone:'zone',location:'location',contactNames:'contacts',emails:'email',phones:'phone',verticals:'verticals',joinedDate:'joining date',representatives:'representatives',address:'address'}[field]||field)).join(', ')}));
   events.push(...buildEvents({source:`directory:${office.id}`,title:office.name,path:`/crm/offices-directory/${office.id}`,events:own,actor}));
  }
  const [payments]=await pool.execute('SELECT lead_id,payload FROM crm_dbms_collections');
  for(const row of payments){
   const source=operationRows.find(item=>item.id===row.lead_id);if(!source)continue;
   const subscription=parse(source.payload);if(!operationsPolicy.canRead(subscription,actor))continue;
   const ledger=parse(row.payload),path=`/crm/dbms-subscriptions/${row.lead_id}`,title=`${subscription.officeName} / DBMS subscription`;
   events.push(...buildEvents({source:`dbms:${row.lead_id}`,title,path,events:ledger.audit.map(event=>({...event,approvalFor:ledger.receipts.find(receipt=>receipt.id===event.receiptId)?.submittedBy})),actor}));
   for(const receipt of ledger.receipts||[]){
    const returned=receipt.status==='Changes requested'&&receipt.returnTo==='Lead Manager';
    const mine=actor.chairman?receipt.status==='Pending':actor.manage?receipt.status==='Manager review'||receipt.status==='Changes requested'&&!returned:returned&&same(receipt.submittedBy,actor.id);
    const waiting=actor.lead&&same(receipt.submittedBy,actor.id)&&['Manager review','Pending'].includes(receipt.status);
    if(mine||waiting)items.push({id:`dbms:${row.lead_id}:${receipt.id}`,kind:'DBMS payment',title,path,status:receipt.status,owner:mine?'You':receipt.status==='Pending'?'Chairman':'GM/SM',dueDate:null,nextAction:waiting?'Await payment review':returned?'Correct subscription payment update':'Review subscription payment proof'});
   }
  }
 }
 const [tasks]=await pool.execute("SELECT payload FROM work_tasks WHERE status<>'Draft' AND (owner_id=? OR reviewer_id=? OR created_by=? OR JSON_CONTAINS(payload,CAST(? AS JSON),'$.contributorIds'))",[actor.id,actor.id,actor.id,JSON.stringify(actor.id)]);
 for(const row of tasks){
  const task=parse(row.payload),path=`/${same(task.ownerId,actor.id)?"tasks":"team-work"}/${encodeURIComponent(task.id)}`;
  if(!closed(task.status)&&(same(task.ownerId,actor.id)||task.contributorIds?.some(id=>same(id,actor.id))))items.push({id:`task:${task.id}`,kind:"Task",title:task.title,path,status:task.status,dueDate:task.due||null,nextAction:"Open task and record progress",owner:"You"});
  events.push(...buildEvents({source:`task:${task.id}`,title:task.title,path,events:task.events,actor,assignedTo:closed(task.status)?null:task.ownerId}));
 }
 if(actor.lead||actor.manage||actor.chairman){
  const [agreements]=await pool.execute('SELECT id,payload FROM membership_agreements');
  const agreementPolicy=require('../crm/agreement-policy');
  for(const row of agreements){
   const record=parse(row.payload);
   if(!agreementPolicy.canRead(record,actor))continue;
   const path=`/crm/membership-agreements/${row.id}`,title=`${record.officeName} / ${record.reference}`;
   const owner=agreementPolicy.owner(record);
   const mine=owner==='Chairman'?actor.chairman:owner==='GM/SM'?actor.manage:same(record.assignedTo,actor.id)&&!agreementPolicy.final.has(record.status);
   const assigned=same(record.assignedTo,actor.id)&&!agreementPolicy.final.has(record.status);
   if(mine||assigned)items.push({id:`agreement:${row.id}`,kind:mine&&!assigned?'Agreement review':'Membership agreement',title,path,status:!mine?'In review':['Returned for correction','Signed copy correction'].includes(record.status)?'Changes requested':record.status,dueDate:record.dueDate,assignedAt:record.history[0]?.at,nextAction:!mine?`Await ${owner}: ${record.status}`:record.status==='Returned for correction'?'Correct the agreement document':`Progress agreement: ${record.status}`,instructions:record.history.at(-1)?.note,owner:mine?'You':owner});
   events.push(...buildEvents({source:`agreement:${row.id}`,title,path,events:record.history.map(event=>({...event,action:record.workflowVersion===2&&event.action==='handoffSignatures'?'assign':record.workflowVersion===2&&event.action==='assign'&&event.status==='Preparation'?'create':event.action,approvalFor:event.assignedTo,finalApproval:['Ready to send','Fully signed'].includes(event.status)})),actor,assignedTo:agreementPolicy.final.has(record.status)?null:record.assignedTo}));
  }
  const [memberships]=await pool.execute("SELECT f.cycle_id,f.payload,o.name FROM membership_followups f JOIN member_offices o ON o.id=SUBSTRING_INDEX(f.cycle_id,'-',1)");
  const visibleCycles=new Set(),officeNames=new Map();
  for(const row of memberships){
   const followup=parse(row.payload),assigned=same(followup.assignedTo,actor.id)&&followup.status!=="Cancelled";
   if(!actor.manage&&!actor.chairman&&!assigned)continue;
   visibleCycles.add(row.cycle_id);officeNames.set(row.cycle_id,row.name);
   const [office,year]=row.cycle_id.split("-"),path=`/crm/member-offices/${office}/${year}`;
   if(assigned)items.push({id:`membership:${row.cycle_id}`,kind:"Membership follow-up",title:`${row.name} / ${year}`,path,status:followup.status,dueDate:followup.dueDate,assignedAt:[...(followup.history||[])].reverse().find(event=>event.action==="assign")?.at||null,nextAction:followup.type||"Contact member office",instructions:followup.requestNote,owner:"You"});
   events.push(...buildEvents({source:`membership:${row.cycle_id}`,title:`${row.name} / ${year}`,path,events:followup.history,actor,assignedTo:closed(followup.status)?null:followup.assignedTo}));
  }
  let leadIds=new Set();
  if(actor.lead&&!actor.manage&&!actor.chairman){
   const source=require("../crm/sync").sourceKey();
   const [leads]=await pool.execute("SELECT l.id,l.payload FROM crm_synced_leads l WHERE l.source_key=? AND l.generation=(SELECT generation FROM crm_sync_state WHERE source_key=?) AND "+grantClause(),[source,source,actor.id]);
   leadIds=new Set(leads.map(row=>String(row.id)));
   for(const row of leads){
    const lead=parse(row.payload),client=lead.client_details?.[0];
    const title=client?.companyname||[client?.firstname,client?.lastname].filter(Boolean).join(" ")||`Lead ${row.id}`;
    items.push({id:`lead:${row.id}`,kind:"Assigned CRM lead",title:`Lead ${row.id} / ${title}`,path:`/crm/leads/${row.id}`,status:lead.status||"Assigned",dueDate:null,assignedAt:null,nextAction:"Review lead and record the next follow-up",owner:"You"});
   }
   const [grants]=await pool.execute("SELECT id,scope_type,scope_value,reason,created_at,granted_by FROM crm_lead_grants WHERE employee_id=? AND revoked_at IS NULL AND scope_type IN ('lead','month-v2')",[actor.id]);
   for(const grant of grants){
    const direct=grant.scope_type==="lead",path=direct?`/crm/leads/${grant.scope_value}`:"/crm";
    events.push(...buildEvents({source:`grant:${grant.id}`,title:direct?`Lead ${grant.scope_value}`:`CRM leads for ${grant.scope_value}`,path,events:[{id:grant.id,action:"assign",actor:grant.granted_by,name:"GM/SM",at:new Date(grant.created_at).toISOString(),note:grant.reason}],actor,assignedTo:actor.id}));
   }
  }
  const [communications]=await pool.execute('SELECT lead_id,payload FROM crm_lead_followups');
  for(const row of communications){
   if(!actor.manage&&!actor.chairman&&!leadIds.has(String(row.lead_id)))continue;
   const record=parse(row.payload),path=`/crm/leads/${row.lead_id}`,title=`Lead ${row.lead_id} / Member communication`;
   const followup=record.open?.[String(actor.id)],assignedItem=items.find(item=>item.id===`lead:${row.lead_id}`);
   if(followup){
    if(assignedItem)Object.assign(assignedItem,{dueDate:followup.dueDate,nextAction:followup.nextAction,instructions:`${followup.memberOffice}: ${followup.nextAction}`});
    else items.push({id:`communication:${row.lead_id}:${actor.id}`,kind:'Lead follow-up',title,path,status:'Open',dueDate:followup.dueDate,nextAction:followup.nextAction,owner:'You'});
   }
   events.push(...buildEvents({source:`communication:${row.lead_id}`,title,path,events:(record.history||[]).map(event=>({...event,note:event.channel?`${event.channel} / ${event.memberOffice} / ${event.outcome}: ${event.note}`:event.note})),actor}));
  }
  for(const membership of [true,false]){
   const table=membership?"crm_membership_collections":"crm_collections";
   const [rows]=await pool.execute(`SELECT lead_id,payload FROM ${table}`);
   for(const row of rows){
    if(!actor.manage&&!actor.chairman&&!(membership?visibleCycles.has(row.lead_id):leadIds.has(String(row.lead_id))))continue;
    const pendingRecord=parse(row.payload);
    const assignedItem=items.find(item=>item.id===(membership?`membership:${row.lead_id}`:`lead:${row.lead_id}`));
    if(assignedItem&&!closed(assignedItem.status)&&!actor.manage&&!actor.chairman){
     const returned=(pendingRecord.receipts||[]).find(receipt=>receipt.status==="Changes requested"&&receipt.returnTo==="Lead Manager");
     const pending=(pendingRecord.receipts||[]).find(receipt=>["Manager review","Pending"].includes(receipt.status));
     if(returned)Object.assign(assignedItem,{status:"Changes requested",nextAction:"Correct and resubmit payment update"});
     else if(pending)Object.assign(assignedItem,{status:"In review",owner:pending.status==="Manager review"?"GM/SM":"Chairman",nextAction:pending.status==="Manager review"?"Await GM/SM verification":"Await Chairman approval"});
    }
    const record=parse(row.payload),path=membership?`/crm/member-offices/${row.lead_id.replace("-","/")}`:`/crm/leads/${row.lead_id}`;
    const title=membership?`${officeNames.get(row.lead_id)||"Member office"} / ${row.lead_id.split("-")[1]}`:`Lead ${row.lead_id}`;
    events.push(...buildEvents({source:`${table}:${row.lead_id}`,title,path,events:record.audit.map(event=>({...event,approvalFor:record.receipts.find(receipt=>receipt.id===event.receiptId)?.submittedBy})),actor}));
    for(const receipt of record.receipts||[]){
     const returnedToLead=receipt.status==="Changes requested"&&receipt.returnTo==="Lead Manager";
     const needsActor=actor.chairman?receipt.status==="Pending":actor.manage?["Manager review","Changes requested"].includes(receipt.status)&&!returnedToLead:returnedToLead&&same(receipt.submittedBy,actor.id);
     if(needsActor)items.push({id:`${table}:${row.lead_id}:${receipt.id}`,kind:membership?"Membership review":"Royalty review",title,path,status:receipt.status,dueDate:null,nextAction:actor.chairman?"Review payment proof and record decision":returnedToLead?"Correct and resubmit payment update":"Verify payment details and proof",owner:"You"});
    }
   }
  }
 }
 const [acknowledged]=await pool.execute("SELECT event_key,acknowledged_at FROM work_acknowledgements WHERE employee_id=?",[actor.id]);
 const seen=new Set(acknowledged.map(row=>row.event_key)),readDates=new Map(acknowledged.map(row=>[row.event_key,row.acknowledged_at]));
 const uniqueEvents=[...new Map(events.map(event=>[event.id,event])).values()];
 return {items:[...new Map(items.map(item=>[item.id,item])).values()],notifications:uniqueEvents.filter(event=>!event.own&&!(event.source.startsWith('crm_collections:')&&['raise','receipt','forward','review'].includes(event.action))&&!event.source.startsWith('task:')).map(event=>({id:`work:${event.id}`,title:event.title,message:event.recordTitle+': '+event.message,path:event.path,createdAt:event.at,readAt:seen.has(key(`notification:${event.id}`))?readDates.get(key(`notification:${event.id}`))||event.at:null})),alerts:uniqueEvents.filter(event=>!event.own&&event.popupReason&&!seen.has(event.id)).sort((a,b)=>new Date(a.at)-new Date(b.at)),activity:uniqueEvents.filter(event=>event.own)};
}
module.exports=function register(router,{pool}){
 router.post('/api/auth/workspace/work-inbox/notifications/read',async(req,res)=>{
  try{const ids=req.body?.ids;requireThat(Array.isArray(ids)&&ids.length<=100&&ids.every(id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id)),'Choose valid work notifications.',400);
   for(const id of new Set(ids))await pool.execute('INSERT IGNORE INTO work_acknowledgements(employee_id,event_key) VALUES (?,?)',[req.session.employee_id,key(`notification:${id}`)]);
   res.json({saved:true});
  }catch(error){res.status(error.status||503).json({message:error.status?error.message:'Notification could not be marked read. Retry.'});}
 });
 router.get("/api/auth/workspace/work-inbox",async(req,res)=>{
  try{
   const viewer=await actorFor(pool,req.session.employee_id),target=req.query.employeeId?Number(req.query.employeeId):viewer.id;
   requireThat(Number.isSafeInteger(target)&&(same(target,viewer.id)||viewer.manage||viewer.chairman),"You cannot view another employee's work.",403);
   const actor=same(target,viewer.id)?viewer:await actorFor(pool,target),result=await readInbox(pool,actor);
   if(req.query.date){const selected=date(req.query.date);result.activity=result.activity.filter(event=>day(event.at)===selected);}
   if(!same(target,viewer.id))result.alerts=[];
   res.set("Cache-Control","no-store").json(result);
  }catch(error){res.status(error.status||503).json({message:error.status?error.message:"Assigned work could not be loaded. Please retry."});}
 });
 router.post("/api/auth/workspace/work-inbox/acknowledge",async(req,res)=>{
  try{
   requireThat(typeof req.body?.id==="string"&&/^[a-f0-9]{64}$/.test(req.body.id),"Choose a valid work update.",400);
   await pool.execute("INSERT IGNORE INTO work_acknowledgements(employee_id,event_key) VALUES (?,?)",[req.session.employee_id,req.body.id]);
   res.set("Cache-Control","no-store").json({acknowledged:true});
  }catch(error){res.status(error.status||503).json({message:error.status?error.message:"Acknowledgement could not be saved. Please retry."});}
 });
};
module.exports.readInbox=readInbox;
module.exports.buildEvents=buildEvents;
