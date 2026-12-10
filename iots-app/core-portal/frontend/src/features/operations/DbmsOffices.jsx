import {useState} from 'react';
import {ArrowLeft,Building2,RefreshCw} from 'lucide-react';
import {Button} from '../../shared/work-ui/button';
import {day,timestamp} from './api';

const interestOf=record=>record?.values.interest||(['Interested','Not interested'].includes(record?.stage)?record.stage:record?'Earlier tracking':'Not discussed');
export default function DbmsOffices({resources,error,reload,officeId,navigate}){
 const [search,setSearch]=useState(''),[status,setStatus]=useState('');
 if(!resources)return <main className="operations-workspace"><p role={error?'alert':'status'}>{error||'Loading member offices...'}</p></main>;
 const records=resources.records.filter(record=>record.module==='dbms-subscriptions');
 const office=resources.offices.find(item=>String(item.id)===String(officeId));
 const latestFor=id=>records.filter(record=>String(record.officeId)===String(id)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0];
 const statuses=['Not discussed','Interested','Not interested','Earlier tracking'];
 const visible=resources.offices.filter(item=>(!officeId||String(item.id)===String(officeId))&&`${item.name} ${item.location} ${item.zone}`.toLowerCase().includes(search.trim().toLowerCase())&&(!status||interestOf(latestFor(item.id))===status));
 return <main className="crm-workspace operations-workspace">
  <header className="crm-heading ops-page-heading"><div>{officeId&&<Button variant="ghost" onClick={()=>navigate('/crm/dbms-subscriptions')}><ArrowLeft size={16}/>All member offices</Button>}<h1>{office?`${office.name} / DBMS coordination`:'DBMS subscriptions'}</h1><p>Record member interest, discussions and follow-ups for the CIRIL property database.</p></div><Button variant="outline" onClick={reload}><RefreshCw size={15}/>Refresh</Button></header>
  {error&&<p role="alert">{error}</p>}
  {!officeId&&<><div className="ops-stat-strip">{statuses.map(value=><div key={value}><span>{value}</span><strong>{resources.offices.filter(item=>interestOf(latestFor(item.id))===value).length}</strong></div>)}</div><div className="ops-filters"><label>Find member office<input type="search" value={search} onChange={event=>setSearch(event.target.value)}/></label><label>Member interest<select value={status} onChange={event=>setStatus(event.target.value)}><option value="">All offices</option>{statuses.map(value=><option key={value}>{value}</option>)}</select></label></div></>}
  <div className={officeId?'ops-dbms-office':'ops-record-grid'}>{visible.map(item=>{
   const officeRecords=records.filter(record=>String(record.officeId)===String(item.id)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
   const latest=officeRecords[0];
   return <article className="ops-record-card" key={item.id}><header><Building2 size={18}/><span>{[item.zone,item.location].filter(Boolean).join(' / ')}</span></header><h2>{item.name}</h2><span className="ops-status">{interestOf(latest)}</span><dl><div><dt>Last discussion</dt><dd>{day(latest?.values.discussionDate)}</dd></div><div><dt>Follow-up</dt><dd>{latest&&!latest.closed?day(latest.followup?.dueDate||latest.dueDate):'No open follow-up'}</dd></div></dl>
   {!officeId?<Button variant="outline" onClick={()=>navigate(`/crm/dbms-subscriptions/offices/${item.id}`)}>Open office</Button>:<>{(resources.permissions.lead||resources.permissions.manage)&&<Button onClick={()=>navigate(`/crm/dbms-subscriptions/new?office=${item.id}`)}>Record discussion</Button>}<div className="ops-dbms-history">{officeRecords.map(record=><section key={record.id} className="ops-office-term"><h3>{interestOf(record)}</h3><p>Discussed {day(record.values.discussionDate)}</p><p>{record.values.remarks||record.values.informationRequested||'Earlier record retained for reference.'}</p><p>Recorded {timestamp(record.createdAt)}</p><Button variant="outline" onClick={()=>navigate(`/crm/dbms-subscriptions/${record.id}`)}>{record.type==='coordination'?'Open discussion and follow-up':'View earlier tracking'}</Button></section>)}</div></>}
   </article>;
  })}</div>
  {!visible.length&&<div className="ops-empty"><h2>No member offices match</h2><p>Clear the search or interest filter.</p></div>}
 </main>;
}
