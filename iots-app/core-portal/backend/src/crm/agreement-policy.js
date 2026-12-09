const {requireThat, date} = require('./collection-policy');
const {annualPeriod,businessToday}=require('./agreement-period');
const same = (a,b) => String(a) === String(b);
const editable = new Set(['Preparation','Returned for correction']);
const final = new Set(['Fully signed','Archived','Rejected']);
const eventTitles={acknowledge:'Member acknowledged agreement',designateFinal:'Final signed agreement designated',uploadSupporting:'Agreement supporting document added',edit:'Agreement details updated',assign:'Membership agreement assigned',uploadDraft:'Agreement draft uploaded',submit:'Agreement submitted for review',sent:'Agreement sent to member',followup:'Agreement follow-up recorded',partial:'Partial signature recorded',uploadSigned:'Signed copy submitted for review',approve:'Agreement review approved',return:'Agreement returned for correction',legal:'Legal review requested',legalComplete:'Legal response recorded',escalate:'Agreement escalated to Chairman',chairmanApprove:'Chairman approved agreement decision',chairmanReturn:'Agreement returned to GM/SM',reject:'Agreement rejected',hold:'Agreement put on hold',resume:'Agreement resumed',archive:'Agreement archived'};
function canRead(record,user) { return user.manage || user.chairman || same(record.assignedTo,user.id); }
function actions(record,user) {
  if(record.workflowVersion===2)return require('./signature-workflow').actions(record,user);
  const result=[];
  const lead=user.lead && same(record.assignedTo,user.id);
  if((lead||user.manage)&&!['Archived','Rejected'].includes(record.status))result.push('uploadSupporting');
  if((lead||user.manage)&&editable.has(record.status)) {
    result.push('edit');
    if(record.correctionKind==='Signed copy')result.push('uploadSigned');
    else result.push('uploadDraft','submit');
  }
  if(lead||user.manage) {
    if(record.status==='Ready to send') result.push('sent');
    if(['Awaiting signature','Partially signed'].includes(record.status)) result.push('followup','partial','uploadSigned');
  }
  if(user.manage&&['Internal review','Signed copy under review'].includes(record.status)) result.push('approve','return','legal','escalate');
  if(user.manage&&record.status==='Legal review') result.push('legalComplete','return');
  if(user.chairman&&record.status==='Chairman decision') result.push('chairmanApprove','chairmanReturn','reject');
  if((user.manage||user.chairman)&&!final.has(record.status)) result.push('assign');
  if(user.manage&&!final.has(record.status)&&record.status!=='On hold') result.push('hold');
  if(user.manage&&record.status==='On hold') result.push('resume');
  if(user.manage&&record.status==='Fully signed') result.push('archive');
  if((lead||user.manage)&&['Awaiting signature','Partially signed'].includes(record.status)&&!record.acknowledgedDate)result.push('acknowledge');
  if(user.manage&&['Fully signed','Archived'].includes(record.status)&&record.documents.some(doc=>doc.kind==='Signed copy'))result.push('designateFinal');
  return result;
}
function apply(record,body,user,employee,document) {
  if(record.workflowVersion===2)return require('./signature-workflow').apply(record,body,user,employee,document);
  requireThat(actions(record,user).includes(body.action),'This action is not available to your role at this stage.',403);
  requireThat(typeof body.note==='string'&&body.note.trim().length>=3&&body.note.length<=2000,'Enter notes (3–2000 characters).');
  const action=body.action;
  if(action==='edit'){
    requireThat(typeof body.reference==='string'&&body.reference.trim().length>=3&&body.reference.length<=100,'Enter an agreement reference (3–100 characters).');
    if(record.previousAgreementId)requireThat(body.startDate===record.startDate&&body.endDate===record.endDate,'Linked renewal dates follow the previous annual agreement and cannot be changed.');
    Object.assign(record,{reference:body.reference.trim(),...annualPeriod(body.startDate,body.endDate)});
    if(body.agreementType){requireThat(['New membership','Renewal','Addendum'].includes(body.agreementType),'Select the agreement type.');requireThat(!record.previousAgreementId||body.agreementType==='Renewal','A linked renewal must retain its Renewal type.');record.agreementType=body.agreementType;}
  }
  if(['assign','sent','followup','return','chairmanReturn','escalate','legal'].includes(action)) record.dueDate=date(body.dueDate);
  if(action==='assign') {
    requireThat(employee,'Select a Lead & Operations Manager.');
    record.assignedTo=employee.id; record.assignedName=employee.name;
  }
  if(['uploadDraft','uploadSigned','uploadSupporting'].includes(action)) {
    requireThat(document,'Attach a PDF, PNG or JPEG document.');
    requireThat(body.documentTitle===undefined||typeof body.documentTitle==='string'&&body.documentTitle.length<=160,'Document title must be 160 characters or fewer.');
    record.documents.push({...document,title:body.documentTitle?.trim()||document.name,version:record.documents.length+1,kind:{uploadDraft:'Draft',uploadSigned:'Signed copy',uploadSupporting:'Supporting document'}[action],by:user.name,at:new Date().toISOString()});
    if(action==='uploadSigned')record.status='Signed copy under review';
  }
  if(action==='submit') {
    const draft=record.documents.filter(document=>document.kind==='Draft').at(-1);
    requireThat(draft,'Upload the current draft before submitting.');
    requireThat(draft.version>(record.returnedDocumentVersion||0),'Upload a corrected draft before resubmitting.');
    record.status='Internal review';
  }
  if(action==='approve'){
    const signing=record.status==='Signed copy under review';
    const document=[...record.documents].reverse().find(item=>item.kind===(signing?'Signed copy':'Draft'));
    requireThat(document,'Upload the document version being approved.');
    record.managerApproval={at:new Date().toISOString(),by:user.id,documentId:document.id,signing,reviewStatus:record.status};record.resumeStatus=record.status;record.status='Chairman decision';
  }
  if(action==='designateFinal'){
    requireThat(record.documents.some(doc=>doc.id===body.documentId&&doc.kind==='Signed copy'),'Select a signed-copy version.');record.finalDocumentId=body.documentId;
  }
  if(action==='acknowledge'){record.acknowledgedDate=date(body.acknowledgedDate);requireThat(record.acknowledgedDate<=businessToday(),'Acknowledgement cannot be in the future.');}
  if(action==='followup'){record.lastFollowupDate=date(body.contactDate||businessToday());requireThat(record.lastFollowupDate<=businessToday(),'Contact date cannot be in the future.');}
  if(action==='return'){delete record.managerApproval;record.correctionKind=(record.status==='Signed copy under review'||record.status==='Legal review'&&record.resumeStatus==='Signed copy under review')?'Signed copy':'Draft';record.returnedDocumentVersion=record.documents.length;record.status='Returned for correction';}
  if(action==='sent') {
    requireThat(typeof body.contact==='string'&&body.contact.trim().length>=3&&body.contact.length<=300,'Record the member contact or email.');
    record.sentDate=date(body.sentDate);record.sentTo=body.contact.trim();record.status='Awaiting signature';
  }
  if(action==='partial')record.status='Partially signed';
  if(['legal','escalate'].includes(action)) {record.resumeStatus=record.status;record.status={legal:'Legal review',escalate:'Chairman decision',hold:'On hold'}[action];}
  if(action==='hold'){record.holdStatus=record.status;record.status='On hold';}
  if(action==='resume')record.status=record.holdStatus||'Internal review';
  if(action==='legalComplete')record.status=record.resumeStatus||'Internal review';
  if(action==='chairmanApprove'){
    if(record.managerApproval){const approval=record.managerApproval;requireThat(approval.reviewStatus===record.resumeStatus,'GM/SM must approve this review stage before final approval.');requireThat(record.documents.some(doc=>doc.id===approval.documentId),'The GM/SM-approved document is unavailable.');if(approval.signing){record.finalDocumentId=approval.documentId;record.completedAt=new Date().toISOString();}else record.approvedDraftId=approval.documentId;record.status=approval.signing?'Fully signed':'Ready to send';record.lastManagerApproval=approval;delete record.managerApproval;}
    else record.status=record.resumeStatus||'Internal review';
  }
  if(action==='chairmanReturn'){delete record.managerApproval;record.status=record.resumeStatus==='Signed copy under review'?'Signed copy under review':'Internal review';}
  if(action==='reject')record.status='Rejected';
  if(action==='archive')record.status='Archived';
  record.history.push({id:body.eventId,action,title:eventTitles[action],actor:user.id,name:user.name,at:new Date().toISOString(),note:body.note.trim(),status:record.status,assignedTo:record.assignedTo,dueDate:record.dueDate});
  return record;
}
function owner(record) {
  if(record.workflowVersion===2)return require('./signature-workflow').owner(record);
  if(final.has(record.status))return 'No open action';
  if(record.status==='Chairman decision')return 'Chairman';
  if(['Internal review','Signed copy under review','Legal review','On hold'].includes(record.status))return 'GM/SM';
  return record.assignedName||'Lead & Operations Manager';
}
module.exports={canRead,actions,apply,owner,final};
