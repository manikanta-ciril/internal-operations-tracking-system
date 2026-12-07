const {accessActor}=require("./access");
const {requireThat,date}=require("./collection-policy");
const parse=value=>typeof value==="string"?JSON.parse(value):value;
function activity(rows,actor,day){
 const result=new Map();
 for(const row of rows){
  const record=parse(row.payload),events=row.kind==="followup"?record.history:record.audit;
  for(const [index,event] of (events||[]).entries()){
   if(String(event.actor)!==String(actor)||!event.at)continue;
   const when=new Date(event.at);if(!Number.isFinite(when.getTime()))continue;
   if(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(when)!==day)continue;
   const id=`membership:${row.cycle}:${row.kind}:${event.id||index}`;
   const labels={assign:"Assigned membership follow-up",update:"Recorded member contact",complete:"Closed membership follow-up",cancel:"Cancelled membership follow-up",raise:"Submitted membership payment update",receipt:"Submitted verified membership payment",forward:"Verified membership payment",review:"Recorded membership payment decision",expectation:"Updated annual membership fee",return:"Returned membership payment for correction",resubmit:"Resubmitted corrected membership payment"};
   result.set(id,{id,at:event.at,cycle:row.cycle,office:row.name,action:labels[event.action]||"Updated membership",outcome:event.note||event.reason||"",status:event.status||event.collection?.status||""});
  }
 }
 return [...result.values()].sort((a,b)=>a.at.localeCompare(b.at));
}
module.exports=function registerActivity(router,{pool}){
 router.get("/api/auth/crm/membership-activity",async(req,res)=>{
  try{
   const user=await accessActor(pool,req),day=date(req.query.date),employee=req.query.employeeId||String(user.id);
   requireThat(typeof employee==="string"&&employee.length<=100,"Choose a valid employee.",400);
   requireThat(employee===String(user.id)||user.manage||user.chairman,"You cannot view another employee's activity.",403);
   const [collections]=await pool.execute("SELECT c.lead_id AS cycle,c.payload,o.name FROM crm_membership_collections c JOIN member_offices o ON o.id=SUBSTRING_INDEX(c.lead_id,'-',1)");
   const [followups]=await pool.execute("SELECT f.cycle_id AS cycle,f.payload,o.name FROM membership_followups f JOIN member_offices o ON o.id=SUBSTRING_INDEX(f.cycle_id,'-',1)");
   res.set("Cache-Control","no-store").json({date:day,data:activity([...collections.map(row=>({...row,kind:"collection"})),...followups.map(row=>({...row,kind:"followup"}))],employee,day)});
  }catch(error){res.status(error.status||503).json({message:error.status?error.message:"Membership activity could not be loaded. Retry shortly."});}
 });
};
module.exports.activity=activity;
