const {randomUUID}=require('node:crypto');
const repository=require('./repository'),policy=require('./policy');
const {definitions,verticals}=require('./definitions');
module.exports=function(router,{pool}){
 router.post('/api/auth/operations/presentation-demo',async(req,res)=>{
  let connection;
  try{
   if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress))return res.status(403).json({message:'Presentation data is available locally only.'});
   const actor=await repository.actor(pool,req.session.employee_id);
   if(!actor.lead)return res.status(403).json({message:'Only the Lead Manager can add this presentation set.'});
   connection=await pool.getConnection();await connection.beginTransaction();
   await connection.query('SELECT id FROM employees WHERE id=? FOR UPDATE',[actor.id]);
   const [[existing]]=await connection.query("SELECT COUNT(*) n FROM operations_records WHERE owner_id=? AND JSON_UNQUOTE(JSON_EXTRACT(payload,'$.presentationDemo'))='lead-overview-v1'",[actor.id]);
   if(existing.n){await connection.commit();return res.json({message:`Presentation data already available (${existing.n} sample records).`});}
   const [offices]=await connection.query('SELECT id,name FROM member_offices ORDER BY name LIMIT 7');
   if(!offices.length)throw Error('No member offices available');
   const date=policy.today(),past=new Date(date+'T12:00:00Z');past.setUTCDate(past.getUTCDate()-2);const overdue=past.toISOString().slice(0,10);
   let added=0;
   for(const [module,definition] of Object.entries(definitions)){
    if(module==='instructions')continue;
    const choices=Object.entries(definition.types).filter(([,def])=>!def.managementCreate&&!def.fields.some(f=>f.required&&['record','records'].includes(f.type)));
    const preferred=choices.find(([key])=>['request','posted','conversation','subscription','vertical','summary','annual','stationery'].includes(key))||choices[0];if(!preferred)continue;
    const [type,def]=preferred;
    for(let i=0;i<3;i++){
     const office=offices[(added+i)%offices.length],values={description:'Presentation sample only. Demonstrates coordination and review tracking.',contactPerson:'Member representative (sample)',contactDetails:'demo@example.com'};
     for(const f of def.fields){if(!f.required)continue;values[f.key]=f.type==='select'?f.options[0]:f.type==='date'?date:f.type==='year'?date.slice(0,4):f.type==='offices'?[String(office.id)]:f.type==='office'?String(office.id):f.type==='leads'?[]:['number','money'].includes(f.type)?'25000':f.type==='url'?'https://officespace.ciril.in/Bengaluru/office-spaces/HMTowers/433':f.type==='email'?'demo@example.com':f.key==='period'?date.slice(0,7):'Presentation sample';}
     if(module==='market-reports'){values.periodType='Month';values.period=date.slice(0,7);values.requestDate=date;}
     const record=policy.create({module,type,title:`[DEMO] ${definition.title} — ${office.name}`,verticalId:(def.allowedVerticals||verticals.map(v=>v.id))[added% (def.allowedVerticals||verticals).length],dueDate:i===0?overdue:date,values},actor,actor,office);
     record.id=randomUUID();record.presentationDemo='lead-overview-v1';
     if(i===1&&def.stages.length>2)record.stage=def.stages[1];
     if(i===2&&def.reviews.length){record.stage=def.reviews[0];record.review=added%2?'Chairman':'GM/SM';}
     policy.event(record,{eventId:randomUUID(),action:'create',note:'Presentation sample. No actual payment, publication or approval is claimed.'},actor);
     await connection.execute('INSERT INTO operations_records(id,module_key,owner_id,created_by,office_id,payload,dedupe_key) VALUES (?,?,?,?,?,?,NULL)',[record.id,module,actor.id,actor.id,String(office.id),JSON.stringify(record)]);added++;
    }
   }
   await connection.commit();res.json({message:`Added ${added} clearly labelled presentation records. Open the sidebar pages to review them.`});
  }catch(error){if(connection)await connection.rollback();res.status(400).json({message:error.message||'Unable to add presentation data.'});}finally{connection?.release();}
 });
};
