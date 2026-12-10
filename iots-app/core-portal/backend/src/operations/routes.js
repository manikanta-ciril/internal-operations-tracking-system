const {randomUUID}=require('node:crypto');
const path=require('node:path');
const repository=require('./repository'),policy=require('./policy'),files=require('./files');
const {definitions}=require('./definitions');
const {requireThat}=require('../crm/collection-policy');
const base='/api/auth/operations';
async function insert(connection,id,record){await connection.execute('INSERT INTO operations_records(id,module_key,owner_id,created_by,office_id,payload,dedupe_key) VALUES (?,?,?,?,?,?,?)',[id,record.module,record.ownerId,record.createdBy,record.officeId,JSON.stringify(record),policy.dedupeKey(record)]);}
async function syncAnnualInputs(connection,record,user,owner){
 const [rows]=await connection.execute("SELECT payload FROM operations_records WHERE module_key='market-reports'");
 const officesWithInputs=new Set(rows.map(row=>repository.parse(row.payload)).filter(input=>input.type==='annualInput'&&input.values.reportProjectId===record.id).map(input=>String(input.officeId)));
 for(const officeId of record.values.expectedOfficeIds){
  if(officesWithInputs.has(String(officeId)))continue;
  const member=await repository.office(connection,officeId),id=randomUUID();
  const child=policy.create({module:'market-reports',type:'annualInput',title:`${member.name}: ${record.title}`.slice(0,300),dueDate:record.dueDate,values:{reportProjectId:record.id}},user,owner,member);child.id=id;
  policy.event(child,{eventId:randomUUID(),action:'create',note:'Prepare the member input request for the annual report; record the actual request date when sent.'},user);
  await insert(connection,id,child);
 }
}
module.exports=function register(router,{pool}){
 require('./dbms-payments')(router,{pool});
 require('./presentation-demo')(router,{pool});
 function endpoint(method,suffix,handler){router[method](base+suffix,async(req,res)=>{
  try{const user=await repository.actor(pool,req.session.employee_id);res.set('Cache-Control','no-store');await handler(req,res,user);}
  catch(error){const duplicate=error.code==='ER_DUP_ENTRY';res.status(error.status||(duplicate?409:503)).json({message:error.status?error.message:duplicate?'A record already exists for this office, reporting cycle or portal reference. Open the existing record.':'Operations could not be loaded or saved. Reload and retry.'});}
 });}
 endpoint('get','',async(req,res,user)=>{
  const records=await repository.list(pool,user);res.json({...await repository.resources(pool,user,records),records:records.map(record=>policy.present(record,user))});
 });
 endpoint('get','/records/:id',async(req,res,user)=>{const record=await repository.read(pool,req.params.id);requireThat(policy.canRead(record,user),'Record unavailable.',404);res.json({record:policy.present(record,user)});});
 endpoint('post','/records',async(req,res,user)=>{
  const body=req.body||{};requireThat(policy.uuid(body.eventId),'Invalid creation identifier.',400);
  let connection;
  try{
   connection=await pool.getConnection();await connection.beginTransaction();
   const [[existing]]=await connection.execute('SELECT created_by FROM operations_records WHERE id=? FOR UPDATE',[body.eventId]);
   if(existing){requireThat(String(existing.created_by)===String(user.id),'Creation identifier already used.',409);await connection.commit();return res.json({id:body.eventId});}
   requireThat(user.manage||user.chairman||user.coordinate&&body.module==='design-work'||!body.ownerId||String(body.ownerId)===String(user.id),'Only management or a scoped Coordinator design assignment may assign another employee.',403);
   const owner=await repository.owner(connection,body.ownerId||user.id),office=await repository.office(connection,body.officeId);
   if(user.coordinate&&!user.manage&&body.module==='design-work'){const [roles]=await connection.execute('SELECT role_code FROM employee_roles WHERE employee_id=?',[owner?.id||0]);requireThat(roles.some(row=>['creative-communication-associate','graphic-designer'].includes(row.role_code))&&String(body.values?.reviewerId)===String(user.id),'Choose a Designer and retain yourself as the Coordinator reviewer.',403);}
   const record=policy.create(body,user,owner,office);record.id=body.eventId;
   await repository.validateLinks(connection,record,user);
   policy.event(record,{...body,action:'create',eventTitle:`${definitions[record.module].title}: new work assigned`},user);
   await insert(connection,record.id,record);
   if(record.module==='market-reports'&&record.type==='annualCycle'){
    await syncAnnualInputs(connection,record,user,owner);
   }
   if(record.module==='market-reports'&&record.type==='project'){
    for(const officeId of record.values.expectedOfficeIds||[]){
     const member=await repository.office(connection,officeId),id=randomUUID();
     const submission=policy.create({module:'market-reports',type:'submission',title:`${member.name}: ${record.title}`,officeId,verticalId:record.verticalId,dueDate:record.dueDate,values:{reportProjectId:record.id,period:record.values.period||'',requestDate:policy.today(),dataCategory:record.values.dataCategory||'Market data'}},user,owner,member);
     submission.id=id;policy.event(submission,{eventId:randomUUID(),action:'create',note:'Collect the member submission for the linked report project.',eventTitle:'Market report input requested'},user);await insert(connection,id,submission);
    }
   }
   await connection.commit();res.status(201).json({id:record.id});
  }catch(error){if(connection)await connection.rollback();throw error;}finally{connection?.release();}
 });
 endpoint('post','/records/:id',async(req,res,user)=>{
  const body=req.body||{};requireThat(policy.uuid(req.params.id)&&policy.uuid(body.eventId)&&Number.isInteger(body.revision),'Reload the record before saving.',409);
  let connection,document,committed=false;
  try{
   connection=await pool.getConnection();await connection.beginTransaction();
   const record=await repository.read(connection,req.params.id,true);requireThat(policy.canRead(record,user),'Record unavailable.',404);
   const repeated=record.events.some(event=>event.id===body.eventId);
   requireThat(repeated||record.revision===body.revision,'The record changed. Reload before saving.',409);
   if(repeated){const event=record.events.find(event=>event.id===body.eventId);requireThat(String(event.actor)===String(user.id),'This update belongs to another employee.',403);await connection.commit();committed=true;return res.json({saved:true});}
   requireThat(policy.actions(record,user).includes(body.action),'This action is unavailable for your role or current stage.',403);
   const previous=structuredClone(record),context={};
   if(body.action==='assign'){context.owner=await repository.owner(connection,body.ownerId);if(user.coordinate&&!user.manage){const [roles]=await connection.execute('SELECT role_code FROM employee_roles WHERE employee_id=?',[Number(body.ownerId)]);requireThat(record.module==='design-work'&&roles.some(row=>['creative-communication-associate','graphic-designer'].includes(row.role_code)),'Coordinator may assign only eligible Designers.',403);}}
   if(['assignDesign','adoptDesign'].includes(body.action))Object.assign(context,await require('./report-production').designContext(connection,record,body,user,repository));
   if(body.action==='route')context.office=await repository.office(connection,body.officeId);
   if(body.action==='upload'){
    requireThat(policy.schema(record).categories.includes(body.category),'Select a document category.');
    document=await files.store(body.document,record.id,body.category);context.document=document;
    if(['Property photo','Event photo'].includes(body.category))requireThat(document.mime.startsWith('image/'),'Attach a photograph for this category.');
    if(['Final report','Design output'].includes(body.category)&&record.values.reportProjectId)requireThat(document.mime==='application/pdf','The report design output must be a PDF.');
    if(body.category==='Final report'||body.category?.endsWith('final PDF'))requireThat(document.mime==='application/pdf','The final market report must be a PDF.');
   }
   if(body.action==='loadQuarter')Object.assign(context,await require('./quarter-leads').load(connection,record,user));
   if(body.distributionOfficeId)context.distributionOffice=await repository.office(connection,body.distributionOfficeId);
   if(body.action==='generateReport'){
    requireThat(record.module==='lead-exchange'&&record.leadReferences?.length,'Link CRM leads before generating a quarterly report.');
    const cell=value=>'"'+String(value??'').replace(/^(?=[\s\u0000-\u001f]*[=+@-]|[\t\r\n])/,"'$&").replaceAll('"','""')+'"';
    const rows=[['CIRIL quarterly lead exchange - coordinator reporting scope',record.values.financialYear,record.values.quarter,record.officeName,'Selected vertical ID',record.verticalId],['CRM lead ID','Source office from CRM','Receiving office from CRM','Reported status','CRM created date','CRM vertical','Scope check'],...record.leadReferences.map(lead=>[lead.id,lead.giver,lead.receiver,lead.status,lead.createdDate||'Not supplied',lead.vertical||'Not supplied','Scope entered by coordinator; GM/SM must verify reporting eligibility'])];
    const data=Buffer.from('\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')).toString('base64');
    document=await files.store({name:`CIRIL-quarterly-exchange-${record.id}.csv`,data},record.id,'Quarterly report');context.document=document;
   }
   await repository.validateProgress(connection,record,body,user);
   const changed=policy.apply(record,body,user,context);
   if(changed){
    await repository.validateLinks(connection,record,user,previous);
    if(body.action==='edit'&&record.module==='market-reports'&&record.type==='annualCycle')await syncAnnualInputs(connection,record,user,await repository.owner(connection,record.ownerId));
    if(body.action==='assign'&&record.module==='design-work'&&record.values.reportProjectId){
     const parent=await repository.read(connection,record.values.reportProjectId,true);
     if(parent.designTaskId===record.id){
      parent.readers=[...new Set([...(parent.readers||[]).filter(id=>String(id)!==String(previous.ownerId)),record.ownerId,record.values.reviewerId])];
      await connection.execute('UPDATE operations_records SET payload=?,revision=revision+1 WHERE id=?',[JSON.stringify(parent),parent.id]);
     }
    }
    await connection.execute('UPDATE operations_records SET owner_id=?,office_id=?,payload=?,revision=revision+1,dedupe_key=? WHERE id=?',[record.ownerId,record.officeId,JSON.stringify(record),policy.dedupeKey(record),record.id]);
   }
   await connection.commit();committed=true;res.json({saved:true});
  }finally{if(connection&&!committed)await connection.rollback();connection?.release();if(document&&!committed)await files.remove(document.id);}
 });
 endpoint('get','/records/:id/documents/:file',async(req,res,user)=>{
  const record=await repository.read(pool,req.params.id);requireThat(policy.canRead(record,user),'Record unavailable.',404);
  const document=record.documents.find(item=>item.id===req.params.file);requireThat(document,'Document not found.',404);
  const inline=['application/pdf','image/png','image/jpeg'].includes(document.mime);
  res.set({'Content-Type':document.mime,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'",'Content-Disposition':`${inline?'inline':'attachment'}; filename="${document.name.replace(/[^\x20-\x7e]/g,'_')}"; filename*=UTF-8''${encodeURIComponent(document.name)}`});
  res.sendFile(path.join(files.root,document.id));
 });
};
