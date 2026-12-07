import {useCrmPermissions} from "./use-crm-permissions";
import {accessGroups,accessMonth} from "./access-groups";
import {useEffect,useState} from "react";
import {ShieldCheck,Trash2,UserRound} from "lucide-react";
import {Button} from "../../shared/work-ui/button";
import CollectionDialog from "./CollectionDialog";
import "./lead-manager-flow.css";
async function accessApi(body){
 const response=await fetch("/api/auth/crm/access",{method:body?"POST":"GET",credentials:"same-origin",headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined});
 const value=await response.json();if(!response.ok)throw new Error(value.message||"Lead access could not be loaded.");return value;
}
export default function LeadAccess({leadId}){
 const [data,setData]=useState(null),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [revoke,setRevoke]=useState(null);
 const [scope,setScope]=useState("lead"),[notice,setNotice]=useState("");
 const chairman=useCrmPermissions(data?.permissions)?.chairman;
 useEffect(()=>{if(chairman)return;let active=true;accessApi().then(value=>{if(active)setData(value);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[chairman]);
 async function save(body){setBusy(true);setError("");setNotice("");try{await accessApi(body);setData(await accessApi());setRevoke(null);setNotice(body.action==="revoke"?"Access grant removed.":body.scope==="month"?"Month access granted.":"Lead access granted.");}catch(e){setError(e.message);}finally{setBusy(false);}}
 if(chairman)return null;
 if(!data)return error?<p role="alert">{error}</p>:null;
 const manage=data.permissions.manage;
 return <section className="crm-access-bar" aria-label="Lead visibility"><div><ShieldCheck size={17}/><p>{manage?"Choose which leads Lead Managers can access.":"Only leads assigned to you by GM/SM are visible, regardless of creation month."}</p></div><Button variant="outline" onClick={()=>setOpen(true)}>{manage?"Manage lead access":"View lead access"}</Button>
  {open&&<CollectionDialog title={manage?"Manage lead access":"My assigned leads"} onClose={()=>{if(!busy){setOpen(false);setRevoke(null);}}} wide>
   {error&&<p role="alert">{error}</p>}
   {notice&&<p className="crm-muted" role="status">{notice}</p>}
   {manage&&<form className="crm-collection-form" onSubmit={event=>{event.preventDefault();save({action:"grant",...Object.fromEntries(new FormData(event.currentTarget))});}}>
    <label>Lead Manager<select name="employeeId" required defaultValue="" disabled={busy}><option value="" disabled>Choose employee</option>{data.employees.map(employee=><option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></label>
    <label>Access type<select name="scope" value={scope} disabled={busy} onChange={event=>setScope(event.target.value)}><option value="lead">Specific lead</option><option value="month">Entire month</option></select></label>
    {scope==="month"?<label className="crm-form-wide">Created month<input key="month" name="value" type="month" min="2000-01" max="2099-12" required aria-describedby="crm-access-scope-help" disabled={busy}/></label>:<label className="crm-form-wide">Lead ID<input key="lead" defaultValue={leadId||""} name="value" type="text" inputMode="numeric" pattern="[0-9]+" required aria-describedby="crm-access-scope-help" disabled={busy}/></label>}
    <p id="crm-access-scope-help" className="crm-form-wide crm-muted">{scope==="month"?"Access covers all leads created in this month, including leads synced later. Remove the month grant to end this access.":"Access covers only this lead. Other active grants remain separate."}</p>
    <label className="crm-form-wide">Reason or follow-up instructions<textarea name="reason" required minLength={3} maxLength={2000} disabled={busy}/></label><div className="crm-access-form-actions crm-form-wide"><Button disabled={busy||!data.employees.length}>{busy?"Saving...":"Grant access"}</Button></div>
   </form>}
   <h3>Active access</h3>{!data.grants.length&&<p className="crm-muted">No leads have been granted yet.</p>}
   <div className="crm-access-list">{accessGroups(data.grants).map(group=>{
    const selected=group.leads.find(grant=>grant.id===revoke);
    const revokeButton=grant=>manage&&<Button type="button" variant="outline" aria-label={"Revoke "+grant.employee_name+" "+(group.wholeMonth?"month ":"")+grant.scope_value} aria-expanded={grant.id===revoke} aria-controls={grant.id===revoke?"crm-revoke-"+grant.id:undefined} disabled={busy} onClick={()=>setRevoke(grant.id)}><Trash2 size={14}/>{group.wholeMonth?"Revoke month":"Revoke"}</Button>;
    return <article key={group.id} className="crm-access-group">
     <header><div><strong>{group.month?accessMonth(group.month):"Lead "+group.leads[0].scope_value}</strong><p className="crm-access-person"><UserRound size={14}/>{group.employeeName}</p></div>{group.month&&!group.wholeMonth?<span>{group.leads.length} {group.leads.length===1?"lead":"leads"}</span>:revokeButton(group.leads[0])}</header>
     {group.wholeMonth&&<p className="crm-muted">All leads created in this month, including later syncs.</p>}
     {group.reason&&<p>{group.reason}</p>}<small>Granted by {group.grantedName}</small>
     {group.month&&!group.wholeMonth&&<div className="crm-access-lead-chips">{group.leads.map(grant=><div key={grant.id}><span>Lead {grant.scope_value}</span>{revokeButton(grant)}</div>)}</div>}
     {selected&&<form key={selected.id} id={"crm-revoke-"+selected.id} className="crm-collection-form crm-access-revoke" onSubmit={event=>{event.preventDefault();save({action:"revoke",id:selected.id,reason:new FormData(event.currentTarget).get("reason")});}}>
      <div className="crm-access-revoke-heading"><strong>{group.wholeMonth?"Remove access for "+accessMonth(group.month)+"?":"Remove access to Lead "+selected.scope_value+"?"}</strong><p>{group.wholeMonth?"Removes this month grant only. Individually granted leads remain accessible.":"Removes this lead grant only. Access from another active grant remains available."}</p></div>
      <label>Reason for revoking<input name="reason" autoFocus required minLength={3} maxLength={2000} disabled={busy}/></label>
      <div className="crm-access-form-actions"><Button type="button" variant="outline" disabled={busy} onClick={()=>setRevoke(null)}>Cancel</Button><Button disabled={busy}>{busy?"Removing...":"Remove access"}</Button></div>
     </form>}
    </article>;
   })}</div>
  </CollectionDialog>}
 </section>;
}
