const fs=require("node:fs/promises"),path=require("node:path");
const {requireThat}=require("../src/crm/collection-policy");
const normal=value=>String(value||"").toLowerCase().replace(/[^a-z0-9]/g,"");
const key=office=>[normal(office.name),normal(office.location)].join("|");
function reconcile(incoming,previous){
 const lookup=new Map();for(const office of previous){const name=key(office);lookup.set(name,[...(lookup.get(name)||[]),office.id]);}
 const used=new Set();return incoming.map(office=>{
  requireThat(/^\d{16}$/.test(office.id)&&[office.name,office.zone,office.location].every(value=>typeof value==="string"&&value.trim()),"Invalid member office.");
  const matches=[...new Set(lookup.get(key(office))||[])];
  requireThat(matches.length<=1,"Ambiguous office match. Review the directory before importing.");
  const id=matches[0]||office.id;requireThat(!used.has(id),"Duplicate member office. Review the directory before importing.");used.add(id);
  return {id,name:office.name,zone:office.zone,location:office.location,contacts:Object.fromEntries(["contactNames","emails","phones","verticals"].map(field=>[field,String(office[field]||"")]))};
 });
}
async function run(){
 const pool=require("../src/database/connection");
 try{
  const file=process.argv[2];requireThat(file,"Pass the extracted contact directory JSON.");
  const incoming=JSON.parse(await fs.readFile(file,"utf8"));requireThat(Array.isArray(incoming.data)&&incoming.data.length>0,"Directory is empty.");
  await require("./migrate-member-offices")(pool);
  const [previous]=await pool.execute("SELECT * FROM member_offices");
  let legacy=[];try{legacy=JSON.parse(await fs.readFile(path.resolve(__dirname,"../../../../.local/member-directory/member-offices.json"),"utf8")).data;}catch{}
  const offices=reconcile(incoming.data,previous.length?previous:legacy);
  const backup=path.resolve(__dirname,"../../../../.local/member-directory/backups");await fs.mkdir(backup,{recursive:true});
  await fs.writeFile(path.join(backup,`before-import-${Date.now()}.json`),JSON.stringify({previous,legacy}),{flag:"wx",mode:0o600});
  const connection=await pool.getConnection();
  try{
   await connection.beginTransaction();
   for(const row of legacy){await connection.execute("INSERT IGNORE INTO member_offices(id,name,zone,location,contacts,active,source_name,imported_at) VALUES (?,?,?,?,?,FALSE,?,NOW(3))",[row.id,row.name,row.zone,row.location,JSON.stringify({}),"Previous member spreadsheet"]);}
   await connection.execute("UPDATE member_offices SET active=FALSE WHERE source_name <> ?",["Manually added in IOTS"]);
   for(const office of offices)await connection.execute("INSERT INTO member_offices(id,name,zone,location,contacts,active,source_name,imported_at) VALUES (?,?,?,?,?,TRUE,?,NOW(3)) ON DUPLICATE KEY UPDATE name=VALUES(name),zone=VALUES(zone),location=VALUES(location),contacts=VALUES(contacts),active=TRUE,source_name=VALUES(source_name),imported_at=NOW(3)",[office.id,office.name,office.zone,office.location,JSON.stringify(office.contacts),String(incoming.sourceName||"CIRIL - Contact Directory - November 2026.xlsx").slice(0,255)]);
   await connection.commit();
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  console.log(JSON.stringify({imported:offices.length,zones:new Set(offices.map(office=>office.zone)).size,locations:new Set(offices.map(office=>office.location)).size,preservedIds:offices.filter(office=>(previous.length?previous:legacy).some(old=>old.id===office.id)).length}));
 }finally{await pool.end();}
}
module.exports={reconcile};
if(require.main===module)run().catch(error=>{console.error(error.status?error.message:error.code||"Import failed");process.exitCode=1;});
