const {definitions}=require('./definitions');
const policy=require('./policy');
const {requireThat}=require('../crm/collection-policy');
const parse=value=>typeof value==='string'?JSON.parse(value):value;
async function actor(pool,id){
 const [rows]=await pool.execute('SELECT er.role_code,e.name FROM employee_roles er JOIN employees e ON e.id=er.employee_id WHERE er.employee_id=?',[id]);
 requireThat(rows.length,'Employee account not found.',403);
 return {id,name:rows[0].name,roles:rows.map(row=>row.role_code),coordinate:rows.some(row=>['coordinator','executive'].includes(row.role_code)),bde:rows.some(row=>row.role_code==='business-development-executive'),lead:rows.some(row=>row.role_code==='lead-manager'),manage:rows.some(row=>['general-manager','senior-manager'].includes(row.role_code)),chairman:rows.some(row=>row.role_code==='chairman')};
}
async function owner(pool,id){const [[row]]=await pool.execute('SELECT e.id,e.name FROM employees e WHERE e.id=? AND EXISTS(SELECT 1 FROM employee_roles r WHERE r.employee_id=e.id)',[Number(id)||0]);return row;}
async function office(pool,id){if(!id)return null;const [[row]]=await pool.execute('SELECT id,name FROM member_offices WHERE id=?',[String(id)]);requireThat(row,'Member office not found.',404);return row;}
async function read(pool,id,lock=false){
 const [[row]]=await pool.execute('SELECT id,revision,payload FROM operations_records WHERE id=?'+(lock?' FOR UPDATE':''),[id]);
 requireThat(row,'Operational record not found.',404);return {...parse(row.payload),id:row.id,revision:row.revision};
}
const linkKinds={reportProjectId:['market-reports','project'],printOrderId:['printing-conferences','order'],printOrderIds:['printing-conferences','order'],vendorId:['printing-conferences','vendor'],listingId:['listings','listing'],relatedListingId:['listings','listing'],clientId:['call-coordination','clientProfile'],conferenceId:['conferences',null]};
async function validateLinks(pool,record,user,previous){
 const def=policy.schema(record);
 if(record.module==='design-work'){
  const [roles]=await pool.execute('SELECT role_code FROM employee_roles WHERE employee_id=?',[Number(record.ownerId)]);
  requireThat(roles.some(row=>['creative-communication-associate','graphic-designer'].includes(row.role_code)),'Assign design work to an eligible Graphic Designer.');
  requireThat(String(record.ownerId)!==String(record.values.reviewerId),'Designer and Coordinator reviewer must be different people.');
 }
 if(previous&&record.module==='design-work'){requireThat(record.values.reportProjectId===previous.values.reportProjectId&&record.values.conferenceId===previous.values.conferenceId,'Source work cannot change after design assignment.');requireThat(user.manage||user.coordinate||record.values.reviewerId===previous.values.reviewerId,'Only the Coordinator or GM/SM may change the design reviewer.',403);}
 if(previous&&record.module==='dbms-subscriptions'&&record.type==='subscription'){
  const [[ledger]]=await pool.execute('SELECT payload FROM crm_dbms_collections WHERE lead_id=?',[record.id]);
  if(ledger){const paid=parse(ledger.payload);if(paid.expectedCents!==null||paid.receipts.length)requireThat(record.values.subscriptionStart===previous.values.subscriptionStart&&record.values.subscriptionEnd===previous.values.subscriptionEnd,'A billed subscription term cannot be changed. Create its next annual term.');}
 }
 for(const field of def.fields){
  const value=record.values[field.key];if(!value)continue;
  if(['office','offices'].includes(field.type)){for(const id of Array.isArray(value)?value:[value])await office(pool,id);}
  if(['record','records'].includes(field.type)){
   for(const id of Array.isArray(value)?value:[value]){
    requireThat(id!==record.id,'A record cannot link to itself.');
    const linked=await read(pool,id);
    const prior=previous?.values?.[field.key],retained=(Array.isArray(prior)?prior:[prior]).includes(id);
    requireThat(retained||policy.canRead(linked,user),'Related record is unavailable.',404);
    const expected=linkKinds[field.key];if(expected)requireThat(linked.module===expected[0]&&(!expected[1]||linked.type===expected[1]||field.key==='reportProjectId'&&linked.type==='annualCycle'||['listingId','relatedListingId'].includes(field.key)&&linked.type==='intake'),`Select the correct record for ${field.label}.`);
    if(field.key==='reportProjectId'&&linked.type==='project')requireThat(linked.verticalId===record.verticalId,'Submission vertical must match the report project.');
   }
  }
  if(record.module==='design-work'&&field.key==='reportProjectId'&&!previous){const parent=await read(pool,value);requireThat(parent.type==='annualCycle'&&parent.approvedStages?.['Content review'],'GM/SM must approve source content before Designer assignment.');}
  if(field.type==='employee'){
   const [roles]=await pool.execute('SELECT role_code FROM employee_roles WHERE employee_id=?',[Number(value)]);
   requireThat(roles.some(row=>!field.roles||field.roles.includes(row.role_code)),`Choose an eligible ${field.label}.`);
  }
  if(field.type==='leads'){
   if(previous&&JSON.stringify(value)===JSON.stringify(previous.values[field.key]))continue;
   if(!user.lead&&!user.manage&&!user.chairman){requireThat(JSON.stringify(value)===JSON.stringify(previous?.values?.[field.key]),'Only CRM-authorised employees may change linked leads.',403);continue;}
   record.leadReferences=[];
   for(const id of value){
    const result=await require('../crm/snapshot').readWithinSnapshot(pool,id,{},user);
    const lead=result.data;record.leadReferences.push({id:String(lead.id),source:'CIRIL CRM',createdDate:lead.created_at?.slice(0,10)||'',vertical:lead.requirements_details?.[0]?.vertical_name||lead.requirements_details?.[0]?.selectRequirement||'',status:lead.status||lead.lead_status||'Not recorded',giver:lead.created_by?.organisation_name||lead.giver_organisation?.companyName||'',receiver:lead.organisation?.companyName||''});
   }
  }
 }
}
async function validateProgress(pool,record,body,user){
 if(body.action!=='advance')return;
 if(record.module==='membership-expansion'&&body.nextStage==='Onboarding'){requireThat(record.values.memberOfficeId,'Create and link the member office before onboarding.');await require('../crm/membership-payment-gate').requirePaidMembership(pool,record.values.memberOfficeId,require('./policy').today().slice(0,4));}
 if(record.type==='annualCycle')await require('./report-production').validateProgress(pool,record,body);
 if(record.type==='intake'&&body.nextStage==='Uploaded'){requireThat(record.values.publishedDate<=policy.today(),'Upload date cannot be in the future.');const url=new URL(record.values.portalUrl);requireThat(url.protocol==='https:'&&url.hostname==='officespace.ciril.in','Enter the actual officespace.ciril.in publication URL.');}
 if(record.type==='forwarding'&&body.nextStage==='Forwarded')requireThat(record.officeId,'Choose the receiving member office before forwarding.');
 if(record.type==='meeting'&&body.nextStage==='Held')requireThat(record.values.meetingDate<=policy.today(),'A future meeting cannot be marked held.');
 if(record.module==='dbms-subscriptions'&&record.type==='subscription'&&record.stage==='Active'&&body.nextStage==='Archived')requireThat(record.values.subscriptionEnd<policy.today(),'Keep the active subscription and its renewal follow-up open until the term has ended.');
 if(record.module==='dbms-subscriptions'&&record.type==='subscription'&&body.nextStage==='Active'){
  const [[row]]=await pool.execute('SELECT payload FROM crm_dbms_collections WHERE lead_id=?',[record.id]);
  const ledger=row&&parse(row.payload),paid=ledger?.receipts.filter(item=>item.status==='Approved').reduce((sum,item)=>sum+item.amountCents,0)||0;
  requireThat(ledger?.expectedCents>0&&paid>=ledger.expectedCents,'Chairman-approved subscription payments must settle the fee before activation.');
  requireThat(record.values.externalReference,'Record the DBMS subscription / access reference.');
 }
 if(record.module==='call-coordination'&&['Contact attempted','Initial contact'].includes(body.nextStage))requireThat(record.values.callDate<=policy.today(),'Record the actual call date before completing contact.');
 if(record.module==='market-reports'&&record.type==='project'&&record.stage==='Data collection'){
  const [rows]=await pool.execute("SELECT payload FROM operations_records WHERE module_key='market-reports'");
  const submissions=rows.map(row=>parse(row.payload)).filter(item=>item.type==='submission'&&item.values.reportProjectId===record.id);
  const expected=record.values.expectedOfficeIds||[];
  requireThat(expected.every(id=>submissions.some(item=>String(item.officeId)===String(id)&&['Accepted','Archived'].includes(item.stage))),'Every expected member submission must be accepted before consolidation.');
 }
 if(record.module==='enquiries'&&record.stage==='Verification pending'){
  const listing=await read(pool,record.values.listingId);
  requireThat(String(listing.officeId)===String(record.officeId)||record.routingOverride,'The enquiry office must match its linked listing. Correct the office or use Reroute enquiry with a reason.');
 }
 if(record.module==='lead-exchange'&&record.stage==='Validation')requireThat(record.leadReferences?.length,'Link authorised CRM source leads before consolidating the summary.');
 if(record.module==='conferences'&&record.stage==='Drive upload')requireThat(record.documents.some(doc=>doc.category==='Drive upload evidence'),'Attach confirmation of the external Drive upload.');
}
async function list(pool,user){const [rows]=await pool.execute('SELECT id,revision,payload FROM operations_records ORDER BY created_at DESC');return rows.map(row=>({...parse(row.payload),id:row.id,revision:row.revision})).filter(record=>policy.canRead(record,user));}
async function resources(pool,user,records){
 const [allOffices]=await pool.execute('SELECT id,name,zone,location FROM member_offices WHERE active=TRUE ORDER BY name');
 const [allEmployees]=await pool.execute("SELECT e.id,e.name,GROUP_CONCAT(r.role_code) AS role_codes FROM employees e JOIN employee_roles r ON r.employee_id=e.id GROUP BY e.id,e.name ORDER BY e.name");
 for(const person of allEmployees)person.roles=String(person.role_codes||person.role||'').split(',');
 const allowedOffices=new Set(records.flatMap(record=>[String(record.officeId),...(record.values.expectedOfficeIds||[]).map(String)]));
 return {modules:definitions,creatableTypes:Object.fromEntries(Object.entries(definitions).map(([key,def])=>[key,Object.keys(def.types).filter(type=>!def.types[type].legacy&&policy.canCreate({module:key,type},user))])),verticals:require('./definitions').verticals,offices:user.lead||user.manage||user.chairman?allOffices:allOffices.filter(item=>allowedOffices.has(String(item.id))),employees:allEmployees,permissions:user};
}
module.exports={parse,actor,owner,office,read,list,resources,validateLinks,validateProgress};
