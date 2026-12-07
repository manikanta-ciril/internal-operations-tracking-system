import {useEffect,useState} from "react";
import {Download,Eye} from "lucide-react";
import {Button} from "../../shared/work-ui/button";
import CollectionDialog from "./CollectionDialog";
import {money} from "./collection-api";
export default function CollectionReview({leadId,evidenceBase="/api/auth/crm/collections",receipt,canReview,busy,error,onClose,onSave}) {
 const [preview,setPreview]=useState(null),[failure,setFailure]=useState(""),[loaded,setLoaded]=useState(false);
 const [confirmation,setConfirmation]=useState(""),[decision,setDecision]=useState("Approved");
 useEffect(()=>{
  const controller=new AbortController();let objectUrl;
  async function open(){
   try{
    if(!receipt.evidence)throw new Error("Ask a manager to attach a PDF or image before Chairman approval.");
    const response=await fetch(`${evidenceBase}/${leadId}/evidence/${receipt.evidence.id}?preview=1`,{credentials:"same-origin",signal:controller.signal});
    if(!response.ok)throw new Error("Payment proof could not be opened. Close and retry.");
    const blob=await response.blob();if(controller.signal.aborted)return;
    objectUrl=URL.createObjectURL(blob);setPreview({url:objectUrl,type:blob.type,token:response.headers.get("X-Proof-Preview")});
   }catch(e){if(!controller.signal.aborted)setFailure(e.message);}
  }open();return()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[leadId,evidenceBase,receipt.id,receipt.evidence?.id]);
 const phrase="i checked and approve this proof";
 return <CollectionDialog title={canReview?"Review collection proof":"Collection proof"} onClose={onClose} wide>
  <div className="crm-review-summary"><strong>{money(receipt.amountCents)}</strong><span>Reference: {receipt.reference||"Not recorded"}</span></div>
  <div className="crm-review-notes"><p><strong>Submitted by:</strong> {receipt.submittedName}</p>{receipt.communication&&<p><strong>Member communication:</strong> {receipt.communication}</p>}<p><strong>Collection notes:</strong> {receipt.note}</p>{receipt.managerNote&&<p><strong>Manager verification:</strong> {receipt.managerNote} / {receipt.forwardedName}</p>}</div>
  {failure?<p role="alert">{failure}</p>:!preview?<p role="status">Loading payment proof...</p>:<div className="crm-proof-viewer">{preview.type==="application/pdf"?<iframe title="Payment proof preview" src={preview.url} onLoad={()=>setLoaded(true)}/>:<img alt="Payment proof preview" src={preview.url} onLoad={()=>setLoaded(true)} onError={()=>setFailure("Image could not be displayed. Ask a manager to replace this proof.")}/>}</div>}
  <div className="crm-proof-toolbar"><span><Eye size={15}/>{loaded?"Proof preview opened":"Open and check the full proof"}</span>{preview&&<a href={preview.url} target="_blank" rel="noreferrer">Open full-size proof</a>}{receipt.proof&&<a href={receipt.proof} target="_blank" rel="noreferrer"><Download size={15}/> Download proof</a>}</div>
  {error&&<p role="alert">{error}</p>}
  {canReview&&<form className="crm-collection-form" onSubmit={event=>{event.preventDefault();const values=Object.fromEntries(new FormData(event.currentTarget));onSave({action:"review",id:receipt.id,...values,previewToken:preview?.token});}}>
   <label>Decision<select name="decision" value={decision} onChange={event=>setDecision(event.target.value)}><option>Approved</option><option>Changes requested</option></select></label>
   <label className="crm-form-wide">Chairman notes<textarea name="note" required minLength={3} maxLength={2000}/></label>
   {decision==="Approved"&&<label className="crm-form-wide">Type to confirm: {phrase}<input name="confirmation" autoComplete="off" value={confirmation} onChange={event=>setConfirmation(event.target.value)}/></label>}
   <div className="crm-dialog-actions crm-form-wide"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Close</Button><Button disabled={busy||(decision==="Approved"&&(!loaded||!preview?.token||confirmation!==phrase))}>{busy?"Saving...":decision==="Approved"?"Approve collection":"Return to managers"}</Button></div>
  </form>}
 </CollectionDialog>;
}
