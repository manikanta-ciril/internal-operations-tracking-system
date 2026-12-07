const {createHash,randomInt}=require("node:crypto");
const formatVerticals=require("./office-verticals");
const {accessActor}=require("./access");
const {requireThat}=require("./collection-policy");
const fields={name:500,zone:100,location:200,contactNames:2000,emails:2000,phones:1000,verticals:2000,address:2000,joinedDate:10,representatives:2000};
const optionalFields=["address","joinedDate","representatives"];
const contactFields=["contactNames","emails","phones","verticals",...optionalFields];
const contactsOf=row=>typeof row.contacts==="string"?JSON.parse(row.contacts):row.contacts||{};
function serialize(row){
 const contacts=contactsOf(row);
 const office={id:row.id,name:row.name,zone:row.zone,location:row.location,active:!!row.active};
 for(const key of contactFields)office[key]=contacts[key]||"";
 office.verticals=formatVerticals(office.verticals);
 office.version=createHash("sha256").update(JSON.stringify(office)).digest("hex");
 return office;
}
function validate(body,creating=false){
 const result={};
 for(const [key,max] of Object.entries(fields)){
  if(optionalFields.includes(key)&&body[key]===undefined)continue;
  requireThat(typeof body[key]==="string"&&body[key].length<=max,`Enter a valid ${key} (maximum ${max} characters).`,400);
  result[key]=body[key].trim();
 }
 requireThat(result.name.length>0,"Enter the member office name.",400);
 if(!creating)requireThat(typeof body.version==="string"&&/^[a-f0-9]{64}$/.test(body.version),"Reload the office before editing.",400);
 if(creating)requireThat(result.zone&&result.location,"Enter the zone and location.",400);
 if(result.joinedDate)require("./collection-policy").date(result.joinedDate);
 result.verticals=formatVerticals(result.verticals);
 return result;
}
module.exports=function registerDirectory(router,{pool}){
 router.get("/api/auth/crm/office-directory",async(req,res)=>{
  try{
   const user=await accessActor(pool,req);
   const [rows]=await pool.execute("SELECT id,name,zone,location,contacts,active FROM member_offices WHERE active=TRUE ORDER BY name,location");
   res.set("Cache-Control","no-store").json({data:rows.map(serialize),canEdit:!!(user.lead||user.manage)});
  }catch(error){res.status(error.status||503).json({message:error.status?error.message:"Office directory could not be loaded. Please retry."});}
 });
 router.post("/api/auth/crm/office-directory",async(req,res)=>{
  let connection;
  try{
   const user=await accessActor(pool,req);
   requireThat(user.lead||user.manage,"Your role cannot add member offices.",403);
   const changes=validate(req.body||{},true);
   connection=await pool.getConnection();await connection.beginTransaction();
   const [existing]=await connection.execute("SELECT id,name,location FROM member_offices WHERE LOWER(TRIM(name))=LOWER(?) AND LOWER(TRIM(location))=LOWER(?) FOR UPDATE",[changes.name,changes.location]);
   requireThat(!existing.length,"This office already exists at this location. Find it in the directory or ask GM/SM to review its status.",409);
   const id=""+randomInt(10000000,100000000)+String(randomInt(0,100000000)).padStart(8,"0");
   const contacts=Object.fromEntries(contactFields.map(key=>[key,changes[key]]));
   contacts.directoryCreated={by:user.id,at:new Date().toISOString()};
   await connection.execute("INSERT INTO member_offices(id,name,zone,location,contacts,active,source_name,imported_at) VALUES (?,?,?,?,?,TRUE,?,NOW(3))",[id,changes.name,changes.zone,changes.location,JSON.stringify(contacts),"Manually added in IOTS"]);
   await connection.commit();
   res.status(201).set("Cache-Control","no-store").json({office:serialize({id,...changes,contacts,active:true})});
  }catch(error){if(connection)await connection.rollback();res.status(error.status||(error.code==="ER_DUP_ENTRY"?409:503)).json({message:error.status?error.message:error.code==="ER_DUP_ENTRY"?"An office was added at the same time. Reload and retry.":"Member office could not be added. Please retry."});}
  finally{connection?.release();}
 });
 router.patch("/api/auth/crm/office-directory/:id",async(req,res)=>{
  let connection;
  try{
   const user=await accessActor(pool,req);
   requireThat(user.lead||user.manage,"Your role cannot edit office details.",403);
   requireThat(/^[a-zA-Z0-9_-]{1,32}$/.test(req.params.id),"Choose a valid office.",400);
   const body=req.body||{},changes=validate(body);
   connection=await pool.getConnection();await connection.beginTransaction();
   const [[row]]=await connection.execute("SELECT id,name,zone,location,contacts,active FROM member_offices WHERE id=? AND active=TRUE FOR UPDATE",[req.params.id]);
   requireThat(row,"Office not found.",404);
   requireThat(serialize(row).version===body.version,"Office details changed. Close and reload before saving again.",409);
   const contacts={...contactsOf(row)};
   for(const key of contactFields)if(changes[key]!==undefined)contacts[key]=changes[key];
   contacts.directoryEdits=[...(contacts.directoryEdits||[]),{by:user.id,at:new Date().toISOString(),before:serialize(row),after:changes}].slice(-100);
   await connection.execute("UPDATE member_offices SET name=?,zone=?,location=?,contacts=? WHERE id=?",[changes.name,changes.zone,changes.location,JSON.stringify(contacts),row.id]);
   await connection.commit();
   res.set("Cache-Control","no-store").json({office:serialize({...row,...changes,contacts})});
  }catch(error){if(connection)await connection.rollback();res.status(error.status||503).json({message:error.status?error.message:"Office details could not be saved. Please retry."});}
  finally{connection?.release();}
 });
};
module.exports.serialize=serialize;
module.exports.validate=validate;
