const {randomUUID}=require('node:crypto');
const policy=require('./policy');
const {requireThat}=require('../crm/collection-policy');
const quantities=require('./report-quantities');
const defaultPublications=[{id:2,name:'Office',category:'Office final PDF'},{id:4,name:'Retail',category:'Retail final PDF'},{id:6,name:'Logistic And Warehouse',category:'Logistic And Warehouse final PDF'}];
const selectedPublications=record=>typeof quantities.selectedPublications==='function'?quantities.selectedPublications(record):defaultPublications;
const parse=value=>typeof value==='string'?JSON.parse(value):value;
function contentApprovalKey(record){
 const approval=record.approvedStages?.['Content review'];
 const key=approval?[approval.at,approval.actor,[...(approval.documentIds||[])].sort()]:null;
 if(key&&record.coordinationVersion===3)key.push([...record.documents].reverse().find(doc=>doc.category==='Vendor draft')?.id||null);
 return key?JSON.stringify(key):null;
}
function requireCurrentDesign(record,task){
 requireThat(task&&task.module==='design-work'&&task.values.reportProjectId===record.id&&task.stage==='Completed','Complete Coordinator review of the design output before report review.');
 const approval=record.approvedStages?.['Content review'];
 const matches=task.sourceContentApproval
  ?task.sourceContentApproval===contentApprovalKey(record)
  :approval&&Date.parse(task.createdAt)>=Date.parse(approval.at);
 requireThat(matches,'The content changed after this design was assigned. Assign and review a new design using the current approved content.');
}
async function validateProgress(pool,record,body){
 if(record.stage==='Inputs requested'){
  const [rows]=await pool.execute("SELECT payload FROM operations_records WHERE module_key='market-reports'");
  const inputs=rows.map(row=>parse(row.payload)).filter(item=>item.type==='annualInput'&&item.values.reportProjectId===record.id);
  requireThat(record.values.expectedOfficeIds.every(id=>inputs.some(item=>String(item.officeId)===String(id)&&item.stage==='Accepted')),'Accept the input from every expected office before content review.');
 }
 if(record.coordinationVersion===3&&record.stage==='Vendor draft review'){
  requireThat(record.values.thirdReviewerId&&String(record.values.thirdReviewerId)!==String(record.ownerId),'Additional draft reviewer must be different from the record owner.');
  const draft=[...record.documents].reverse().find(doc=>doc.category==='Vendor draft');
  requireThat(draft,'Attach the current vendor draft.');
  const reviews=(record.draftReviews||[]).filter(item=>item.documentId===draft.id);
  requireThat(new Set(reviews.map(item=>String(item.actor))).size>=3&&reviews.some(item=>String(item.actor)===String(record.ownerId))&&reviews.some(item=>item.manager)&&reviews.some(item=>String(item.actor)===String(record.values.thirdReviewerId)),'The Lead Manager, GM/SM and additional reviewer must each review the current vendor draft.');
 }
 if(record.stage==='Design coordination'){
  requireThat(record.designTaskId,'Coordinator must assign the source-linked design work.');
  const [[row]]=await pool.execute('SELECT id,revision,payload FROM operations_records WHERE id=?',[record.designTaskId]);
  requireCurrentDesign(record,row&&parse(row.payload));
 }
 if(body.nextStage==='Printing'){
  quantities.ready(record);requireThat(record.values.vendorName&&record.values.vendorContact,'Record the printing and distribution vendor contact.');
  if(record.coordinationVersion===3){
   const selected=selectedPublications(record);
   requireThat(selected.length>0,'Select at least one publication vertical.');
   for(const category of selected.map(item=>item.category)){const book=[...record.documents].reverse().find(doc=>doc.category===category);requireThat(book&&record.approvedStages?.['Final PDF approval']?.documentIds.includes(book.id),'Chairman must approve each current publication PDF before printing.');}
  }else{
   const final=[...record.documents].reverse().find(doc=>doc.category==='Final report');
   requireThat(final&&record.approvedStages?.['Final PDF approval']?.documentIds.includes(final.id),'Chairman must approve the current final PDF version before printing.');
  }
 }
 if(body.nextStage==='Closed'){
  quantities.ready(record,true);requireThat(record.documents.some(doc=>doc.category==='Delivery evidence'),'Attach delivery confirmation before closing.');
 }
}
async function designContext(connection,record,body,user,repository){
 if(body.action==='adoptDesign'){
  const task=await repository.read(connection,record.designTaskId,true);
  requireCurrentDesign(record,task);
  if(record.coordinationVersion===3){
   const selected=selectedPublications(task?.values?.reportVerticals?.length?task:record);
   requireThat(selected.length>0,'Select at least one publication vertical.');
   const documents=[];
   const missingCats=[];
   for(const pub of selected){
    const found=[...task.documents].reverse().find(doc=>doc.category===pub.category);
    if(!found||found.mime!=='application/pdf')missingCats.push(pub.category);
    else documents.push({...found,sourceRecordId:task.id,sourceDocumentId:found.id});
   }
   requireThat(!missingCats.length,'Attach PDF for selected publications: '+missingCats.join(', ')+'.');
   return {documents,reportVerticals:selected.map(item=>String(item.id))};
  }
  const output=[...task.documents].reverse().find(doc=>doc.category==='Design output');
  requireThat(output?.mime==='application/pdf','The approved design output must be a PDF for the final market report.');
  return {document:{...output,sourceRecordId:task.id,sourceDocumentId:output.id}};
 }
 if(record.designTaskId){const existing=await repository.read(connection,record.designTaskId,true);requireThat(existing.stage==='Completed','An active design assignment already exists. Complete or correct it first.');}
 requireThat(record.approvedStages['Content review'],'GM/SM must approve the refined content before design assignment.');
 requireThat(user.manage||user.coordinate&&String(record.values.coordinatorId)===String(user.id),'Only the selected Coordinator or GM/SM may assign report design.',403);
 const owner=await repository.owner(connection,body.designerId);
 const [roles]=await connection.execute('SELECT role_code FROM employee_roles WHERE employee_id=?',[Number(body.designerId)]);
 requireThat(owner&&roles.some(row=>['creative-communication-associate','graphic-designer'].includes(row.role_code)),'Select the assigned Graphic Designer.');
 requireThat(String(owner.id)!==String(record.values.coordinatorId),'Designer and Coordinator reviewer must be different people.');
 const coordinator=await repository.actor(connection,Number(record.values.coordinatorId));
 const selected=selectedPublications(record);
 requireThat(selected.length>0,'Select at least one publication vertical.');
 const reportVerticals=selected.map(item=>String(item.id));
 const names=selected.map(item=>item.name);
 const deliverables=names.length>1?`Reviewed final PDF for ${names.slice(0,-1).join(', ')} and ${names.at(-1)}`:`Reviewed final PDF for ${names[0]}`;
 const child=policy.create({module:'design-work',type:'assignment',title:`Design: ${record.title}`.slice(0,300),dueDate:body.dueDate,values:{reportProjectId:record.id,reportVerticals,brief:body.brief,deliverables,reviewerId:String(coordinator.id)}},coordinator,owner,null);
 child.id=randomUUID();child.createdBy=user.id;child.createdName=user.name;child.readers=[...new Set([record.ownerId,record.createdBy,coordinator.id].filter(Boolean))];
 child.sourceContentApproval=contentApprovalKey(record);
 policy.event(child,{action:'create',eventId:randomUUID(),note:body.note},user);
 await connection.execute('INSERT INTO operations_records(id,module_key,owner_id,created_by,office_id,payload,dedupe_key) VALUES (?,?,?,?,?,?,?)',[child.id,child.module,child.ownerId,child.createdBy,null,JSON.stringify(child),null]);
 record.readers=[...new Set([...(record.readers||[]),owner.id,coordinator.id])];
 return {designTaskId:child.id};
}
module.exports={validateProgress,designContext};
