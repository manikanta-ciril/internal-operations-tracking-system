const {createHash,randomUUID}=require("node:crypto");
const {crmUrl,requestCrm}=require("./client");
const interval=30*60*1000;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function sourceKey(){
 const url=crmUrl("leads",{},process.env);
 return createHash("sha256").update(url.origin+url.pathname+"\n"+process.env.CRM_API_TOKEN).digest("hex");
}
function ready(lead){
 const filled=value=>typeof value==="string"&&value.trim().length>0;
 return (lead.client_details||[]).some(c=>[c.companyname,c.firstname,c.lastname].some(filled)) &&
 (lead.requirements_details||[]).some(r=>[r.selectRequirement,r.transaction_type,r.otherdetails].some(filled));
}
async function runSync(pool,{force=false}={}){
 const source=sourceKey(),connection=await pool.getConnection();
 const lock="crm_sync_"+source.slice(0,40);
 let owned=false;
 try{
  const [[row]]=await connection.query("SELECT GET_LOCK(?,0) AS acquired",[lock]);
  if(!row.acquired)return;
  owned=true;
  const [[state]]=await connection.execute("SELECT * FROM crm_sync_state WHERE source_key=?",[source]);
  if(!force && state?.last_success && Date.now()-new Date(state.last_success).getTime()<interval)return;
  await connection.execute("DELETE FROM crm_synced_leads WHERE source_key=? AND generation<>?",[source,state?.generation || ""]);
  const generation=randomUUID();
  await connection.execute("INSERT INTO crm_sync_state(source_key,status,started_at) VALUES (?,'syncing',NOW(3)) ON DUPLICATE KEY UPDATE status='syncing',started_at=NOW(3),loaded=0,message=NULL",[source]);
  let page=1,last=1,loaded=0,total=0;
  do{
   let result;
   for(let retry=0;retry<4;retry++){
    try{result=await requestCrm("leads",{page:String(page),per_page:"100",include:"details"});break;}
    catch(error){if(error.status!==429||retry===3)throw error;await pause(60000);}
   }
   if(!Array.isArray(result?.data)||!result.meta||!Number.isInteger(result.meta.last_page)||result.meta.last_page<1)throw new Error("CRM sync response is incomplete.");
   last=result.meta.last_page;total=result.meta.total;
   for(const lead of result.data){
    if(!lead?.id||!Array.isArray(lead.requirements_details)||!Array.isArray(lead.payments))throw new Error("CRM API must support batched joined details before sync.");
    const created=typeof lead.created_at==="string"?lead.created_at.slice(0,10):null;
    await connection.execute("INSERT INTO crm_synced_leads(source_key,generation,id,created_date,workflow_status,ready,payload) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload),created_date=VALUES(created_date),workflow_status=VALUES(workflow_status),ready=VALUES(ready)",
     [source,generation,String(lead.id),created,String(lead.lead_status??""),ready(lead),JSON.stringify(lead)]);
    loaded++;
   }
   await connection.execute("UPDATE crm_sync_state SET loaded=?,total=? WHERE source_key=?",[loaded,total,source]);
   page++;
   if(page<=last)await pause(2600);
  }while(page<=last);
  const [[count]]=await connection.execute("SELECT COUNT(*) AS total FROM crm_synced_leads WHERE source_key=? AND generation=?",[source,generation]);
  if(count.total!==total)throw new Error("CRM changed during sync. Retaining previous snapshot and retrying next cycle.");
  await connection.execute("UPDATE crm_sync_state SET generation=?,last_success=NOW(3),status='ready',message=NULL WHERE source_key=?",[generation,source]);
  await connection.execute("DELETE FROM crm_synced_leads WHERE source_key=? AND generation<>?",[source,generation]);
 }catch(error){
  await connection.execute("UPDATE crm_sync_state SET status='error',message=? WHERE source_key=?",[String(error.message).slice(0,250),source]);
  throw error;
 }finally{
  if(owned)await connection.query("SELECT RELEASE_LOCK(?)",[lock]);
  connection.release();
 }
}
function startSync(pool){
 let running=false;
 async function tick(){if(running)return;running=true;try{await runSync(pool);}catch(e){console.error("CRM sync:",e.message);}finally{running=false;}}
 tick();
 const timer=setInterval(tick,60000);timer.unref();
 return timer;
}
module.exports={runSync,startSync,sourceKey,ready};
