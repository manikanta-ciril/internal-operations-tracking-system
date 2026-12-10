const {requireThat,date}=require('./collection-policy');
const {annualPeriod,businessToday}=require('./agreement-period');
const same=(a,b)=>String(a)===String(b);
const final=new Set(['Fully signed','Archived','Rejected']);
function actions(record,user){
 const assigned=same(record.assignedTo,user.id),worker=user.manage||user.lead&&assigned;
 if(record.status==='Archived')return [];
 const result=[];
 if(user.manage&&!final.has(record.status)){result.push('assign');if(!['Preparation','Returned for correction'].includes(record.status))result.push('requestNewDraft');}
 if(worker&&!['Rejected'].includes(record.status))result.push('uploadSupporting');
 if(['Preparation','Returned for correction'].includes(record.status)&&user.manage)result.push('edit','uploadDraft','handoffSignatures');
 if((record.status==='Ready to send'||record.status==='Partially signed'&&!record.sentDate&&!record.signatures?.member)&&worker)result.push('sent');
 if(['Ready to send','Awaiting signature','Partially signed'].includes(record.status)&&worker){result.push('followup');if(!record.signatures?.member||!record.signatures?.chairman)result.push('recordSignature');}
 if(['Ready to send','Awaiting signature','Partially signed'].includes(record.status)&&user.chairman&&!record.signatures?.chairman)result.push('recordSignature');
 if(worker&&record.signatures?.member&&record.signatures?.chairman&&['Awaiting signature','Partially signed','Signed copy correction'].includes(record.status))result.push('uploadSigned');
 if(record.status==='Signed copy under review'&&user.manage)result.push('approve','return');
 if(record.status==='Fully signed'&&user.manage)result.push('archive','designateFinal');
 return result;
}
function apply(record,body,user,employee,document){
 requireThat(actions(record,user).includes(body.action),'This signature action is unavailable for your role or stage.',403);
 requireThat(typeof body.note==='string'&&body.note.trim().length>=3&&body.note.length<=2000,'Enter the update or handoff notes.');
 const action=body.action;
 if(action==='assign'){requireThat(employee,'Select a Lead & Operations Manager.');record.assignedTo=employee.id;record.assignedName=employee.name;record.dueDate=date(body.dueDate);}
 if(action==='edit'){requireThat(typeof body.reference==='string'&&body.reference.trim().length>=3&&body.reference.length<=100,'Enter an agreement reference.');if(record.previousAgreementId)requireThat(body.startDate===record.startDate&&body.endDate===record.endDate,'Linked renewal dates cannot change.');Object.assign(record,{reference:body.reference.trim(),...annualPeriod(body.startDate,body.endDate)});}
 if(['uploadDraft','uploadSupporting','uploadSigned'].includes(action)){
  requireThat(document,'Attach the agreement document.');
  requireThat(body.documentTitle===undefined||typeof body.documentTitle==='string'&&body.documentTitle.length<=160,'Document title is too long.');
  record.documents.push({...document,title:body.documentTitle?.trim()||document.name,version:record.documents.length+1,kind:action==='uploadDraft'?'Draft':action==='uploadSigned'?'Signed copy':'Supporting document',by:user.name,at:new Date().toISOString()});
  if(action==='uploadDraft'){record.signatures={};delete record.approvedDraftId;}
  if(action==='uploadSigned')record.status='Signed copy under review';
 }
 if(action==='handoffSignatures'){
  const draft=[...record.documents].reverse().find(doc=>doc.kind==='Draft');requireThat(draft,'Upload the Legal-prepared agreement first.');
  const prepared=date(body.legalPreparedDate);requireThat(prepared<=businessToday(),'Legal preparation date cannot be in the future.');
  record.legalPreparedDate=prepared;record.approvedDraftId=draft.id;record.signatures={};record.status='Ready to send';record.dueDate=date(body.dueDate);
 }
 if(action==='sent'){requireThat(typeof body.contact==='string'&&body.contact.trim().length>=3&&body.contact.length<=300,'Record the member recipient.');record.sentDate=date(body.sentDate);requireThat(record.sentDate<=businessToday(),'Sent date cannot be in the future.');record.sentTo=body.contact.trim();record.dueDate=date(body.dueDate);record.status=record.signatures?.member||record.signatures?.chairman?'Partially signed':'Awaiting signature';}
 if(action==='recordSignature'){
  requireThat(['member','chairman'].includes(body.signer),'Select the signature received.');
  requireThat(!user.chairman||body.signer==='chairman','Chairman can confirm only their own signature.',403);
  const signed=date(body.signedDate);requireThat(signed<=businessToday(),'Signature date cannot be in the future.');
  const proof=record.documents.find(doc=>doc.id===body.documentId);requireThat(proof,'Attach and select evidence of the received signature.');
  record.signatures||={};requireThat(!record.signatures[body.signer],'This signature is already recorded.');
  record.signatures[body.signer]={date:signed,documentId:proof.id,draftId:record.approvedDraftId,recordedBy:user.id,at:new Date().toISOString()};record.status='Partially signed';
 }
 if(action==='followup'){record.lastFollowupDate=date(body.contactDate);requireThat(record.lastFollowupDate<=businessToday(),'Contact date cannot be in the future.');record.dueDate=date(body.dueDate);}
 if(action==='approve'){
  requireThat(record.signatures?.member&&record.signatures?.chairman,'Record both signatures before completing the agreement.');
  const signed=[...record.documents].reverse().find(doc=>doc.kind==='Signed copy');requireThat(signed,'Attach the combined signed agreement.');
  record.finalDocumentId=signed.id;record.completedAt=new Date().toISOString();record.status='Fully signed';
 }
 if(action==='return'){record.status='Signed copy correction';record.dueDate=date(body.dueDate);}
 if(action==='requestNewDraft'){record.status='Returned for correction';record.signatures={};delete record.approvedDraftId;record.dueDate=date(body.dueDate);}
 if(action==='archive')record.status='Archived';
 if(action==='designateFinal'){requireThat(record.documents.some(doc=>doc.id===body.documentId&&doc.kind==='Signed copy'),'Select a signed copy.');record.finalDocumentId=body.documentId;}
 record.history.push({id:body.eventId,action,title:action==='handoffSignatures'?'Legal-prepared agreement handed to LM':action==='recordSignature'?`${body.signer==='chairman'?'Chairman':'Member'} signature recorded`:'Agreement coordination updated',actor:user.id,name:user.name,at:new Date().toISOString(),note:body.note.trim(),status:record.status,assignedTo:record.assignedTo,dueDate:record.dueDate});
 return record;
}
function owner(record){if(final.has(record.status))return 'No open action';return ['Preparation','Returned for correction','Signed copy under review'].includes(record.status)?'GM/SM':record.assignedName||'Lead & Operations Manager';}
module.exports={actions,apply,owner};
