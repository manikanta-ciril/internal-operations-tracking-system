import {useEffect,useState} from "react";
import {Building2,ArrowLeft,ChevronLeft,ChevronRight,RefreshCw} from "lucide-react";
import {Button} from "../../shared/work-ui/button";
import {useWorkspaceNavigation} from "../../shared/workspace/navigation-context";
import Collections from "./Collections";
import MembershipFollowup from "./MembershipFollowup";
import OfficeDetails from "./OfficeDetails";
import {membershipSummary} from "./membership-summary";
import {money} from "./collection-api";
import "./crm.css";
import "./member-offices.css";
import {WelcomeHandoff} from "./MemberWelcome";
const displayDate=value=>value?new Date(value+"T12:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):"Date not set";
const currentYear=new Date().getFullYear();
function totals(record){
 const receipts=record?.receipts||[];
 return {fee:record?.expectedCents??null,approved:receipts.filter(item=>item.status==="Approved").reduce((sum,item)=>sum+item.amountCents,0),pending:receipts.filter(item=>["Pending","Manager review"].includes(item.status)).reduce((sum,item)=>sum+item.amountCents,0)};
}
export default function MemberOffices(){
 const {path,navigate}=useWorkspaceNavigation();
 const selected=/^\/crm\/member-offices\/(\d+)\/(20\d{2})$/.exec(path);
 const [year,setYear]=useState(currentYear),[search,setSearch]=useState(""),[zone,setZone]=useState(""),[location,setLocation]=useState(""),[followupStatus,setFollowupStatus]=useState(""),[result,setResult]=useState(null),[error,setError]=useState(""),[attempt,setAttempt]=useState(0);
 const [paymentStatus,setPaymentStatus]=useState(""),[reviewStatus,setReviewStatus]=useState("");
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const activeYear=selected?Number(selected[2]):year;
 useEffect(()=>{
  const controller=new AbortController();setResult(null);setError("");
  fetch(`/api/auth/crm/member-offices?year=${activeYear}`,{credentials:"same-origin",signal:controller.signal}).then(async response=>{const body=await response.json();if(!response.ok)throw new Error(body.message||"Member offices could not be loaded.");return body;}).then(setResult).catch(failure=>{if(!controller.signal.aborted)setError(failure.message);});
  return()=>controller.abort();
 },[activeYear,attempt,path]);
 const permissions=result?.permissions||{};
 const assignedOnly=permissions.lead&&!permissions.manage&&!permissions.chairman;
 const visibleOffices=result?.data||[];
 const office=selected&&visibleOffices.find(item=>String(item.id)===selected[1]);
 const offices=visibleOffices;
 const zones=[...new Set(offices.map(item=>item.zone).filter(Boolean))].sort();
 const locations=[...new Set(offices.filter(item=>!zone||item.zone===zone).map(item=>item.location).filter(Boolean))].sort();
 const filtered=offices.filter(item=>(!paymentStatus||(paymentStatus==="Overdue"?membershipSummary(item,today).overdue:membershipSummary(item,today).status===paymentStatus))&&(!reviewStatus||membershipSummary(item,today).review===reviewStatus)&&(!zone||item.zone===zone)&&(!location||item.location===location)&&(!followupStatus||(followupStatus==="Not flagged"?!item.followup:item.followup?.status===followupStatus))&&`${item.name} ${item.zone||""} ${item.location||""} ${item.contactNames||""} ${item.verticals||""}`.toLowerCase().includes(search.toLowerCase()));
 const summary=filtered.reduce((sum,item)=>{const values=totals(item.record);sum.expected+=values.fee||0;sum.approved+=values.approved;sum.pending+=values.pending;sum.due+=Math.max(0,(values.fee||0)-values.approved);sum.unset+=values.fee===null?1:0;return sum;},{expected:0,approved:0,pending:0,due:0,unset:0});
 return <div className="crm-workspace crm-member-offices membership-workspace">
  {selected&&<Button variant="outline" onClick={()=>{setYear(activeYear);navigate("/crm/member-offices");}}><ArrowLeft size={16}/>Back to member offices</Button>}
  <header className="crm-heading"><div><h1>{selected?(office?.name||"Member office"):"Office memberships"}</h1><p className="crm-muted">{selected?`Annual membership: 1 January - 31 December ${activeYear}`:assignedOnly?"Your assigned membership contacts and collection follow-ups":"Annual membership payments and follow-ups"}</p></div>
   {<div className="crm-month-picker" role="group" aria-label="Membership year"><Button variant="outline" aria-label="Previous membership year" disabled={activeYear<=2000} onClick={()=>{setYear(activeYear-1);if(selected)navigate(`/crm/member-offices/${selected[1]}/${activeYear-1}`);}}><ChevronLeft size={16}/></Button><label>Membership year<select aria-label="Membership year" value={activeYear} onChange={event=>{const next=Number(event.target.value);setYear(next);if(selected)navigate(`/crm/member-offices/${selected[1]}/${next}`);}}>{Array.from({length:100},(_,index)=>2000+index).map(value=><option key={value}>{value}</option>)}</select></label><Button variant="outline" aria-label="Next membership year" disabled={activeYear>=2099} onClick={()=>{setYear(activeYear+1);if(selected)navigate(`/crm/member-offices/${selected[1]}/${activeYear+1}`);}}><ChevronRight size={16}/></Button></div>}
  </header>
  {error?<div role="alert"><p>{error}</p><Button variant="outline" onClick={()=>setAttempt(attempt+1)}>Retry</Button></div>:!result?<p role="status">Loading member offices...</p>:<>
   <p className="crm-member-sync crm-muted"><RefreshCw size={14}/>Contact directory updated{result.importedAt?` ${new Date(result.importedAt).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})} IST`:""}</p>
   {selected?office?<>
    {!office.active&&<p className="crm-muted">This office is archived in the latest directory. Existing records remain available.</p>}
    <p className="crm-muted">Membership period: 1 January - 31 December {activeYear}. Payment status: {membershipSummary(office,today).status}. {membershipSummary(office,today).review}.</p>
    {!office.record&&<p className="crm-empty">Membership fee and payment details have not been recorded for this period.</p>}
    <section className="membership-next-action" aria-label="Next membership action"><h2>Next action</h2><p><strong>{membershipSummary(office,today).next.action}</strong></p><p>With {membershipSummary(office,today).next.owner}{membershipSummary(office,today).next.date?` / Due ${membershipSummary(office,today).next.date}`:" / No action deadline set"}</p>{membershipSummary(office,today).next.reason&&<p>{membershipSummary(office,today).next.reason}</p>}</section>
    {!!office.previousDues?.length&&<section aria-label="Previous membership dues"><h2>Previous periods have outstanding dues</h2>{office.previousDues.map(item=><Button key={item.year} variant="outline" onClick={()=>navigate(`/crm/member-offices/${office.id}/${item.year}`)}>{item.year}: {money(item.dueCents)}</Button>)}</section>}
    <div className="crm-member-detail-cards">
     <OfficeDetails office={office} year={activeYear}/>
     <MembershipFollowup office={office} year={activeYear} permissions={permissions} employees={result?.employees||[]} onSaved={followup=>setResult(current=>({...current,data:current.data.map(item=>item.id===office.id?{...item,followup}:item)}))}/>
    </div>
    {permissions.manage&&<WelcomeHandoff key={office.id+activeYear} office={office} year={activeYear} employees={result.employees||[]}/>}

    <Collections key={`${office.id}-${activeYear}`} leadId={`${office.id}-${activeYear}`} membership onSaved={record=>setResult(current=>({...current,data:current.data.map(item=>item.id===office.id?{...item,record}:item)}))}/>
    <section className="membership-related"><h2>Related records</h2><p className="crm-muted">Agreements and DBMS subscriptions are tracked separately from annual membership fees.</p><div><Button variant="outline" onClick={()=>navigate("/crm/membership-agreements")}>Membership agreements</Button><Button variant="outline" onClick={()=>navigate("/crm/dbms-subscriptions")}>DBMS subscriptions</Button></div></section>
   </>:<p role="alert">This office was not found in the member directory. Return to member offices.</p>:<>
    <div className="crm-member-filters"><label className="crm-member-search">Find an office<input type="search" value={search} placeholder="Search office, zone or location" onChange={event=>setSearch(event.target.value)}/></label><label>Zone<select aria-label="Zone" value={zone} onChange={event=>{setZone(event.target.value);setLocation("");}}><option value="">All zones</option>{zones.map(value=><option key={value}>{value}</option>)}</select></label><label>Location<select aria-label="Location" value={location} onChange={event=>setLocation(event.target.value)}><option value="">All locations</option>{locations.map(value=><option key={value}>{value}</option>)}</select></label><label>Payment status<select aria-label="Payment status" value={paymentStatus} onChange={event=>setPaymentStatus(event.target.value)}><option value="">All payments</option>{["Fee not set","Unpaid","Partly paid","Paid","Overdue"].map(value=><option key={value}>{value}</option>)}</select></label><label>Review status<select aria-label="Review status" value={reviewStatus} onChange={event=>setReviewStatus(event.target.value)}><option value="">All reviews</option>{["Awaiting GM/SM","Returned for correction","No review pending"].map(value=><option key={value}>{value}</option>)}</select></label><label>Follow-up status<select aria-label="Follow-up status" value={followupStatus} onChange={event=>setFollowupStatus(event.target.value)}><option value="">All follow-ups</option>{["Not flagged","Open","Contacted","Awaiting payment","Plan requested","Callback requested","Payment reported","Completed","Cancelled"].filter(value=>!assignedOnly||value!=="Not flagged").map(value=><option key={value}>{value}</option>)}</select></label>{(zone||location||search||followupStatus||paymentStatus||reviewStatus)&&<Button variant="outline" onClick={()=>{setZone("");setLocation("");setSearch("");setFollowupStatus("");setPaymentStatus("");setReviewStatus("");}}>Clear filters</Button>}</div>
    <dl className="crm-collection-totals crm-royalty-cards"><div><dt>Annual fees expected</dt><dd>{money(summary.expected)}</dd><small>{summary.unset} offices with fee not set</small></div><div><dt>Approved received</dt><dd>{money(summary.approved)}</dd><small>Accounts-verified receipts for {year}</small></div><div><dt>Awaiting review</dt><dd>{money(summary.pending)}</dd><small>Payment proofs pending approval</small></div><div><dt>Outstanding</dt><dd>{money(summary.due)}</dd><small>Recorded annual fees minus approved receipts</small></div><div><dt>Overdue memberships</dt><dd>{filtered.filter(item=>membershipSummary(item,today).overdue).length}</dd><small>Unpaid balance after payment due date</small></div></dl>
    <p className="crm-muted">{filtered.length} offices | Membership period: January-December {year}. Fees are entered in IOTS.</p>
    <div className="crm-member-grid membership-card-grid">{[...filtered].sort((a,b)=>Number(membershipSummary(b,today).overdue)-Number(membershipSummary(a,today).overdue)||a.name.localeCompare(b.name)).map(item=>{const values=membershipSummary(item,today);return <article key={item.id}>
     <header><Building2 size={20} aria-hidden="true"/><span className="crm-status">{values.status}</span>{values.overdue&&<span className="membership-overdue">Overdue</span>}</header>
     <div><h2>{item.name}</h2><p className="crm-muted">{[item.zone,item.location].filter(Boolean).join(" / ")}</p><p className="crm-muted">1 January - 31 December {year}</p></div>
     <dl className="membership-card-money">{[["Annual fee",values.fee],["Approved",values.approved],["Outstanding",values.due],["Awaiting review",values.pending]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{money(value)}</dd></div>)}</dl>
     <p className="crm-muted">{values.review}<br/>Payment due: {displayDate(item.record?.expectedDate)}</p>
     <div className="membership-card-next"><strong>{values.next.action}</strong><p>With {values.next.owner}</p><p className="crm-muted">{values.next.date?`Follow-up / ${displayDate(values.next.date)}`:"No action deadline set"}</p>{item.welcomeSummary&&<p className="crm-muted">Welcome: {item.welcomeSummary.stage} ({item.welcomeSummary.doneCount} of 5) / Stationery: {item.welcomeSummary.stationeryStatus}</p>}</div>
     <Button variant="outline" onClick={()=>navigate(`/crm/member-offices/${item.id}/${year}`)}>Open membership</Button>
    </article>;})}</div>
    {!filtered.length&&<p className="crm-month-empty">{search||zone||location||followupStatus||paymentStatus||reviewStatus?"No offices match your filters.":assignedOnly?"No membership follow-ups are assigned to you for this year.":"No member offices are available in the imported directory."}</p>}
   </>}
  </>}
 </div>;
}
