import {createContext,useContext,useEffect,useRef,useState} from "react";
import {BellRing,ArrowUpRight} from "lucide-react";
import {Button} from "../../shared/work-ui/button";
import {useWorkspaceNavigation} from "../../shared/workspace/navigation-context";
import "./styles/work-inbox.css";
const Inbox=createContext(null);
export const useWorkInbox=()=>useContext(Inbox);
async function request(path,body,signal){
 const response=await fetch(`/api/auth/workspace/work-inbox${path}`,{credentials:"same-origin",method:body?"POST":"GET",headers:body?{"Content-Type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined,signal});
 const result=await response.json();if(!response.ok)throw new Error(result.message||"Work updates are unavailable.");return result;
}
function Acknowledgement({alert,count,onAcknowledge}){
 const ref=useRef(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{const dialog=ref.current;dialog.showModal();return()=>dialog.close();},[]);
 async function acknowledge(open){setBusy(true);setError("");try{await onAcknowledge(alert,open);}catch(problem){setError(problem.message);setBusy(false);}}
 return <dialog className="work-acknowledgement" ref={ref} aria-labelledby="work-alert-title" aria-describedby="work-alert-description" onCancel={event=>event.preventDefault()}>
  <BellRing size={24} aria-hidden="true"/><h2 id="work-alert-title">{alert.title}</h2>
  <p><strong>{alert.recordTitle}</strong></p><p id="work-alert-description">{alert.message}</p>
  <p className="work-inbox-muted">{alert.actorName} / {new Date(alert.at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})} IST</p>
  <p className="work-inbox-muted">{alert.popupReason==='chairman-approval'?'Please acknowledge the Chairman approval.':'Please acknowledge this assignment.'} OK records that you have seen it; it does not approve or complete work. {count>1?`${count} updates waiting.`:""}</p>
  {error&&<p role="alert">{error}</p>}
  <footer><Button variant="outline" disabled={busy} onClick={()=>acknowledge(true)}>OK and open record</Button><Button autoFocus disabled={busy} onClick={()=>acknowledge(false)}>{busy?"Saving…":"OK"}</Button></footer>
 </dialog>;
}
export function WorkInboxProvider({children}){
 const {navigate}=useWorkspaceNavigation();
 const [data,setData]=useState({items:[],alerts:[]}),[error,setError]=useState(""),[loading,setLoading]=useState(true),[revision,setRevision]=useState(0);
 const acknowledged=useRef(new Set());
 useEffect(()=>{
  const controller=new AbortController();let loading=false;
  async function refresh(){
   if(loading||document.visibilityState==="hidden")return;loading=true;
   try{const result=await request("",undefined,controller.signal);if(!controller.signal.aborted){setData({...result,alerts:result.alerts.filter(alert=>!acknowledged.current.has(alert.id))});setError("");setLoading(false);}}
   catch(problem){if(!controller.signal.aborted){setError(problem.message);setLoading(false);}}finally{loading=false;}
  }
  refresh();const interval=setInterval(refresh,15000);window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);
  return()=>{controller.abort();clearInterval(interval);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};
 },[revision]);
 async function acknowledge(alert,open){
  await request("/acknowledge",{id:alert.id});acknowledged.current.add(alert.id);
  setData(current=>({...current,alerts:current.alerts.filter(item=>item.id!==alert.id)}));
  if(open)navigate(alert.path);
 }
 return <Inbox.Provider value={{...data,error,loading,refresh:()=>setRevision(value=>value+1)}}>{children}{data.alerts[0]&&<Acknowledgement key={data.alerts[0].id} alert={data.alerts[0]} count={data.alerts.length} onAcknowledge={acknowledge}/>}</Inbox.Provider>;
}
export function AssignedWorkGrid({query=""}){
 const inbox=useWorkInbox(),{navigate}=useWorkspaceNavigation();
 if(!inbox)return null;
 const items=inbox.items.filter(item=>item.kind!=="Task"&&`${item.title} ${item.kind} ${item.status} ${item.nextAction} ${item.instructions||""}`.toLowerCase().includes(query.trim().toLowerCase()));
 return <section className="linked-work-section" aria-label="Assigned operational work"><header><div><h2>Assigned leads, memberships and reviews</h2><p>Open the original record to update your work. Its history feeds your daily report.</p></div><Button variant="outline" onClick={inbox.refresh}>Refresh assigned work</Button></header>
  {inbox.error?<p role="alert">{inbox.error}</p>:inbox.loading?<p role="status">Loading assigned work...</p>:!items.length?<p>{query?"No operational assignments match your search.":"No operational assignments need your action."}</p>:<div className="linked-work-grid">{items.map(item=><article key={item.id}>
   <header><span>{item.kind}</span><span>{item.status}</span></header><h3>{item.title}</h3><p>{item.nextAction}</p>{item.instructions&&<p className="work-inbox-muted">{item.instructions}</p>}
   <p className="work-inbox-muted">{item.dueDate?`Due ${new Date(item.dueDate.length===10?item.dueDate+"T12:00:00":item.dueDate).toLocaleDateString("en-IN",{dateStyle:"medium"})}`:"No due date set"}</p>
   <Button variant="outline" onClick={()=>navigate(item.path)}>Open record<ArrowUpRight size={15}/></Button>
  </article>)}</div>}
 </section>;
}
