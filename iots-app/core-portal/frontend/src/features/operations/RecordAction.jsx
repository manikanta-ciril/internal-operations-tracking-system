import {useState} from 'react';
import {Button} from '../../shared/work-ui/button';
import CollectionDialog from '../crm/CollectionDialog';
import AgreementDocumentUpload from '../crm/AgreementDocumentUpload';
import {today} from './api';

export const actionLabels={resolveFollowup:'Complete follow-up',generateReport:'Generate quarterly report',edit:'Edit details',upload:'Add document',communicate:'Log communication',submit:'Send to GM/SM',approve:'Approve and send to Chairman',return:'Return for correction',escalate:'Send to Chairman',chairApprove:'Approve final decision',chairReturn:'Return to GM/SM',advance:'Complete stage',assign:'Assign / reassign',exception:'Record exception',resolveException:'Resume normal workflow',hold:'Put on hold',resume:'Resume work',reopen:'Reopen record',route:'Reroute enquiry'};
export default function RecordAction({action,record,resources,onSave,onClose,busy,error}){
 const [next,setNext]=useState(false),def=resources.modules[record.module].types[record.type];
 async function save(event){event.preventDefault();const form=new FormData(event.currentTarget),body=Object.fromEntries(form);body.acknowledged=form.get('acknowledged')==='on';await onSave(body,form.get('document'));}
 return <CollectionDialog title={actionLabels[action]} onClose={()=>{if(!busy)onClose();}}><form className="crm-collection-form ops-action-form" onSubmit={save}>
  {action==='advance'&&record.module==='market-reports'&&record.type==='request'&&record.stage==='Requested'&&<label className="crm-form-wide">CIRIL received on<input name="receivedDate" aria-label="CIRIL received on" type="date" required max={today()} defaultValue={record.values.receivedDate||today()}/></label>}
  {action==='advance'&&<label className="crm-form-wide">Next stage<select aria-label="Next stage" name="nextStage">{record.nextStages.map(stage=><option key={stage}>{stage}</option>)}</select></label>}
  {action==='assign'&&<label className="crm-form-wide">Assigned employee<select name="ownerId" aria-label="Assigned employee" defaultValue={record.ownerId}>{resources.employees.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
  {action==='route'&&<label className="crm-form-wide">Receiving member office<select name="officeId" required aria-label="Receiving member office" defaultValue={record.officeId}>{resources.offices.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
  {['assign','return','reopen'].includes(action)&&<label className="crm-form-wide">Next action due<input aria-label="Next action due" name="dueDate" type="date" required defaultValue={record.dueDate||today()}/></label>}
  {action==='exception'&&<label className="crm-form-wide">Exception<select name="exception" aria-label="Exception">{def.exceptions.map(value=><option key={value}>{value}</option>)}</select></label>}
  {action==='upload'&&<><label className="crm-form-wide">Document category<select name="category" aria-label="Document category">{def.categories.map(value=><option key={value}>{value}</option>)}</select></label><AgreementDocumentUpload required disabled={busy} maxBytes={10*1024*1024} accept=".pdf,.png,.jpg,.jpeg,.docx,.pptx,.xlsx,.csv" formatLabel="PDF, PNG, JPEG, DOCX, PPTX, XLSX or CSV"/></>}
  {action==='communicate'&&<>
   <p className="crm-form-wide crm-muted">Record communication completed outside IOTS. This form does not send a message or publish to another service.</p>
   <label>Contact date<input name="contactDate" aria-label="Contact date" type="date" max={today()} defaultValue={today()} required/></label>
   <label>Channel<select name="channel" aria-label="Channel">{['Call','Email','WhatsApp','Meeting','Portal','Drive','Other'].map(value=><option key={value}>{value}</option>)}</select></label>
   <label className="crm-form-wide">Recipient / contact<input name="contact" aria-label="Recipient / contact" required minLength={2} maxLength={300} defaultValue={record.values.contactPerson||''}/></label>
   <label className="crm-form-wide">Outcome{record.module==='call-coordination'&&def.fields.find(field=>field.key==='outcome')?<select name="outcome" aria-label="Outcome" required>{def.fields.find(field=>field.key==='outcome').options.map(value=><option key={value}>{value}</option>)}</select>:<input name="outcome" aria-label="Outcome" required minLength={2} maxLength={500}/>}</label>
   {['lead-exchange','conferences'].includes(record.module)&&<><label className="crm-form-wide">Distribution recipient office (if shared)<select name="distributionOfficeId" aria-label="Distribution recipient office" defaultValue=""><option value="">Not a distribution event</option>{resources.offices.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
   <label className="crm-form-wide ops-checkbox"><input name="acknowledged" type="checkbox"/>Member confirmed</label></>}
   <label className="crm-form-wide ops-checkbox"><input type="checkbox" checked={next} onChange={event=>setNext(event.target.checked)}/>Schedule next follow-up</label>
   {next&&<><label className="crm-form-wide">Next action<input name="nextAction" aria-label="Next action" required maxLength={500}/></label><label className="crm-form-wide">Follow-up due<input name="dueDate" aria-label="Follow-up due" type="date" required defaultValue={record.dueDate}/></label></>}
  </>}
  {action==='approve'&&<p className="crm-form-wide crm-muted">Confirm the current fields, checklist and document versions. GM/SM approval sends this stage to the Chairman for final review.</p>}
  {['chairApprove','chairReturn'].includes(action)&&<p className="crm-form-wide crm-muted">Approval completes this review. GM/SM receives a notification; the Lead Manager receives a notification and an acknowledgement popup. Returned work goes to GM/SM.</p>}
  <label className="crm-form-wide">{action==='communicate'?'Discussion notes':'Update / decision notes'}<textarea name="note" aria-label="Update notes" required minLength={2} maxLength={2000}/></label>
  {error&&<p role="alert" className="crm-form-wide ops-error">{error}</p>}
  <footer className="crm-dialog-actions crm-form-wide"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button disabled={busy}>{busy?'Saving…':'Save update'}</Button></footer>
 </form></CollectionDialog>;
}
