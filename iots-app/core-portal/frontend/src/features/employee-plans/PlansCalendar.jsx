import {WorkspaceLink} from '../../shared/workspace/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarDays, Clock3, MapPin, Plus, Pencil, Trash2, X, ChevronLeft, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';
import Calendar from '../../shared/ui/Calendar';
import { Button } from '../../shared/work-ui/button';
import { categories, localTime, instant, shiftDate, dateTitle, timeTitle, viewRange, plansOn, movePlan } from './plan-model';
import './plans.css';
import { taskApi } from '../tasks/task-api';

async function planApi(query, body, signal) {
  const response = await fetch(`/api/auth/workspace/plans${query}`, { method: body ? 'POST' : 'GET',
    credentials: 'same-origin', cache: 'no-store', signal,
    headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || 'Plans could not be loaded. Retry.');
  return result;
}
const blank = date => ({ id: crypto.randomUUID(), revision: 0, title: '', startsAt: `${date}T09:00`,
  endsAt: `${date}T10:00`, location: '', description: '', category: 'Task plan', taskId: '' });

export default function PlansCalendar({ employeeId, date, onDateChange, describeDay, eventsForDay,
  renderDayDetails, onMonthChange, tasks = [], readOnly = false, onAttendance, footer, toolbarActions, belowPlans }) {
  const [operationalWork,setOperationalWork]=useState([]);
  const [operationalError,setOperationalError]=useState('');
  useEffect(()=>{const controller=new AbortController();fetch('/api/auth/workspace/work-inbox'+(employeeId?'?employeeId='+encodeURIComponent(employeeId):''),{signal:controller.signal,credentials:'same-origin'}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.message||'Operational schedule unavailable.');return data;}).then(data=>{setOperationalWork(data.items||[]);setOperationalError('');}).catch(error=>{if(!controller.signal.aborted)setOperationalError(error.message);});return()=>controller.abort();},[employeeId]);
  const [expanded, setExpanded] = useState(false);
  const [month, setMonth] = useState(date.slice(0, 7));
  const [view, setView] = useState('Month');
  const [category, setCategory] = useState('All');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [ownTasks, setOwnTasks] = useState([]);
  const dialog = useRef(null);
  const dragging = useRef(null);
  const [from, to] = viewRange(date, view, month);
  const changeMonth = useCallback(value => { setMonth(value); onMonthChange?.(value); }, [onMonthChange]);
  useEffect(() => {
    if (readOnly) return;
    const controller = new AbortController();
    taskApi('', { signal: controller.signal }).then(snapshot => setOwnTasks(snapshot.tasks.filter(task =>
      task.status !== 'Draft' && (String(task.ownerId) === String(snapshot.currentUser.id) || task.contributorIds?.includes(snapshot.currentUser.id)))))
      .catch(failure => { if (!controller.signal.aborted) setError(`Task list: ${failure.message}`); });
    return () => controller.abort();
  }, [readOnly]);
  useEffect(() => {
    const controller = new AbortController();
    setResult(null); setError('');
    const query = new URLSearchParams({ from: `${from}T00:00:00+05:30`, to: `${to}T00:00:00+05:30`, ...(employeeId ? { employeeId } : {}) });
    planApi(`?${query}`, null, controller.signal).then(setResult).catch(failure => {
      if (!controller.signal.aborted) setError(failure.message);
    });
    return () => controller.abort();
  }, [employeeId, from, to, reload]);
  useEffect(() => {
    if (draft && !dialog.current?.open) dialog.current?.showModal();
  }, [draft]);
  useEffect(() => {
    if (draft || busy) return;
    const refresh = () => { if (document.visibilityState === 'visible') setReload(value => value + 1); };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [draft, busy]);
  const canEdit = !readOnly && result?.canEdit;
  const plans = (result?.plans || []).filter(plan => category === 'All' || plan.category === category);
  const weeklySet = (result?.plans || []).find(plan => plan.period === 'week' && plan.weekFrom === from);
  const displayed = view === 'Week' ? plans.filter(plan => plan.period === 'week' && plan.weekFrom === from) : view === 'Agenda' ? plans : plansOn(plans, date);
  const selectDate = value => { setMonth(value.slice(0, 7)); onDateChange(value); setNotice(''); };
  async function save(body) {
    setBusy(true); setError(''); setNotice('');
    try {
      await planApi('', body);
      if (body.action === 'save' && body.period !== 'week') { setMonth(localTime(body.startsAt).slice(0, 7)); onDateChange(localTime(body.startsAt).slice(0, 10)); }
      setDraft(null); setReload(value => value + 1);
      setNotice(body.action === 'delete' ? 'Plan deleted.' : 'Plan saved. GM/SM can view this plan.');
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  function edit(plan) {
    setError('');
    setDraft({ ...plan, startsAt: localTime(plan.startsAt), endsAt: localTime(plan.endsAt) });
  }
  function editWeek() {
    if (weeklySet) return edit(weeklySet);
    setError('');
    setDraft({ ...blank(from), period: 'week', weekFrom: from, weekTo: shiftDate(to, -1), items: [''] });
  }
  function drop(event) {
    if (!canEdit || busy || draft) return;
    const target = event.target.closest('[data-date]');
    const plan = plans.find(item => item.id === dragging.current);
    dragging.current = null;
    if (!target || !plan || plan.period === 'week') return;
    event.preventDefault();
    // A dropped plan opens the editor; explicit Save prevents accidental rescheduling.
    edit(movePlan(plan, target.dataset.date));
  }
  function planRow(plan) {
    return <article key={plan.id} className="plan-entry" draggable={canEdit && !busy && plan.period !== 'week'}
      onDragStart={event => { dragging.current = plan.id; event.dataTransfer.setData('text/plain', plan.id); event.dataTransfer.effectAllowed = 'move'; }}>
      <div className="plan-entry-main">{!(view === 'Week' && plan.period === 'week') && <><span className="plan-category" data-category={plan.category}>{plan.category}</span><h4>{plan.title}</h4></>}
        {plan.period === 'week' ? <>
          {view !== 'Week' && <p>{dateTitle(plan.weekFrom)} to {dateTitle(plan.weekTo)}</p>}
          <ul className="weekly-plan-list">{plan.items.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </> : <p><Clock3 size={14} aria-hidden="true" />{localTime(plan.startsAt).slice(0, 10) !== localTime(plan.endsAt).slice(0, 10)
          ? `${dateTitle(localTime(plan.startsAt).slice(0, 10))}, ${timeTitle(plan.startsAt)} to ${dateTitle(localTime(plan.endsAt).slice(0, 10))}, ${timeTitle(plan.endsAt)}`
          : `${timeTitle(plan.startsAt)} to ${timeTitle(plan.endsAt)} IST`}</p>}
        {view === 'Agenda' && plan.period !== 'week' && <p>{dateTitle(localTime(plan.startsAt).slice(0, 10))}</p>}
        {plan.location && <p><MapPin size={14} aria-hidden="true" />{plan.location}</p>}
        {plan.description && <p className="plan-description">{plan.description}</p>}
        {plan.taskId && <p className="plan-task">Linked task: {plan.taskTitle || plan.taskId}</p>}
      </div>{canEdit && <Button variant="outline" aria-label={`Edit ${plan.title}`} onClick={() => edit(plan)} disabled={busy}><Pencil size={16} /></Button>}
    </article>;
  }
  return <section className="plans-workspace" aria-label="Activity calendar and plans">
    <header className="plans-toolbar"><div><h3>Activity calendar</h3><p>{readOnly ? 'Employee plans / View only' : 'Plan your work. GM/SM can view your schedule.'}</p></div>
      <div className="attendance-calendar-actions">{toolbarActions}{canEdit && <Button variant="outline" onClick={() => view === 'Week' ? editWeek() : setDraft(blank(date))}>{view === 'Week' && weeklySet ? <Pencil size={16} /> : <Plus size={16} />}{view === 'Week' ? weeklySet ? 'Edit weekly plans' : 'Add weekly plans' : 'Add plan'}</Button>}</div></header>
    <div className="plans-filters"><div role="group" aria-label="Calendar view">{['Day', 'Week', 'Month', 'Agenda'].map(name =>
      <button type="button" key={name} aria-pressed={view === name} onClick={() => { setView(name); if (name === 'Week') setCategory('All'); }}>{name}</button>)}</div>
      {view !== 'Week' && <label>Category<select aria-label="Category" value={category} onChange={event => setCategory(event.target.value)}><option>All</option>{categories.map(name => <option key={name}>{name}</option>)}</select></label>}</div>
    {error && <p role="alert">{error} <button type="button" onClick={() => setReload(value => value + 1)}>Reload plans</button></p>}
    {notice && <p role="status">{notice}</p>}
    <div className="plans-layout"><aside className="plans-date-pane" onDragOver={event => { if (canEdit && event.target.closest('[data-date]')) event.preventDefault(); }} onDrop={drop}>
      <Calendar key={date.slice(0, 7)} value={date} onChange={selectDate} onMonthChange={changeMonth} describeDay={describeDay}
        eventsForDay={eventsForDay} renderDayDetails={renderDayDetails} />{footer}
      {canEdit && <p className="plans-hint">{view === 'Week' ? 'Select any date to open plans for that Monday–Sunday week.' : 'Drag a daily plan onto a date to reschedule, or use Edit.'}</p>}
    </aside><div className="plans-side-stack" data-has-details={Boolean(belowPlans)}><section className={`plans-day-pane${expanded ? ' plans-day-expanded' : ''}`} aria-label="Plans for selected date" aria-live="polite" tabIndex={belowPlans ? 0 : undefined}>
      <header><div><h3>{view === 'Agenda' ? `Plans in ${month}` : view === 'Week' ? 'Weekly plans' : dateTitle(date)}</h3>
        {view === 'Week' && <p className="plans-hint">From {dateTitle(from)} to {dateTitle(shiftDate(to, -1))}</p>}</div>
        {view === 'Week' && <div className="weekly-navigation"><Button variant="outline" aria-label="Previous week" onClick={() => selectDate(shiftDate(from, -7))}><ChevronLeft size={16} /></Button><Button variant="outline" aria-label="Next week" onClick={() => selectDate(to)}><ChevronRight size={16} /></Button></div>}
        {onAttendance && <Button variant="outline" onClick={onAttendance}>Attendance &amp; daily report</Button>}
        {belowPlans && <Button variant="outline" aria-label={expanded ? 'Collapse plans' : 'Expand plans'} aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}{expanded ? 'Collapse' : 'Expand'}</Button>}</header>
      {!result && !error ? <p role="status">Loading plans…</p> : result && (
        displayed.length ? displayed.map(planRow) : <div className="plans-empty"><CalendarDays size={28} aria-hidden="true" /><h4>{view === 'Week' ? 'No plans added for this week' : view === 'Agenda' ? 'No plans or events added this month' : 'No plans or events added this day'}</h4>
          <p>{readOnly ? 'Plans will appear here when the employee adds them.' : view === 'Week' ? 'Add a set of plans for the entire week.' : 'Add a plan to organise your workday.'}</p></div>)}
      <section className="plans-operational-schedule" aria-label="Assigned operational schedule"><h4>Assigned work and events</h4>{operationalError&&<p role="alert">{operationalError}</p>}{operationalWork.filter(item=>(item.calendarDate||item.dueDate)===date).map(item=><p key={item.id}><WorkspaceLink to={item.path}>{item.title}</WorkspaceLink><small>{item.nextAction}</small></p>)}{!operationalError&&!operationalWork.some(item=>(item.calendarDate||item.dueDate)===date)&&<p>No assigned operational events for this date.</p>}</section>
    </section>{belowPlans}</div></div>
    {draft && <dialog ref={dialog} className="plan-editor" aria-labelledby="plan-editor-title" onCancel={event => { if (busy) event.preventDefault(); else setDraft(null); }}>
      <form onSubmit={event => { event.preventDefault(); save(draft.period === 'week' ? { ...draft, action: 'save', startsAt: instant(`${draft.weekFrom}T00:00`), endsAt: instant(`${shiftDate(draft.weekTo, 1)}T00:00`) } : { ...draft, action: 'save', startsAt: instant(draft.startsAt), endsAt: instant(draft.endsAt) }); }}>
        <header><h3 id="plan-editor-title">{draft.period === 'week' ? draft.revision ? 'Edit weekly plans' : 'Add weekly plans' : draft.revision ? 'Edit plan' : 'Add plan'}</h3><Button type="button" variant="outline" aria-label="Close plan editor" disabled={busy} onClick={() => setDraft(null)}><X size={16} /></Button></header>
        <p className="plans-hint">{draft.period === 'week' ? 'Define the plans for this entire week. Individual dates and times are not required.' : 'Times are in IST. This is a plan, not a work-completion record.'}</p>
        {error && <p role="alert">{error}</p>}
        <fieldset disabled={busy}>{draft.period === 'week' ? <>
          <div className="plan-time-fields"><label>Week from<input type="date" value={draft.weekFrom} readOnly /></label><label>Week to<input type="date" value={draft.weekTo} readOnly /></label></div>
          <div className="weekly-plan-fields">{draft.items.map((item, index) => <div key={index}><label>Plan {index + 1}<input required maxLength={180} value={item} autoFocus={index === 0} onChange={event => setDraft({ ...draft, items: draft.items.map((value, position) => position === index ? event.target.value : value) })} /></label>
            <Button type="button" variant="outline" aria-label={`Remove plan ${index + 1}`} disabled={draft.items.length === 1} onClick={() => setDraft({ ...draft, items: draft.items.filter((_, position) => position !== index) })}><Trash2 size={16} /></Button></div>)}</div>
          <Button type="button" variant="outline" disabled={draft.items.length >= 20} onClick={() => setDraft({ ...draft, items: [...draft.items, ''] })}><Plus size={16} />Add another plan</Button>
        </> : <><label>Title<input required maxLength={180} value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} autoFocus /></label>
          <div className="plan-time-fields">{[['startsAt', 'Starts'], ['endsAt', 'Ends']].map(([key, label]) => <label key={key}>{label}<input type="datetime-local" required min="2020-01-01T00:00" max="2099-12-31T23:59" value={draft[key]} onChange={event => setDraft({ ...draft, [key]: event.target.value })} /></label>)}</div>
          <label>Category<select aria-label="Category" value={draft.category} onChange={event => setDraft({ ...draft, category: event.target.value })}>{categories.map(name => <option key={name}>{name}</option>)}</select></label>
          <label>Location or meeting link<input maxLength={300} value={draft.location} onChange={event => setDraft({ ...draft, location: event.target.value })} /></label>
        </>}
          <label>Description<textarea rows={3} maxLength={2000} value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} /></label>
          {draft.period !== 'week' && <label>Assigned task (optional)<select aria-label="Assigned task (optional)" value={draft.taskId || ''} onChange={event => setDraft({ ...draft, taskId: event.target.value })}><option value="">No linked task</option>
            {draft.taskId && ![...tasks, ...ownTasks].some(task => task.id === draft.taskId) && <option value={draft.taskId}>{draft.taskTitle || draft.taskId}</option>}
            {(readOnly ? tasks : ownTasks).map(task => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label>}
        </fieldset><footer>{draft.revision > 0 && <Button type="button" variant="outline" disabled={busy} onClick={() => {
          if (window.confirm('Delete this plan? Attendance and work records will remain unchanged.')) save({ id: draft.id, revision: draft.revision, action: 'delete' });
        }}><Trash2 size={16} />{draft.period === 'week' ? 'Delete weekly plans' : 'Delete plan'}</Button>}<Button type="button" variant="outline" disabled={busy} onClick={() => setDraft(null)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : draft.period === 'week' ? 'Save weekly plans' : 'Save plan'}</Button></footer>
      </form></dialog>}
  </section>;
}
