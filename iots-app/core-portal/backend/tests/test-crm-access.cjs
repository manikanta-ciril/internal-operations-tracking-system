const {test}=require("node:test");const assert=require("node:assert/strict");
const {registerAccess,monthDates,MONTH_SCOPE,grantClause}=require("../src/crm/access");
test("month boundaries reject malformed input and include leap days",()=>{
 assert.deepEqual(monthDates("2028-02"),{from:"2028-02-01",to:"2028-02-29"});assert.equal(monthDates("2026-12").to,"2026-12-31");
 for(const value of ["2026-00","2026-13","2026-1","2026-11-01",{},"2026-11' OR 1=1"])assert.throws(()=>monthDates(value),{status:422});
 assert.match(grantClause(),/month-v2/);assert.doesNotMatch(grantClause(),/scope_type='month'/);
});
test("only GM/SM may grant/revoke; recipients must have Lead Manager role",async()=>{
 const routes={};let role="lead-manager",queries=[],eligible=false,duplicate=false,total=3,commits=0,rollbacks=0;
 const snapshot=require("../src/crm/snapshot"),original=snapshot.readSnapshot;snapshot.readSnapshot=async(_pool,id,query)=>{queries.push(["snapshot",id,query]);return {data:{id},meta:{total}};};
 const connection={beginTransaction:async()=>{},commit:async()=>commits++,rollback:async()=>rollbacks++,release(){},execute:async(sql,args)=>{queries.push([sql,args]);if(sql.startsWith("SELECT employee_id"))return [eligible?[{employee_id:"lead"}]:[]];if(sql.startsWith("SELECT id"))return [duplicate?[{id:"existing"}]:[]];return [{affectedRows:1}];}};
 const pool={getConnection:async()=>connection,execute:async(sql,args)=>{queries.push([sql,args]);if(sql.includes("JOIN employees e ON"))return [[{role_code:role,name:"User"}]];if(sql.startsWith("UPDATE"))return [{affectedRows:1}];return [[]];}};
 registerAccess({get:(p,f)=>routes["get "+p]=f,post:(p,f)=>routes["post "+p]=f},{pool});
 async function call(body){let status=200,value;await routes["post /api/auth/crm/access"]({session:{employee_id:"manager"},body},{status(s){status=s;return this;},json(v){value=v;}});return {status,value};}
 assert.equal((await call({action:"grant",reason:"Assigned follow-ups",employeeId:"other",scope:"month",value:"2026-10"})).status,403);
 role="chairman";assert.equal((await call({action:"revoke",reason:"Completed work",id:"11111111-1111-4111-8111-111111111111"})).status,403);
 role="general-manager";assert.equal((await call({action:"grant",reason:"Assigned follow-ups",employeeId:"other",scope:"month",value:"2026-10"})).status,422);
 assert.equal((await call({action:"revoke",reason:"Completed work",id:"11111111-1111-4111-8111-111111111111"})).status,200);
 assert(queries.some(([sql])=>sql.includes("revoked_by")));
 try{
  eligible=true;const grant={action:"grant",reason:"Assigned follow-ups",employeeId:"lead",scope:"month",value:"2026-10"};
  assert.equal((await call(grant)).status,200);assert.equal(commits,1);
  assert(queries.some(([sql,args])=>sql.startsWith("INSERT INTO crm_lead_grants")&&args[2]===MONTH_SCOPE&&args[3]==="2026-10"));
  role="senior-manager";assert.equal((await call({...grant,scope:"lead",value:"5953"})).status,200);
  duplicate=true;assert.equal((await call(grant)).status,409);duplicate=false;
  total=0;assert.equal((await call(grant)).status,422);total=3;
  assert.equal((await call({...grant,value:"2026-13"})).status,422);assert.equal((await call({...grant,scope:"all"})).status,422);
  assert(rollbacks>=2);
 }finally{snapshot.readSnapshot=original;}
});
test("Lead Managers cannot bypass grants through raw resource endpoints",async()=>{
 const routes={};require("../src/crm/routes")({get:(p,f)=>routes[p]=f,post:()=>{},patch:()=>{}},{pool:{execute:async()=>[[{role_code:"lead-manager"}]]}});
 let status;await routes["/api/auth/crm/resources"]({session:{employee_id:"lead"},params:{},query:{},path:"/api/auth/crm/resources"},{set(){},status(s){status=s;return this;},json(v){assert.match(v.message,/manager-granted/);}});assert.equal(status,403);
});
