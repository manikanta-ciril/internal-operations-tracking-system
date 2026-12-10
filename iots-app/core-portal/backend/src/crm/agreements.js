const {randomUUID}=require('node:crypto');
const path=require('node:path');
const {accessActor}=require('./access');
const {requireThat,date}=require('./collection-policy');
const policy=require('./agreement-policy');
const {annualPeriod,businessToday}=require('./agreement-period');
const evidence=require('./collection-evidence');
const parse=value=>typeof value==='string'?JSON.parse(value):value;
const base='/api/auth/crm/membership-agreements';
module.exports=function register(router,{pool}) {
  function endpoint(method,suffix,handler) {
    router[method](base+suffix,async(req,res)=>{try {const user=await accessActor(pool,req);res.set('Cache-Control','no-store');await handler(req,res,user);}catch(error){res.status(error.status||(error.code==='ER_DUP_ENTRY'?409:503)).json({message:error.status?error.message:error.code==='ER_DUP_ENTRY'?'A renewal already exists for this agreement. Reload to open it.':'Agreement could not be saved. Reload and retry.'});}});
  }
  endpoint('get','',async(req,res,user)=>{
    const [rows]=await pool.execute('SELECT id,revision,payload FROM membership_agreements ORDER BY created_at DESC');
    const [offices]=await pool.execute('SELECT id,name,zone,location FROM member_offices WHERE active=TRUE ORDER BY name');
    const [employees]=await pool.execute("SELECT DISTINCT e.id,e.name FROM employees e JOIN employee_roles r ON r.employee_id=e.id WHERE r.role_code='lead-manager' ORDER BY e.name");
    res.json({permissions:user,offices,employees,data:rows.map(row=>({...parse(row.payload),id:row.id,revision:row.revision})).filter(record=>policy.canRead(record,user)).map(record=>({...record,owner:policy.owner(record),actions:policy.actions(record,user)}))});
  });
  endpoint('post','',async(req,res,user)=>{
    requireThat(user.manage,'GM/SM creates the Legal-prepared agreement and assigns signature coordination.',403);
    const body=req.body||{};
    requireThat(/^[a-f0-9-]{36}$/i.test(body.eventId||''),'Invalid creation identifier.',400);
    const [[existing]]=await pool.execute('SELECT payload FROM membership_agreements WHERE id=?',[body.eventId]);
    if(existing){requireThat(String(parse(existing.payload).history[0].actor)===String(user.id),'Creation identifier already used.',409);return res.json({id:body.eventId});}
    const [[office]]=await pool.execute('SELECT id,name FROM member_offices WHERE id=? AND active=TRUE',[String(body.officeId||'')]);
    requireThat(office,'Select an active member office.');
    const employeeId=user.manage||user.chairman?Number(body.employeeId):user.id;
    const [[employee]]=await pool.execute("SELECT e.id,e.name FROM employees e JOIN employee_roles r ON r.employee_id=e.id WHERE e.id=? AND r.role_code='lead-manager'",[employeeId||0]);
    requireThat(employee,'Select a Lead & Operations Manager.');
    requireThat(typeof body.reference==='string'&&body.reference.trim().length>=3&&body.reference.length<=100,'Enter an agreement reference (3–100 characters).');
    requireThat(typeof body.note==='string'&&body.note.trim().length>=3&&body.note.length<=2000,'Enter preparation instructions.');
    const {startDate,endDate}=annualPeriod(body.startDate,body.endDate);
    requireThat(!body.agreementType||['New membership','Renewal','Addendum'].includes(body.agreementType),'Select the agreement type.');
    if(body.previousAgreementId){
      const [[previous]]=await pool.execute('SELECT payload FROM membership_agreements WHERE id=?',[body.previousAgreementId]);
      requireThat(previous,'Previous agreement not found.',404);const prior=parse(previous.payload);
      requireThat(policy.canRead(prior,user)&&['Fully signed','Archived'].includes(prior.status),'Only an authorised completed agreement may be renewed.',403);
      const end=new Date(prior.endDate+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+1);
      requireThat(startDate===end.toISOString().slice(0,10)&&String(office.id)===String(prior.officeId),'Renewal must continue the same office agreement from its next annual renewal date.');
    }
    const paymentCycleId=await require('./membership-payment-gate').requirePaidMembership(pool,office.id,startDate.slice(0,4));
    const id=body.eventId,record={officeId:String(office.id),officeName:office.name,reference:body.reference.trim(),startDate,endDate,dueDate:date(body.dueDate),assignedTo:employee.id,assignedName:employee.name,status:'Preparation',documents:[],history:[{id:randomUUID(),action:'assign',title:'Membership agreement assigned',actor:user.id,name:user.name,at:new Date().toISOString(),note:body.note.trim(),status:'Preparation',assignedTo:employee.id}]};
    let document;
    record.workflowVersion=2;record.signatures={};record.paymentCycleId=paymentCycleId;
    record.agreementType=body.previousAgreementId?'Renewal':body.agreementType||'New membership';record.preparedDate=date(body.preparedDate||businessToday());requireThat(record.preparedDate<=businessToday(),'Prepared date cannot be in the future.');
    if(body.previousAgreementId)record.previousAgreementId=body.previousAgreementId;
    try {
      if(body.document){
        requireThat(user.lead||user.manage,'Only Lead & Operations Managers and GM/SM may upload agreement documents.',403);
        document=await evidence.storeEvidence(body.document,id,base);
        record.documents.push({...document,title:document.name,version:1,kind:'Draft',by:user.name,at:new Date().toISOString()});
        record.history.push({id:randomUUID(),action:'uploadDraft',title:'Agreement draft uploaded',actor:user.id,name:user.name,at:new Date().toISOString(),note:'Initial draft attached when the agreement was created.',status:'Preparation'});
      }
      await pool.execute('INSERT INTO membership_agreements(id,office_id,payload,previous_agreement_id) VALUES (?,?,?,?)',[id,String(office.id),JSON.stringify(record),body.previousAgreementId||null]);
    }catch(error){if(document)await evidence.removeEvidence(document.id);throw error;}
    res.status(201).json({id});
  });
  endpoint('post','/:id',async(req,res,user)=>{
    let connection,document,committed=false;
    try {
      const body=req.body||{};
      requireThat(/^[a-f0-9-]{36}$/i.test(req.params.id),'Invalid agreement.',400);
      requireThat(Number.isInteger(body.revision)&&/^[a-f0-9-]{36}$/i.test(body.eventId||''),'Reload before saving.',409);
      connection=await pool.getConnection();await connection.beginTransaction();
      const [[row]]=await connection.execute('SELECT revision,payload FROM membership_agreements WHERE id=? FOR UPDATE',[req.params.id]);
      requireThat(row,'Agreement not found.',404);const record=parse(row.payload);
      requireThat(policy.canRead(record,user),'Agreement is not assigned to you.',403);
      if(record.history.some(event=>event.id===body.eventId&&String(event.actor)===String(user.id))){await connection.commit();committed=true;return res.json({saved:true});}
      requireThat(row.revision===body.revision,'Agreement changed. Reload before saving.',409);
      requireThat(policy.actions(record,user).includes(body.action),'This action is unavailable at this stage.',403);
      let employee;
      if(body.action==='assign') {const [[target]]=await connection.execute("SELECT e.id,e.name FROM employees e JOIN employee_roles r ON r.employee_id=e.id WHERE e.id=? AND r.role_code='lead-manager'",[Number(body.employeeId)||0]);employee=target;}
      if(['uploadDraft','uploadSigned','uploadSupporting'].includes(body.action))document=await evidence.storeEvidence(body.document,req.params.id,base);
      policy.apply(record,body,user,employee,document);
      await connection.execute('UPDATE membership_agreements SET payload=?,revision=revision+1 WHERE id=?',[JSON.stringify(record),req.params.id]);
      await connection.commit();committed=true;res.json({saved:true});
    }finally {if(connection&&!committed)await connection.rollback();connection?.release();if(document&&!committed)await evidence.removeEvidence(document.id);}
  });
  endpoint('get','/:id/evidence/:file',async(req,res,user)=>{
    const [[row]]=await pool.execute('SELECT payload FROM membership_agreements WHERE id=?',[req.params.id]);
    requireThat(row,'Agreement not found.',404);const record=parse(row.payload);
    requireThat(policy.canRead(record,user),'Agreement is not assigned to you.',403);
    const document=record.documents.find(item=>item.id===req.params.file);requireThat(document,'Document not found.',404);
    res.set({'Content-Type':document.type,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'",'Content-Disposition':`inline; filename="${document.name.replace(/["\r\n]/g,'_')}"`});
    res.sendFile(path.join(evidence.root,document.id));
  });
};
