const register=require('../src/operations/routes');
function harness(){
 const state={records:new Map(),payments:new Map()},routes={};
 const employees=[{id:1,name:'Chairman',role:'chairman'},{id:2,name:'GM/SM',role:'general-manager'},{id:3,name:'Lead & Operations Manager',role:'lead-manager'},{id:4,name:'Designer',role:'graphic-designer'},{id:5,name:'Unassigned employee',role:'it-system-analyst'},{id:6,name:'Coordinator',role:'coordinator'},{id:7,name:'BDE',role:'business-development-executive'}];
 const offices=[{id:'1001',name:'First member office',zone:'South',location:'Hyderabad'},{id:'1002',name:'Second member office',zone:'West',location:'Mumbai'}];
 async function execute(sql,args=[]){
  if(sql.startsWith('SELECT er.role_code')){const person=employees.find(item=>String(item.id)===String(args[0]));return [person?[{role_code:person.role,name:person.name}]:[]];}
  if(sql.startsWith('SELECT role_code FROM employee_roles')){const person=employees.find(item=>String(item.id)===String(args[0]));return [person?[{role_code:person.role}]:[]];}
  if(sql.startsWith('SELECT e.id,e.name,GROUP_CONCAT'))return [employees.map(item=>({...item,role_codes:item.role}))];
  if(sql.startsWith('SELECT e.id,e.name FROM employees'))return [sql.includes('WHERE e.id=?')?employees.filter(item=>String(item.id)===String(args[0])):employees];
  if(sql.startsWith('SELECT id,name FROM member_offices'))return [offices.filter(item=>item.id===String(args[0]))];
  if(sql.startsWith('SELECT id,name,zone,location FROM member_offices'))return [offices];
  if(sql.includes('FROM crm_dbms_collections'))return [[...state.payments.values()].filter(row=>!sql.includes('WHERE lead_id=?')||row.lead_id===args[0])];
  if(sql.startsWith('INSERT IGNORE INTO crm_dbms_collections')){if(!state.payments.has(args[0]))state.payments.set(args[0],{lead_id:args[0],payload:JSON.parse(args[1]),revision:0});return [{affectedRows:1}];}
  if(sql.startsWith('UPDATE crm_dbms_collections')){const row=state.payments.get(args[1]);row.payload=JSON.parse(args[0]);row.revision++;return [{affectedRows:1}];}
  if(sql.startsWith('SELECT created_by FROM operations_records')){const row=state.records.get(args[0]);return [row?[{created_by:row.created_by}]:[]];}
  if(sql.startsWith('SELECT id,revision,payload FROM operations_records'))return [[...state.records.values()].filter(row=>!sql.includes('WHERE id=?')||row.id===args[0]).map(row=>({...row,payload:structuredClone(row.payload)}))];
  if(sql.startsWith('SELECT payload FROM operations_records'))return [[...state.records.values()].filter(row=>!sql.includes("module_key='market-reports'")||row.payload.module==='market-reports').map(row=>({payload:structuredClone(row.payload)}))];
  if(sql.startsWith('INSERT INTO operations_records')){
   const [id,module_key,owner_id,created_by,office_id,payload,dedupe_key]=args;
   if(state.records.has(id)||dedupe_key&&[...state.records.values()].some(row=>row.dedupe_key===dedupe_key))throw Object.assign(new Error('Duplicate'),{code:'ER_DUP_ENTRY'});
   state.records.set(id,{id,module_key,owner_id,created_by,office_id,payload:JSON.parse(payload),dedupe_key,revision:0});return [{affectedRows:1}];
  }
  if(sql.startsWith('UPDATE operations_records')){
   const [owner_id,office_id,payload,dedupe_key,id]=args,row=state.records.get(id);
   if(dedupe_key&&[...state.records.values()].some(other=>other.id!==id&&other.dedupe_key===dedupe_key))throw Object.assign(new Error('Duplicate'),{code:'ER_DUP_ENTRY'});
   Object.assign(row,{owner_id,office_id,payload:JSON.parse(payload),dedupe_key,revision:row.revision+1});return [{affectedRows:1}];
  }
  throw new Error('Unexpected isolated SQL: '+sql);
 }
 const pool={execute,getConnection:async()=>{let backup;return {execute,beginTransaction:async()=>{backup=structuredClone({records:state.records,payments:state.payments});},commit:async()=>{},rollback:async()=>{state.records=backup.records;state.payments=backup.payments;},release:()=>{}};}};
 register({get:(path,handler)=>routes['GET '+path]=handler,post:(path,handler)=>routes['POST '+path]=handler},{pool});
 async function request(method,url,userId,body){
  let route=routes[method+' '+url],params={};
  if(!route&&url.startsWith('/api/auth/crm/dbms-collections/')){params={id:url.split('/').at(-1)};route=routes[method+' /api/auth/crm/dbms-collections/:id'];}
  if(!route){const match=/^\/api\/auth\/operations\/records\/([^/]+)(?:\/documents\/([^/]+))?$/.exec(url);if(match){params={id:match[1],file:match[2]};route=routes[method+' /api/auth/operations/records/:id'+(match[2]?'/documents/:file':'')];}}
  if(!route)throw new Error('Unknown test endpoint: '+url);
  const response={statusCode:200,status(code){this.statusCode=code;return this;},set(){return this;},json(value){this.body=structuredClone(value);return this;},sendFile(value){this.file=value;return this;}};
  await route({session:{employee_id:userId},params,body:body||{},query:{}},response);return response;
 }
 return {state,request,pool,employees,offices};
}
module.exports={harness};
