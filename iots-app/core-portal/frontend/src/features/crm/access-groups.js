export function accessGroups(grants) {
 const groups=new Map();
 for(const grant of grants){
  if(grant.scope_type==="month"){
   const key=grant.employee_id+":"+grant.id;
   groups.set(key,{id:key,employeeName:grant.employee_name,grantedName:grant.granted_name,month:grant.scope_value,wholeMonth:true,reason:grant.reason,leads:[grant]});
   continue;
  }
  const match=/^Converted from month (\d{4}-(?:0[1-9]|1[0-2])) grant ([0-9a-f-]{36})\.\s*([\s\S]*)$/i.exec(grant.reason||"");
  const key=grant.employee_id+":"+(match?match[2]:grant.id);
  if(!groups.has(key))groups.set(key,{id:key,employeeName:grant.employee_name,grantedName:grant.granted_name,month:match?.[1],reason:match?match[3]:grant.reason,leads:[]});
  groups.get(key).leads.push(grant);
 }
 return [...groups.values()];
}
export function accessMonth(month){
 return new Date(month+"-01T12:00:00").toLocaleDateString("en-IN",{month:"long",year:"numeric"});
}
