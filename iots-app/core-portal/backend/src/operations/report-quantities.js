const {requireThat}=require('../crm/collection-policy');
const publications=[{id:2,name:'Office'},{id:4,name:'Retail'},{id:6,name:'Logistic And Warehouse'}];
function validate(rows,officeIds){
 requireThat(Array.isArray(rows)&&rows.length<=300,'Enter valid office quantities.');
 const seen=new Set();
 return rows.map(row=>{
  requireThat(row&&officeIds.map(String).includes(String(row.officeId))&&publications.some(p=>p.id===Number(row.verticalId)),'Select an office and publication from this report.');
  const key=String(row.officeId)+':'+Number(row.verticalId);requireThat(!seen.has(key),'Only one quantity row is allowed per office and publication.');seen.add(key);
  const result={officeId:String(row.officeId),verticalId:Number(row.verticalId)};
  for(const name of ['ordered','dispatched','delivered','damaged']){const value=Number(row[name]??0);requireThat(Number.isSafeInteger(value)&&value>=0&&value<=100000,'Quantities must be whole numbers from 0 to 100000.');result[name]=value;}
  requireThat(result.delivered<=result.dispatched&&result.dispatched<=result.ordered&&result.damaged<=result.delivered,'Delivered cannot exceed dispatched; dispatched cannot exceed ordered; damage cannot exceed delivered.');
  for(const key of ['dispatchDate','deliveryDate']){const value=row[key]||'';if(value){require('../crm/collection-policy').date(value);requireThat(value<=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date()),'Delivery dates cannot be in the future.');}result[key]=value;}
  if(result.dispatched)requireThat(result.dispatchDate,'Record the dispatch date.');if(result.delivered)requireThat(result.deliveryDate,'Record the delivery confirmation date.');
  if(result.dispatchDate&&result.deliveryDate)requireThat(result.deliveryDate>=result.dispatchDate,'Delivery cannot precede dispatch.');
  result.note=String(row.note||'').trim();requireThat(result.note.length<=1000,'Quantity notes must be 1000 characters or fewer.');return result;
 });
}
function ready(record,closing=false){
 const rows=validate(record.quantities||[],record.values.expectedOfficeIds||[]),rule=record.values.minimumRule,minimum=Number(record.values.minimumCopies);
 requireThat(['Each publication','Combined total'].includes(rule),'Confirm the minimum copies rule before printing.');
 requireThat(Number.isSafeInteger(minimum)&&minimum>0,'Set the minimum number of copies.');
 for(const id of record.values.expectedOfficeIds||[]){
  const office=rows.filter(row=>row.officeId===String(id));
  requireThat(office.length===3,'Confirm all three publication quantities for every office.');
  requireThat(rule==='Each publication'?office.every(row=>row.ordered>=minimum):office.reduce((n,row)=>n+row.ordered,0)>=minimum,'Office quantities do not meet the selected minimum rule.');
 }
 if(closing)requireThat(rows.every(row=>row.delivered-row.damaged>=row.ordered),'Resolve pending or damaged copies before closing distribution.');
 return true;
}
module.exports={publications,validate,ready};
