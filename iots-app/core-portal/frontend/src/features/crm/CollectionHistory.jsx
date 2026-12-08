import {ScrollShadow} from "@heroui/scroll-shadow";
import {useState} from "react";
import {ChevronLeft,ChevronRight,Eye,FileCheck2,History} from "lucide-react";
import {Button} from "../../shared/work-ui/button";
import {money} from "./collection-api";
import {collectionStatus} from "./collection-status";
import "./lead-manager-flow.css";
const day=value=>new Date(value+"T12:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
function Pager({page,count,onChange,label}){
 return count>1&&<nav className="crm-history-pager" aria-label={label}><Button variant="outline" aria-label={"Previous "+label} disabled={page===0} onClick={()=>onChange(page-1)}><ChevronLeft size={15}/></Button><span>{page+1} / {count}</span><Button variant="outline" aria-label={"Next "+label} disabled={page>=count-1} onClick={()=>onChange(page+1)}><ChevronRight size={15}/></Button></nav>;
}
const actionLabel={expectation:"Royalty updated",raise:"Submitted to GM/SM",receipt:"Submitted for Chairman approval",forward:"GM/SM verified and forwarded",review:"Chairman decision recorded"};
export default function CollectionHistory({record,membership=false,dbms=false,permissions,disabled,onForward,onReview,onCorrection}){
 const [page,setPage]=useState(0);
 const receipts=[...record.receipts].reverse(),audit=[...record.audit].reverse();
 const receiptPage=Math.min(page,Math.max(0,Math.ceil(receipts.length/4)-1));
 return <div className="crm-ledger-panels">
  <section className="crm-ledger-panel crm-collection-history" aria-label="Collection history"><header><h3><FileCheck2 size={18}/>Collection history</h3><span>{receipts.length} {receipts.length===1?"record":"records"}</span></header>
   {!receipts.length&&<p className="crm-muted">No collections yet.</p>}
   {receipts.slice(receiptPage*4,receiptPage*4+4).map(receipt=><article className="crm-collection-entry" key={receipt.id}>
    <header><strong>{money(receipt.amountCents)}</strong><span className="crm-status">{collectionStatus(receipt.status,permissions)}</span></header>
    <p className="crm-entry-meta">{day(receipt.date)} / {receipt.submittedName}</p>
    <p className="crm-entry-note">{receipt.note}</p>{receipt.communication&&<p className="crm-entry-note"><strong>Member communication:</strong> {receipt.communication}</p>}
    {receipt.reference&&<p className="crm-entry-meta">Reference: {receipt.reference}</p>}
    {receipt.managerNote&&<p className="crm-entry-note"><strong>GM/SM verification ({receipt.forwardedName}):</strong> {receipt.managerNote}</p>}
    {receipt.reviewNote&&<p className="crm-entry-note"><strong>Chairman review ({receipt.reviewedName}):</strong> {receipt.reviewNote}</p>}
    <ol className="crm-proof-progress" aria-label="Proof review progress">
     <li><strong>{receipt.submittedRole==="lead-manager"?"Lead Manager update":"Manager submission"}</strong><span>Submitted by {receipt.submittedName}</span></li>
     <li><strong>GM/SM verification</strong><span>{receipt.status==="Manager review"?"Awaiting verification":receipt.status==="Changes requested"?"Corrections required":receipt.forwardedName?"Verified by "+receipt.forwardedName:"Proof submitted by manager"}</span></li>
     <li><strong>Chairman decision</strong><span>{receipt.status==="Manager review"?"Not sent yet":collectionStatus(receipt.status,permissions)}</span></li>
    </ol>
    {receipt.status==="Approved"&&<p className="crm-muted">Final approval is recorded. Available to GM/SM and Lead Managers with active access.</p>}
    {membership&&receipt.returnNote&&<p className="crm-entry-note"><strong>Correction requested:</strong> {receipt.returnNote}</p>}
    <footer>{membership&&permissions.manage&&receipt.status==="Manager review"&&<Button variant="outline" disabled={disabled} onClick={()=>onCorrection(receipt,"return")}>Return for correction</Button>}
     {membership&&permissions.lead&&receipt.submittedBy===permissions.id&&receipt.status==="Changes requested"&&receipt.returnTo==="Lead Manager"&&<Button variant="outline" disabled={disabled} onClick={()=>onCorrection(receipt,"resubmit")}>Resubmit correction</Button>}
     {receipt.proof&&<Button variant="outline" disabled={disabled} onClick={()=>onReview(receipt)}><Eye size={15}/>{permissions.chairman&&receipt.status==="Pending"?"Review proof":"Preview proof"}</Button>}
     {permissions.manage&&((["Manager review","Changes requested"].includes(receipt.status)&&(!membership||receipt.returnTo!=="Lead Manager"))||(receipt.status==="Pending"&&!receipt.evidence))&&<Button variant="outline" disabled={disabled} onClick={()=>onForward(receipt)}>Verify & send to Chairman</Button>}
     {!receipt.proof&&receipt.status==="Manager review"&&<span className="crm-muted">Awaiting manager proof and notes</span>}
    </footer>
   </article>)}
   <Pager page={receiptPage} count={Math.ceil(receipts.length/4)} onChange={setPage} label="collections"/>
  </section>
  <section className="crm-ledger-panel" aria-label="Change history"><header><h3><History size={18}/>Change history</h3><span>{audit.length} updates</span></header>
   {!audit.length&&<p className="crm-muted">Changes will appear here.</p>}
   <ScrollShadow className="crm-audit-scroll" size={20} hideScrollBar={false} tabIndex={0} role="region" aria-label="Scrollable change history"><ol className="crm-audit-list">{audit.map((entry,index)=><li key={index}><strong>{membership&&entry.action==="expectation"?(dbms?"DBMS subscription fee updated":"Membership fee updated"):actionLabel[entry.action]||"Collection updated"}</strong><p>{entry.name} / {new Date(entry.at).toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit"})}</p><p className="crm-entry-note">{entry.reason}</p>{entry.collection&&<p>{money(entry.collection.amountCents)} / {collectionStatus(entry.collection.status,permissions)}{entry.collection.proofName?" / "+entry.collection.proofName:""}</p>}{entry.action==="expectation"&&entry.after&&<p>{money(entry.before.expectedCents)} to {money(entry.after.expectedCents)}{!membership&&<> / {entry.after.royaltyPercent}%</>}{membership&&entry.after.expectedDate&&<> / Due {day(entry.after.expectedDate)}</>}</p>}</li>)}</ol></ScrollShadow>
  </section>
 </div>;
}
