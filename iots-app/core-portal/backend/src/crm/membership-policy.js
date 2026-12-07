const policy=require("./collection-policy");
function apply(record,command,actor){
  if(["return","resubmit"].includes(command.action)){
    const receipt=record.receipts.find(item=>item.id===command.id);
    policy.requireThat(receipt,"Collection not found.",404);
    policy.requireThat(typeof command.note==="string"&&command.note.trim().length>=3&&command.note.length<=2000,"Enter correction notes (3-2000 characters).");
    if(command.action==="return"){
      policy.requireThat(actor.manage,"Only GM/SM may return a membership update.",403);
      policy.requireThat(receipt.status==="Manager review","Update is no longer awaiting GM/SM.",409);
      Object.assign(receipt,{status:"Changes requested",returnTo:"Lead Manager",returnNote:command.note.trim(),returnedBy:actor.id,returnedAt:new Date().toISOString()});
    }else{
      policy.requireThat(actor.lead&&receipt.submittedBy===actor.id,"Only the submitting Lead Manager may resubmit.",403);
      policy.requireThat(receipt.status==="Changes requested"&&receipt.returnTo==="Lead Manager","This update is not awaiting your correction.",409);
      const committed=record.receipts.filter(item=>item.id!==receipt.id&&policy.reserved(item)).reduce((sum,item)=>sum+item.amountCents,0);
      policy.requireThat(record.expectedCents!==null&&committed+receipt.amountCents<=record.expectedCents,"Approved and pending payments cannot exceed the annual fee.");
      Object.assign(receipt,{status:"Manager review",note:command.note.trim(),returnTo:null,resubmittedAt:new Date().toISOString()});
    }
    record.audit.push({action:command.action,actor:actor.id,name:actor.name,at:new Date().toISOString(),receiptId:receipt.id,reason:command.note.trim(),collection:{amountCents:receipt.amountCents,status:receipt.status}});
    return true;
  }
  if(command.action!=="expectation"){
    policy.requireThat(["receipt","raise","forward","review"].includes(command.action),"Choose a valid membership action.",400);
    try{const changed=policy.apply(record,command,actor);if(command.action==="review"&&command.decision==="Changes requested")record.receipts.find(item=>item.id===command.id).returnTo="GM/SM";return changed;}catch(error){error.message=error.message.replaceAll("expected royalty","annual membership fee");throw error;}
  }
  policy.requireThat(actor.manage,"Only GM/SM may set annual membership fees.",403);
  const amount=policy.cents(command.amount),due=policy.date(command.date);
  policy.requireThat(due.slice(0,4)===String(record.year),"Choose a due date within this membership year.");
  const committed=record.receipts.filter(policy.reserved).reduce((sum,item)=>sum+item.amountCents,0);
  policy.requireThat(amount>=committed,"Annual fee cannot be lower than approved and pending collections.");
  policy.requireThat(typeof command.reason==="string"&&command.reason.trim().length>=3&&command.reason.length<=2000,"Enter the reason for changing the fee (3-2000 characters).");
  const before={expectedCents:record.expectedCents,expectedDate:record.expectedDate};
  Object.assign(record,{expectedCents:amount,expectedDate:due,expectedMonth:due.slice(0,7)});
  record.audit.push({action:"expectation",actor:actor.id,name:actor.name,at:new Date().toISOString(),before,after:{expectedCents:amount,expectedDate:due},reason:command.reason.trim()});
  return true;
}
module.exports={apply};
