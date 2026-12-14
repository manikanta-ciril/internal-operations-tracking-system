import {useEffect,useState} from 'react';
import {Button} from '../../shared/work-ui/button';
import {useWorkspaceNavigation} from '../../shared/workspace/navigation-context';
import {WorkspaceLink} from '../../shared/workspace/navigation';
import {useWorkInbox} from '../employee-workspace/WorkInbox';
import './crm.css';
import './member-welcome.css';

const route='/crm/member-welcome';
const endpoint='/api/auth'+route;
const steps=['Explain CIRIL guidelines','Finalize member name','Add to WhatsApp group','Coordinate agreement signatures','Arrange welcome stationery'];
const stages=['Assigned','In coordination','Returned','Ready for review','Completed'];
const summaryBuckets=[
 ['Pending welcome','Assigned',['Assigned']],
 ['In coordination','In coordination',['In coordination','Returned']],
 ['Ready for review','Ready for review',['Ready for review']],
 ['Completed','Completed',['Completed']],
];

async function request(path='',body,signal){
 const response=await fetch(endpoint+path,{signal,credentials:'same-origin',...(body&&{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,eventId:crypto.randomUUID()})})});
 if(!body&&response.status===404)return {records:[],permissions:{},unavailable:true};
 if(response.status===401)throw new Error('Your session has expired. Sign in again.');
 if(!response.headers.get('content-type')?.includes('application/json')){
  throw new Error('Member Welcome Coordination API returned an unexpected response (HTTP '+response.status+').');
 }
 const result=await response.json();
 if(!response.ok)throw new Error(result.message||'Member Welcome Coordination could not load.');

 return result;
}

export function WelcomeHandoff({office,year,employees}){
 const inbox=useWorkInbox();
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 async function handoff(event){
  event.preventDefault();
  const values=Object.fromEntries(new FormData(event.currentTarget));
  setBusy(true);
  try{
   await request('/'+office.id,{...values,year,action:'assign'});
   setMessage('Welcome assigned.');
   inbox?.refresh();
  }catch(error){setMessage(error.message);}
  finally{setBusy(false);}
 }
 return <section className="welcome-panel"><h2>Member welcome</h2>
  {(office.welcomeStage||message==='Welcome assigned.')&&<p><WorkspaceLink to={route+'/'+office.id}>{office.welcomeStage||'Assigned'} — Open welcome checklist</WorkspaceLink></p>}
  {!office.joinedDate&&<p className="crm-muted">Record the joining date in Offices Directory before handing over this office.</p>}
  {!office.welcomeStage&&message!=='Welcome assigned.'&&String(year)===office.joinedDate?.slice(0,4)&&office.record?.expectedCents>0&&office.record.receipts?.filter(item=>item.status==='Approved').reduce((sum,item)=>sum+item.amountCents,0)>=office.record.expectedCents&&
   <details><summary>Hand over for welcome coordination</summary>
    <form className="welcome-fields" onSubmit={handoff}>
     <label>Lead Manager<select name="employeeId" required defaultValue=""><option value="">Choose a Lead Manager</option>{employees.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
     <label>Due date<input name="dueDate" type="date" required/></label>
     <label>Handover instructions<textarea name="note" maxLength={2000} required/></label>
     <Button disabled={busy}>Assign welcome checklist</Button>
    </form>
   </details>}
  {message&&<p role="status">{message}</p>}
 </section>;
}

function OrderDetails({order}){
 const details=[];
 if(order.values?.materialType)details.push(order.values.materialType);
 if(order.values?.vendorName)details.push(`Vendor: ${order.values.vendorName}`);
 if(order.values?.quantity!==null&&order.values?.quantity!==undefined)details.push(`Ordered: ${order.values.quantity}`);
 if(order.values?.deliveredQuantity!==null&&order.values?.deliveredQuantity!==undefined)details.push(`Delivered: ${order.values.deliveredQuantity}`);
 if(order.values?.damagedQuantity)details.push(`Damaged: ${order.values.damagedQuantity}`);
 if(order.values?.expectedDelivery)details.push(`Expected: ${order.values.expectedDelivery}`);
 if(order.values?.actualDelivery)details.push(`Actual delivery: ${order.values.actualDelivery}`);
 return <div className="welcome-order-summary">
  <p>{order.title?<WorkspaceLink to={'/operations/printing-conferences/'+order.id}>{order.title}</WorkspaceLink>:'Linked print order'} <span className="welcome-badge">{order.stage}</span></p>
  {!!details.length&&<div className="welcome-order-meta">{details.map(item=><span key={item}>{item}</span>)}</div>}
 </div>;
}

function Checklist({record,permissions,save,busy}){
 const fields=record.checklist;
 const editable=permissions.lead&&String(record.assignedTo)===String(permissions.id)&&['Assigned','In coordination','Returned'].includes(record.stage);
 const [mode,setMode]=useState(fields.stationeryMode||'');
 const [orderFilter,setOrderFilter]=useState('');
 function update(event){
  event.preventDefault();
  const data=new FormData(event.currentTarget);
  const raw=Object.fromEntries(data);
  save('update',{agreementId:data.get('agreementId'),syncDirectory:data.get('syncDirectory')==='on',checklist:{...raw,stationeryMode:mode,printOrderIds:data.getAll('printOrderIds')}});
 }
 const input=(label,name,type='text',props={})=><label>{label}<input name={name} type={type} defaultValue={fields[name]||''} {...props}/></label>;
 const filteredOrders=(record.choices?.orders||[]).filter(order=>!orderFilter.trim()||`${order.title} ${order.values?.materialType||''} ${order.id}`.toLowerCase().includes(orderFilter.trim().toLowerCase()));
 return <section className="welcome-panel"><h2>Welcome checklist</h2>
  <form onSubmit={update}>
   <ol className="welcome-steps">{steps.map((step,index)=><li key={step}>
    <h3><span>{step}</span><small>{record.steps[index]?'Complete':'Pending'}</small></h3>
    {!editable&&index===0&&<p>{[fields.explainedDate,fields.explainedTo,fields.explanationNotes].filter(Boolean).join(' — ')||'Pending'}</p>}
    {!editable&&index===1&&<p>{[fields.formattedName,fields.formattedDate].filter(Boolean).join(' — ')||'Pending'}</p>}
    {!editable&&index===2&&<p>{[fields.groupName,fields.whatsappDate,fields.addedMemberPhone,fields.whatsappNotes].filter(Boolean).join(' — ')||'Pending'}</p>}
    {editable&&index===0&&<div className="welcome-fields">
     {input('Date explained','explainedDate','date')}
     {input('Member contact spoken with','explainedTo')}
     <label>Discussion summary<textarea name="explanationNotes" defaultValue={fields.explanationNotes||''} maxLength={2000}/></label>
    </div>}
    {editable&&index===1&&<div className="welcome-fields">
     {input('Official name','formattedName')}
     {input('Date finalized','formattedDate','date')}
     <label className="welcome-check"><input type="checkbox" name="syncDirectory"/>Update Offices Directory name</label>
    </div>}
    {editable&&index===2&&<div className="welcome-fields">
     {input('WhatsApp group','groupName')}
     {input('Date added','whatsappDate','date')}
     {input('Phone numbers added','addedMemberPhone')}
     <label>Group addition notes<textarea name="whatsappNotes" defaultValue={fields.whatsappNotes||''} maxLength={2000}/></label>
    </div>}
    {index===3&&<>
     {record.agreement?<div className="welcome-meta"><span className="welcome-badge">{record.agreement.reference}</span><span className="welcome-badge">{record.agreement.status}</span>{record.agreement.canOpen&&<WorkspaceLink to={'/crm/membership-agreements/'+record.agreement.id}>Open agreement</WorkspaceLink>}</div>:<p className="crm-muted">Link the agreement for the initial membership.</p>}
     {record.agreement?.signatureDates?.member&&<p className="crm-muted">Member signed: {record.agreement.signatureDates.member}{record.agreement.signatureDates.chairman?` — Chairman signed: ${record.agreement.signatureDates.chairman}`:''}</p>}
     {record.agreement&&!record.agreement.canOpen&&<p className="crm-muted">Agreement awaiting GM/SM assignment.</p>}
     {editable&&!record.agreement&&<label>Agreement<select name="agreementId" defaultValue=""><option value="">Choose agreement</option>{(record.choices?.agreements||[]).map(item=><option key={item.id} value={item.id}>{item.reference}</option>)}</select></label>}
    </>}
    {index===4&&<>
     {editable&&<label>Stationery<select aria-label="Stationery" value={mode} onChange={event=>setMode(event.target.value)}><option value="">Choose an option</option><option value="order">Print order</option><option value="stock">Issue from stock</option><option value="waived">Request GM/SM waiver</option></select></label>}
     {mode==='order'&&editable&&<>
      <div className="welcome-actions">
       <WorkspaceLink to={'/operations/printing-conferences/new?office='+encodeURIComponent(record.office.id)}>Create print order</WorkspaceLink>
      </div>
      {(record.choices?.orders?.length||0)>3&&<label>Filter print orders<input type="search" value={orderFilter} onChange={event=>setOrderFilter(event.target.value)} placeholder="Search order title, material or ID"/></label>}
      <div className="welcome-orders">{filteredOrders.map(order=><label className="welcome-choice" key={order.id}><input type="checkbox" name="printOrderIds" value={order.id} defaultChecked={fields.printOrderIds?.includes(order.id)}/><span>{order.title}{order.officeMatch?'':' (Untagged print order)'}</span></label>)}</div>
      {!filteredOrders.length&&<p className="crm-muted">No matching print orders yet. Create one using the link above.</p>}
     </>}
     {record.orders.map(order=><OrderDetails key={order.id} order={order}/>)}
     {mode==='stock'&&(editable?<div className="welcome-fields">{input('Issue date','stockDate','date')}{input('Items issued','stockItems')}</div>:<p>{[fields.stockDate,fields.stockItems].filter(Boolean).join(' — ')}</p>)}
     {mode==='waived'&&<p>{record.waiver||'GM/SM waiver pending.'}</p>}
    </>}
   </li>)}</ol>
   {editable&&<div className="welcome-actions">
    <Button disabled={busy}>Save checklist</Button>
    <Button type="button" variant="outline" disabled={busy||!record.steps.every(Boolean)} onClick={()=>save('submit')}>Send for GM/SM review</Button>
   </div>}
  </form>
 </section>;
}

function InductionSection({record,permissions,save,busy}){
 const info=record.induction||{};
 const [status,setStatus]=useState(info.inductionStatus||'Pending');
 const [platform,setPlatform]=useState(info.virtualPlatform||'');
 return <section className="welcome-panel">
  <h2>Virtual team SOP induction (GM/SM)</h2>
  <div className="welcome-meta">
   <span className="welcome-badge">{info.inductionStatus||'Pending'}</span>
  </div>
  <p className="crm-muted">Conducted by GM/SM with the new member team, separate from Lead Manager’s 5-step operational welcome checklist.</p>
  <dl>
   <div><dt>Induction status</dt><dd>{info.inductionStatus||'Pending'}</dd></div>
   {info.inductionDate&&<div><dt>Session date</dt><dd>{info.inductionDate}</dd></div>}
   {info.virtualPlatform&&<div><dt>Platform</dt><dd>{info.virtualPlatform}</dd></div>}
   {info.memberTeamPresent&&<div><dt>Member team present</dt><dd>{info.memberTeamPresent}</dd></div>}
   <div><dt>CIRIL SOP pack shared</dt><dd>{info.sopPackShared?'Yes':'No'}</dd></div>
   {info.meetingLink&&<div><dt>Meeting link</dt><dd><a href={info.meetingLink} target="_blank" rel="noreferrer">{info.meetingLink}</a></dd></div>}
  </dl>
  {info.inductionNotes&&<p>{info.inductionNotes}</p>}
  {permissions.manage&&<form className="welcome-fields" onSubmit={event=>{
   event.preventDefault();
   const form=new FormData(event.currentTarget);
   save('induction',{
    inductionStatus:status,
    inductionDate:form.get('inductionDate'),
    virtualPlatform:platform,
    meetingLink:form.get('meetingLink'),
    memberTeamPresent:form.get('memberTeamPresent'),
    sopPackShared:form.get('sopPackShared')==='on',
    inductionNotes:form.get('inductionNotes')
   });
  }}>
   <label>Induction status<select name="inductionStatus" value={status} onChange={event=>setStatus(event.target.value)}><option value="Pending">Pending</option><option value="Scheduled">Scheduled</option><option value="Completed">Completed</option></select></label>
   <label>Session date<input name="inductionDate" type="date" defaultValue={info.inductionDate||''}/></label>
   <label>Platform<select name="virtualPlatform" value={platform} onChange={event=>setPlatform(event.target.value)}><option value="">Select platform</option><option value="Zoom">Zoom</option><option value="Google Meet">Google Meet</option><option value="Phone">Phone</option><option value="In-Person">In-Person</option><option value="Other">Other</option></select></label>
   <label>Meeting URL<input name="meetingLink" type="url" defaultValue={info.meetingLink||''} placeholder="https://..."/></label>
   <label>Member team present<input name="memberTeamPresent" defaultValue={info.memberTeamPresent||''} placeholder="Names and roles attending"/></label>
   <label className="welcome-check"><input type="checkbox" name="sopPackShared" defaultChecked={Boolean(info.sopPackShared)}/>CIRIL SOP pack shared</label>
   <label>Induction notes<textarea name="inductionNotes" defaultValue={info.inductionNotes||''} maxLength={2000}/></label>
   <Button disabled={busy}>Save SOP induction</Button>
  </form>}
 </section>;
}

function ActionForm({label,action,children,save,busy}){
 return <details><summary>{label}</summary><form className="welcome-fields" onSubmit={event=>{
  event.preventDefault();
  const form=event.currentTarget;
  save(action,Object.fromEntries(new FormData(form))).then(saved=>{if(saved)form.reset();});
 }}>{children}<Button disabled={busy}>{label}</Button></form></details>;
}

export default function MemberWelcome(){
 const {path}=useWorkspaceNavigation();
 const inbox=useWorkInbox();
 const officeId=path.slice(route.length+1);
 const [data,setData]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [attempt,setAttempt]=useState(0),[search,setSearch]=useState(''),[stage,setStage]=useState(''),[zone,setZone]=useState(''),[busy,setBusy]=useState(false);
 const query=officeId?'?officeId='+encodeURIComponent(officeId):'';
 useEffect(()=>{
  const controller=new AbortController();
  request(query,null,controller.signal).then(setData).catch(error=>{if(!controller.signal.aborted)setError(error.message);});
  return ()=>controller.abort();
 },[query,attempt]);
 const record=data?.records.find(item=>item.office.id===officeId);
 const summaryOnly=data?.permissions.chairman&&!data.permissions.manage;
 async function save(action,fields){
  setBusy(true);setError('');setNotice('');
  try{
   const body={action,revision:record.revision,...fields};
   if(action==='link')body.assignAgreement=fields.assignAgreement==='on';
   await request('/'+officeId,body);
   setData(await request(query));
   inbox?.refresh();
   setNotice('Welcome updated.');
   return true;
  }catch(error){setError(error.message);return false;}
  finally{setBusy(false);}
 }
 const records=data?.records||[];
 const matchesStage=item=>{
  if(!stage)return true;
  const group=summaryBuckets.find(([,key])=>key===stage);
  return group?group[2].includes(item.stage):item.stage===stage;
 };
 const visible=records.filter(item=>matchesStage(item)&&(!zone||item.office.zone===zone)&&[item.office.name,item.office.location,item.formattedName,item.contactNames].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 return <main className="crm-workspace welcome-workspace">
  {officeId&&<WorkspaceLink to={route}>Back to member welcome</WorkspaceLink>}
  <header className="crm-heading"><div><h1>{record?.office.name||'Member welcome coordination'}</h1>
   <p className="crm-muted">{record?record.stage:'Track welcome work after GM/SM hands over a new member office.'}</p></div>
   <Button variant="outline" onClick={()=>{setError('');setAttempt(attempt+1);}}>Refresh</Button>
  </header>
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {!data&&!error&&<p role="status">Loading welcome records…</p>}
  {data&&officeId&&!record&&<p>No welcome checklist is available for this office.</p>}
  {data&&!officeId&&!records.length&&<section className="welcome-panel welcome-empty" role="status">
   <div><h2>No new member coordination assigned</h2>
    <p className="crm-muted">{data.unavailable?'Assignments could not be checked. Use Refresh to try again.':'New member handovers from GM/SM will appear here.'}</p>
   </div>
  </section>}
  {data&&!officeId&&!!records.length&&<>
   <div className="welcome-summary" role="group" aria-label="Welcome status totals">{summaryBuckets.map(([label,key,included])=>{
    const count=records.filter(item=>included.includes(item.stage)).length;
    return <button key={label} type="button" aria-pressed={stage===key} onClick={()=>setStage(current=>current===key?'':key)}><strong>{count}</strong><span>{label}</span></button>;
   })}</div>
   <div className="welcome-fields welcome-filters">
    <label>Search<input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Office or location"/></label>
    <label>Zone<select value={zone} onChange={event=>setZone(event.target.value)}><option value="">All zones</option>{[...new Set(records.map(item=>item.office.zone).filter(Boolean))].sort().map(value=><option key={value}>{value}</option>)}</select></label>
    <label>Stage<select value={stage} onChange={event=>setStage(event.target.value)}><option value="">All stages</option>{stages.map(value=><option key={value}>{value}</option>)}</select></label>
   </div>
   <div className="welcome-list">{visible.map(item=><article className="welcome-panel" key={item.office.id}>
    <h2><WorkspaceLink to={route+'/'+item.office.id}>{item.office.name}</WorkspaceLink></h2>
    <p className="crm-muted">{[item.office.location,item.office.zone].filter(Boolean).join(' — ')}</p>
    <div className="welcome-meta">
     <span className="welcome-badge">{item.stage}</span>
     <span>{item.steps.filter(Boolean).length} of 5 complete</span>
     <span className="welcome-badge">SOP: {item.inductionStatus||'Pending'}</span>
     <span className="welcome-badge">{item.whatsappDate?`WhatsApp: ${item.whatsappDate}`:'Pending WhatsApp'}</span>
    </div>
    <progress max={5} value={item.steps.filter(Boolean).length} aria-label="Checklist steps complete"/>
    {item.assignedName&&<p className="crm-muted">{item.assignedName} — Due {item.dueDate}</p>}
    {item.stationeryStatus&&<p className="crm-muted">Stationery: {item.stationeryStatus}</p>}
   </article>)}</div>
   {!!records.length&&!visible.length&&<p>No member offices match these filters.</p>}
  </>}
  {record&&summaryOnly&&<section className="welcome-panel"><h2>Welcome progress</h2><p>{record.steps.filter(Boolean).length} of 5 welcome steps complete — Virtual SOP induction: {record.inductionStatus||record.induction?.inductionStatus||'Pending'}</p><ol>{steps.map((step,index)=><li key={step}>{step} — {record.steps[index]?'Complete':'Pending'}</li>)}</ol></section>}
  {record?.checklist&&!summaryOnly&&<>
   <section className="welcome-panel"><h2>Handover and office details</h2>
    <p>{record.assignedBy} assigned {record.assignedName} on {record.handedOverAt.slice(0,10)}. Due {record.dueDate}.</p><p>{record.handoffNote}</p>
    <dl>{[['Location',record.office.location],['Joined',record.office.joinedDate],['Contacts',record.office.contactNames],['Email',record.office.emails],['Phone',record.office.phones],['Verticals',record.office.verticals]].filter(([,value])=>value).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
   </section>
   <InductionSection key={`ind-${record.revision}`} record={record} permissions={data.permissions} save={save} busy={busy}/>
   <Checklist key={record.revision} record={record} permissions={data.permissions} save={save} busy={busy}/>
   {record.stage!=='Completed'&&data.permissions.manage&&<section className="welcome-panel"><h2>GM/SM review</h2>
    <ActionForm label="Link agreement" action="link" busy={busy} save={save}>
     <label>Agreement<select name="agreementId" required defaultValue={record.agreementId||''}><option value="">Choose agreement</option>{(record.choices?.agreements||[]).map(item=><option key={item.id} value={item.id}>{item.reference}{item.assignedName?` (${item.assignedName})`:''}</option>)}</select></label>
     <label className="welcome-check"><input type="checkbox" name="assignAgreement"/>Reassign agreement to {record.assignedName} (unchecked preserves existing assignee)</label>
    </ActionForm>
    <ActionForm label="Waive stationery" action="waive" busy={busy} save={save}><label>Reason<textarea name="note" required maxLength={2000}/></label></ActionForm>
    {record.stage==='Ready for review'&&<>
     <ActionForm label="Return for correction" action="changes" busy={busy} save={save}><label>Correction needed<textarea name="note" required maxLength={2000}/></label><label>New due date<input name="dueDate" type="date" required/></label></ActionForm>
     <Button disabled={busy||!record.steps.every(Boolean)||!['Fully signed','Archived'].includes(record.agreement?.status)} onClick={()=>save('complete')}>Complete welcome coordination</Button>
    </>}
   </section>}
   <section className="welcome-panel"><h2>Communication</h2>
    {data.permissions.lead&&String(data.permissions.id)===String(record.assignedTo)&&!['Ready for review','Completed'].includes(record.stage)&&
     <ActionForm label="Log member contact" action="note" busy={busy} save={save}><label>Channel<select name="channel"><option>Call</option><option>WhatsApp</option><option>Email</option></select></label><label>Outcome and follow-up<textarea name="note" required maxLength={2000}/></label></ActionForm>}
    {record.history.filter(event=>event.channel).map(event=><p key={event.id}>{event.at.slice(0,10)} — {event.channel} — {event.note}</p>)}
   </section>
   <section className="welcome-panel"><h2>History</h2><ol>{[...record.history].reverse().filter(event=>!event.channel).map(event=><li key={event.id}>{event.at.slice(0,10)} — {event.name} — {event.stage}{event.note&&` — ${event.note}`}</li>)}</ol></section>
  </>}
 </main>;
}
