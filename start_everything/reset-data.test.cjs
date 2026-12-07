const {test}=require("node:test"),assert=require("node:assert/strict"),path=require("node:path"),{createRequire}=require("node:module");
const reset=require("./reset-data.cjs");
test("reset refuses CRM/remote databases, unknown tables, nontransactional engines and unsafe paths",()=>{
 for(const env of [{DB_HOST:"127.0.0.1",DB_PORT:"3306",DB_NAME:"cirilcrm_ciril"},{DB_HOST:"remote.example.test",DB_PORT:"3307",DB_NAME:"iots_auth_temp"}])assert.throws(()=>reset.validateDatabase(env));
 assert.throws(()=>reset.validateTables([{Name:"unknown_business_records",Engine:"InnoDB"}]));assert.throws(()=>reset.validateTables([{Name:"work_tasks",Engine:"MyISAM"}]));
 assert.throws(()=>reset.within("C:\\workspace\\.local","C:\\workspace\\.local"));assert.throws(()=>reset.within("C:\\workspace\\.local","C:\\other"));
 assert(reset.KEEP.includes("employees")&&reset.KEEP.includes("member_offices"));assert(!reset.CLEAR.some(name=>reset.KEEP.includes(name)));
});
test("reset backs up before deletes and commits, or rolls back and restores evidence on failure",async()=>{
 const fs=require("node:fs/promises"),net=require("node:net"),{EventEmitter}=require("node:events");
 const fromBackend=createRequire(path.resolve(__dirname,"../iots-app/core-portal/backend/package.json")),mysql=fromBackend("mysql2/promise");
 const originalConnection=mysql.createConnection,originalNet=net.connect,originalLog=console.log;
 const originals=Object.fromEntries(["mkdir","lstat","realpath","access","writeFile","rename","rmdir"].map(key=>[key,fs[key]]));
 const savedEnv={DB_HOST:process.env.DB_HOST,DB_PORT:process.env.DB_PORT,DB_NAME:process.env.DB_NAME};
 try{
  Object.assign(process.env,{DB_HOST:"127.0.0.1",DB_PORT:"3307",DB_NAME:"iots_auth_temp"});
  console.log=()=>{};
  net.connect=()=>{const socket=new EventEmitter();process.nextTick(()=>socket.emit("error",Error("fixture closed port")));return socket;};
  for(const fail of [false,true]){
   const calls=[],writes=[],moves=[];let committed=false,rolledBack=false;
   for(const method of ["mkdir","access","rmdir"])fs[method]=async()=>{};
   fs.realpath=async value=>value;fs.lstat=async()=>({isSymbolicLink:()=>false});fs.writeFile=async(file,body)=>{writes.push({file,body});calls.push("backup:"+path.basename(file));};fs.rename=async(a,b)=>{moves.push({a,b});calls.push("rename");};
   const tables=["employees","employee_workspace","work_tasks","chat_messages"];
   mysql.createConnection=async()=>({query:async sql=>{
    calls.push(sql);
    if(sql==="SHOW TABLE STATUS")return [tables.map(Name=>({Name,Engine:"InnoDB"}))];
    if(sql.startsWith("SHOW CREATE TABLE"))return [[{"Create Table":"CREATE TABLE fixture(id INT)"}]];
    if(sql.startsWith("SHOW COLUMNS"))return [[{Field:"id",Type:"int"}]];
    if(sql.startsWith("SELECT COUNT"))return [[{total:committed||calls.some(item=>item.startsWith("DELETE FROM"))?0:1}]];
    if(sql.startsWith("SELECT *"))return [[{id:1}]];
    if(fail&&sql==="DELETE FROM `chat_messages`")throw Error("fixture delete failure");
    return [[]];
   },commit:async()=>{committed=true;calls.push("commit");},rollback:async()=>{rolledBack=true;calls.push("rollback");},end:async()=>{}});
   if(fail)await assert.rejects(reset.main(["--apply","--ack=RESET-IOTS"]),/fixture delete failure/);else await reset.main(["--apply","--ack=RESET-IOTS"]);
   assert(calls.indexOf("backup:restore-data.sql")<calls.findIndex(item=>item.startsWith("DELETE FROM")));
   assert(writes.find(item=>item.file.endsWith("restore-data.sql")).body.includes("INSERT INTO `employees`"));
   assert.equal(committed,!fail);assert.equal(rolledBack,fail);assert.equal(moves.length,fail?10:5);
   assert(!calls.some(item=>item==="DELETE FROM `employees`"));
  }
 }finally{
  mysql.createConnection=originalConnection;net.connect=originalNet;console.log=originalLog;for(const [key,value]of Object.entries(originals))fs[key]=value;
  for(const [key,value]of Object.entries(savedEnv)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
 }
});
