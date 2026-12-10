import {WorkspaceLink} from "../../shared/workspace/navigation";
import {useEffect,useState} from "react";
import "./membership-report.css";
import {Button} from "../../shared/work-ui/button";
export default function MembershipReportActivity({date,employeeId,onInclude,disabled}){
 const [selected,setSelected]=useState(new Set());
 const [currentDay]=useState(()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()));
 const [result,setResult]=useState(null),[error,setError]=useState("");
 useEffect(()=>{
  const controller=new AbortController();
  fetch(`/api/auth/workspace/work-inbox?date=${date}&employeeId=${encodeURIComponent(employeeId)}`,{credentials:"same-origin",signal:controller.signal}).then(async response=>{
   const body=await response.json();if(!response.ok)throw new Error(body.message);return body;
  }).then(body=>{setResult({date,data:body.activity,items:body.items||[],loadedAt:new Date().toISOString()});setSelected(new Set());setError("");}).catch(problem=>{if(!controller.signal.aborted)setError(problem.message);});
  return()=>controller.abort();
 },[date,employeeId]);
 const isToday=date===currentDay;
 const carry=isToday&&result?.date===date?result.items.filter(item=>item.id.startsWith('operation:')).map(item=>({id:'carry:'+item.id,recordTitle:item.title,title:'Carry forward',message:item.nextAction+' / '+item.owner+' / Due '+(item.dueDate||'Not set'),path:item.path,at:result.loadedAt,carryForward:true})):[];
 const entries=result?.date===date?[...result.data,...carry]:[];
 const category=path=>/^\/crm\/(listings|enquiries)/.test(path)?'Office Space portal':path.startsWith('/crm/')?'Member Offices':path.startsWith('/operations/')?'Operations':'Other assigned work';
 const groups=Object.groupBy(entries,entry=>category(entry.path));
 return <section className="membership-report-activity"><h2>Assigned work recorded today</h2><p className="report-activity-date">Activity recorded on {date}. Source records retain the full history.</p>
  {error?<p role="alert">{error}</p>:!result||result.date!==date?<p role="status">Loading assigned work activity...</p>:!entries.length?<p>No assigned work activity recorded for this date.</p>:<>
   <div className="report-activity-groups">{Object.entries(groups).map(([name,items])=><section className="report-activity-group" key={name}><h3>{name}</h3><div className="report-activity-cards" tabIndex={0} role="region" aria-label={`${name} activity on ${date}`}>{Object.entries(Object.groupBy(items,entry=>entry.path)).map(([path,events])=><article key={path}><h4>{events[0].recordTitle}</h4>{events.map(entry=><div key={entry.id}><label><input type="checkbox" disabled={disabled} checked={selected.has(entry.id)} onChange={event=>setSelected(current=>{const next=new Set(current);if(event.target.checked)next.add(entry.id);else next.delete(entry.id);return next;})}/> Include this activity</label><strong>{entry.title}</strong><p>{entry.message}</p><time>{new Date(entry.at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})} IST</time></div>)}<WorkspaceLink to={path}>Open source record</WorkspaceLink></article>)}</div></section>)}</div>
   <Button variant="outline" disabled={disabled||!selected.size} onClick={()=>onInclude(entries.filter(item=>selected.has(item.id)))}>Include selected activity</Button>
  </>}
 </section>;
}
