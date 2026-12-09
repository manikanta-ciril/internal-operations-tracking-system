import {Button} from '../../shared/work-ui/button';
import {day,recordPath} from './api';
export const publications=[{id:2,name:'Office'},{id:4,name:'Retail'},{id:6,name:'Logistic And Warehouse'}];
export default function ReportProductionPanel({record,resources,onAction,navigate}){
 const task=resources.records.find(item=>item.id===record.designTaskId),rows=record.quantities||[];
 return <section className="workflow-production" aria-label="Annual report production">
  <h2>Report publications and handoffs</h2>
  <p className="ops-muted">One annual cycle for Office, Retail and Logistic And Warehouse. Files, design work and vendor delivery stay linked here.</p>
  <ol className="workflow-stages" aria-label="Report stages">{resources.modules[record.module].types[record.type].stages.map(stage=><li key={stage} aria-current={record.stage===stage?'step':undefined}>{stage}</li>)}</ol>
  <div className="workflow-handoff"><div><h3>Content and design</h3><p>GM/SM content review: {record.approvedStages?.['Content review']?'Approved':'Pending'}</p><p>Coordinator: {resources.employees.find(item=>String(item.id)===String(record.values.coordinatorId))?.name||'Not selected'}</p>{task?<Button variant="outline" onClick={()=>navigate(recordPath(task,resources.modules))}>Open design assignment: {task.stage}</Button>:<p className="ops-muted">No design assignment yet. GM/SM must approve the content before the selected Coordinator assigns the Designer.</p>}</div><div><h3>Final PDF and vendor</h3><p>Chairman PDF review: {record.approvedStages?.['Final PDF approval']?'Approved current version':'Pending'}</p><p>Vendor: {record.values.vendorName||'Not recorded'}</p><p>Minimum copies: {record.values.minimumRule==='Policy not confirmed'?'Policy not confirmed':`${record.values.minimumCopies||'Not set'} / ${record.values.minimumRule}`}</p></div></div>
  <header className="ops-section-heading"><h3>Office quantities and delivery</h3>{record.actions.includes('quantities')&&<Button variant="outline" onClick={()=>onAction('quantities')}>Update quantities and delivery</Button>}</header>
  <div className="workflow-quantity-list">{(record.values.expectedOfficeIds||[]).map(id=><article key={id}><h3>{resources.offices.find(office=>String(office.id)===String(id))?.name||id}</h3>{publications.map(pub=>{const row=rows.find(item=>String(item.officeId)===String(id)&&item.verticalId===pub.id);return <div className="workflow-quantity-row" key={pub.id}><strong>{pub.name}</strong><span>Ordered {row?.ordered??'Not confirmed'}</span><span>Dispatched {row?.dispatched||0}</span><span>Delivered {row?.delivered||0}</span><span>Damaged {row?.damaged||0}</span>{row?.deliveryDate&&<small>Confirmed {day(row.deliveryDate)}</small>}</div>;})}</article>)}</div>
 </section>;
}
