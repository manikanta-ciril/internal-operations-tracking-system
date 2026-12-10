const {test}=require("node:test");
const assert=require("node:assert/strict");
const {removeEvidence}=require("../src/crm/collection-evidence");
require("../src/crm/snapshot").readSnapshot=async()=>({data:{financial_details:[{financial_ciril_share:"8"}],brokerage:[{cirilRoyalty:"100"}]}});
require("../src/crm/sync").sourceKey=()=>"test-source";
test("royalty routes persist accounts verification, reject stale writes and block LM and Chairman financial writes",async()=>{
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
 const receipt={action:'accountsPayment',revision:0,id:'11111111-1111-4111-8111-111111111111',amount:'50',date:'2026-01-01',reference:'Kolkata statement 001',note:'Payment verified against accounts'};
 const submitted=await call('post',receipt);assert.equal(submitted.status,200);assert.equal(submitted.value.record.receipts[0].status,'Approved');
 assert.equal((await call('post',receipt)).value.record.receipts.length,1);
 assert.equal((await call('post',{action:'paymentStatus',revision:0,paymentStatus:'Payments pending',invoiceId:'INV-001',note:'Still pending'})).status,409);
 user='chairman';role='chairman';assert.equal((await call('post',{...receipt,revision:1,id:'22222222-2222-4222-8222-222222222222'})).status,403);
 user='lead';role='lead-manager';assert.equal((await call('post',{...receipt,revision:1,id:'22222222-2222-4222-8222-222222222222'})).status,403);
 user='manager-a';role='general-manager';assert.equal((await call('post',{action:'receipt',revision:1})).status,400);
 assert.equal((await call('get')).value.record.receipts.length,1);
 role='it-system-analyst';assert.equal((await call('get')).status,403);
});
