const {accessActor,lockLeadAccess,limited,grantClause}=require('./access');
const {requireThat}=require('./collection-policy');
const {readSnapshot}=require('./snapshot');
const policy=require('./lead-followup-policy');
const parse=value=>typeof value==='string'?JSON.parse(value):value;
module.exports=function register(router,{pool}){
  router.get('/api/auth/crm/lead-followups',async(req,res)=>{
    try{
      const user=await accessActor(pool,req),rawIds=String(req.query.ids||'').split(',');
      requireThat(rawIds.length<=100&&rawIds.every(id=>/^\d{1,32}$/.test(id)),'Choose valid lead IDs.',400);
      const ids=[...new Set(rawIds)];
      const source=require('./sync').sourceKey();
      const [rows]=await pool.execute('SELECT f.lead_id,f.payload FROM crm_lead_followups f JOIN crm_synced_leads l ON l.id=f.lead_id WHERE l.source_key=? AND l.generation=(SELECT generation FROM crm_sync_state WHERE source_key=?) AND f.lead_id IN ('+ids.map(()=>'?').join(',')+')'+(limited(user)?' AND '+grantClause():''),[source,source,...ids,...(limited(user)?[user.id]:[])]);
      res.set('Cache-Control','no-store').json({data:rows.map(row=>{
        const record=parse(row.payload),contacts=record.history.filter(event=>event.action==='contact').sort((a,b)=>b.contactDate.localeCompare(a.contactDate));
        const open=Object.values(record.open||{}).sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
        return {leadId:String(row.lead_id),lastContact:contacts[0]?.contactDate||null,nextFollowup:open[0]||null,openCount:open.length};
      })});
    }catch(error){res.status(error.status||503).json({message:error.status?error.message:'Communication summaries could not be loaded.'});}
  });
  const base='/api/auth/crm/lead-followups/:id';
  function endpoint(method,handler){router[method](base,async(req,res)=>{
    try{
      requireThat(/^\d{1,32}$/.test(req.params.id),'Choose a valid lead.',400);
      const user=await accessActor(pool,req);
      await readSnapshot(pool,req.params.id,{},user);
      res.set('Cache-Control','no-store');await handler(req,res,user);
    }catch(error){res.status(error.status||503).json({message:error.status?error.message:'Lead communication could not be saved. Reload and retry.'});}
  });}
  endpoint('get',async(req,res,user)=>{
    const [[row]]=await pool.execute('SELECT revision,payload FROM crm_lead_followups WHERE lead_id=?',[req.params.id]);
    res.json({record:row?{...parse(row.payload),revision:row.revision}:{history:[],open:{},revision:0},permissions:user});
  });
  endpoint('post',async(req,res,user)=>{
    requireThat(user.lead||user.manage,'Your role may view communication but cannot update it.',403);
    const body=req.body||{};requireThat(Number.isInteger(body.revision),'Reload before saving.',409);
    let connection;
    try{
      connection=await pool.getConnection();await connection.beginTransaction();
      await lockLeadAccess(connection,user,req.params.id);
      await connection.execute('INSERT IGNORE INTO crm_lead_followups(lead_id,payload) VALUES (?,?)',[req.params.id,JSON.stringify({history:[],open:{}})]);
      const [[row]]=await connection.execute('SELECT revision,payload FROM crm_lead_followups WHERE lead_id=? FOR UPDATE',[req.params.id]);
      const record=parse(row.payload),duplicate=record.history.some(event=>event.id===body.eventId);
      requireThat(duplicate||body.revision===row.revision,'Communication changed. Reload before saving.',409);
      const changed=policy.apply(record,body,user);
      if(changed)await connection.execute('UPDATE crm_lead_followups SET payload=?,revision=revision+1 WHERE lead_id=?',[JSON.stringify(record),req.params.id]);
      await connection.commit();res.json({record:{...record,revision:row.revision+(changed?1:0)},permissions:user});
    }catch(error){if(connection)await connection.rollback();throw error;}finally{connection?.release();}
  });
};
