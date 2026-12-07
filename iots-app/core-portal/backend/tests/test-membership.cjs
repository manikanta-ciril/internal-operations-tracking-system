const {test}=require("node:test");
const assert=require("node:assert/strict");
const {apply}=require("../src/crm/membership-policy");
const evidence=require("../src/crm/collection-evidence");
const initial=()=>({officeId:"7",year:2026,expectedCents:null,expectedDate:null,expectedMonth:null,receipts:[],audit:[]});
test("annual fees require GM, keep exact money, constrain due year and protect committed amounts",()=>{
 const record=initial(),manager={id:"gm",manage:true,name:"GM"};
 const command={action:"expectation",amount:"1250.25",date:"2026-11-30",reason:"Annual fee agreed"};
 assert.throws(()=>apply(record,command,{chairman:true}),{status:403});
 assert.throws(()=>apply(record,{...command,date:"2027-01-01"},manager),{status:422});
 apply(record,command,manager);assert.equal(record.expectedCents,125025);assert.equal(record.royaltyPercent,undefined);
 assert.equal(record.audit[0].after.expectedDate,"2026-11-30");
 record.receipts.push({status:"Pending",amountCents:100000});
 assert.throws(()=>apply(record,{...command,amount:"999"},manager),{status:422});
 assert.throws(()=>apply(record,{action:"raise"},manager),{status:403});
});
test("membership routes isolate annual cycles, roles, evidence and Chairman approvals",async()=>{
 const endpoints={},rows=new Map();let role="general-manager",user="gm";
 const execute=async(sql,args)=>{
  if(sql.includes("employee_roles"))return [[{role_code:role,name:user}]];
  assert(sql.includes("crm_membership_collections"),"Membership must use its own table");
  if(sql.startsWith("INSERT IGNORE")){if(!rows.has(args[0]))rows.set(args[0],{revision:0,payload:JSON.parse(args[1])});return [[]];}
  if(sql.startsWith("SELECT")){const row=rows.get(args[0]);return [row?[structuredClone(row)]:[]];}
  if(sql.startsWith("UPDATE")){const row=rows.get(args[1]);row.payload=JSON.parse(args[0]);row.revision++;return [[]];}
  throw Error("Unexpected query");
 };
 const connection={execute,beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release(){}};
 const pool={execute,getConnection:async()=>connection};
 require("../src/crm/collections")({get:(path,fn)=>endpoints["get "+path]=fn,post:(path,fn)=>endpoints["post "+path]=fn},{pool,ledger:{defaults:async id=>({...initial(),year:Number(id.split("-")[1])}),apply}});
 async function call(method,body={},id="7-2026",file){
  let status=200,value,headers={};const response={status(v){status=v;return this;},set(v,a){if(typeof v==="string")headers[v]=a;else Object.assign(headers,v);return this;},json(v){value=v;},send(v){value=v;}};
  await endpoints[method+" /api/auth/crm/membership-collections/:id"+(file?"/evidence/:file":"")]({session:{employee_id:user},params:{id,file},query:{preview:"1"},body},response);
  return {status,value,headers};
 }
 assert.equal((await call("get",{},"7")).status,400);
 for(const denied of ["it-system-analyst"]){role=denied;assert.equal((await call("get")).status,403);}
 role="general-manager";
 let state=await call("post",{action:"expectation",revision:0,amount:"100",date:"2026-11-30",reason:"Annual agreement"});assert.equal(state.status,200);
 assert.equal((await call("get",{},"7-2027")).value.record.expectedCents,null);
 const receipt={action:"receipt",revision:1,id:crypto.randomUUID(),amount:"50",date:"2026-01-01",reference:"BANK-001",note:"Member fee received",file:{name:"proof.pdf",data:Buffer.from("%PDF-1.7 receipt").toString("base64")}};
 state=await call("post",receipt);assert.equal(state.status,200);const proof=state.value.record.receipts[0].evidence;
 try{
  assert(proof.url.startsWith("/api/auth/crm/membership-collections/7-2026/evidence/"));
  assert.equal((await call("post",receipt)).value.record.receipts.length,1);
  assert.equal((await call("get",{},"7-2027",proof.id)).status,404);
  role="chairman";user="chair";
  const review={action:"review",revision:2,id:receipt.id,decision:"Approved",note:"Proof checked",confirmation:"i checked and approve this proof"};
  assert.equal((await call("post",review)).status,422);
  const preview=await call("get",{},"7-2026",proof.id);assert(Buffer.isBuffer(preview.value));
  assert.equal((await call("post",{...review,previewToken:preview.headers["X-Proof-Preview"]})).value.record.receipts[0].status,"Approved");
  role="it-system-analyst";assert.equal((await call("get",{},"7-2026",proof.id)).status,403);
 }finally{await evidence.removeEvidence(proof.id);}
});
