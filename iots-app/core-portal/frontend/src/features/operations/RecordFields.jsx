import MemberOfficeSelect from '../crm/MemberOfficeSelect';
import {Button} from '../../shared/work-ui/button';

const expected={reportProjectId:['market-reports','project'],printOrderId:['printing-conferences','order'],printOrderIds:['printing-conferences','order'],vendorId:['printing-conferences','vendor'],listingId:['listings','listing'],relatedListingId:['listings','listing'],clientId:['call-coordination','clientProfile'],conferenceId:['conferences',null]};
function MultiChoice({label,options,value,onChange,required}){
 const selected=new Set(value||[]);
 return <div className="ops-field"><span>{label}{required?' (required)':''}</span><details className="ops-multichoice"><summary>{selected.size?`${selected.size} selected`:'Select options'}</summary><div role="group" aria-label={label}>{options.map(option=><label key={option.id}><input type="checkbox" checked={selected.has(String(option.id))} onChange={event=>{const next=new Set(selected);if(event.target.checked)next.add(String(option.id));else next.delete(String(option.id));onChange([...next]);}}/>{option.name}</label>)}<Button type="button" variant="ghost" onClick={()=>onChange([])}>Clear selection</Button></div></details></div>;
}
export default function RecordFields({fields,values,onChange,resources,recordId}){
 return fields.map(field=>{
  const value=values[field.key]??'',change=next=>onChange({...values,[field.key]:next});
  const properties={name:field.key,'aria-label':field.label,required:field.required,value,onChange:event=>change(event.target.value)};
  if(field.type==='verticals')return <MultiChoice key={field.key} label={field.label} options={resources.verticals} value={value||[]} onChange={change} required={field.required}/>;
  if(['office','offices'].includes(field.type))return <MemberOfficeSelect className="ops-field" key={field.key} label={field.label} name={field.key} offices={resources.offices} value={value||(field.type==='offices'?[]:'')} onChange={change} multiple={field.type==='offices'} required={field.required}/>;
  if(field.type==='records'){
   const options=resources.records.filter(item=>item.id!==recordId&&(!expected[field.key]||item.module===expected[field.key][0]&&(!expected[field.key][1]||(item.type===expected[field.key][1]||['listingId','relatedListingId'].includes(field.key)&&item.type==='intake')))).map(item=>({id:item.id,name:item.title}));
   for(const id of value||[])if(!options.some(item=>item.id===id))options.push({id,name:'Existing linked record (restricted)'});
   return <MultiChoice key={field.key} label={field.label} options={options} value={value||[]} onChange={change} required={field.required}/>;
  }
  let control;
  if(field.type==='textarea')control=<textarea {...properties} maxLength={5000} rows={3}/>;
  else if(['record','office','select','employee'].includes(field.type)){
   const options=field.type==='select'?field.options.map(option=>({id:option,name:option})):field.type==='employee'?resources.employees.filter(item=>!field.roles||item.roles?.some(role=>field.roles.includes(role))):field.type==='office'?resources.offices:resources.records.filter(item=>item.id!==recordId&&(!expected[field.key]||item.module===expected[field.key][0]&&(!expected[field.key][1]||(item.type===expected[field.key][1]||['listingId','relatedListingId'].includes(field.key)&&item.type==='intake')))).map(item=>({id:item.id,name:`${resources.modules[item.module].title}: ${item.title}`}));
   if(field.type==='record'&&value&&!options.some(item=>item.id===value))options.push({id:value,name:'Existing linked record (restricted)'});
   control=<select {...properties}><option value="">Choose {field.label.toLowerCase()}</option>{options.map(option=><option key={option.id} value={option.id}>{option.name}</option>)}</select>;
  }else control=<input {...properties} value={Array.isArray(value)?value.join(', '):value} type={['money','number','integer','employee','year'].includes(field.type)?'number':field.key==='period'&&values.periodType==='Month'?'month':['date','url','email'].includes(field.type)?field.type:'text'} min={field.type==='year'?2000:['number','money','integer'].includes(field.type)?0:undefined} max={field.type==='year'?2099:undefined} step={field.type==='money'?'0.01':field.type==='number'?'0.001':field.type==='integer'?'1':undefined} maxLength={field.maxLength||5000}/>;
  return <label key={field.key} className={'ops-field'+(field.type==='textarea'?' ops-field-wide':'')}>{field.label}{field.required?' (required)':''}{control}{field.type==='leads'&&<small>Original CRM IDs, separated by commas. Current CRM access is checked.</small>}</label>;
 });
}
