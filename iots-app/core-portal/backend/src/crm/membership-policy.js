const policy=require("./collection-policy");
function apply(record,command,actor){
  policy.requireThat(actor.manage,"GM/SM handles membership fees and accounts verification. Lead Managers handle post-payment coordination.",403);
  policy.requireThat(["expectation","accountsPayment","paymentStatus"].includes(command.action),"GM/SM records accounts-verified payments; collection claims and Chairman approval are not used.",400);
  if(["accountsPayment","paymentStatus"].includes(command.action))return require("./royalty-coordination").apply(record,command,actor);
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
