const {requireThat}=require('../crm/collection-policy');
const {limited}=require('../crm/access');
const verticals=require('./definitions').verticals;
const normal=value=>String(value||'').trim().replace(/\s+/g,' ').toLowerCase();
function range(year,quarter){
 requireThat(/^20\d{2}$/.test(year)&&/^Q[1-4]/.test(quarter),'Select a financial year and quarter.');
 const n=Number(quarter[1]),calendarYear=Number(year)+(n===4?1:0),month=n===4?1:1+n*3;
 return {from:`${calendarYear}-${String(month).padStart(2,'0')}-01`,to:new Date(Date.UTC(calendarYear,month+2,0)).toISOString().slice(0,10)};
}
function reference(lead,record){
 const requirement=lead.requirements_details?.[0]||{},raw=requirement.verId||requirement.vertical_id||requirement.selectRequirement||requirement.vertical_name||lead.lead_assigns?.find(item=>item.vertical_name)?.vertical_name;
 const vertical=verticals.find(item=>String(item.id)===String(raw)||normal(item.name)===normal(raw));
 if(vertical?.id!==Number(record.verticalId))return null;
 const giver=lead.created_by?.organisation_name||lead.created_by?.organisation?.companyName||lead.giver_organisation?.companyName||'',receiver=lead.organisation?.companyName||'';
 if(![giver,receiver].some(name=>normal(name)===normal(record.officeName)))return null;
 return {id:String(lead.id),source:'CIRIL CRM',createdDate:lead.created_at?.slice(0,10)||'',vertical:vertical.name,status:lead.status||lead.lead_status||'Not recorded',giver,receiver};
}
async function load(connection,record,user){
 const dates=range(record.values.financialYear,record.values.quarter),found=[];
 const snapshot=require('../crm/snapshot');let page=1,last=1;
 do{const result=await snapshot.readWithinSnapshot(connection,null,{...dates,page,per_page:100},user);last=result.meta.last_page;for(const lead of result.data){const row=reference(lead,record);if(row)found.push(row);}page++;}while(page<=last);
 const quarterLeads=[...new Map(found.map(item=>[item.id,item])).values()];requireThat(quarterLeads.length<=100,'More than 100 matching leads. Ask GM/SM to review a narrower reporting scope.');
 return {quarterLeads,sourceScope:`${dates.from} to ${dates.to}. ${limited(user)?'Assigned CRM leads only; GM/SM must verify complete office coverage.':'Current CRM reporting scope.'} Exact giver/receiver office name matching; unmatched records are excluded.`};
}
module.exports={load,range,reference};
