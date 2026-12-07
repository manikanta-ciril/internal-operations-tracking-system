const assert=require('node:assert/strict');
const {serialize,validate}=require('../src/crm/office-directory');
const office=serialize({id:'123',name:'Office',zone:'East',location:'City',active:1,contacts:{contactNames:'Contact',password:'must-not-leak',directoryEdits:[{}]}});
assert.equal(office.password,undefined);assert.equal(office.directoryEdits,undefined);
assert.equal(office.version.length,64);
assert.throws(()=>validate({...office,name:''}));
assert.throws(()=>validate({...office,zone:'x'.repeat(101)}));
assert.equal(validate({...office,name:' Office '}).name,'Office');
assert.notEqual(serialize({...office,contacts:{contactNames:'New'}}).version,office.version);
console.log('PASS: directory whitelist, validation, and concurrency version');
const register=require('../src/crm/office-directory');
async function checkRoutes(){
 const routes={},row={id:'123',name:'Office',zone:'East',location:'City',active:1,contacts:{contactNames:'Contact',password:'private-source-field'}};
 let role='lead-manager',updates=0,commits=0,rollbacks=0;
 const execute=async(sql,args)=>{
  if(sql.includes('FROM employee_roles'))return [[{role_code:role,name:'Actor'}]];
  if(sql.startsWith('SELECT'))return [[row]];
  if(sql.startsWith('UPDATE')){updates++;assert.equal(JSON.parse(args[3]).password,'private-source-field');return [{affectedRows:1}];}
  throw new Error('Unexpected SQL');
 };
 const connection={execute,beginTransaction:async()=>{},commit:async()=>{commits++;},rollback:async()=>{rollbacks++;},release:()=>{}};
 register({get:(url,handler)=>{routes.get=handler;},post:(url,handler)=>{routes.post=handler;},patch:(url,handler)=>{routes.patch=handler;}},{pool:{execute,getConnection:async()=>connection}});
 const response=()=>({code:200,set(){return this;},status(code){this.code=code;return this;},json(body){this.body=body;return this;}});
 const req={session:{employee_id:'actor'},params:{id:'123'},body:{...serialize(row),name:'Renamed office'}};
 let res=response();await routes.get(req,res);assert.equal(res.body.data.length,1);assert.equal(res.body.data[0].password,undefined);
 res=response();await routes.patch(req,res);assert.equal(res.code,200);assert.equal(res.body.office.name,'Renamed office');assert.equal(commits,1);
 res=response();await routes.patch({...req,body:{...req.body,version:'0'.repeat(64)}},res);assert.equal(res.code,409);assert.equal(updates,1);assert.equal(rollbacks,1);
 role='chairman';res=response();await routes.patch(req,res);assert.equal(res.code,403);assert.equal(updates,1);
 role='executive';res=response();await routes.get(req,res);assert.equal(res.code,403);
 console.log('PASS: authorized directory read/edit, private fields preserved, conflict rollback, role restrictions');
}
checkRoutes().catch(error=>{console.error(error);process.exitCode=1;});

const formatVerticals=require('../src/crm/office-verticals');
assert.equal(formatVerticals('land / Land / LW / lw / hotel / HOTEL / investment'),'Land / Investment / Logistics and Warehouse / Hotels');
assert.equal(formatVerticals(null),'');
assert.equal(validate({name:'New office',zone:'East',location:'City',contactNames:'',emails:'',phones:'',verticals:'land/LW'},true).verticals,'Land / Logistics and Warehouse');
assert.throws(()=>validate({name:'Office',zone:'',location:'',contactNames:'',emails:'',phones:'',verticals:''},true));

async function checkCreate(){
 const routes={},saved=[];let duplicate=false,role='lead-manager';
 const execute=async(sql,args)=>{
  if(sql.includes('FROM employee_roles'))return [[{role_code:role,name:'Actor'}]];
  if(sql.startsWith('SELECT'))return [duplicate?[{id:'existing'}]:[]];
  if(sql.startsWith('INSERT')){saved.push(args);return [{affectedRows:1}];}
  throw new Error('Unexpected SQL');
 };
 const connection={execute,beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{}};
 register({get:()=>{},patch:()=>{},post:(url,handler)=>{routes.post=handler;}},{pool:{execute,getConnection:async()=>connection}});
 const response=()=>({code:200,set(){return this;},status(code){this.code=code;return this;},json(body){this.body=body;return this;}});
 const req={session:{employee_id:'actor'},body:{name:'New office',zone:'East',location:'City',contactNames:'Contact',emails:'',phones:'',verticals:'land / Land / LW',password:'ignored'}};
 let res=response();await routes.post(req,res);assert.equal(res.code,201);assert.match(res.body.office.id,/^\d{16}$/);assert.equal(res.body.office.verticals,'Land / Logistics and Warehouse');assert.equal(JSON.parse(saved[0][4]).password,undefined);
 duplicate=true;res=response();await routes.post(req,res);assert.equal(res.code,409);assert.equal(saved.length,1);
 role='chairman';res=response();await routes.post(req,res);assert.equal(res.code,403);
 console.log('PASS: manual creation, normalized verticals, password exclusion, duplicate rejection and permissions');
}
checkCreate().catch(error=>{console.error(error);process.exitCode=1;});
