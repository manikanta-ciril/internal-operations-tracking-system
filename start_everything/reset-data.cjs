// Preview by default. Only the dedicated local IOTS database may be reset.
const fs=require("node:fs/promises"),path=require("node:path"),net=require("node:net"),{createRequire}=require("node:module");
const root=path.resolve(__dirname,".."),backend=path.join(root,"iots-app/core-portal/backend"),local=path.join(root,".local");
const requireBackend=createRequire(path.join(backend,"package.json"));
const KEEP=["employees","roles","employee_roles","employee_workspace","member_offices","calendar_holiday_cache","crm_sync_state","crm_synced_leads"];
const CLEAR=["chat_attachments","chat_checks","chat_votes","chat_messages","chat_members","chat_presence","chat_conversations","checkout_checks","checkout_evidence","photo_evidence_details","photo_evidence","remote_work_sessions","session_devices","session_locations","signin_challenges","sessions","login_events","employee_notifications","work_files","work_task_events","work_commands","work_daily_reports","work_tasks","crm_collections","crm_membership_collections","crm_lead_grants","membership_followups"];
const quote=name=>"`"+name+"`";
function validateDatabase(env){if(!["127.0.0.1","localhost"].includes(env.DB_HOST)||Number(env.DB_PORT)!==3307||env.DB_NAME!=="iots_auth_temp")throw Error("Refusing reset: expected local iots_auth_temp on port 3307. CRM/remote databases are never reset.");}
function validateTables(tables){for(const row of tables)if(![...KEEP,...CLEAR].includes(row.Name)||row.Engine!=="InnoDB")throw Error("Unexpected table or non-transactional engine: "+row.Name+". Review the reset plan first.");}
function within(parent,target){const relative=path.relative(parent,target);if(!relative||relative.startsWith("..")||path.isAbsolute(relative))throw Error("Unsafe maintenance path.");return target;}
async function safeLocalPath(target){
 within(local,target);within(await fs.realpath(root),await fs.realpath(local));
 for(let cursor=target;cursor!==local;cursor=path.dirname(cursor))try{if((await fs.lstat(cursor)).isSymbolicLink())throw Error("Maintenance folders cannot contain junctions or symbolic links.");}catch(error){if(error.code!=="ENOENT")throw error;}
}
async function portOpen(port){const results=await Promise.all(["127.0.0.1","::1"].map(host=>new Promise(resolve=>{const socket=net.connect({host,port});socket.once("connect",()=>{socket.destroy();resolve(true);});socket.once("error",()=>resolve(false));})));return results.some(Boolean);}
async function main(args=process.argv.slice(2)){
 if(args.some(arg=>!["--apply","--ack=RESET-IOTS"].includes(arg)))throw Error("Usage: node reset-data.cjs [--apply --ack=RESET-IOTS]");
 const apply=args.includes("--apply");if(apply&&!args.includes("--ack=RESET-IOTS"))throw Error("Run reset_all.bat and type the confirmation first.");
 requireBackend("dotenv").config({path:path.join(backend,".env"),quiet:true});validateDatabase(process.env);
 if(apply)for(const port of [3001,5174])if(await portOpen(port))throw Error("Stop the IOTS API/frontend before resetting. Port "+port+" is still active.");
 const mysql=requireBackend("mysql2/promise"),db=await mysql.createConnection({host:process.env.DB_HOST,port:3307,user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME,dateStrings:true,supportBigNumbers:true,bigNumberStrings:true});
 let committed=false,locked=false,backup;const moved=[];
 try{
  const [tables]=await db.query("SHOW TABLE STATUS");validateTables(tables);
  const available=new Set(tables.map(t=>t.Name)),clear=CLEAR.filter(name=>available.has(name));
  const counts={};for(const name of clear){const [[row]]=await db.query("SELECT COUNT(*) total FROM "+quote(name));counts[name]=Number(row.total);}
  console.log(JSON.stringify({mode:apply?"apply":"preview",database:"iots_auth_temp",clear:counts,preserve:KEEP.filter(name=>available.has(name)),availabilityReset:"Available; profile/preferences retained"},null,2));
  if(!apply){console.log("Preview only. No records or files changed.");return;}
  const evidenceRoot=path.resolve(process.env.IOTS_EVIDENCE_ROOT||path.join(local,"uploads"));
  const folders=[path.resolve(process.env.IOTS_TASK_ROOT||path.join(local,"task-evidence")),path.resolve(process.env.IOTS_CHAT_ROOT||path.join(local,"chat-uploads")),path.join(evidenceRoot,"check-in-photos"),path.join(evidenceRoot,"check-out-photos"),path.join(local,"collection-evidence")];
  for(const folder of folders)await safeLocalPath(folder);
  backup=within(local,path.join(local,"reset-backups","full-reset-"+new Date().toISOString().replace(/[:.]/g,"-")));await safeLocalPath(backup);await fs.mkdir(backup,{recursive:true});
  await db.query("SET autocommit=0");await db.query("LOCK TABLES "+tables.map(t=>quote(t.Name)+" WRITE").join(","));locked=true;
  const statements=["SET FOREIGN_KEY_CHECKS=0;","START TRANSACTION;",...tables.map(t=>"DELETE FROM "+quote(t.Name)+";")];
  const schemas=[];
  for(const table of tables){
   const [rows]=await db.query("SELECT * FROM "+quote(table.Name));const [[ddl]]=await db.query("SHOW CREATE TABLE "+quote(table.Name));schemas.push(ddl["Create Table"]+";");
   const [columns]=await db.query("SHOW COLUMNS FROM "+quote(table.Name));const json=new Set(columns.filter(c=>c.Type==="json").map(c=>c.Field));
   for(const row of rows){const keys=Object.keys(row);statements.push("INSERT INTO "+quote(table.Name)+" ("+keys.map(quote).join(",")+") VALUES ("+keys.map(key=>mysql.escape(json.has(key)&&typeof row[key]==="object"&&row[key]!==null?JSON.stringify(row[key]):row[key])).join(",")+");");}
  }
  statements.push("COMMIT;","SET FOREIGN_KEY_CHECKS=1;");
  await fs.writeFile(path.join(backup,"restore-data.sql"),statements.join("\n"),{flag:"wx",mode:0o600});await fs.writeFile(path.join(backup,"schema.sql"),schemas.join("\n\n"),{flag:"wx",mode:0o600});
  await fs.mkdir(path.join(backup,"files"));
  for(let index=0;index<folders.length;index++){
   const source=folders[index],destination=within(backup,path.join(backup,"files",String(index)));
   try{await fs.access(source);}catch(error){if(error.code==="ENOENT")continue;throw error;}
   await fs.rename(source,destination);moved.push({source,destination});await fs.mkdir(source,{recursive:true});
  }
  await fs.writeFile(path.join(backup,"manifest.json"),JSON.stringify({createdAt:new Date().toISOString(),database:"iots_auth_temp",counts,clear,preserve:KEEP,files:moved},null,2),{flag:"wx",mode:0o600});
  await db.query("SET FOREIGN_KEY_CHECKS=0");for(const name of clear)await db.query("DELETE FROM "+quote(name));
  if(available.has("employee_workspace"))await db.query(`UPDATE employee_workspace SET settings=JSON_SET(settings,'$.availability',JSON_OBJECT('status','Available','message','','returnAt',''))`);
  for(const name of clear){const [[row]]=await db.query("SELECT COUNT(*) total FROM "+quote(name));if(Number(row.total)!==0)throw Error("Reset verification failed: "+name);}
  await db.commit();committed=true;console.log("IOTS reset committed. Backup: "+backup);
 }catch(error){
  if(!committed){
   await db.rollback().catch(()=>{});const recoveryErrors=[];
   for(const item of moved.reverse())try{await fs.rmdir(item.source);await fs.rename(item.destination,item.source);}catch(failure){recoveryErrors.push(failure.code||failure.message);}
   if(recoveryErrors.length)throw Error(error.message+". Some evidence could not be moved back; it remains in "+backup+". Stop other IOTS writers before recovery.");
  }
  throw error;
 }
 finally{await db.query("SET FOREIGN_KEY_CHECKS=1").catch(()=>{});if(locked)await db.query("UNLOCK TABLES").catch(()=>{});await db.end();}
}
module.exports={KEEP,CLEAR,validateDatabase,validateTables,within,main};
if(require.main===module)main().catch(error=>{console.error("Reset stopped:",error.message);process.exitCode=1;});
