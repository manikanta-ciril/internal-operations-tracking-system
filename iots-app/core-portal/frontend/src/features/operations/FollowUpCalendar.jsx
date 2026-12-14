import {useState} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {Button} from '../../shared/work-ui/button';
import {day,today} from './api';

const weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const monthLabel=new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'});
const stamp=date=>date.toISOString().slice(0,10);

export default function FollowUpCalendar({actions,navigate}) {
 const [selected,setSelected]=useState(today);
 const [month,setMonth]=useState(()=>today().slice(0,7));
 const [year,number]=month.split('-').map(Number);
 const first=new Date(Date.UTC(year,number-1,1));
 const offset=(first.getUTCDay()+6)%7;
 const count=new Date(Date.UTC(year,number,0)).getUTCDate();
 const byDate=new Map();
 for(const item of actions){
  const date=item.dueDate?.slice(0,10)||'';
  if(!byDate.has(date))byDate.set(date,[]);
  byDate.get(date).push(item);
 }
 const overdue=actions.filter(item=>item.dueDate&&item.dueDate.slice(0,10)<today())
  .sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
 function move(delta) {
  const next=stamp(new Date(Date.UTC(year,number-1+delta,1)));
  setMonth(next.slice(0,7));
  setSelected(next);
 }
 function list(items,empty,showDate=false) {
  return items?.length?<ul className="ops-attention-list">{items.map(item=><li key={item.id}>
   <button type="button" onClick={()=>navigate(item.path)}>{item.title}
    <small>{[showDate&&day(item.dueDate),item.owner,item.stage,item.nextAction].filter(Boolean).join(' · ')}</small>
   </button>
  </li>)}</ul>:<p className="ops-muted">{empty}</p>;
 }
 return <div className="ops-analytics-grid">
  <section className="ops-record-section">
   <header className="ops-section-heading"><h2 aria-live="polite">{monthLabel.format(first)}</h2>
    <div className="ops-action-buttons">
     <Button variant="outline" aria-label="Previous month" onClick={()=>move(-1)}><ChevronLeft size={16}/></Button>
     <Button variant="outline" onClick={()=>{setSelected(today());setMonth(today().slice(0,7));}}>Today</Button>
     <Button variant="outline" aria-label="Next month" onClick={()=>move(1)}><ChevronRight size={16}/></Button>
    </div>
   </header>
   <div className="ops-followup-grid">
    {weekdays.map(label=><span key={label}>{label}</span>)}
    {Array.from({length:offset},(_,index)=><span key={index} aria-hidden="true"/>)}
    {Array.from({length:count},(_,index)=>{
     const date=stamp(new Date(Date.UTC(year,number-1,index+1)));
     const total=byDate.get(date)?.length||0;
     return <button key={date} type="button" aria-pressed={selected===date} aria-current={date===today()?'date':undefined}
      aria-label={`${day(date)}, ${total} scheduled`} onClick={()=>setSelected(date)}>
      {index+1}{total>0&&<small>{total}</small>}
     </button>;
    })}
   </div>
  </section>
  <section className="ops-record-section" aria-live="polite">
   <h2>{day(selected)}</h2>{list(byDate.get(selected),'No follow-ups scheduled for this date.')}
   {overdue.length>0&&<><h3>Overdue follow-ups</h3>{list(overdue,'',true)}</>}
   {!!byDate.get('')?.length&&<><h3>No due date</h3>{list(byDate.get(''),'')}</>}
  </section>
 </div>;
}
