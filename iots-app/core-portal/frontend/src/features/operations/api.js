export async function operationsApi(suffix='',body,signal){
 const response=await fetch('/api/auth/operations'+suffix,{credentials:'same-origin',signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const result=await response.json();if(!response.ok)throw new Error(result.message||'Operations are unavailable. Reload and retry.');return result;
}
export const day=value=>value?new Date(`${String(value).slice(0,10)}T12:00:00`).toLocaleDateString('en-IN',{dateStyle:'medium'}):'Not set';
export const timestamp=value=>new Date(value).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})+' IST';
export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export async function encodeFile(file){
 if(!file?.size||file.size>10*1024*1024)throw new Error('Choose a document up to 10 MB.');
 return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({name:file.name,data:String(reader.result).split(',')[1]});reader.onerror=()=>reject(new Error('Document could not be read.'));reader.readAsDataURL(file);});
}
export function recordPath(record,modules){return `${modules[record.module].route}/${record.id}`;}
