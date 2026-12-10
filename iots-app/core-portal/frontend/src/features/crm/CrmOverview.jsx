import {useCrmPermissions} from "./use-crm-permissions";
import LeadAccess from "./LeadAccess";
import CrmSyncStatus from "./CrmSyncStatus";
import {useEffect,useState} from "react";
import {ArrowUpRight,ChevronLeft,ChevronRight} from "lucide-react";
import {collectionApi,money} from "./collection-api";
import {useWorkspaceNavigation} from "../../shared/workspace/navigation-context";
import {Button} from "../../shared/work-ui/button";
import {dateKey,dateLabel} from "../employee-attendance/model";
import {collectionStatus} from "./collection-status";
import "./lead-manager-flow.css";

export default function CrmOverview({embedded=false,reportingMonth}){
 const {navigate}=useWorkspaceNavigation();
 const [paymentSearch,setPaymentSearch]=useState('');
 const [completeness,setCompleteness]=useState("ready");
 const [month,setMonth]=useState(dateKey().slice(0,7)),[data,setData]=useState(null),[error,setError]=useState("");
 const [leads,setLeads]=useState(null),[leadError,setLeadError]=useState(""),[page,setPage]=useState(1);
 const permissions=useCrmPermissions(data?.permissions);
 const assignedOnly=!!(permissions?.lead&&!permissions.manage&&!permissions.chairman);
 const [year,monthNumber]=month.split("-").map(Number);
 const Heading=embedded?'h2':'h1';
 useEffect(()=>{if(reportingMonth)setMonth(reportingMonth);},[reportingMonth]);
 const monthLabel=new Date(Date.UTC(year,monthNumber-1,1)).toLocaleDateString("en-IN",{month:"long",year:"numeric",timeZone:"UTC"});
 function selectMonth(value){setMonth(value);setPage(1);}
 function moveMonth(amount){const next=new Date(Date.UTC(year,monthNumber-1+amount,1));selectMonth(next.toISOString().slice(0,7));}
 useEffect(()=>{
   let active=true;setData(null);setError("");
   collectionApi("overview?month="+month).then(value=>{if(active)setData(value);}).catch(failure=>{if(active)setError(failure.message);});
   return()=>{active=false;};
 },[month]);
 useEffect(()=>{
   let active=true;
   const refresh=()=>{if(document.visibilityState==="visible")collectionApi("overview?month="+month).then(value=>{if(active){setData(value);setError("");}}).catch(failure=>{if(active){setError(failure.message);if([401,403,404].includes(failure.status)){setData(null);setLeads(null);}}});};
   window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);
   return()=>{active=false;window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};
 },[month]);
 useEffect(()=>{
   if(!data)return;
   const controller=new AbortController();setLeads(null);setLeadError("");
   const last=new Date(Date.UTC(year,monthNumber,0)).getUTCDate();
   const query=new URLSearchParams({page:String(page),per_page:"12",completeness});
   if(!assignedOnly){query.set("from",month+"-01");query.set("to",month+"-"+last);}
   fetch("/api/auth/crm/leads?"+query,{signal:controller.signal,credentials:"same-origin"}).then(async response=>{
     const value=await response.json();if(!response.ok)throw new Error(value.message||"Monthly leads could not be loaded.");return value;
   }).then(value=>{if(!controller.signal.aborted)setLeads(value);}).catch(failure=>{if(!controller.signal.aborted)setLeadError(failure.message);});
   return()=>controller.abort();
 },[month,page,year,monthNumber,completeness,data,assignedOnly]);

 const metrics=data?[
   ["Royalty expected",money(data.summary.expectedCents),assignedOnly?"Across your assigned leads":"Planned for "+monthLabel],
   ["Royalty collected",money(data.summary.approvedCents),assignedOnly?"Accounts-verified payments across all dates":"Recorded payments dated this month"],
   ["Royalty still due",money(data.summary.dueCents),assignedOnly?"Expected less recorded payments across assigned leads":"This month's expectations, less recorded payments through month-end"],
   ["Earlier unverified updates",money(data.summary.pendingCents),data.summary.pendingCount+" updates to check with accounts"],
   ["Leads in this section",leads?String(leads.meta?.total??leads.data.length):"?",assignedOnly?"Assigned to you by GM/SM":"Created in "+monthLabel]
 ]:[];
 return <section className="crm-workspace">
   <header className="crm-heading"><div><Heading>{embedded?'Lead and royalty detail':'Overview'}</Heading><p>{assignedOnly?"Your assigned leads / All dates":monthLabel+" / Royalty and lead activity"}</p></div>
     {permissions&&!assignedOnly&&<div className="crm-month-picker" role="group" aria-label="Overview month">
       <Button variant="outline" aria-label="Previous month" onClick={()=>moveMonth(-1)}><ChevronLeft size={16}/></Button>
       <select aria-label="Month" value={monthNumber} onChange={event=>selectMonth(year+"-"+event.target.value.padStart(2,"0"))}>
         {Array.from({length:12},(_,i)=><option key={i} value={i+1}>{new Date(Date.UTC(2026,i,1)).toLocaleDateString("en-IN",{month:"long",timeZone:"UTC"})}</option>)}
       </select>
       <select aria-label="Year" value={year} onChange={event=>selectMonth(event.target.value+"-"+String(monthNumber).padStart(2,"0"))}>
         {Array.from(new Set([year,...Array.from({length:11},(_,i)=>new Date().getFullYear()-5+i)])).sort((a,b)=>a-b).map(value=><option key={value}>{value}</option>)}
       </select>
       <Button variant="outline" aria-label="Next month" onClick={()=>moveMonth(1)}><ChevronRight size={16}/></Button>
     </div>}
   </header>
   <LeadAccess/>
   {error&&<p role="alert">{error}</p>}{!data&&!error&&<p role="status">Loading totals...</p>}
   <div className="crm-overview-metrics">{metrics.map(([label,value,note])=><article className="crm-metric" key={label}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>)}</div>
   {!!data?.reviewQueue?.length&&<section className="crm-review-queue" aria-label="Collections to review"><h2>{data.permissions.chairman?"Awaiting your approval":data.permissions.manage?"Collections to verify":"Your collection updates"}</h2><p className="crm-muted">Open collection updates across all dates</p><div className="crm-review-queue-list">{data.reviewQueue.map(receipt=><article key={receipt.leadId+receipt.id}><header><strong>{money(receipt.amountCents)}</strong><span className="crm-status">{collectionStatus(receipt.status,data.permissions)}</span></header><p>Lead {receipt.leadId} / {receipt.submittedName}</p><Button variant="outline" onClick={()=>navigate("/crm/leads/"+receipt.leadId)}>Open collection<ArrowUpRight size={15}/></Button></article>)}</div></section>}
   {!!data?.reviewedCollections?.length&&<section className="crm-review-queue crm-reviewed-collections" aria-label="Reviewed collections"><h2>Reviewed collections</h2><p className="crm-muted">Recent recorded payments and their verification history.</p><div className="crm-review-queue-list">{data.reviewedCollections.map(receipt=><article key={receipt.leadId+receipt.id}><header><strong>{money(receipt.amountCents)}</strong><span className="crm-status">{collectionStatus(receipt.status,data.permissions)}</span></header><p>Lead {receipt.leadId} / {receipt.submittedName}</p><Button variant="outline" onClick={()=>navigate("/crm/leads/"+receipt.leadId)}>View reviewed collection<ArrowUpRight size={15}/></Button></article>)}</div></section>}
   <section className="crm-month-leads"><header><h2>Collected and pending by lead</h2></header><label className="ops-field">Find lead or invoice<input type="search" value={paymentSearch} onChange={event=>setPaymentSearch(event.target.value)} placeholder="Lead ID or invoice ID"/></label><div className="ops-report-table" tabIndex={0} role="region" aria-label="Lead payments"><table><thead><tr><th>Lead</th><th>Invoice</th><th>Expected</th><th>Collected</th><th>Pending</th><th>Status</th></tr></thead><tbody>{(data?.records||[]).filter(record=>`${record.leadId} ${record.invoiceId||''}`.toLowerCase().includes(paymentSearch.trim().toLowerCase())).map(record=>{const paid=record.receipts.filter(item=>item.status==='Approved').reduce((sum,item)=>sum+item.amountCents,0),due=record.expectedCents==null?null:Math.max(0,record.expectedCents-paid);return <tr key={record.leadId}><td><button onClick={()=>navigate('/crm/leads/'+record.leadId)}>Lead {record.leadId}</button></td><td>{record.invoiceId||'Not recorded'}</td><td>{money(record.expectedCents)}</td><td>{money(paid)}</td><td>{money(due)}</td><td>{record.paymentStatus||(due===0?'Payment cleared':'Payments pending')}</td></tr>;})}</tbody></table></div>{!data?.records?.length&&<p className="crm-muted">No royalty tracking records in this period.</p>}</section>
   <section className="crm-month-leads"><header><h2>{assignedOnly?"My assigned leads":"Leads created in "+monthLabel}</h2>{leads&&<span>{leads.meta?.total??leads.data.length} leads</span>}</header>
   <div className="crm-lead-sections" aria-label="Lead completeness">{[["ready","Leads with details"],["incomplete","Needs details"]].map(([value,label])=><Button key={value} variant="outline" aria-pressed={completeness===value} onClick={()=>{setCompleteness(value);setPage(1);}}>{label}</Button>)}</div>
   {completeness==="incomplete"&&<p className="crm-muted">Leads missing client identity or property requirement.</p>}
   {leadError&&<p role="alert">{leadError}</p>}{!leads&&!leadError&&<p role="status">Loading leads...</p>}
   <CrmSyncStatus sync={leads?.sync}/>
   <div className="crm-leads">{leads?.data.map(lead=>{
     const client=lead.client_details?.[0];
     return <article className="crm-lead" key={lead.id}>
       <header><span>Lead {lead.id}</span><span className="crm-status">{lead.status||"Status not mapped"}</span></header>
       <h3>{client?.companyname||[client?.firstname,client?.lastname].filter(Boolean).join(" ")||"Client not recorded"}</h3>
       <dl><div><dt>Assigned to</dt><dd>{lead.assigned_user?.name||"Not assigned"}</dd></div><div><dt>Member organisation</dt><dd>{lead.organisation?.companyName||"Not recorded"}</dd></div></dl>
       <footer><span>{lead.created_at?dateLabel(lead.created_at.slice(0,10)):"Date not recorded"}</span><Button variant="outline" onClick={()=>navigate("/crm/leads/"+lead.id)}>View details<ArrowUpRight size={15}/></Button></footer>
     </article>;
   })}</div>
   {leads&&!leads.data.length&&<p className={assignedOnly?"crm-empty":"crm-empty crm-month-empty"} role="status">{assignedOnly?"No assigned leads in this section.":"No leads in this section for "+monthLabel+"."}</p>}
   {leads&&leads.meta?.last_page>1&&<div className="crm-pagination"><Button variant="outline" aria-label="Previous page" disabled={page===1} onClick={()=>setPage(value=>value-1)}><ChevronLeft size={18}/></Button><span>Page {page}</span><Button variant="outline" aria-label="Next page" disabled={page>=leads.meta.last_page} onClick={()=>setPage(value=>value+1)}><ChevronRight size={18}/></Button></div>}
   </section>
 </section>;
}
