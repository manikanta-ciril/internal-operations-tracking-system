const {requireThat,date}=require('./collection-policy');
const channels=['Call','Email','WhatsApp','Meeting','Other'];
const outcomes=['Reached','No answer','Awaiting member response','Information received','Rescheduled','No further follow-up'];
const text=(value,label,max=2000)=>{requireThat(typeof value==='string'&&value.trim().length>=2&&value.length<=max,`Enter ${label} (2–${max} characters).`);return value.trim();};
function apply(record,body,user){
  requireThat(user.lead||user.manage,'Only Lead & Operations Managers and GM/SM may record communication.',403);
  requireThat(/^[a-f0-9-]{36}$/i.test(body.eventId||''),'Invalid update identifier.',400);
  const duplicate=record.history.find(entry=>entry.id===body.eventId);
  if(duplicate){requireThat(String(duplicate.actor)===String(user.id),'This update belongs to another employee.',403);return false;}
  const note=text(body.note,'communication or closure notes');
  const entry={id:body.eventId,actor:user.id,name:user.name,at:new Date().toISOString(),note};
  if(body.action==='contact'){
    requireThat(channels.includes(body.channel),'Select a communication channel.');
    requireThat(outcomes.includes(body.outcome),'Select a communication outcome.');
    const contactDate=date(body.contactDate);
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    requireThat(contactDate<=today,'Contact date cannot be in the future.');
    Object.assign(entry,{action:'contact',title:'Lead member communication recorded',contactDate,channel:body.channel,outcome:body.outcome,memberOffice:text(body.memberOffice,'member office',300),contactPerson:text(body.contactPerson,'contact person',200)});
    if(body.scheduleNext===true){
      const dueDate=date(body.dueDate);requireThat(dueDate>=contactDate,'Next follow-up must be on or after the contact date.');
      const nextAction=text(body.nextAction,'next action',500);
      record.open[String(user.id)]={id:entry.id,ownerId:user.id,ownerName:user.name,dueDate,nextAction,memberOffice:entry.memberOffice};
      Object.assign(entry,{dueDate,nextAction});
    }else{requireThat(body.scheduleNext===false,'Choose whether another follow-up is needed.');delete record.open[String(user.id)];}
    entry.replaces=record.history.filter(item=>String(item.actor)===String(user.id)&&item.action==='contact').at(-1)?.id||null;
  }else if(body.action==='close'){
    const open=Object.values(record.open).find(item=>item.id===body.followupId);
    requireThat(open,'This follow-up is already closed. Reload the lead.',409);
    requireThat(user.manage||String(open.ownerId)===String(user.id),'Only the follow-up owner or GM/SM may close it.',403);
    Object.assign(entry,{action:'close',title:'Lead communication follow-up closed',followupId:open.id,ownerName:open.ownerName});
    delete record.open[String(open.ownerId)];
  }else requireThat(false,'Choose a valid follow-up action.',400);
  record.history.push(entry);return true;
}
module.exports={apply,channels,outcomes};
