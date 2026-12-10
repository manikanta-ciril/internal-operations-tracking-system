const {randomUUID}=require('node:crypto');
const policy=require('./policy');
const {requireThat}=require('../crm/collection-policy');
const quantities=require('./report-quantities');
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
  const draft=[...record.documents].reverse().find(doc=>doc.category==='Vendor draft');
  const reviews=(record.draftReviews||[]).filter(item=>item.documentId===draft?.id);
  requireThat(new Set(reviews.map(item=>String(item.actor))).size>=3&&reviews.some(item=>String(item.actor)===String(record.ownerId))&&reviews.some(item=>item.manager)&&reviews.some(item=>String(item.actor)===String(record.values.thirdReviewerId)),'The Lead Manager, GM/SM and additional reviewer must each review the current vendor draft.');
 }
 if(record.stage==='Design coordination'){
  requireThat(record.designTaskId,'Coordinator must assign the source-linked design work.');
  const [[row]]=await pool.execute('SELECT id,revision,payload FROM operations_records WHERE id=?',[record.designTaskId]);
  requireCurrentDesign(record,row&&parse(row.payload));
 }
 if(body.nextStage==='Printing'){
  quantities.ready(record);requireThat(record.values.vendorName&&record.values.vendorContact,'Record the printing and distribution vendor contact.');
  const final=[...record.documents].reverse().find(doc=>doc.category==='Final report');
  if(record.coordinationVersion===3){for(const category of ['Office final PDF','Retail final PDF','Logistic And Warehouse final PDF']){const book=[...record.documents].reverse().find(doc=>doc.category===category);requireThat(book&&record.approvedStages?.['Final PDF approval']?.documentIds.includes(book.id),'Chairman must approve each current publication PDF before printing.');}}
  else requireThat(final&&record.approvedStages?.['Final PDF approval']?.documentIds.includes(final.id),'Chairman must approve the current final PDF version before printing.');
 }
 if(body.nextStage==='Closed'){
  quantities.ready(record,true);requireThat(record.documents.some(doc=>doc.category==='Delivery evidence'),'Attach delivery confirmation before closing.');
 }
}
async function designContext(connection,record,body,user,repository){
 if(body.action==='adoptDesign'){
  const task=await repository.read(connection,record.designTaskId,true);
  requireCurrentDesign(record,task);
  if(record.coordinationVersion===3){const documents=['Office final PDF','Retail final PDF','Logistic And Warehouse final PDF'].map(category=>[...task.documents].reverse().find(doc=>doc.category===category));requireThat(documents.every(doc=>doc?.mime==='application/pdf'),'Attach all three publication PDFs to the reviewed design assignment.');return {documents:documents.map(doc=>({...doc,sourceRecordId:task.id,sourceDocumentId:doc.id}))};}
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
 const child=policy.create({module:'design-work',type:'assignment',title:`Design: ${record.title}`.slice(0,300),dueDate:body.dueDate,values:{reportProjectId:record.id,brief:body.brief,deliverables:'Reviewed final PDF for Office, Retail and Logistic And Warehouse',reviewerId:String(coordinator.id)}},coordinator,owner,null);
 child.id=randomUUID();child.createdBy=user.id;child.createdName=user.name;child.readers=[record.ownerId,coordinator.id];
 child.sourceContentApproval=contentApprovalKey(record);
 policy.event(child,{action:'create',eventId:randomUUID(),note:body.note},user);
 await connection.execute('INSERT INTO operations_records(id,module_key,owner_id,created_by,office_id,payload,dedupe_key) VALUES (?,?,?,?,?,?,?)',[child.id,child.module,child.ownerId,child.createdBy,null,JSON.stringify(child),null]);
 record.readers=[...new Set([...(record.readers||[]),owner.id,coordinator.id])];
 return {designTaskId:child.id};
}
module.exports={validateProgress,designContext};
