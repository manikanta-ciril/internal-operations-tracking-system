function requireThat(condition, message, status = 422) {
  if (!condition) throw Object.assign(new Error(message), {status});
}
function cents(value) {
  requireThat(typeof value === "string" && /^(0|[1-9]\d{0,8})(\.\d{1,2})?$/.test(value), "Enter an amount up to 999999999.99 with at most two decimal places.");
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
function date(value) {
  requireThat(typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value, "Choose a valid date.");
  return value;
}
function text(value, label) {
  requireThat(typeof value === "string" && value.trim().length >= 3 && value.length <= 2000, "Enter " + label + " (3?2000 characters).");
  return value.trim();
}
const reserved = receipt => ["Approved","Pending","Manager review"].includes(receipt.status);
function findReceipt(record,id) {
  const receipt=record.receipts.find(item=>item.id === id);
  requireThat(receipt,"Collection not found.",404);
  return receipt;
}
function apply(record, command, actor) {
  const before = structuredClone(record);
  if (command.action === "expectation") {
    requireThat(actor.manage, "Only GM/SM may set expected royalty.", 403);
    const expected = cents(command.amount);
    const committed = record.receipts.filter(reserved).reduce((sum,item) => sum + item.amountCents,0);
    requireThat(expected >= committed, "Expected royalty cannot be lower than approved and pending collections.");
    const percentage = Number(command.percentage ?? record.royaltyPercent ?? 7.5);
    requireThat(Number.isFinite(percentage) && percentage >= 7.5 && percentage <= 100, "Royalty percentage must be between 7.5 and 100.");
    record.expectedCents = expected;
    record.royaltyPercent = percentage;
    record.expectedDate = date(command.date || command.month + "-01");
    record.expectedMonth = record.expectedDate.slice(0,7);
    record.reason = text(command.reason, "the reason");
  } else if (["receipt","raise"].includes(command.action)) {
    requireThat(command.action === "raise" ? actor.lead : actor.manage, command.action === "raise" ? "Only Lead Managers may raise collection updates." : "Only GM/SM may attach proof and send collections to the Chairman.",403);
    requireThat(typeof command.id === "string" && /^[0-9a-f-]{36}$/i.test(command.id), "Invalid receipt identifier.");
    if (record.receipts.some(receipt => receipt.id === command.id)) return false;
    const amountCents = cents(command.amount);
    requireThat(amountCents > 0, "Received amount must be greater than zero.");
    const receivedDate = date(command.date);
    const today = new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
    requireThat(receivedDate <= today, "Received date cannot be in the future.");
    const committed = record.receipts.filter(reserved).reduce((sum,item) => sum + item.amountCents,0);
    requireThat(record.expectedCents !== null && amountCents + committed <= record.expectedCents, "Set expected royalty first. Approved and pending receipts cannot exceed it.");
    const raised = command.action === "raise";
    if(raised&&command.hasProof===true)requireThat(command.evidence?.id,"Attach the payment proof or choose No.");
    if(!raised)requireThat(command.evidence?.id && command.evidence?.name,"Attach a PDF, PNG or JPEG payment proof.");
    record.receipts.push({id:command.id,amountCents,date:receivedDate,reference:raised ? "" : text(command.reference,"the payment reference"),proof:command.evidence?.url,evidence:command.evidence,note:text(command.note,"the collection notes"),leadEvidence:raised ? command.evidence : undefined,communication:raised ? text(command.communication,"member communication details") : null,submittedBy:actor.id,submittedName:actor.name,submittedRole:raised ? "lead-manager" : "manager",status:raised ? "Manager review" : "Pending",at:new Date().toISOString()});
  } else if(command.action === "forward") {
    requireThat(actor.manage,"Only GM/SM may verify and forward collections.",403);
    const receipt=findReceipt(record,command.id);
    requireThat(["Manager review","Changes requested"].includes(receipt.status) || (receipt.status === "Pending" && !receipt.evidence),"This update is no longer awaiting manager verification.",409);
    const committed=record.receipts.filter(item=>item.id !== receipt.id && reserved(item)).reduce((sum,item)=>sum+item.amountCents,0);
    requireThat(record.expectedCents !== null && committed+receipt.amountCents<=record.expectedCents,"Collections cannot exceed expected royalty.");
    requireThat(command.evidence?.id || receipt.evidence?.id,"Attach payment proof before sending to Chairman.");
    const verifiedEvidence=command.evidence || receipt.evidence;
    if(receipt.evidence&&command.evidence)receipt.previousEvidence=[...(receipt.previousEvidence||[]),receipt.evidence];
    Object.assign(receipt,{reference:text(command.reference,"the payment reference"),managerNote:text(command.note,"manager verification notes"),proof:verifiedEvidence.url,evidence:verifiedEvidence,status:"Pending",forwardedBy:actor.id,forwardedName:actor.name,forwardedAt:new Date().toISOString()});
  } else if (command.action === "review") {
    requireThat(actor.chairman,"Only the Chairman may approve or return collections.",403);
    const receipt=findReceipt(record,command.id);
    requireThat(receipt.submittedBy !== actor.id && receipt.forwardedBy !== actor.id,"You cannot approve a collection you submitted or verified.",403);
    requireThat(receipt.status === "Pending","Collection is not awaiting Chairman review. Reload the record.",409);
    requireThat(["Approved","Changes requested"].includes(command.decision), "Choose a valid decision.");
    if(command.decision === "Approved") {
      requireThat(command.previewVerified,"Preview the attached payment proof before approving.");
      requireThat(command.confirmation === "i checked and approve this proof","Type: i checked and approve this proof");
      const approved = record.receipts.filter(item=>item.status === "Approved").reduce((sum,item)=>sum+item.amountCents,0);
      requireThat(record.expectedCents !== null && approved + receipt.amountCents <= record.expectedCents,"Approved receipts cannot exceed expected royalty.");
    }
    Object.assign(receipt, {status:command.decision,reviewNote:text(command.note,"review notes"),reviewedBy:actor.id,reviewedName:actor.name,reviewedAt:new Date().toISOString(),proofPreviewedAt:command.previewVerified ? new Date().toISOString() : null,confirmation:command.decision === "Approved" ? command.confirmation : null});
  } else requireThat(false, "Unknown collection action.");
  const changedReceipt=record.receipts.find(item=>item.id === command.id);
  record.audit.push({collection:changedReceipt ? {amountCents:changedReceipt.amountCents,status:changedReceipt.status,proofName:changedReceipt.evidence?.name} : null,action:command.action,actor:actor.id,name:actor.name,at:new Date().toISOString(),before:{expectedCents:before.expectedCents,expectedMonth:before.expectedMonth,expectedDate:before.expectedDate,royaltyPercent:before.royaltyPercent},after:{expectedCents:record.expectedCents,expectedDate:record.expectedDate,royaltyPercent:record.royaltyPercent},receiptId:command.id || null,reason:command.reason || command.note});
  return true;
}
module.exports = {requireThat,cents,date,apply,reserved};
