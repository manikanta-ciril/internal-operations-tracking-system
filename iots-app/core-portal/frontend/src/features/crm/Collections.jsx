import {useEffect, useRef, useState} from "react";
import {Pencil, Save, Plus, Wallet, CheckCircle2, Clock3, Landmark} from "lucide-react";
import CollectionDialog,{IconAction} from "./CollectionDialog";
import CollectionHistory from "./CollectionHistory";
import CollectionReview from "./CollectionReview";
import {Button} from "../../shared/work-ui/button";
import {collectionApi,money} from "./collection-api";

const readableDate=value=>value ? new Date(value+"T12:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}) : "Date not set";
async function proofFile(file) {
  if(!file || !/\.(pdf|png|jpe?g)$/i.test(file.name)) throw new Error("Attach a PDF, PNG or JPEG payment proof.");
  if(file.size>2*1024*1024) throw new Error("Payment proof must be 2 MB or smaller.");
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=()=>reject(new Error("File could not be read. Select it again."));reader.readAsDataURL(file);});
  return {name:file.name,data};
}
export default function Collections({leadId,membership=false,dbms=false,onSaved}) {
  membership=membership||dbms;
  const base=dbms?"/api/auth/crm/dbms-collections/":membership?"/api/auth/crm/membership-collections/":"/api/auth/crm/collections/";
  const expectedLabel=dbms?"DBMS subscription fee":membership?"Annual membership fee":"Expected royalty";
  const editLabel=dbms?"Edit DBMS subscription fee":membership?"Edit annual membership fee":"Edit royalty";
  const [data,setData]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [dialog,setDialog]=useState(null),[draft,setDraft]=useState(null),[notice,setNotice]=useState("");
  const [hasProof,setHasProof]=useState(false);
  const receiptId=useRef(crypto.randomUUID());
  useEffect(()=>{let active=true;setData(null);setError("");collectionApi(leadId,undefined,base).then(value=>{if(active)setData(value);}).catch(failure=>{if(active)setError(failure.message);});return()=>{active=false;};},[leadId,base]);
  useEffect(()=>{
    let active=true;
    const refresh=()=>{if(document.visibilityState==="visible"&&!busy&&!dialog&&!draft)collectionApi(leadId,undefined,base).then(value=>{if(active){setData(value);setError("");}}).catch(failure=>{if(active){setError(failure.message);if([401,403,404].includes(failure.status))setData(null);}});};
    window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);
    return()=>{active=false;window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};
  },[leadId,base,busy,dialog,draft]);
  async function save(body) {
    setBusy(true);setError("");setNotice("");
    try {
      const value=await collectionApi(leadId,{...body,revision:data.record.revision},base);
      setData(value);onSaved?.(value.record);setDraft(null);setDialog(null);
      setNotice(["receipt","forward"].includes(body.action) ? "GM/SM verification recorded. Sent to the Chairman for final approval." : body.action==="raise" ? "Collection update sent to GM/SM for verification." : body.action==="review" ? body.decision==="Approved"?"Chairman approval recorded. GM/SM and Lead Managers with access can view the reviewed collection.":"Changes requested. The collection has been returned to GM/SM for correction.":"Changes saved.");
      if(["receipt","raise"].includes(body.action))receiptId.current=crypto.randomUUID();
    } catch(failure) {
      setError(failure.message);
      try {setData(await collectionApi(leadId,undefined,base));} catch {}
    } finally {setBusy(false);}
  }
  async function submitReceipt(event) {
    event.preventDefault();setError("");
    const form=event.currentTarget;
    const values=Object.fromEntries(new FormData(form));
    setBusy(true);
    try {
      const action=dialog?.kind === "forward" ? "forward" : permissions.manage ? "receipt" : "raise";
      const needsFile=action === "raise" ? hasProof : !(action === "forward" && dialog.receipt.evidence && !values.file?.size);
      const file=needsFile ? await proofFile(values.file) : undefined;
      await save({...values,action,id:dialog?.receipt?.id || receiptId.current,file,hasProof:action === "raise" && hasProof});
    }
    catch(failure){setError(failure.message);setBusy(false);}
  }
  if(!data)return <section className="crm-collections"><p role={error?"alert":"status"}>{error||"Loading collections..."}</p></section>;
  const {record,permissions}=data;
  const approved=record.receipts.filter(item=>item.status==="Approved").reduce((sum,item)=>sum+item.amountCents,0);
  const pending=record.receipts.filter(item=>["Pending","Manager review"].includes(item.status)).reduce((sum,item)=>sum+item.amountCents,0);
  const expected=draft?Math.round(Number(draft.amount)*100):record.expectedCents;
  const percentage=draft?.percentage ?? record.royaltyPercent ?? 7.5;
  const expectedDate=draft?.date || record.expectedDate || (record.expectedMonth?record.expectedMonth+"-01":null);
  const canCollect=permissions.manage||permissions.lead;
  const availableCents=record.expectedCents===null?null:Math.max(0,record.expectedCents-approved-pending+(dialog?.receipt?.amountCents||0));
  function explainInvalid(event){
    const field=event.target;
    if(field.name==="amount"&&field.validity.rangeOverflow)setError(`Amount exceeds the available balance of ${money(availableCents)}. Approved and pending updates already count against the expected amount.`);
    else if(field.validity.valueMissing)setError("Complete all required fields before sending the collection update.");
    else setError(field.validationMessage||"Check the collection details before sending.");
  }
  const closeDialog=()=>{if(!busy)setDialog(null);};
  return <section className="crm-collections">
    <header className="crm-collections-heading"><div><h2>{dbms?"DBMS subscription payments":membership?"Membership & collections":"Royalty & collections"}</h2><p className="crm-muted">{dbms?"Subscription agreement and approved receipts / INR":membership?"Annual membership / INR":"CIRIL's share / INR"}</p></div>{draft&&<span className="crm-save-state">Unsaved changes</span>}</header>
    {error&&!dialog&&<p role="alert">{error}</p>}<p className="crm-save-notice" role="status">{notice}</p>
    <dl className="crm-collection-totals crm-royalty-cards">
      <div><Wallet size={18} className="crm-metric-icon"/><dt>{expectedLabel}</dt>{permissions.manage&&<div className="crm-metric-action"><IconAction label={editLabel} disabled={busy} onClick={()=>{setError("");setDialog("expectation");}}><Pencil size={16}/></IconAction></div>}<dd className="crm-royalty-value"><span>{money(expected)}</span>{!membership&&<><span aria-hidden="true" className="crm-value-divider">|</span><span>{percentage}%</span></>}</dd><p className="crm-expected-date">{readableDate(expectedDate)}</p></div>
      <div><CheckCircle2 size={18} className="crm-metric-icon"/><dt>Approved received</dt>{canCollect&&<div className="crm-metric-action"><IconAction label={permissions.manage?"Record collection with proof":"Raise collection update"} disabled={busy||!!draft} onClick={()=>{setError("");setDialog("receipt");}}><Plus size={16}/></IconAction></div>}<dd>{money(approved)}</dd><small>Chairman-approved receipts</small></div>
      <div><Clock3 size={18} className="crm-metric-icon"/><dt>Awaiting review</dt><dd>{money(pending)}</dd><small>Manager verification or Chairman approval</small></div>
      <div><Landmark size={18} className="crm-metric-icon"/><dt>Outstanding</dt>{permissions.manage&&<div className="crm-metric-action"><IconAction label={dbms?"Save DBMS subscription fee":membership?"Save annual membership fee":"Save royalty changes"} disabled={busy||!draft} onClick={()=>save({action:"expectation",...draft})}><Save size={16}/></IconAction></div>}<dd>{money(expected===null?null:Math.max(0,expected-approved))}</dd><small>Expected minus approved received</small></div>
    </dl>
    {canCollect&&<Button variant="outline" disabled={busy||!!draft} onClick={()=>{setError("");setDialog("receipt");}}>{permissions.manage?"Record collection":"Raise collection update"}</Button>}
    <CollectionHistory dbms={dbms} membership={membership} record={record} permissions={permissions} disabled={busy||!!draft} onForward={receipt=>{setError("");setDialog({kind:"forward",receipt});}} onReview={receipt=>{setError("");setDialog({kind:"review",receipt});}} onCorrection={(receipt,kind)=>{setError("");setDialog({kind,receipt});}}/>
    {["return","resubmit"].includes(dialog?.kind)&&<CollectionDialog title={dialog.kind==="return"?"Return payment update":"Resubmit payment update"} onClose={closeDialog}><form className="crm-collection-form" onSubmit={event=>{event.preventDefault();save({action:dialog.kind,id:dialog.receipt.id,note:new FormData(event.currentTarget).get("note")});}}><label className="crm-form-wide">{dialog.kind==="return"?"Correction needed":"Correction details"}<textarea name="note" required minLength={3} maxLength={2000}/></label>{error&&<p role="alert">{error}</p>}<Button disabled={busy}>Send update</Button></form></CollectionDialog>}
    {dialog?.kind === "review"&&<CollectionReview evidenceBase={base.slice(0,-1)} leadId={leadId} receipt={dialog.receipt} canReview={permissions.chairman&&dialog.receipt.status==="Pending"&&dialog.receipt.submittedBy!==permissions.id&&dialog.receipt.forwardedBy!==permissions.id} busy={busy} error={error} onClose={closeDialog} onSave={save}/>}
    {dialog==="expectation"&&<CollectionDialog title={editLabel} onClose={closeDialog}><form className="crm-collection-form" onSubmit={event=>{event.preventDefault();setDraft(Object.fromEntries(new FormData(event.currentTarget)));setDialog(null);setNotice("Changes applied locally. Use the save icon to save changes.");}}>
      <label>{expectedLabel} (INR)<input name="amount" type="number" min={(approved+pending)/100} max="999999999.99" step=".01" required defaultValue={expected===null?"":expected/100}/></label>
      {!membership&&<label>Royalty (%)<input name="percentage" type="number" min="7.5" max="100" step=".01" required defaultValue={percentage}/></label>}
      <label>{membership?"Payment due date":"Expected date"}<input name="date" type="date" required defaultValue={expectedDate||""}/></label>
      <label className="crm-form-wide">Reason for change<textarea name="reason" minLength={3} maxLength={2000} required defaultValue={draft?.reason||""}/></label>
      <div className="crm-dialog-actions crm-form-wide"><Button type="button" variant="outline" onClick={closeDialog}>Cancel</Button><Button>Apply changes</Button></div>
    </form></CollectionDialog>}
    {(dialog==="receipt"||dialog?.kind==="forward")&&<CollectionDialog title={dialog?.kind==="forward"?"Verify collection":permissions.manage?"Record collection":"Raise collection update"} onClose={closeDialog}><p className="crm-muted">{permissions.manage?"Attach payment proof and verification notes. Send to Chairman for approval.":"Describe the member communication and payment update. Managers will verify and attach proof."}</p>{error&&<p role="alert">{error}</p>}<form className="crm-collection-form" onSubmit={submitReceipt} onInvalid={explainInvalid}>
      <p className="crm-muted crm-form-wide">{availableCents===null?"GM/SM must set the expected amount before this payment update can be submitted.":`Available to report: ${money(availableCents)}. Approved and pending updates are already deducted.`}</p>
      <label>Amount received (INR)<input readOnly={dialog?.kind==="forward"} defaultValue={dialog?.receipt ? dialog.receipt.amountCents/100 : ""} name="amount" type="number" min=".01" max={(availableCents||0)/100} step=".01" required/></label>
      <label>Received date<input readOnly={dialog?.kind==="forward"} defaultValue={dialog?.receipt?.date||""} name="date" type="date" required max={new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())}/></label>
      {permissions.manage&&<label className="crm-form-wide">Payment reference<input name="reference" defaultValue={dialog?.receipt?.reference||""} minLength={3} maxLength={2000} required/></label>}
      {!permissions.manage&&<label className="crm-form-wide">Do you have payment proof?<select value={hasProof?"yes":"no"} onChange={event=>setHasProof(event.target.value==="yes")}><option value="no">No - managers will attach proof</option><option value="yes">Yes - attach proof</option></select></label>}
      {(permissions.manage||hasProof)&&<label className="crm-form-wide crm-proof-input">Payment proof<input name="file" type="file" accept=".pdf,.png,.jpg,.jpeg" required={!(dialog?.kind==="forward"&&dialog.receipt.evidence)}/><small>{dialog?.kind==="forward"&&dialog.receipt.evidence?"Existing proof will be retained unless you attach a replacement. ":""}PDF, PNG or JPEG / Up to 2 MB</small></label>}
      {!permissions.manage&&<label className="crm-form-wide">Member communication<textarea name="communication" required minLength={3} maxLength={2000} placeholder="Member contacted, date, call or email, and payment confirmation"/></label>}
      {dialog?.receipt?.communication&&<p className="crm-form-wide crm-raised-note"><strong>Lead Manager update</strong><br/>{dialog.receipt.communication}<br/>{dialog.receipt.note}</p>}
      <label className="crm-form-wide">{permissions.manage?"Manager verification notes":"Collection notes"}<textarea placeholder={permissions.manage?"Reviewed the proof. Please review and approve this collection.":undefined} name="note" minLength={3} maxLength={2000} required/></label>
      {record.expectedCents===null&&<p className="crm-form-wide">{dbms?"GM/SM must set the subscription fee after the annual dates are saved.":membership?"Set the annual membership fee before recording payments.":"A manager must set expected royalty before recording collections."}</p>}
      <div className="crm-dialog-actions crm-form-wide"><Button type="button" variant="outline" disabled={busy} onClick={closeDialog}>Cancel</Button><Button disabled={busy||record.expectedCents===null}>{busy?"Sending...":permissions.manage?"Send to Chairman":"Send to managers"}</Button></div>
    </form></CollectionDialog>}
  </section>;
}
