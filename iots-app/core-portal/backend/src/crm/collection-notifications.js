const {grantClause}=require("./access");
async function notifyCollection(connection,{record,command,actor,leadId}){
 const receipt=record.receipts.find(item=>item.id===command.id);
 if(!receipt||!["raise","receipt","forward","review"].includes(command.action))return;
 const reference="Lead "+leadId;
 const source=require("./sync").sourceKey();
 async function notify(employeeId,title,message){
  await connection.execute(`INSERT INTO employee_notifications(employee_id,title,message)
   SELECT e.id,?,? FROM employees e WHERE e.id=? AND (
    EXISTS (SELECT 1 FROM employee_roles er WHERE er.employee_id=e.id AND er.role_code IN ('general-manager','senior-manager','chairman'))
    OR (EXISTS (SELECT 1 FROM employee_roles er WHERE er.employee_id=e.id AND er.role_code='lead-manager')
      AND EXISTS (SELECT 1 FROM crm_synced_leads l WHERE l.source_key=? AND l.generation=(SELECT generation FROM crm_sync_state WHERE source_key=?) AND l.id=? AND ${grantClause()})))`,[title,message.slice(0,500),employeeId,source,source,leadId,employeeId]);
 }
 const amount=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(receipt.amountCents/100);
 let recipients=[],title,message;
 if(command.action==="raise"){
  const [managers]=await connection.execute("SELECT DISTINCT employee_id FROM employee_roles WHERE role_code IN ('general-manager','senior-manager')");
  recipients=managers.map(row=>row.employee_id);
  title="Collection awaiting GM/SM verification";
  message=`${reference}: ${receipt.submittedName} reported ${amount}. Check the collection details and payment proof.`;
 }else if(["receipt","forward"].includes(command.action)){
  const [chairmen]=await connection.execute("SELECT DISTINCT employee_id FROM employee_roles WHERE role_code='chairman'");
  recipients=chairmen.map(row=>row.employee_id);
  title="Collection awaiting Chairman approval";
  message=`${reference}: ${actor.name} verified ${amount}. Review the payment proof and verification notes.`;
 }else{
  recipients=[receipt.forwardedBy,receipt.submittedBy];
  title=receipt.status==="Approved"?"Collection reviewed: Chairman approved":"Collection reviewed: changes requested";
  message=`${reference}: ${actor.name} ${receipt.status==="Approved"?"approved":"returned"} ${amount}. ${receipt.reviewNote}`;
 }
 for(const employeeId of new Set(recipients.filter(id=>id&&id!==actor.id))){
  await notify(employeeId,title,message);
 }
 if(command.action==="forward"&&receipt.submittedRole==="lead-manager"&&receipt.submittedBy!==actor.id){
  await notify(receipt.submittedBy,"Collection verified by GM/SM",`${reference}: ${actor.name} verified ${amount} and sent it to the Chairman. Awaiting final approval.`);
 }
}
module.exports={notifyCollection};
