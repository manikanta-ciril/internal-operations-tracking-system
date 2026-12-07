const {test}=require("node:test");
const assert=require("node:assert/strict");
const {removeEvidence}=require("../src/crm/collection-evidence");
require("../src/crm/snapshot").readSnapshot=async()=>({data:{financial_details:[{financial_ciril_share:"8"}],brokerage:[{cirilRoyalty:"100"}]}});
require("../src/crm/sync").sourceKey=()=>"test-source";
test("collection routes persist proof, protect downloads, reject stale revisions and require Chairman preview and confirmation",async()=>{
 const endpoints={};let payload,revision=0,user="manager-a",role="general-manager";
 const connection={beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release(){},execute:async(sql,args)=>{
  if(sql.startsWith("INSERT IGNORE")){payload ||= JSON.parse(args[1]);return [[]];}
  if(sql.startsWith("SELECT revision"))return [[{revision,payload:structuredClone(payload)}]];
  if(sql.startsWith("UPDATE")){payload=JSON.parse(args[0]);revision++;return [[]];}
  if(sql.startsWith("SELECT DISTINCT employee_id"))return [[{employee_id:"chairman"}]];
  if(sql.startsWith("INSERT INTO employee_notifications"))return [{affectedRows:1}];
  throw Error("Unexpected transaction query");
 }};
 const pool={getConnection:async()=>connection,execute:async(sql)=>{
  if(sql.includes("employee_roles"))return [[{role_code:role,name:user}]];
  if(sql.includes("SELECT payload"))return [[{payload}]];
  if(sql.includes("SELECT revision"))return [payload?[{revision,payload}]:[]];
  throw Error("Unexpected query");
 }};
 require("../src/crm/collections")({get:(path,fn)=>endpoints["get "+path]=fn,post:(path,fn)=>endpoints["post "+path]=fn},{pool});
 async function call(method,body={},file){let status=200,value,headers={};const res={set(v,a){if(typeof v==="string")headers[v]=a;else Object.assign(headers,v);return this;},status(v){status=v;return this;},json(v){value=v;},send(v){value=v;}};await endpoints[method+" /api/auth/crm/collections/:id"+(file?"/evidence/:file":"")]({session:{employee_id:user},params:{id:"1",file},query:{preview:"1"},body},res);return {status,value,headers};}
 const initial=await call("get");assert.equal(initial.value.record.expectedCents,10000);
 const receipt={action:"receipt",revision:0,id:"11111111-1111-4111-8111-111111111111",amount:"50",date:"2026-01-01",reference:"BANK-001",note:"Payment verified",file:{name:"proof.pdf",data:Buffer.from("%PDF-1.7 receipt").toString("base64")}};
 const submitted=await call("post",receipt);assert.equal(submitted.status,200);const proof=submitted.value.record.receipts[0].evidence;
 try{
  assert.equal((await call("post",receipt)).value.record.receipts.length,1);
  assert.equal((await call("post",{action:"review",revision:1,id:receipt.id,decision:"Approved",note:"Proof checked"})).status,403);
  user="chairman";role="chairman";
  assert.equal((await call("post",{action:"review",revision:0,id:receipt.id,decision:"Approved",note:"Proof checked"})).status,409);
  assert.equal((await call("post",{action:"review",revision:1,id:receipt.id,decision:"Approved",note:"Proof checked",confirmation:"i checked and approve this proof"})).status,422);
  const preview=await call("get",{},proof.id);
  assert.equal((await call("post",{action:"review",revision:1,id:receipt.id,decision:"Approved",note:"Proof checked",previewToken:preview.headers["X-Proof-Preview"],confirmation:"i checked and approve this proof"})).value.record.receipts[0].status,"Approved");
  const downloaded=await call("get",{},proof.id);assert(Buffer.isBuffer(downloaded.value));assert.equal(downloaded.headers["Content-Type"],"application/pdf");
  role="it-system-analyst";assert.equal((await call("get",{},proof.id)).status,403);
 }finally{await removeEvidence(proof.id);}
});
