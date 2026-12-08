import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarPlus, Pencil } from 'lucide-react';
import { Button } from '../../shared/work-ui/button';
import CollectionDialog from '../crm/CollectionDialog';
import { dateLabel } from './model';
import './leaves.css';

async function leaveApi(year, body) {
  const response = await fetch(`/api/auth/workspace/leaves${body ? '' : `?year=${year}`}`, {
    method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.message || 'Leave could not be loaded. Retry.'), { status: response.status });
  return result;
}
export function useLeaves(date) {
  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState('');
  const [year, setYear] = useState(date.slice(0, 4));
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const version = useRef(0);
  const refresh = useCallback(() => {
    const current = ++version.current;
    return leaveApi(year).then(result => { if (current === version.current) { setSnapshot(result); setError(''); } return true; })
      .catch(failure => { if (current === version.current) setError(failure.message); return false; });
  }, [year]);
  useEffect(() => {
    setSnapshot(null); refresh();
    const timer = setInterval(refresh, 30000);
    const updated = event => { if (event.detail !== version) refresh(); };
    window.addEventListener('iots-leaves-updated', updated);
    return () => { clearInterval(timer); version.current++; window.removeEventListener('iots-leaves-updated', updated); };
  }, [refresh]);
  async function save(body) {
    setBusy(true); setError('');
    try {
      await leaveApi(year, body); setDraft(null);
      const refreshed = await refresh();
      window.dispatchEvent(new CustomEvent('iots-leaves-updated', { detail: version }));
      if (!refreshed) { setSnapshot(null); setError('The change was saved, but balances could not reload. Refresh before taking another action.'); }
      return refreshed;
    }
    catch (failure) { if ([403, 409].includes(failure.status)) await refresh(); setError(failure.message); return false; }
    finally { setBusy(false); }
  }
  const own = snapshot?.employees.find(employee => employee.id === snapshot.actor.id);
  const onDate = key => snapshot?.requests.find(request => request.employeeId === snapshot.actor.id && request.dates.includes(key) && ['Approved', 'Pending GM/SM', 'Pending Chairman'].includes(request.status));
  return { snapshot, own, error, year, setYear, draft, setDraft, busy, save, refresh, onDate,
    request: () => setDraft({ action: 'request', type: 'Casual', from: date < snapshot.today ? snapshot.today : date, to: date < snapshot.today ? snapshot.today : date, reason: '' }) };
}
export function RequestLeaveButton({ leaves }) {
  return <Button variant="outline" disabled={!leaves.snapshot || leaves.busy} onClick={leaves.request}><CalendarPlus size={16} />Request leave</Button>;
}
function Balance({ employee }) {
  return <div className="leave-balances">{employee.balances.map(balance => <div key={balance.type}>
    <div className="leave-balance-heading"><span>{balance.type}</span><strong>{balance.remaining} / {balance.annual} left</strong></div>
    <div className="leave-meter" role="progressbar" aria-label={`${balance.type} leave remaining`} aria-valuemin={0} aria-valuemax={balance.annual} aria-valuenow={Math.max(0, balance.remaining)}>
      <span style={{ transform: `scaleX(${Math.max(0, balance.remaining) / balance.annual})` }} />
    </div><small>{balance.used} approved, {balance.pending} pending{balance.entitlement === 0 ? ', not eligible' : ''}</small>
  </div>)}</div>;
}
function LeaveRecord({ record, leaves }) {
  const { actor } = leaves.snapshot;
  const mine = record.employeeId === actor.id;
  const canReview = !mine && (record.status === 'Pending GM/SM' && actor.manager || record.status === 'Pending Chairman' && actor.oversight);
  const decide = action => leaves.setDraft({ action, id: record.id, revision: record.revision, note: '', record });
  return <article className="leave-record">
    <header><div><strong>{record.employeeName}</strong><p>{record.type} leave: {dateLabel(record.from)} to {dateLabel(record.to)}</p></div><span className="leave-status" data-status={record.status}>{record.status}</span></header>
    <p>{record.dates.length} working days. {record.reason}</p>
    <details><summary>Request and decision history</summary>{record.events.map((event, index) => <p key={index}><strong>{event.status}</strong>: {event.name}, {new Date(event.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST<br />{event.note}</p>)}</details>
    <div className="leave-actions">{mine && record.status.startsWith('Pending') && <Button variant="outline" disabled={leaves.busy} onClick={() => decide('cancel')}>Cancel request</Button>}
      {canReview && <><Button disabled={leaves.busy} onClick={() => decide('approve')}>Approve leave</Button>{actor.manager && record.status === 'Pending GM/SM' && <Button variant="outline" onClick={() => decide('escalate')}>Request Chairman approval</Button>}<Button variant="outline" onClick={() => decide('reject')}>Reject</Button></>}
    </div>
  </article>;
}
export default function LeaveManagement({ leaves }) {
  const { snapshot, own, error, year, setYear, setDraft } = leaves;
  const [scope, setScope] = useState('mine');
  const management = snapshot?.actor.manager || snapshot?.actor.oversight;
  const employees = scope === 'mine' ? own ? [own] : [] : snapshot?.employees || [];
  const requests = (snapshot?.requests || []).filter(record => (scope !== 'mine' || record.employeeId === snapshot.actor.id) && record.dates.some(day => day.startsWith(year)));
  const years = [...new Set([year, ...Array.from({ length: 4 }, (_, index) => String(new Date().getFullYear() - 1 + index)), ...(snapshot?.requests || []).flatMap(record => record.dates.map(day => day.slice(0, 4)))])].sort();
  return <section className="leave-workspace" aria-label="Leave balances and requests" tabIndex={0}>
    <header className="leave-heading"><div><h3>Leave balances and requests</h3><p>January–December. Monday–Saturday count as leave days; Sundays do not.</p></div><label>Leave year<select value={year} onChange={event => setYear(event.target.value)}>{years.map(value => <option key={value}>{value}</option>)}</select></label></header>
    {error && <p role="alert">{error} <button type="button" onClick={leaves.refresh}>Retry</button></p>}
    {!snapshot && !error && <p role="status">Loading leave balances…</p>}
    {management && <div className="leave-actions" role="group" aria-label="Leave scope"><Button variant="outline" aria-pressed={scope === 'mine'} onClick={() => setScope('mine')}>My leave</Button><Button variant="outline" aria-pressed={scope === 'team'} onClick={() => setScope('team')}>Employee leave and approvals</Button></div>}
    {employees.map(employee => <section className="leave-employee" key={employee.id} aria-label={`${employee.name} leave balance`}><header><div><h4>{employee.name}</h4><p>{employee.joinedDate ? `Joined ${dateLabel(employee.joinedDate)}${employee.assumed ? ' (assumed date)' : ''}. Eligible from ${dateLabel(employee.eligibleFrom)}.` : 'Joining date required. Ask GM/SM to record it.'}</p>{employee.eligibleFrom > snapshot.today && <p>On probation. Leave requests become available on {dateLabel(employee.eligibleFrom)}.</p>}</div>{management && <Button variant="outline" aria-label={`Edit joining date for ${employee.name}`} onClick={() => setDraft({ action: 'joiningDate', employeeId: employee.id, joinedDate: employee.joinedDate || '' })}><Pencil size={16} /></Button>}</header><Balance employee={employee} /></section>)}
    <h4>{scope === 'mine' ? 'My requests' : 'Employee requests'}</h4>{snapshot && !requests.length && <p className="leave-empty">No leave requests for {year}.</p>}{requests.map(record => <LeaveRecord key={record.id} record={record} leaves={leaves} />)}
    <LeaveActionDialog leaves={leaves} />
  </section>;
}

export function LeaveActionDialog({ leaves }) {
  const { snapshot, error, draft, setDraft, busy, save } = leaves;
  const update = (name, value) => setDraft(current => ({ ...current, [name]: value }));
  return <>
    {draft && <CollectionDialog title={draft.action === 'request' ? 'Request leave' : draft.action === 'joiningDate' ? 'Record joining date' : ({ approve: 'Approve leave', reject: 'Reject leave', escalate: 'Request Chairman approval', cancel: 'Cancel leave request' })[draft.action]} onClose={() => { if (!busy) setDraft(null); }}>
      <form className="leave-form" onSubmit={event => { event.preventDefault(); const { record, ...body } = draft; save(body); }}>
        {draft.action === 'request' ? <><p>Leave is pending until approved. Logging in does not cancel approved leave.</p><label>Leave type<select value={draft.type} onChange={event => update('type', event.target.value)}>{['Casual', 'Sick', 'Paid'].map(type => <option key={type}>{type}</option>)}</select></label><div className="leave-date-fields"><label>From<input type="date" required min={snapshot.today} value={draft.from} onChange={event => { update('from', event.target.value); if (draft.to < event.target.value) update('to', event.target.value); }} /></label><label>To<input type="date" required min={draft.from} value={draft.to} onChange={event => update('to', event.target.value)} /></label></div><label>Reason<textarea required minLength={3} maxLength={1500} value={draft.reason} onChange={event => update('reason', event.target.value)} /></label></> : draft.action === 'joiningDate' ? <label>Joining date<input type="date" required max={snapshot.today} value={draft.joinedDate} onChange={event => update('joinedDate', event.target.value)} /></label> : <><p>{draft.record.employeeName}: {draft.record.type} leave, {dateLabel(draft.record.from)} to {dateLabel(draft.record.to)}.</p><label>Decision note{['reject', 'escalate'].includes(draft.action) ? ' (required)' : ' (optional)'}<textarea maxLength={1500} required={['reject', 'escalate'].includes(draft.action)} minLength={['reject', 'escalate'].includes(draft.action) ? 3 : undefined} value={draft.note} onChange={event => update('note', event.target.value)} /></label></>}
        {snapshot.actor.manager && draft.action === 'request' && <p>Your request goes to another GM/SM, or Chairman when no other manager is configured.</p>}
        {error && <p role="alert">{error}</p>}<footer className="leave-actions"><Button type="button" variant="outline" disabled={busy} onClick={() => setDraft(null)}>Back</Button><Button disabled={busy}>{busy ? 'Saving…' : draft.action === 'request' ? 'Send leave request' : 'Confirm'}</Button></footer>
      </form>
    </CollectionDialog>}
  </>;
}
