import {useState} from 'react';
import {Button} from '../../shared/work-ui/button';
import RecordFields from './RecordFields';
import {today} from './api';

export default function RecordForm({moduleKey,resources,record,onSave,busy,error,onCancel}){
 const module=resources.modules[moduleKey];
 const [type,setType]=useState(record?.type||Object.keys(module.types)[0]);
 const [initialStage,setInitialStage]=useState('Requested');
 const [values,setValues]=useState(record?.values||(moduleKey==='market-reports'?{requestDate:today(),periodType:'Month',period:today().slice(0,7)}:{})),[checklist,setChecklist]=useState(record?.checklist||{});
 const [title,setTitle]=useState(record?.title||''),[officeId,setOfficeId]=useState(record?.officeId||new URLSearchParams(window.location.search).get('office')||''),[verticalId,setVerticalId]=useState(record?.verticalId||''),[dueDate,setDueDate]=useState(record?.dueDate||today()),[ownerId,setOwnerId]=useState(record?.ownerId||resources.permissions.id);
 const def=module.types[type];
 const officeRequired=def.officeRequired||(moduleKey==='enquiries'&&type==='conversation'&&values.clientType==='Member office');
 const primary=def.fields.filter(field=>def.compact||field.required||field.key==='period');
 const secondary=def.fields.filter(field=>!primary.includes(field));
 async function submit(event){event.preventDefault();const form=new FormData(event.currentTarget);await onSave({module:moduleKey,type,initialStage,title,officeId,verticalId,ownerId,dueDate,values,checklist,note:form.get('note')});}
 return <form className="ops-form" onSubmit={submit}>
  <section className="ops-form-section"><h2>{record?'Edit record':'Create record'}</h2><div className="ops-field-grid">
   <label className="ops-field ops-field-wide">Record title<input aria-label="Record title" required minLength={2} maxLength={300} value={title} onChange={event=>setTitle(event.target.value)}/></label>
   {(record||Object.values(module.types).filter(item=>!item.legacy).length>1)&&<label className="ops-field">Record type<select aria-label="Record type" value={type} disabled={!!record} onChange={event=>{setType(event.target.value);setValues({});setChecklist({});}}>{Object.entries(module.types).filter(([key,item])=>!item.legacy||key===record?.type).map(([key,item])=><option key={key} value={key}>{item.label}</option>)}</select></label>}
   <label className="ops-field">Member office{officeRequired?' (required)':''}<select aria-label="Member office" value={officeId} required={officeRequired} disabled={!!record} onChange={event=>setOfficeId(event.target.value)}><option value="">General work</option>{resources.offices.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
   {(!def.compact||def.verticalRequired)&&<label className="ops-field">CRM vertical{def.verticalRequired?' (required)':''}<select aria-label="CRM vertical" value={verticalId} required={def.verticalRequired} disabled={!!record} onChange={event=>setVerticalId(event.target.value)}><option value="">Office-wide / General</option>{resources.verticals.filter(item=>!def.allowedVerticals||def.allowedVerticals.includes(item.id)).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
   <label className="ops-field">Next action due<input aria-label="Next action due" type="date" required value={dueDate} onChange={event=>setDueDate(event.target.value)}/></label>
   {!record&&(resources.permissions.manage||resources.permissions.chairman)&&<label className="ops-field">Assigned employee<select aria-label="Assigned employee" value={ownerId} onChange={event=>setOwnerId(event.target.value)}>{resources.employees.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
   {moduleKey==='market-reports'&&type==='request'&&!record&&<label className="ops-field">Record status<select aria-label="Record status" value={initialStage} onChange={event=>{setInitialStage(event.target.value);if(event.target.value==='Received')setValues(current=>({...current,requestDate:''}));}}><option>Requested</option><option>Received</option></select></label>}
   <RecordFields fields={primary} values={values} onChange={setValues} resources={resources} recordId={record?.id}/>
  </div></section>
  {!!secondary.length&&<details className="ops-form-section" open={!!record}><summary>Additional record details</summary><div className="ops-field-grid"><RecordFields fields={secondary} values={values} onChange={setValues} resources={resources} recordId={record?.id}/></div></details>}
  {!!def.checklist?.length&&<section className="ops-form-section"><h2>Audit checklist</h2><p>Record observed evidence. A correction must pass recheck before closure.</p><div className="ops-checklist">{def.checklist.map(label=><div key={label}><label>{label}<select aria-label={`${label} result`} value={checklist[label]?.result||'Not checked'} onChange={event=>setChecklist({...checklist,[label]:{note:checklist[label]?.note||'',result:event.target.value}})}>{['Not checked','Pass','Needs correction','Not applicable'].map(value=><option key={value}>{value}</option>)}</select></label><input aria-label={`${label} observation`} placeholder="Observed evidence / finding" value={checklist[label]?.note||''} maxLength={2000} onChange={event=>setChecklist({...checklist,[label]:{result:checklist[label]?.result||'Not checked',note:event.target.value}})}/></div>)}</div></section>}
  <section className="ops-form-section"><label className="ops-field">{record?'Reason for update':'Instructions / next action'}<textarea name="note" aria-label="Update notes" required minLength={2} maxLength={2000}/></label>{error&&<p role="alert" className="ops-error">{error}</p>}<footer className="ops-form-actions"><Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancel</Button><Button disabled={busy}>{busy?'Saving…':record?'Save changes':'Create record'}</Button></footer></section>
 </form>;
}
