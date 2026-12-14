import {useEffect,useState} from 'react';
import {FileText,RefreshCw} from 'lucide-react';
import {Button} from '../../shared/work-ui/button';
import {useWorkspaceNavigation} from '../../shared/workspace/navigation-context';
import {operationsApi,day,timestamp,today,recordPath} from './api';
import {LoadingOperations,needsAction,businessDate} from './OperationsPage';
import {exportRecords} from './export-records';
import CrmOverview from '../crm/CrmOverview';
import {money} from '../crm/collection-api';
import FollowUpCalendar from './FollowUpCalendar';
import './operations.css';

async function read(url){const response=await fetch(url,{credentials:'same-origin'});const body=await response.json();if(!response.ok)throw new Error(body.message||'Source unavailable.');return body;}
function currentYear(){const now=new Date();return now.getMonth()<3?now.getFullYear()-1:now.getFullYear();}
export function reportingRange(mode,month,year){const [calendarYear,calendarMonth]=month.split('-').map(Number);return mode==='year'?{from:`${year}-04-01`,to:`${Number(year)+1}-03-31`}:{from:month+'-01',to:new Date(Date.UTC(calendarYear,calendarMonth,0)).toISOString().slice(0,10)};}
function CountChart({title,rows,onSelect}){
 const maximum=Math.max(1,...rows.map(row=>row.value));
 return <section className="ops-chart"><h2>{title}</h2><div className="ops-bar-chart" aria-label={title}>{rows.map(row=><button key={row.label} type="button" className="ops-bar-row" onClick={()=>onSelect(row)} aria-label={`${row.label}: ${row.value}. Open records`}><span>{row.label}</span><span className="ops-bar-track" aria-hidden="true"><span style={{width:`${row.value/maximum*100}%`}}/></span><strong>{row.value}</strong></button>)}</div></section>;
}
export default function OperationsHub({view='overview'}){
 const {navigate}=useWorkspaceNavigation();
 const [resources,setResources]=useState(null),[inbox,setInbox]=useState(null),[source,setSource]=useState({}),[error,setError]=useState(''),[notice,setNotice]=useState(''),[mode,setMode]=useState('month'),[month,setMonth]=useState(today().slice(0,7)),[year,setYear]=useState(currentYear()),[office,setOffice]=useState(''),[vertical,setVertical]=useState(''),[area,setArea]=useState(''),[refresh,setRefresh]=useState(0);
 const range=reportingRange(mode,month,year),annualYear=mode==='year'?year:Number(month.slice(0,4));
 useEffect(()=>{let active=true;setError('');Promise.all([operationsApi(),read('/api/auth/workspace/work-inbox')]).then(([data,work])=>{if(active){setResources(data);setInbox(work);}}).catch(failure=>{if(active)setError(failure.message);});return()=>{active=false;};},[refresh]);
 useEffect(()=>{
  if(!resources||!(resources.permissions.lead||resources.permissions.manage||resources.permissions.chairman))return;
  let active=true;setSource({});
  Promise.allSettled([
   read('/api/auth/crm/membership-agreements'),
   Promise.all((mode==='year'?[annualYear,Number(annualYear)+1]:[annualYear]).map(value=>read('/api/auth/crm/member-offices?year='+value))).then(results=>({data:results.flatMap(result=>result.data||[])})),
   read('/api/auth/crm/member-welcome'),
   ...(resources.permissions.manage?[
    read('/api/auth/workspace/leaves?year='+today().slice(0,4)),
    read('/api/auth/tasks'),
    read('/api/auth/crm/collections/overview?month='+month)
   ]:[])
  ]).then(results=>{
   if(!active)return;
   const keys=['agreements','memberships','welcome',...(resources.permissions.manage?['leaves','tasks','collections']:[])];
   setSource(Object.fromEntries(keys.map((key,index)=>[key,results[index].status==='fulfilled'?results[index].value:{error:results[index].reason.message}])));
  });
  return()=>{active=false;};
 },[resources,annualYear,mode,month]);
 const scoped=resources?.records.filter(record=>(!office||String(record.officeId)===office)&&(!vertical||!record.verticalId||String(record.verticalId)===vertical)&&(!area||record.module===area))||[];
 const period=scoped.filter(record=>businessDate(record)>=range.from&&businessDate(record)<=range.to);
 const current=scoped.filter(record=>!record.closed&&(!['vendor','clientProfile'].includes(record.type)||record.followup));
 const scheduledAudits=scoped.filter(record=>record.closed&&record.module==='member-audits'&&record.values?.nextAuditDate&&record.values.nextAuditDate>=today()).map(record=>({id:`${record.id}:next-audit`,title:`${record.title} (Next audit)`,path:recordPath(record,resources.modules),dueDate:record.values.nextAuditDate,owner:record.ownerName,mine:false,stage:record.values.frequency&&record.values.frequency!=='Manual'?`${record.values.frequency} audit`:'Scheduled audit'}));
 const extraActions=(inbox?.items||[]).filter(item=>!item.id.startsWith('operation:'));
 const actions=[...current.map(record=>({id:record.id,title:record.title,path:recordPath(record,resources.modules),dueDate:record.values.eventDate||record.values.meetingDate||record.values.nextAuditDate||record.values.recheckDate||record.dueDate,owner:record.currentOwner,mine:needsAction(record,resources.permissions),stage:record.stage})),...scheduledAudits,...(!office&&!vertical&&!area?extraActions:[])];
 const urgent=[...actions].sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999')).slice(0,6);
 const agreements=(source.agreements?.data||[]).filter(item=>!office||String(item.officeId)===office);
 const memberships=(source.memberships?.data||[]).filter(item=>!office||String(item.id)===office);
 const welcomeRecords=(source.welcome?.records||[]).filter(item=>!office||String(item.office?.id)===office);
 const memberReceipts=[...new Map(memberships.flatMap(item=>item.record?.receipts||[]).map(item=>[item.id,item])).values()],approvedMembership=memberReceipts.filter(item=>item.status==='Approved'&&item.date>=range.from&&item.date<=range.to).reduce((sum,item)=>sum+item.amountCents,0);
 const moduleRows=resources?Object.entries(resources.modules).map(([key,definition])=>({key,label:definition.title,value:current.filter(record=>record.module===key).length})):[];
 const nowDate=today();
 const leaveRequests=source.leaves?.requests||[];
 const awayToday=leaveRequests.filter(item=>item.status==='Approved'&&item.from<=nowDate&&item.to>=nowDate);
 const pendingLeaves=leaveRequests.filter(item=>item.status?.startsWith('Pending'));
 const teamTasks=(source.tasks?.tasks||[]).filter(item=>!['Completed','Cancelled','Draft'].includes(item.status));
 const waitingReviewTasks=teamTasks.filter(item=>item.status==='In review').length;
 const overdueTasks=teamTasks.filter(item=>item.due&&item.due.slice(0,10)<nowDate).length;
 const openWelcome=welcomeRecords.filter(item=>item.stage!=='Completed');
 const pendingSop=openWelcome.filter(item=>item.inductionStatus!=='Completed').length;
 const pendingCollections=source.collections?.summary?.pendingCount??0;
 const dueRoyaltyCents=source.collections?.summary?.dueCents??0;
 const overdueOps=actions.filter(item=>item.dueDate&&item.dueDate<nowDate).length;
 const openEscalations=scoped.filter(item=>item.module==='member-support'&&!item.closed).length;
 const digestCards=resources?.permissions.manage?[
  {
   id:'leaves',
   title:'Staff away & leave requests',
   value:!source.leaves?'Loading':source.leaves.error?'Unavailable':`${awayToday.length} away`,
   detail:!source.leaves?'Loading leave ledger':source.leaves.error?'Leave ledger unavailable':`${pendingLeaves.length} pending approval / ${awayToday.length?`Away: ${awayToday.slice(0,2).map(item=>item.employeeName).join(', ')}`:'Full team available'}`,
   state:source.leaves&&!source.leaves.error&&pendingLeaves.length>0?'warning':'neutral',
   cta:'Open work requests',
   to:'/work-requests'
  },
  {
   id:'tasks',
   title:'Tasks waiting review & overdue',
   value:!source.tasks?'Loading':source.tasks.error?'Unavailable':`${waitingReviewTasks} in review`,
   detail:!source.tasks?'Loading team tasks':source.tasks.error?'Task queue unavailable':`${overdueTasks} overdue team task${overdueTasks===1?'':'s'}`,
   state:source.tasks&&!source.tasks.error&&overdueTasks>0?'warning':'neutral',
   cta:waitingReviewTasks>0?'Open review queue':'Open team work',
   to:waitingReviewTasks>0?'/review-queue':'/team-work'
  },
  {
   id:'welcome',
   title:'Member welcome & SOP induction',
   value:!source.welcome?'Loading':source.welcome.error?'Unavailable':`${openWelcome.length} active`,
   detail:!source.welcome?'Loading welcome queue':source.welcome.error?'Welcome queue unavailable':`${pendingSop} awaiting GM/SM SOP induction`,
   state:source.welcome&&!source.welcome.error&&pendingSop>0?'warning':'success',
   cta:'Open welcome queue',
   to:'/crm/member-welcome'
  },
  {
   id:'collections',
   title:'Pending collections, ops & escalations',
   value:`${overdueOps} overdue ops`,
   detail:!source.collections?'Loading monthly collections':source.collections.error?`${openEscalations} open escalation${openEscalations===1?'':'s'} / Collections unavailable`:`${pendingCollections} pending receipt${pendingCollections===1?'':'s'} / ${openEscalations} open escalation${openEscalations===1?'':'s'}${dueRoyaltyCents>0?` / ${money(dueRoyaltyCents)} due`:''}`,
   state:overdueOps>0||pendingCollections>0||openEscalations>0?'warning':'success',
   cta:pendingCollections>0?'Open CRM royalty':'Open operations reports',
   to:pendingCollections>0?'/crm':'/operations/reports'
  }
 ]:[];
 const title=view==='calendar'?'Follow-up calendar':view==='reports'?'Operational reports':'Operations overview';
 async function exportView(format){try{setNotice('');await exportRecords(format,period,resources,`${title} / ${range.from} to ${range.to} / ${office?resources.offices.find(item=>String(item.id)===office)?.name:'All offices'}`);}catch(failure){setNotice(failure.message);}}
 return <main className="crm-workspace operations-workspace"><header className="crm-heading ops-page-heading"><div><h1>{title}</h1><p>{view==='overview'?'What needs attention, what is waiting for review and what moved in this period.':view==='calendar'?'Current open work stays visible, including older overdue follow-ups.':'Source-linked records and exports for the selected period and office.'}</p></div><div className="ops-action-buttons"><Button variant="outline" onClick={()=>setRefresh(refresh+1)}><RefreshCw size={15}/>Refresh</Button>{view==='overview'&&<Button onClick={()=>navigate(resources?.permissions.chairman?'/my-actions':'/tasks')}>View current actions</Button>}</div></header>

  {notice&&view==='overview'&&<p role="status">{notice}</p>}
  {error&&<div role="alert" className="ops-error-panel">{error}<Button variant="outline" onClick={()=>setRefresh(refresh+1)}>Retry</Button></div>}
  {!resources?<LoadingOperations/>:<>
   <div className="ops-filters">{view!=='calendar'&&<><label>Reporting mode<select aria-label="Reporting mode" value={mode} onChange={event=>setMode(event.target.value)}><option value="month">Month</option><option value="year">Financial year</option></select></label>{mode==='month'?<label>Reporting month<input aria-label="Reporting month" type="month" value={month} onChange={event=>{if(/^\d{4}-\d{2}$/.test(event.target.value))setMonth(event.target.value);}}/></label>:<label>Financial year<select aria-label="Financial year" value={year} onChange={event=>setYear(Number(event.target.value))}>{Array.from({length:12},(_,index)=>currentYear()-5+index).map(value=><option key={value} value={value}>{value}-{String(value+1).slice(2)} (April-March)</option>)}</select></label>}</>}<label>Member office<select aria-label="Member office" value={office} onChange={event=>setOffice(event.target.value)}><option value="">All offices</option>{resources.offices.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>CRM vertical<select aria-label="CRM vertical" value={vertical} onChange={event=>setVertical(event.target.value)}><option value="">All verticals</option>{resources.verticals.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>{view!=='overview'&&<label>Operational area<select value={area} aria-label="Operational area" onChange={event=>setArea(event.target.value)}><option value="">All areas</option>{Object.entries(resources.modules).map(([key,item])=><option key={key} value={key}>{item.title}</option>)}</select></label>}<Button variant="outline" onClick={()=>{setMode('month');setMonth(today().slice(0,7));setOffice('');setVertical('');setArea('');}}>Reset filters</Button></div>
   {view!=='calendar'&&<><p className="ops-muted">{day(range.from)} to {day(range.to)}. Period activity uses record event dates. Open work uses today, {day(today())}.</p>
   <div className="ops-stat-strip">{[['Records in period',period.length],['My current actions',actions.filter(item=>item.mine||item.owner==='You').length],['Waiting on others',actions.filter(item=>!item.mine&&item.owner!=='You').length],['Overdue actions',actions.filter(item=>item.dueDate&&item.dueDate<today()).length],['Completed in period',scoped.filter(record=>record.completedAt&&record.completedAt.slice(0,10)>=range.from&&record.completedAt.slice(0,10)<=range.to).length]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div></>}
   {view==='overview'&&<>
    {resources.permissions.manage&&<section className="ops-digest" aria-label="Morning operations digest">
     <header className="ops-section-heading"><h2>Morning operations digest</h2><span className="ops-muted">Daily oversight as of {day(nowDate)}</span></header>
     <div className="ops-digest-grid">{digestCards.map(card=><button key={card.id} type="button" className="ops-digest-card" onClick={()=>navigate(card.to)}>
      <div className="ops-digest-top"><strong>{card.title}</strong><span className="ops-status" data-state={card.state}>{card.value}</span></div>
      <p>{card.detail}</p>
      <span>{card.cta}</span>
     </button>)}</div>
    </section>}
    <div className="ops-analytics-grid"><CountChart title="Open work by operational area" rows={moduleRows} onSelect={row=>navigate(resources.modules[row.key].route)}/><section className="ops-attention"><h2>Needs attention</h2>{urgent.length?<ul className="ops-attention-list">{urgent.map(record=><li key={record.id}><button onClick={()=>navigate(record.path)}>{record.title}</button><small>{record.owner} / {record.stage||record.status} / Due {day(record.dueDate)}</small></li>)}</ul>:<div className="ops-empty"><ShieldIcon/><h3>No open operational work</h3><p>Assigned work and upcoming deadlines will appear here.</p></div>}</section></div>
    <div className="ops-record-section"><header className="ops-section-heading"><h2>Member office and agreement snapshot</h2><Button variant="outline" onClick={()=>navigate('/crm/offices-directory')}>Open directory</Button></header><div className="ops-stat-strip">{[['Visible member offices',office?resources.offices.filter(item=>String(item.id)===office).length:resources.offices.length],['Agreements awaiting signature',source.agreements?.error?'Unavailable':source.agreements?agreements.filter(item=>['Awaiting signature','Partially signed'].includes(item.status)).length:'Loading'],['Approved membership receipts',source.memberships?.error?'Unavailable':source.memberships?money(approvedMembership):'Loading'],['Membership receipts in review',source.memberships?.error?'Unavailable':source.memberships?memberReceipts.filter(item=>['Pending','Manager review'].includes(item.status)).length:'Loading'],['DBMS renewals due in period',scoped.filter(item=>item.module==='dbms-subscriptions'&&item.values.subscriptionEnd>=range.from&&item.values.subscriptionEnd<=range.to).length]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><p className="ops-muted">Membership receipts follow the existing annual membership ledger. Office-level figures remain across all CRM verticals.</p></div>
    {welcomeRecords.length>0&&<section className="ops-record-section"><header className="ops-section-heading"><h2>Member welcome coordination</h2><Button variant="outline" onClick={()=>navigate('/crm/member-welcome')}>Open welcome queue</Button></header><ul className="ops-attention-list">{welcomeRecords.slice(0,6).map(item=><li key={item.office.id}><button onClick={()=>navigate('/crm/member-welcome/'+item.office.id)}>{item.office.name}</button><small>{item.stage} / {item.steps.filter(Boolean).length} of 5 steps{item.stationeryStatus?` / Stationery: ${item.stationeryStatus}`:''}{item.whatsappDate?` / WhatsApp: ${day(item.whatsappDate)}`:''}</small></li>)}</ul></section>}
    <CountChart title="CRM vertical activity in this period" rows={resources.verticals.filter(item=>!vertical||String(item.id)===vertical).map(item=>({key:item.id,label:item.name,value:period.filter(record=>record.verticalId===item.id).length}))} onSelect={row=>setVertical(String(row.key))}/>
    <section className="ops-record-section"><h2>Recent operational activity</h2>{scoped.flatMap(record=>record.events.map(event=>({...event,record}))).sort((a,b)=>b.at.localeCompare(a.at)).slice(0,8).map(event=><article className="ops-recent-event" key={`${event.record.id}-${event.id}`}><button onClick={()=>navigate(recordPath(event.record,resources.modules))}>{event.record.title}</button><p>{event.note}</p><small>{event.name} / {timestamp(event.at)}</small></article>)}{!scoped.length&&<p className="ops-muted">No operational activity recorded yet.</p>}</section>
    <section className="ops-form-section"><CrmOverview embedded reportingMonth={month}/></section>
   </>}
   {view==='calendar'&&<FollowUpCalendar actions={actions} navigate={navigate}/>}
   {view==='reports'&&<><section className="ops-record-section"><header className="ops-section-heading"><h2>{period.length} source records in this report</h2><div className="ops-action-buttons"><Button variant="outline" onClick={()=>exportView('csv')}>Export CSV</Button><Button variant="outline" onClick={()=>exportView('xlsx')}>Export Excel</Button><Button variant="outline" onClick={()=>exportView('pdf')}>Print / save PDF</Button></div></header>{notice&&<p role="alert">{notice}</p>}<div className="ops-report-table" tabIndex={0} role="region" aria-label="Source records"><table><thead><tr><th>Record</th><th>Area</th><th>Office</th><th>Stage</th><th>Current owner</th><th>Due</th></tr></thead><tbody>{period.map(record=><tr key={record.id}><td><button onClick={()=>navigate(recordPath(record,resources.modules))}>{record.title}</button></td><td>{resources.modules[record.module].title}</td><td>{record.officeName}</td><td>{record.stage}</td><td>{record.currentOwner}</td><td>{day(record.dueDate)}</td></tr>)}</tbody></table></div>{!period.length&&<div className="ops-empty"><FileText size={26}/><h3>No records in this reporting scope</h3><p>Change the period or office filters to review other work.</p></div>}</section><section className="ops-record-section"><h2>Existing source reports</h2><div className="ops-related"><Button variant="outline" onClick={()=>navigate('/crm')}>CRM leads and royalty history</Button><Button variant="outline" onClick={()=>navigate('/crm/member-offices')}>Annual membership ledger</Button><Button variant="outline" onClick={()=>navigate('/crm/membership-agreements')}>Agreement status and versions</Button></div></section></>}
  </>}
 </main>;
}
function ShieldIcon(){return <FileText size={26}/>;}
