const {requireThat,date}=require("./collection-policy");
const {accessActor,limited}=require("./access");
const parse=value=>typeof value==="string"?JSON.parse(value):value;
const validCycle=id=>/^\d{16}-20\d{2}$/.test(id);
const note=value=>{requireThat(typeof value==="string"&&value.trim().length>=3&&value.length<=2000,"Describe the follow-up (3-2000 characters).");return value.trim();};
function applyFollowup(record,body,user,employee){
 requireThat(typeof body.id==="string"&&/^[0-9a-f-]{36}$/i.test(body.id),"Invalid update identifier.");
 if(record.history.some(entry=>entry.id===body.id)){requireThat(record.history.find(entry=>entry.id===body.id).actor===user.id,"This update belongs to another employee.",403);return false;}
 const message=note(body.note);
 if(body.action==="assign"){
  requireThat(user.manage,"Only GM/SM may flag or assign membership follow-ups.",403);
  requireThat(employee,"Choose an employee with the Lead Manager role.");
  requireThat(["Agreement signatures","Member name formatting","WhatsApp group addition","Welcome stationery"].includes(body.type),"Choose a follow-up purpose.");
  Object.assign(record,{assignedTo:employee.id,assignedName:employee.name,type:body.type,dueDate:date(body.dueDate),status:"Open",requestedBy:user.id,requestedName:user.name,requestNote:message});
 }else if(body.action==="update"){
  requireThat(user.lead&&record.assignedTo===user.id,"Only the assigned Lead Manager may record contact updates.",403);
  requireThat(!["Completed","Cancelled"].includes(record.status)&&record.assignedTo,"This follow-up is closed. Ask a manager to reopen it.",409);
  requireThat(["Contacted","Awaiting signature","Awaiting member details","Callback requested","Ready for review"].includes(body.status),"Choose a contact outcome.");
  Object.assign(record,{status:body.status,dueDate:date(body.dueDate)});
 }else if(["complete","cancel"].includes(body.action)){
  requireThat(user.manage,"Only GM/SM may close membership follow-ups.",403);
  requireThat(record.assignedTo&&!['Completed','Cancelled'].includes(record.status),"This follow-up is already closed or has not been assigned.",409);
  record.status=body.action==="complete"?"Completed":"Cancelled";
 }else requireThat(false,"Choose a valid follow-up action.",400);
 record.history.push({id:body.id,action:body.action,actor:user.id,name:user.name,at:new Date().toISOString(),note:message,status:record.status,dueDate:record.dueDate,assignedTo:record.assignedTo,assignedName:record.assignedName,type:record.type});
 return true;
}
async function authorize(pool,user,cycle,lock=false){
 if(!limited(user))return;
 const [[row]]=await pool.execute("SELECT payload FROM membership_followups WHERE cycle_id=?"+(lock?" FOR UPDATE":""),[cycle]);
 const record=row&&parse(row.payload);
 requireThat(record&&record.assignedTo===user.id&&record.status!=="Cancelled","This member office is not assigned to you.",403);
}
function register(router,{pool}){
 router.post("/api/auth/crm/membership-followups/:id",async(req,res)=>{
  let connection;
  try{
   const user=await accessActor(pool,req),cycle=req.params.id,body=req.body||{};
   requireThat(validCycle(cycle),"Choose a valid member office and year.",400);
   requireThat(Number.isInteger(body.revision),"Reload the follow-up before saving.",409);
   const [[office]]=await pool.execute("SELECT id FROM member_offices WHERE id=?",[cycle.split("-")[0]]);requireThat(office,"Member office not found.",404);
   connection=await pool.getConnection();await connection.beginTransaction();
   await authorize(connection,user,cycle,true);
   await connection.execute("INSERT IGNORE INTO membership_followups(cycle_id,payload) VALUES (?,?)",[cycle,JSON.stringify({history:[]})]);
   const [[row]]=await connection.execute("SELECT revision,payload FROM membership_followups WHERE cycle_id=? FOR UPDATE",[cycle]);
   const record=parse(row.payload),duplicate=record.history.some(entry=>entry.id===body.id);
   requireThat(duplicate||body.revision===row.revision,"This follow-up changed. Reload before saving.",409);
   let employee;
   if(body.action==="assign"){
    requireThat(user.manage,"Only GM/SM may assign follow-ups.",403);
    await require("./membership-payment-gate").requirePaidMembership(connection,cycle.split("-")[0],cycle.split("-")[1]);
    const [[target]]=await connection.execute("SELECT e.id,e.name FROM employees e JOIN employee_roles er ON er.employee_id=e.id WHERE e.id=? AND er.role_code='lead-manager'",[typeof body.employeeId==="string"?body.employeeId:""]);employee=target;
   }
   const changed=applyFollowup(record,body,user,employee);
   if(changed)await connection.execute("UPDATE membership_followups SET payload=?,revision=revision+1 WHERE cycle_id=?",[JSON.stringify(record),cycle]);
   await connection.commit();res.set("Cache-Control","no-store").json({saved:true,record:{...record,revision:row.revision+(changed?1:0)}});
  }catch(error){if(connection)await connection.rollback();res.status(error.status||503).json({message:error.status?error.message:"Follow-up could not be saved. Reload and retry."});}finally{connection?.release();}
 });
}
module.exports={register,authorize,applyFollowup,parse};
