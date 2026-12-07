const {sourceKey}=require("./sync");
const {crmUrl}=require("./client");
async function readWithinSnapshot(pool,id,query,user){
 // Reuse the existing boundary validation for dates and pagination.
 crmUrl(id?"leads/"+id:"leads",query);
 const source=sourceKey();
 const [[state]]=await pool.execute("SELECT * FROM crm_sync_state WHERE source_key=?",[source]);
 if(!state?.generation)throw Object.assign(new Error(state?.status==="error"?"CRM initial sync failed. "+state.message:"CRM initial sync is running. Retry shortly."),{status:503});
 const parts=["l.source_key=?","l.generation=(SELECT generation FROM crm_sync_state WHERE source_key=?)"],args=[source,source];
 if(require("./access").limited(user)){parts.push(require("./access").grantClause());args.push(user.id);}
 if(id){parts.push("l.id=?");args.push(id);}
 if(query.from){parts.push("l.created_date>=?");args.push(query.from);}
 if(query.to){parts.push("l.created_date<=?");args.push(query.to);}
 if(query.status!==undefined){parts.push("l.workflow_status=?");args.push(query.status);}
 if(query.completeness){parts.push("l.ready=?");args.push(query.completeness==="ready"?1:0);}
 const where=parts.join(" AND ");
 const parse=row=>typeof row.payload==="string"?JSON.parse(row.payload):row.payload;
 const sync={lastSuccess:state.last_success,status:state.status,loaded:state.loaded,total:state.total,message:state.message};
 if(require("./access").limited(user)){delete sync.loaded;delete sync.total;}
 if(id){
  const [[row]]=await pool.execute("SELECT l.payload FROM crm_synced_leads l WHERE "+where,args);
  if(!row)throw Object.assign(new Error(require("./access").limited(user)?"Lead unavailable or not granted. Ask GM/SM for access.":"CRM lead not found in synced records."),{status:404});
  return {data:parse(row),source:"CIRIL CRM / IOTS synced copy",sync};
 }
 const page=Number(query.page||1),perPage=Number(query.per_page||25);
 const [[count]]=await pool.execute("SELECT COUNT(*) AS total FROM crm_synced_leads l WHERE "+where,args);
 const [rows]=await pool.query("SELECT l.payload FROM crm_synced_leads l WHERE "+where+" ORDER BY CAST(l.id AS UNSIGNED) DESC LIMIT ? OFFSET ?",[...args,perPage,(page-1)*perPage]);
 return {data:rows.map(parse),meta:{current_page:page,last_page:Math.max(1,Math.ceil(count.total/perPage)),per_page:perPage,total:count.total},source:"CIRIL CRM / IOTS synced copy",sync};
}
async function readSnapshot(pool,id,query,user) {
 const connection=await pool.getConnection();
 try{
  await connection.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
  await connection.query("START TRANSACTION READ ONLY");
  const result=await readWithinSnapshot(connection,id,query,user);
  await connection.commit();
  return result;
 }catch(error){await connection.rollback();throw error;}finally{connection.release();}
}
module.exports={readSnapshot,readWithinSnapshot};
