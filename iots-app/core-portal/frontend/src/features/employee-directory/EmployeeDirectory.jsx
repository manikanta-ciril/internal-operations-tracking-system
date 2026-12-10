import { useEffect, useState, useRef } from "react";
import { Download, ArrowLeft, Users } from "lucide-react";
import { Button } from "../../shared/work-ui/button";
import { taskApi, downloadTaskFile } from "../tasks/task-api";
import { dateKey, dateLabel, timeLabel, dayRecord, addDays } from "../employee-attendance/model";
import useHolidays from "../employee-attendance/useHolidays";
import { DayDetails, HolidaySource } from "../employee-attendance/components/HolidayDetails";
import { exportManualReport, downloadProof } from "../daily-report/exportTools";
import ReportReview from "../daily-report/ReportReview";
import TeamWorkQueue from "../tasks/management/TeamWorkQueue";
import { useWorkspaceNavigation } from "../../shared/workspace/navigation-context";
import "../tasks/management/management.css";
import "./directory.css";
import PlansCalendar from '../employee-plans/PlansCalendar';

const tabs = ["Overview", "Activity Calendar"];
const dayTabs = ["Attendance", "Work that day", "Leave", "Daily report"];
const eventProgress = event => {
  if (Number.isFinite(event.progress)) return event.progress;
  const match = /^(\d{1,3})% progress/.exec(event.note || event.detail || "");
  return match ? Number(match[1]) : null;
};
const belongsTo = (record, employee) => String(record.employeeId) === String(employee.id);
const eventsOn = (task, date) => (task.events || []).filter(event => {
  const value = event.occurredAt || event.at || event.date;
  return value && dateKey(value) === date;
});

export default function EmployeeDirectory() {
  const { navigate } = useWorkspaceNavigation();
  const [work,setWork]=useState(null),[workError,setWorkError]=useState(""),[leaves,setLeaves]=useState([]);
  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState("");
  const [employee, setEmployee] = useState(null);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("Overview");
  const [date, setDate] = useState(dateKey());
  const [month, setMonth] = useState(date.slice(0, 7));
  const [punches, setPunches] = useState([]);
  const [attendanceState, setAttendanceState] = useState("loading");
  const [dayTab, setDayTab] = useState("Attendance");
  const [open, setOpen] = useState(false);
  const dialog = useRef(null);
  useEffect(() => {
    if (open && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [open]);
  const holidays = useHolidays([month.slice(0, 4), date.slice(0, 4)]);
  useEffect(() => {
    const controller = new AbortController();
    taskApi("", { signal: controller.signal }).then(setSnapshot).catch(failure => {
      if (!controller.signal.aborted) setError(failure.message);
    });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!employee) return;
    const controller = new AbortController();
    setPunches([]);
    setAttendanceState("loading");
    taskApi("/directory/" + encodeURIComponent(employee.id) + "/attendance", { signal: controller.signal })
      .then(result => { setPunches(result.punches); setAttendanceState("ready"); })
      .catch(failure => { if (!controller.signal.aborted) setAttendanceState(failure.message); });
    return () => controller.abort();
  }, [employee]);
  useEffect(()=>{
    if(!employee)return;
    const controller=new AbortController();setWork(null);setWorkError('');
    fetch('/api/auth/workspace/work-inbox?employeeId='+encodeURIComponent(employee.id)+'&date='+date,{credentials:'same-origin',signal:controller.signal}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.message);return data;}).then(setWork).catch(error=>{if(!controller.signal.aborted)setWorkError(error.message);});
    fetch('/api/auth/workspace/leaves?year='+date.slice(0,4),{credentials:'same-origin',signal:controller.signal}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.message);return data;}).then(data=>setLeaves(data.requests.filter(item=>String(item.employeeId)===String(employee.id)))).catch(error=>{if(!controller.signal.aborted)setWorkError(error.message);});
    return()=>controller.abort();
  },[employee,date]);
  const tasks = (snapshot?.tasks || []).filter(task => String(task.ownerId) === String(employee?.id));
  const reports = (snapshot?.reports || []).filter(report => employee && belongsTo(report, employee));
  const report = reports.find(item => item.date === date)?.report;
  const personName = id => snapshot?.employees.find(person => String(person.id) === String(id))?.name || "Not assigned";
  const selected = dayRecord(date, punches, [1, 2, 3, 4, 5, 6]);
  const doDownload = async callback => {
    try { setError(""); await callback(); } catch (failure) { setError(failure.message); }
  };
  if (!snapshot) return <section className="employee-directory"><h1>Employee directory</h1><p role={error ? "alert" : "status"}>{error || "Loading employees?"}</p></section>;
  if (!snapshot.permissions.manage) return <p role="alert">Employee directory requires General Manager or Senior Manager access.</p>;
  return <section className="employee-directory">
    {error && <p role="alert">{error}</p>}
    {!employee ? <>
      <h1>Employee directory</h1>
      <label className="directory-search">Find an employee<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search name or role" /></label>
      <div className="directory-grid">{snapshot.employees.filter(person => person.execute && (person.name + person.roles.map(role => role.label).join(" ")).toLowerCase().includes(query.toLowerCase())).map(person => {
        const assigned = snapshot.tasks.filter(task => String(task.ownerId) === String(person.id));
        const count = statuses => assigned.filter(task => statuses.includes(task.status)).length;
        return <article className="directory-card" key={person.id}>
          <div className="directory-person"><span className="directory-avatar" aria-hidden="true">{person.name.split(" ").map(word => word[0]).slice(0, 2).join("")}</span><div><h2>{person.name}</h2><p>{person.roles.map(role => role.label).join(" / ")}</p></div></div>
          <p className="quiet">{person.username}</p>
          <dl className="directory-counts">{[["Active work", count(["Assigned", "In progress", "Changes requested", "Blocked"])], ["Waiting review", count(["In review", "Under review"])], ["Overdue", assigned.filter(task => !["Completed", "Cancelled", "Draft"].includes(task.status) && new Date(task.due) < new Date()).length], ["Completed", count(["Completed"])]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <Button variant="outline" onClick={() => { setEmployee(person); setTab("Overview"); }}><Users size={16} />View work<span className="sr-only"> for {person.name}</span></Button>
        </article>;
      })}</div>
    </> : <>
      <Button variant="outline" onClick={() => { setEmployee(null); setOpen(false); }}><ArrowLeft size={16} />Back to employees</Button>
      <header className="directory-profile"><h1>{employee.name}</h1><p>{employee.roles.map(role => role.label).join(" / ")}</p><p className="quiet">{employee.username}</p></header>
      <div className={`directory-layout${tab === 'Activity Calendar' ? ' directory-calendar-layout' : ''}`}><nav aria-label="Employee sections">{tabs.map(name => <button key={name} aria-current={tab === name ? "page" : undefined} onClick={() => setTab(name)}>{name}</button>)}</nav>
      <div className="directory-content">
        {tab === "Overview" && <section className="directory-work-panel"><h2>Assigned work</h2>{tasks.some(task => task.status !== "Draft") ? <TeamWorkQueue tasks={tasks.filter(task => task.status !== "Draft")} person={personName} onOpen={task => navigate("/team-work/" + encodeURIComponent(task.id))} /> : <div className="directory-work-empty"><Users size={28} aria-hidden="true" /><h3>No assigned work yet</h3><p>Tasks assigned to {employee.name} will appear here.</p></div>}</section>}
        {tab==='Overview'&&<section className="directory-work-panel"><h2>Operational and CRM work</h2>{workError&&<p role="alert">{workError}</p>}{work?.items.filter(item=>!item.id.startsWith('task:')).map(item=><article className="directory-entry" key={item.id}><h3>{item.title}</h3><p>{item.nextAction} / {item.owner} / Due {item.dueDate||'Not set'}</p><Button variant="outline" onClick={()=>navigate(item.path)}>Open source record</Button></article>)}{work&&!work.items.some(item=>!item.id.startsWith('task:'))&&<p>No open operational or CRM work.</p>}</section>}
        {tab === "Activity Calendar" && <>
          {attendanceState !== "ready" && <p role="status">{attendanceState === "loading" ? "Loading attendance..." : attendanceState}</p>}
          <PlansCalendar key={employee.id} employeeId={employee.id} date={date} onDateChange={setDate} readOnly tasks={tasks}
            onMonthChange={setMonth} onAttendance={() => { setDayTab('Attendance'); setOpen(true); }}
            eventsForDay={key => holidays.byDate.get(key) || []} describeDay={key => dayRecord(key, punches, [1,2,3,4,5,6])}
            renderDayDetails={key => <DayDetails day={dayRecord(key, punches, [1,2,3,4,5,6])} events={holidays.byDate.get(key)} loading={holidays.loading} error={holidays.error} />}
            footer={<HolidaySource holidays={holidays} />} />
        </>}
      </div></div>
      {open && <dialog ref={dialog} className="directory-dialog" aria-labelledby="directory-day-title" onCancel={() => setOpen(false)} onKeyDown={event => { if (event.key === "Escape") setOpen(false); }}>
        <header><div><p>{employee.name}</p><h2 id="directory-day-title">{dateLabel(date)}</h2></div><Button variant="outline" onClick={() => setOpen(false)}>Close</Button></header>
        <div className="directory-layout"><nav aria-label="Day sections">{dayTabs.map(name => <button key={name} aria-current={dayTab === name ? "page" : undefined} onClick={() => setDayTab(name)}>{name}</button>)}</nav>
        <div className="directory-content">
          {dayTab === "Attendance" && <><h3>Attendance</h3>{attendanceState !== "ready" ? <p>{attendanceState === "loading" ? "Loading attendance..." : attendanceState}</p> : <><p>{selected.label}</p>{selected.records.map(record => <article className="directory-entry" key={record.id}><p>Punch-in <strong>{timeLabel(record.punchIn)}</strong></p><p>Punch-out <strong>{timeLabel(record.punchOut)}</strong></p><p>Recorded span <strong>{record.punchOut ? ((new Date(record.punchOut) - new Date(record.punchIn)) / 3600000).toFixed(2) + " hours" : "Punch-out pending"}</strong></p><p>{record.location?.mode || record.location?.status || "Location status not recorded"}</p></article>)}<p className="quiet">Break records and net work hours are not available in attendance records.</p></>}</>}
          {dayTab === "Work that day" && <><h3>Work that day</h3>{tasks.filter(task => eventsOn(task, date).length).map(task => {
            const updates = eventsOn(task, date);
            const previous = eventsOn(task, addDays(date, -1)).filter(event => Number.isFinite(eventProgress(event))).at(-1);
            const current = updates.filter(event => Number.isFinite(eventProgress(event))).at(-1);
            return <article className="directory-entry" key={task.id}><h4>{task.title}</h4><p>{current ? eventProgress(current) + "% reported" : "Progress not recorded for this day"}</p>{current && <progress max="100" value={eventProgress(current)} aria-label={task.title + " progress"} />}<p className="quiet">{current && previous ? "Previous day " + eventProgress(previous) + "% / Change " + (eventProgress(current) - eventProgress(previous)) + " percentage points" : "Previous-day comparison unavailable"}</p>{(task.versions || []).filter(version => version.at && dateKey(version.at) === date).flatMap(version => version.files || []).map(file => <div className="directory-file" key={file.id}><span>{file.name}</span><Button variant="outline" aria-label={"Download " + file.name} onClick={() => doDownload(() => downloadTaskFile(file))}><Download size={16} /></Button></div>)}{updates.map((event, index) => <p className="directory-notes" key={event.id || index}>{event.note || event.action}</p>)}</article>;
          })}{work?.activity.map(item=><article key={item.id} className="directory-entry"><h4>{item.recordTitle}</h4><p>{item.title}: {item.message}</p><Button variant="outline" onClick={()=>navigate(item.path)}>Open source record</Button></article>)}{!tasks.some(task => eventsOn(task, date).length)&&!work?.activity.length&&<p>No work updates recorded for this date.</p>}</>}
          {dayTab === "Leave" && <><h3>Leave</h3>{leaves.filter(item=>item.from<=date&&item.to>=date).map(item=><article className="directory-entry" key={item.id}><p>{item.type}: {item.from} to {item.to}</p><p>{item.status}</p></article>)}{!leaves.some(item=>item.from<=date&&item.to>=date)&&<p>No leave requests cover this date.</p>}</>}
          {dayTab === "Daily report" && <><h3>Daily report</h3>{report ? <><ReportReview report={report} employee={{...employee, role: employee.roles.map(role => role.label).join(" / ")}} onError={setError} /><h4>Files / evidence</h4>{(report.proofs || []).map((proof, index) => <div className="directory-file" key={proof.id || index}><span>{proof.name}</span><Button variant="outline" aria-label={"Download " + proof.name} onClick={() => doDownload(() => proof.id ? downloadTaskFile(proof) : downloadProof(proof))}><Download size={16} /></Button></div>)}<div className="directory-exports">{["xlsx", "pdf", "csv"].map(format => <Button key={format} variant="outline" onClick={() => doDownload(() => exportManualReport(format, report, {...employee, role: employee.roles.map(role => role.label).join(" / ")}))}><Download size={16} />{format.toUpperCase()}</Button>)}</div></> : <p>Report not submitted</p>}</>}
        </div></div>
      </dialog>}
    </>}
  </section>;
}
