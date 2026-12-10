import {useRef,useState} from "react";
import {Flag,MessageSquare,CheckCircle2} from "lucide-react";
import {Button} from "../../shared/work-ui/button";
import CollectionDialog from "./CollectionDialog";
const day=value=>value?new Date(value+"T12:00:00").toLocaleDateString("en-IN",{dateStyle:"medium"}):"Not scheduled";
export default function MembershipFollowup({office,year,permissions,employees,onSaved}){
 const [dialog,setDialog]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const requestId=useRef(crypto.randomUUID()),followup=office.followup;
 const closed=!followup||["Completed","Cancelled"].includes(followup.status);
 async function save(event){
  event.preventDefault();setBusy(true);setError("");
  const values=Object.fromEntries(new FormData(event.currentTarget));
  try{
   const response=await fetch(`/api/auth/crm/membership-followups/${office.id}-${year}`,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({...values,action:dialog,id:requestId.current,revision:followup?.revision||0})});
   const body=await response.json();if(!response.ok)throw new Error(body.message||"Follow-up could not be saved. Retry.");
   requestId.current=crypto.randomUUID();setDialog(null);setNotice("Follow-up saved.");onSaved(body.record);
  }catch(failure){setError(failure.message);}finally{setBusy(false);}
 }
 function open(action){requestId.current=crypto.randomUUID();setError("");setDialog(action);}
 return <section className="crm-membership-followup" aria-label="Membership follow-up">
  <header><div><h2><Flag size={18}/>Membership follow-up</h2><p className="crm-muted">Track post-payment agreement signatures and welcome coordination. GM/SM handles fees and invoices.</p></div>{followup&&<span className="crm-status">{followup.status}</span>}</header>
  {followup?<><dl className="crm-fields"><div><dt>Assigned to</dt><dd>{followup.assignedName}</dd></div><div><dt>Purpose</dt><dd>{followup.type}</dd></div><div><dt>Follow-up due</dt><dd>{day(followup.dueDate)}</dd></div><div><dt>Requested by</dt><dd>{followup.requestedName}</dd></div></dl><p className="crm-followup-request">{followup.requestNote}</p></>:<p className="crm-muted">No follow-up flagged for this membership year.</p>}
  <div className="crm-followup-actions">
   {permissions.manage&&<><Button variant="outline" onClick={()=>open("assign")}><Flag size={16}/>{followup?"Reassign or reopen":"Flag follow-up"}</Button>{!closed&&<><Button variant="outline" onClick={()=>open("complete")}><CheckCircle2 size={16}/>Review and close</Button><Button variant="outline" onClick={()=>open("cancel")}>Cancel follow-up</Button></>}</>}
   {permissions.lead&&!permissions.manage&&!permissions.chairman&&!closed&&<Button variant="outline" onClick={()=>open("update")}><MessageSquare size={16}/>Record contact update</Button>}
  </div>
  {notice&&<p role="status">{notice}</p>}
  {!!followup?.history?.length&&<div className="crm-followup-history" tabIndex={0} role="region" aria-label="Follow-up history"><h3>Contact and assignment history</h3><ol>{[...followup.history].reverse().map(entry=><li key={entry.id}><strong>{entry.status} / {entry.name}</strong><p className="crm-muted">{new Date(entry.at).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})}{entry.assignedName?` / ${entry.assignedName}`:""}</p><p>{entry.note}</p>{entry.dueDate&&<p className="crm-muted">Follow-up: {day(entry.dueDate)}</p>}</li>)}</ol></div>}
  {dialog&&<CollectionDialog title={dialog==="assign"?"Flag membership follow-up":dialog==="update"?"Record contact update":dialog==="complete"?"Review and close follow-up":"Cancel membership follow-up"} onClose={()=>{if(!busy)setDialog(null);}}>
   {error&&<p role="alert">{error}</p>}<form className="crm-collection-form" onSubmit={save}>
    {dialog==="assign"&&<><label>Lead Manager<select name="employeeId" aria-label="Lead Manager" defaultValue={followup?.assignedTo||""} required><option value="" disabled>Select Lead Manager</option>{employees.map(employee=><option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></label><label>Purpose<select name="type" aria-label="Purpose" defaultValue={followup?.type||"Agreement signatures"}><option>Agreement signatures</option><option>Member name formatting</option><option>WhatsApp group addition</option><option>Welcome stationery</option></select></label>{!employees.length&&<p className="crm-form-wide">No employee with the Lead Manager role is available.</p>}</>}
    {dialog==="update"&&<label className="crm-form-wide">Contact outcome<select name="status" aria-label="Contact outcome"><option>Contacted</option><option>Awaiting signature</option><option>Awaiting member details</option><option>Callback requested</option><option>Ready for review</option></select></label>}
    {["assign","update"].includes(dialog)&&<label className="crm-form-wide">{dialog==="assign"?"Follow-up due date":"Next follow-up date"}<input name="dueDate" type="date" required defaultValue={followup?.dueDate||""}/></label>}
    <label className="crm-form-wide">{dialog==="assign"?"Follow-up instructions":dialog==="update"?"Who did you contact and what was discussed?":"Manager review notes"}<textarea name="note" minLength={3} maxLength={2000} required/></label>
    {dialog==="update"&&<p className="crm-muted crm-form-wide">Record the completed coordination and next step. Fees and payment verification remain with GM/SM.</p>}
    <div className="crm-dialog-actions crm-form-wide"><Button type="button" variant="outline" disabled={busy} onClick={()=>setDialog(null)}>Cancel</Button><Button disabled={busy||(dialog==="assign"&&!employees.length)}>{busy?"Saving...":"Save follow-up"}</Button></div>
   </form>
  </CollectionDialog>}
 </section>;
}
