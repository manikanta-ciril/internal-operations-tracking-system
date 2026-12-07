import {WorkspaceLink} from "../../shared/workspace/navigation";
import {useEffect,useState} from "react";
import "./membership-report.css";
import {Button} from "../../shared/work-ui/button";
export default function MembershipReportActivity({date,employeeId,onInclude,disabled}){
 const [result,setResult]=useState(null),[error,setError]=useState("");
 useEffect(()=>{
  const controller=new AbortController();
  fetch(`/api/auth/workspace/work-inbox?date=${date}&employeeId=${encodeURIComponent(employeeId)}`,{credentials:"same-origin",signal:controller.signal}).then(async response=>{
   const body=await response.json();if(!response.ok)throw new Error(body.message);return body;
  }).then(body=>{setResult({date,data:body.activity});setError("");}).catch(problem=>{if(!controller.signal.aborted)setError(problem.message);});
  return()=>controller.abort();
 },[date,employeeId]);
 const entries=result?.date===date?result.data:[];
 return <section className="membership-report-activity"><h2>Assigned work recorded today</h2>
  {error?<p role="alert">{error}</p>:!result||result.date!==date?<p role="status">Loading assigned work activity...</p>:!entries.length?<p>No assigned work activity recorded for this date.</p>:<>
   <ul>{entries.map(entry=><li key={entry.id}><strong>{entry.recordTitle}: {entry.title}</strong><p>{entry.message}</p><WorkspaceLink to={entry.path}>Open source record</WorkspaceLink></li>)}</ul>
   <Button variant="outline" disabled={disabled} onClick={()=>onInclude(entries)}>Include assigned work in report</Button>
  </>}
 </section>;
}
