import {useEffect,useState} from 'react';
import {ArrowLeft,Building2,RefreshCw} from 'lucide-react';
import {Button} from '../../shared/work-ui/button';
import {money} from '../crm/collection-api';
import {day,timestamp} from './api';


export default function DbmsOffices({resources,error,reload,officeId,navigate}){
 const [ledgers,setLedgers]=useState([]),[paymentError,setPaymentError]=useState(''),[search,setSearch]=useState(''),[status,setStatus]=useState('');
 useEffect(()=>{let active=true;fetch('/api/auth/crm/dbms-collections',{credentials:'same-origin'}).then(async response=>{const body=await response.json();if(!response.ok)throw new Error(body.message);return body;}).then(body=>{if(active)setLedgers(body.data);}).catch(problem=>{if(active)setPaymentError(problem.message);});return()=>{active=false;};},[resources]);
 if(!resources)return <main className="operations-workspace">{error?<p role="alert">{error}</p>:<p role="status">Loading member offices?</p>}</main>;
 const records=resources.records.filter(record=>record.module==='dbms-subscriptions');
 const office=resources.offices.find(item=>String(item.id)===officeId);
 const latestFor=id=>records.filter(record=>String(record.officeId)===String(id)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0];
 const statuses=[...new Set(['Not discussed',...records.map(item=>item.stage)])];
 const visible=resources.offices.filter(item=>(!officeId||String(item.id)===officeId)&&`${item.name} ${item.location} ${item.zone}`.toLowerCase().includes(search.toLowerCase())&&(!status||(latestFor(item.id)?.stage||'Not discussed')===status));
 function totals(id){const ledger=ledgers.find(item=>item.id===id);if(!ledger)return null;const paid=ledger.receipts.filter(receipt=>receipt.status==='Approved').reduce((sum,receipt)=>sum+receipt.amountCents,0);return {paid,due:ledger.expectedCents===null?null:Math.max(0,ledger.expectedCents-paid),pending:ledger.receipts.filter(receipt=>['Pending','Manager review'].includes(receipt.status)).reduce((sum,receipt)=>sum+receipt.amountCents,0)};}
 return <main className="crm-workspace operations-workspace">
  <header className="crm-heading ops-page-heading"><div>{officeId&&<Button variant="ghost" onClick={()=>navigate('/crm/dbms-subscriptions')}><ArrowLeft size={16}/>All member offices</Button>}<h1>{office?`${office.name} / DBMS subscription`:'DBMS subscriptions'}</h1><p>Introduction, member interest, signed agreement and approved subscription payments, on one office record.</p></div><Button variant="outline" onClick={()=>reload()}><RefreshCw size={15}/>Refresh</Button></header>
  {(error||paymentError)&&<p role="alert">{error||paymentError}</p>}
  {!officeId&&<div className="ops-stat-strip">{['Not discussed','Introduced','Interested','Not interested','Active'].map(value=><div key={value}><span>{value}</span><strong>{resources.offices.filter(item=>(latestFor(item.id)?.stage||'Not discussed')===value).length}</strong></div>)}</div>}
  {!officeId&&<div className="ops-filters"><label>Find member office<input type="search" value={search} onChange={event=>setSearch(event.target.value)}/></label><label>Interest / subscription status<select value={status} onChange={event=>setStatus(event.target.value)}><option value="">All statuses</option>{statuses.map(value=><option key={value}>{value}</option>)}</select></label></div>}
  <div className={officeId?"ops-dbms-office":"ops-record-grid"}>{visible.map(item=>{const officeRecords=records.filter(record=>String(record.officeId)===String(item.id));const latest=[...officeRecords].sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0],amounts=latest&&totals(latest.id);return <article className="ops-record-card" key={item.id}><header><Building2 size={18}/><span>{item.zone} / {item.location}</span></header><h2>{item.name}</h2><p>{latest?.stage||'Not discussed'}</p>{amounts&&<dl><div><dt>Latest term approved</dt><dd>{money(amounts.paid)}</dd></div><div><dt>Outstanding</dt><dd>{money(amounts.due)}</dd></div><div><dt>Awaiting review</dt><dd>{money(amounts.pending)}</dd></div></dl>}{!officeId?<Button variant="outline" onClick={()=>navigate(`/crm/dbms-subscriptions/offices/${item.id}`)}>Open office</Button>:<><p>Each annual term retains its agreement, payment ledger and history.</p>{(resources.permissions.lead||resources.permissions.manage)&&<Button onClick={()=>navigate(`/crm/dbms-subscriptions/new?office=${item.id}`)}>Record introduction / new subscription term</Button>}{officeRecords.map(record=><section key={record.id} className="ops-office-term"><h3>{record.title}</h3><p>{record.stage} / Created {timestamp(record.createdAt)}</p><p>{day(record.values.subscriptionStart)} to {day(record.values.subscriptionEnd)}</p>{totals(record.id)&&<p>Approved {money(totals(record.id).paid)} / Outstanding {money(totals(record.id).due)} / Awaiting review {money(totals(record.id).pending)}</p>}<Button variant="outline" onClick={()=>navigate(`/crm/dbms-subscriptions/${record.id}`)}>Open tracking and payments</Button></section>)}</>}</article>;})}</div>
  {!visible.length&&<div className="ops-empty"><h2>No member offices match</h2><p>Clear the search or status filter.</p></div>}
 </main>;
}
