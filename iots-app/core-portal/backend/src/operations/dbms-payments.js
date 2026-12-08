const {requireThat,date}=require('../crm/collection-policy');
const repository=require('./repository');
const policy=require('./policy');
const membership=require('../crm/membership-policy');

function apply(record,command,actor){
  if(command.action==='expectation'){
    const due=date(command.date);
    requireThat(record.periodStart&&record.periodEnd,'Save the annual subscription dates first.');
    requireThat(due>=record.periodStart&&due<=record.periodEnd,'Choose a due date within the subscription term.');
    record.year=Number(due.slice(0,4));
  }
  try{return membership.apply(record,command,actor);}
  catch(error){error.message=error.message.replaceAll('annual membership fee','DBMS subscription fee').replaceAll('annual fee','subscription fee').replaceAll('membership update','subscription update');throw error;}
}
module.exports=function register(router,{pool}){
  router.get('/api/auth/crm/dbms-collections',async(req,res)=>{
    try{
      const user=await repository.actor(pool,req.session.employee_id);
      requireThat(user.lead||user.manage||user.chairman,'Subscription payments are unavailable for your role.',403);
      const sources=(await repository.list(pool,user)).filter(record=>record.module==='dbms-subscriptions'&&record.type==='subscription');
      const allowed=new Set(sources.map(record=>record.id));
      const [rows]=await pool.execute('SELECT lead_id,payload FROM crm_dbms_collections');
      res.set('Cache-Control','no-store').json({data:rows.filter(row=>allowed.has(row.lead_id)).map(row=>({id:row.lead_id,...repository.parse(row.payload)}))});
    }catch(error){res.status(error.status||503).json({message:error.status?error.message:'Subscription payments could not be loaded. Retry.'});}
  });
  async function authorize(user,id,connection=pool,command){
    const source=await repository.read(connection,id,connection!==pool);
    requireThat(source.module==='dbms-subscriptions'&&source.type==='subscription'&&policy.canRead(source,user),'Subscription unavailable.',404);
    if(command&&['expectation','raise','receipt'].includes(command.action))requireThat(['Interested','Agreement pending','Payment pending','Active'].includes(source.stage),'Record member interest before setting a subscription fee or reporting payment.');
    return source;
  }
  require('../crm/collections')(router,{pool,ledger:{
    table:'crm_dbms_collections',base:'/api/auth/crm/dbms-collections',validId:policy.uuid,apply,
    authorize,
    defaults:async (id,connection=pool)=>{
      const source=await repository.read(connection,id);
      return {officeId:source.officeId,periodStart:source.values.subscriptionStart||null,periodEnd:source.values.subscriptionEnd||null,year:Number(source.values.subscriptionStart?.slice(0,4)),expectedCents:null,expectedDate:null,expectedMonth:null,receipts:[],audit:[]};
    },
  }});
};
module.exports.apply=apply;
