const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {harness}=require('./operations-harness.cjs'),files=require('../src/operations/files');
const today=require('../src/operations/policy').today();
const root='/api/auth/operations';
test('API stores linked member requests atomically and protects records, stale writes and documents',async()=>{
 const app=harness();
 const body={eventId:randomUUID(),module:'market-reports',type:'project',title:'Office market report',verticalId:2,dueDate:today,values:{period:'FY 2026-27 Q3',periodType:'Quarter',expectedOfficeIds:['1001','1002'],dataCategory:'Office rentals'},note:'Collect the quarterly member inputs.'};
 let response=await app.request('POST',root+'/records',3,body);assert.equal(response.statusCode,201,JSON.stringify(response.body));const id=response.body.id;
 assert.equal(app.state.records.size,3);assert.equal([...app.state.records.values()].filter(row=>row.payload.type==='submission').length,2);
 response=await app.request('POST',root+'/records',3,body);assert.equal(response.statusCode,200);assert.equal(app.state.records.size,3);
 response=await app.request('GET',root,5);assert.equal(response.body.records.length,0);
 response=await app.request('POST',root+'/records/'+id,5,{action:'communicate',eventId:randomUUID(),revision:0,note:'Attempt to access another employee record.'});assert.equal(response.statusCode,404);
 response=await app.request('POST',root+'/records/'+id,3,{action:'advance',eventId:randomUUID(),revision:0,nextStage:'Data consolidation',note:'Ready for consolidation.'});assert.equal(response.statusCode,422);assert.equal(app.state.records.get(id).revision,0);
 response=await app.request('POST',root+'/records/'+id,3,{action:'communicate',eventId:randomUUID(),revision:0,note:'Requested report data.',contactDate:today,contact:'Member representative',channel:'Email',outcome:'Request sent outside IOTS',nextAction:'Follow up on source figures',dueDate:today,distributionOfficeId:'1001'});assert.equal(response.statusCode,200,JSON.stringify(response.body));
 response=await app.request('POST',root+'/records/'+id,3,{action:'hold',eventId:randomUUID(),revision:0,note:'Stale write'});assert.equal(response.statusCode,409);
 const eventId=randomUUID();response=await app.request('POST',root+'/records/'+id,3,{action:'upload',eventId,revision:1,category:'Source data',document:{name:'source.pdf',data:Buffer.from('%PDF-1.4\n'+'source '.repeat(2000)).toString('base64')},note:'Original member source material.'});assert.equal(response.statusCode,200,JSON.stringify(response.body));
 const document=app.state.records.get(id).payload.documents[0];
 try{
  response=await app.request('GET',root+`/records/${id}/documents/${document.id}`,5);assert.equal(response.statusCode,404);assert(!response.file);
  response=await app.request('GET',root+`/records/${id}/documents/${document.id}`,2);assert.equal(response.statusCode,200);assert(response.file.endsWith(document.id));
  response=await app.request('POST',root+'/records/'+id,3,{action:'upload',eventId,revision:1,category:'Source data',note:'Repeated request'});assert.equal(response.statusCode,200);assert.equal(app.state.records.get(id).payload.documents.length,1);
 }finally{await files.remove(document.id);}
});
test('Chairman instructions reach GM/SM, then the assigned employee, with the original decision intact',async()=>{
 const app=harness(),body={eventId:randomUUID(),module:'instructions',type:'instruction',title:'Coordinate annual office review',ownerId:2,dueDate:today,values:{purpose:'Office review',requiredOutcome:'Verified office review summary'},note:'Chairman requests the annual review.'};
 let response=await app.request('POST',root+'/records',1,body);assert.equal(response.statusCode,201);const id=response.body.id;
 response=await app.request('POST',root+'/records/'+id,2,{eventId:randomUUID(),revision:0,action:'assign',ownerId:3,dueDate:today,note:'Lead & Operations Manager to coordinate the review.'});assert.equal(response.statusCode,200);
 response=await app.request('GET',root,3);assert.equal(response.body.records[0].ownerId,3);assert.equal(response.body.records[0].events[0].note,body.note);
 response=await app.request('GET',root,1);assert.equal(response.body.records[0].ownerId,3);
 response=await app.request('POST',root+'/records',3,{...body,eventId:randomUUID()});assert.equal(response.statusCode,403);
});
