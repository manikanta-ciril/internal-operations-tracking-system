import {useEffect,useState} from "react";
import {Building2,MapPin,Mail,Phone,ContactRound,Pencil,Layers3,Plus} from "lucide-react";
import {Button} from "../../shared/work-ui/button";
import {officeVerticals,officeVerticalNames,formatOfficeVerticals} from "./office-verticals";
import OfficeVerticalFilter from "./OfficeVerticalFilter";
import CollectionDialog,{IconAction} from "./CollectionDialog";
import {useWorkspaceNavigation} from '../../shared/workspace/navigation-context';
import "./crm.css";
import "./member-offices.css";
import "./office-directory.css";

const labels={name:"Member office",zone:"Zone",location:"Location",contactNames:"Contact names",emails:"Email",phones:"Phone",verticals:"Verticals",address:"Office address",joinedDate:"Joining date",representatives:"Office representatives"};
const verticalsOf=office=>officeVerticals(office.verticals);
async function request(url,options){
 const response=await fetch(url,{credentials:"same-origin",...options});
 const data=await response.json();
 if(!response.ok)throw new Error(data.message||"Office directory is unavailable. Please retry.");
 return data;
}
function EditOffice({office,onClose,onSave}){
 const creating=!office.id;
 const [draft,setDraft]=useState({...office,verticals:formatOfficeVerticals(office.verticals)}),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function save(event){
  event.preventDefault();setBusy(true);setError("");
  try{
   const data=await request(creating?"/api/auth/crm/office-directory":`/api/auth/crm/office-directory/${encodeURIComponent(office.id)}`,{method:creating?"POST":"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(draft)});
   onSave(data.office);
  }catch(problem){setError(problem.message);setBusy(false);}
 }
 return <CollectionDialog title={creating?"Add member office":`Edit ${office.name}`} onClose={()=>{if(!busy)onClose();}}>
  <form onSubmit={save} className="office-edit-form">
   <p className="crm-muted">Updates apply to the shared office directory.</p>
   <div className="office-edit-fields">{Object.entries(labels).filter(([key])=>key!=="verticals").map(([key,label])=><label key={key}>{label}
    <input type={key==='joinedDate'?'date':'text'} value={draft[key]||''} required={key==="name"||(creating&&["zone","location"].includes(key))} disabled={busy} maxLength={{name:500,zone:100,location:200,phones:1000}[key]||2000} onChange={event=>setDraft({...draft,[key]:event.target.value})}/>
   </label>)}</div>
   <OfficeVerticalFilter disabled={busy} items={[...new Set([...officeVerticalNames,...officeVerticals(draft.verticals)])].map(id=>({id}))} selected={new Set(officeVerticals(draft.verticals))} onChange={values=>setDraft({...draft,verticals:formatOfficeVerticals([...values].join(" / "))})}/>
   <p className="crm-muted">Selected verticals: {draft.verticals||"None selected"}</p>
   {error&&<p role="alert">{error}</p>}
   <footer><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy?"Saving…":(creating?"Add member office":"Save changes")}</Button></footer>
  </form>
 </CollectionDialog>;
}
export default function OfficesDirectory(){
 const {navigate}=useWorkspaceNavigation();
 const [result,setResult]=useState(null),[error,setError]=useState(""),[attempt,setAttempt]=useState(0);
 const [search,setSearch]=useState(""),[zone,setZone]=useState(""),[selectedVerticals,setSelectedVerticals]=useState(new Set());
 const [editing,setEditing]=useState(null),[selected,setSelected]=useState(null),[notice,setNotice]=useState("");
 useEffect(()=>{
  const controller=new AbortController();
  request("/api/auth/crm/office-directory",{signal:controller.signal}).then(data=>setResult({...data,data:data.data.map(office=>({...office,verticals:formatOfficeVerticals(office.verticals)}))})).catch(problem=>{if(!controller.signal.aborted)setError(problem.message);});
  return()=>controller.abort();
 },[attempt]);
 function reload(){setResult(null);setError("");setNotice("");setAttempt(value=>value+1);}
 const offices=result?.data||[];
 const zones=[...new Set(offices.map(office=>office.zone).filter(Boolean))].sort();
 const verticals=[...new Set(offices.flatMap(verticalsOf))].sort();
 const filtered=offices.filter(office=>(!zone||office.zone===zone)&&(!selectedVerticals.size||[...selectedVerticals].every(value=>verticalsOf(office).includes(value)))&&Object.keys(labels).some(key=>String(office[key]||"").toLowerCase().includes(search.trim().toLowerCase())));
 return <main className="crm-workspace crm-member-offices office-directory">
  <header className="crm-heading"><div><h1>Offices directory</h1><p>Find member offices, contacts and their areas of work.</p></div><div className="office-directory-actions"><Button variant="outline" onClick={()=>reload()}>Refresh directory</Button>{result?.canEdit&&<Button onClick={()=>setEditing(Object.fromEntries(Object.keys(labels).map(key=>[key,""])))}><Plus size={16} aria-hidden="true"/>Add member office</Button>}</div></header>
  <div className="crm-member-filters">
   <label className="crm-member-search">Search offices<input type="search" placeholder="Office, location or contact" value={search} onChange={event=>{setNotice("");setSearch(event.target.value);}}/></label>
   <label>Zone<select aria-label="Zone" value={zone} onChange={event=>{setNotice("");setZone(event.target.value);}}><option value="">All zones</option>{zones.map(value=><option key={value}>{value}</option>)}</select></label>
   <OfficeVerticalFilter items={verticals.map(id=>({id,count:offices.filter(office=>(!zone||office.zone===zone)&&verticalsOf(office).includes(id)).length}))} selected={selectedVerticals} officeCount={filtered.length} onChange={values=>{setNotice("");setSelectedVerticals(values);}}/>
   {(search||zone||selectedVerticals.size>0)&&<Button variant="outline" onClick={()=>{setSearch("");setZone("");setSelectedVerticals(new Set());}}>Reset filters</Button>}
  </div>
  <p role="status" className="crm-muted">{notice||(result?`${filtered.length} of ${offices.length} member offices`:error?"":"Loading office directory…")}</p>
  {error&&<div role="alert"><p>{error}</p><Button variant="outline" onClick={()=>reload()}>Retry</Button></div>}
  {result&&filtered.length===0&&<p className="crm-empty">No offices match these filters. Change a filter or reset your search.</p>}
  <div className="crm-member-grid office-profile-grid">{filtered.map(office=><article key={office.id}>
   <header><span className="office-avatar" aria-hidden="true"><Building2 size={24}/></span>{result.canEdit&&<IconAction label={`Edit ${office.name}`} onClick={()=>setEditing(office)}><Pencil size={16}/></IconAction>}</header>
   <div><h2>{office.name}</h2><p className="crm-muted office-location"><MapPin size={14} aria-hidden="true"/>{[office.location,office.zone].filter(Boolean).join(", ")||"Location not recorded"}</p></div>
   <dl className="office-contacts">{[[ContactRound,"Contact",office.contactNames],[Mail,"Email",office.emails],[Phone,"Phone",office.phones]].map(([Icon,label,value])=><div key={label}><dt><Icon size={15} aria-hidden="true"/><span className="office-sr-only">{label}</span></dt><dd>{value||"Not recorded"}</dd></div>)}</dl>
   <div className="office-verticals"><span className="office-vertical-heading"><Layers3 size={15} aria-hidden="true"/>Verticals</span><ul aria-label={`${office.name} verticals`}>{verticalsOf(office).map(value=><li key={value}>{value}</li>)}</ul>{!verticalsOf(office).length&&<span>Not recorded</span>}</div>
   <Button variant="outline" onClick={()=>setSelected(office)}>View office details</Button>
   <Button variant="outline" onClick={()=>navigate(`/crm/offices-directory/${office.id}`)}>Open office workspace</Button>
  </article>)}</div>
  {selected&&<CollectionDialog title={selected.name} onClose={()=>setSelected(null)}><dl className="crm-fields office-detail-fields">{Object.entries(labels).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{selected[key]||"Not recorded"}</dd></div>)}</dl></CollectionDialog>}
  {editing&&<EditOffice key={editing.id||"new-office"} office={editing} onClose={()=>setEditing(null)} onSave={office=>{setResult(previous=>({...previous,data:(previous.data.some(item=>item.id===office.id)?previous.data.map(item=>item.id===office.id?office:item):[...previous.data,office]).sort((a,b)=>a.name.localeCompare(b.name))}));setEditing(null);setNotice(`${office.name}: changes saved.`);}}/>}
 </main>;
}
