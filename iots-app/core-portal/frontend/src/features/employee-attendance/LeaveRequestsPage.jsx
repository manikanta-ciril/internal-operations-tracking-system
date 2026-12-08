import { useState } from 'react';
import { Button } from '../../shared/work-ui/button';
import CollectionDialog from '../crm/CollectionDialog';
import { dateKey, dateLabel } from './model';
import { useLeaves, RequestLeaveButton, LeaveActionDialog } from './LeaveManagement';
import './leave-requests.css';

const awaitingReview = (record, actor) => record.employeeId !== actor.id && (
  record.status === 'Pending GM/SM' && actor.manager || record.status === 'Pending Chairman' && actor.oversight
);
const timestamp = value => new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';

function LeaveDetails({ record, leaves, onClose }) {
  const [note, setNote] = useState('');
  const [validation, setValidation] = useState('');
  const [notice, setNotice] = useState('');
  const { snapshot, year, setYear, busy, error } = leaves;
  const actor = snapshot?.actor;
  const employee = snapshot?.employees.find(person => person.id === record.employeeId);
  const balance = employee?.balances.find(item => item.type === record.type);
  const canReview = actor && awaitingReview(record, actor);
  const canCancel = actor?.id === record.employeeId && record.status.startsWith('Pending');
  async function decide(action) {
    setValidation(''); setNotice('');
    if (['reject', 'escalate'].includes(action) && note.trim().length < 3) {
      setValidation('Enter a reason before rejecting or requesting Chairman approval.'); return;
    }
    const saved = await leaves.save({ id: record.id, revision: record.revision, action, note });
    if (saved) { setNote(''); setNotice(action === 'approve' ? 'Leave approved. The annual balance now includes this deduction.' : action === 'escalate' ? 'Sent to Chairman. No approved leave has been deducted.' : action === 'reject' ? 'Leave rejected. Pending reservation released.' : 'Request cancelled. Pending reservation released.'); }
  }
  return <CollectionDialog title="Leave request details" wide onClose={() => { if (!busy) onClose(); }}>
    <div className="leave-request-detail">
      <header><div><h3>{record.employeeName}</h3><p>{record.type} leave</p></div><span className="leave-status" data-status={record.status}>{record.status}</span></header>
      <dl className="leave-detail-facts">
        <div><dt>From</dt><dd>{dateLabel(record.from)}</dd></div><div><dt>To</dt><dd>{dateLabel(record.to)}</dd></div>
        <div><dt>Working days</dt><dd>{record.dates.length}</dd></div><div><dt>Requested on</dt><dd>{timestamp(record.events[0].at)}</dd></div>
        <div><dt>Joining date</dt><dd>{employee?.joinedDate ? dateLabel(employee.joinedDate) : 'Not recorded'}</dd></div>
        <div><dt>Leave eligible from</dt><dd>{employee?.eligibleFrom ? dateLabel(employee.eligibleFrom) : 'Not confirmed'}</dd></div>
      </dl>
      <h4>Reason</h4><p className="leave-request-reason">{record.reason}</p>
      <section aria-label="Leave deduction and balance"><header className="leave-detail-balance-heading"><h4>Deduction and balance</h4><label>Balance year<select value={year} disabled={busy} onChange={event => setYear(event.target.value)}>{[...new Set(record.dates.map(day => day.slice(0, 4)))].map(value => <option key={value}>{value}</option>)}</select></label></header>
        {balance ? <><dl className="leave-detail-facts"><div><dt>{record.type} allowance</dt><dd>{balance.entitlement}</dd></div><div><dt>Approved days</dt><dd>{balance.used}</dd></div><div><dt>Remaining after approved leave</dt><dd>{Math.max(0, balance.entitlement - balance.used)}</dd></div><div><dt>Pending days reserved</dt><dd>{balance.pending}</dd></div><div><dt>Available to request</dt><dd>{balance.remaining}</dd></div></dl>
          <p>This request: {record.dates.filter(day => day.startsWith(year)).length} working days in {year}. {record.status === 'Approved' ? 'Already included in approved days; no further deduction will occur.' : record.status.startsWith('Pending') ? 'Reserved while pending. Deducted from approved balance only when approved.' : 'No deduction for this closed request.'}</p></> : <p role="status">Loading balance…</p>}
        <details><summary>Charged working dates</summary><p>{record.dates.map(dateLabel).join(', ')}</p></details>
      </section>

      {canReview || canCancel ? <form onSubmit={event => { event.preventDefault(); decide(event.nativeEvent.submitter?.value); }}>
        <label>Decision note<textarea maxLength={1500} value={note} onChange={event => setNote(event.target.value)} disabled={busy} /></label>
        <p>Rejection and Chairman escalation require a reason. You cannot approve your own leave.</p>
        <div className="leave-actions">{canReview && <><Button type="submit" value="approve" disabled={busy}>Approve leave</Button>{actor.manager && record.status === 'Pending GM/SM' && <Button type="submit" value="escalate" variant="outline" disabled={busy}>Request Chairman approval</Button>}<Button type="submit" value="reject" variant="outline" disabled={busy}>Reject leave</Button></>}{canCancel && <Button type="submit" value="cancel" variant="outline" disabled={busy}>Cancel request</Button>}</div>
      </form> : <p>{record.status === 'Pending Chairman' ? 'Awaiting Chairman decision.' : record.status === 'Pending GM/SM' ? 'Awaiting GM/SM decision.' : 'Decision recorded. This request is read-only.'}</p>}
      {(validation || error) && <p role="alert">{validation || error}</p>}{error && <Button variant="outline" disabled={busy} onClick={leaves.refresh}>Refresh balances</Button>}{notice && <p role="status">{notice}</p>}
      <section aria-label="Leave decision history"><h4>Request and decision history</h4><ol className="leave-request-history">{record.events.map((event, index) => <li key={`${event.at}-${index}`}><strong>{event.status}</strong><p>{event.name}, {timestamp(event.at)}</p>{event.note && <p>{event.note}</p>}</li>)}</ol></section>
      <footer className="leave-actions"><Button variant="outline" disabled={busy} onClick={onClose}>Close details</Button></footer>
    </div>
  </CollectionDialog>;
}

export default function LeaveRequestsPage({ workRequests }) {
  const leaves = useLeaves(dateKey());
  const { snapshot, error } = leaves;
  const [category, setCategory] = useState('leave');
  const [view, setView] = useState('review');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const actor = snapshot?.actor;
  const management = actor?.manager || actor?.oversight;
  const records = (snapshot?.requests || []).filter(record => {
    const scope = !management || view === 'mine' ? record.employeeId === actor.id : view === 'review' ? awaitingReview(record, actor) : true;
    return scope && `${record.employeeName} ${record.type} ${record.status}`.toLowerCase().includes(search.toLowerCase());
  });
  const selectedRecord = (snapshot?.requests || []).find(record => record.id === selected?.id) || selected;
  function open(record) { setSelected(record); leaves.setYear(record.from.slice(0, 4)); }
  return <main className="leave-requests-page">
    <header className="leave-requests-heading"><div><h1>Requests &amp; approvals</h1><p>Review leave dates, balances and decisions on the same request.</p></div>{category === 'leave' && <RequestLeaveButton leaves={leaves} />}</header>
    {workRequests && <div className="leave-actions" role="group" aria-label="Request category"><Button variant="outline" aria-pressed={category === 'leave'} onClick={() => setCategory('leave')}>Leave requests</Button><Button variant="outline" aria-pressed={category === 'work'} onClick={() => setCategory('work')}>Work requests</Button></div>}
    {category === 'work' ? workRequests : <>
      <div className="leave-request-filters">{management && <div className="leave-actions" role="group" aria-label="Leave request view">{[['review', 'Awaiting my review'], ['all', 'All requests'], ['mine', 'My requests']].map(([value, label]) => <Button key={value} variant="outline" aria-pressed={view === value} onClick={() => setView(value)}>{label}</Button>)}</div>}<label>Find requests<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Employee, leave type or status" /></label><Button variant="outline" onClick={leaves.refresh}>Refresh</Button></div>
      {error && <p role="alert">{error}</p>}{!snapshot && !error && <p role="status">Loading leave requests…</p>}
      <p className="leave-request-hint">{records.length} requests. Select a row or press Enter to open all details. Older pending requests remain visible.</p>
      <div className="leave-request-table-scroll"><table className="leave-request-table"><caption>Leave requests and review ownership</caption><thead><tr><th scope="col">Employee</th><th scope="col">Leave type</th><th scope="col">Dates</th><th scope="col">Working days</th><th scope="col">Requested on</th><th scope="col">Status / next reviewer</th></tr></thead><tbody>{records.map(record => <tr key={record.id} tabIndex={0} aria-label={`Open leave request for ${record.employeeName}, ${record.from}`} onClick={() => open(record)} onKeyDown={event => { if (['Enter', ' '].includes(event.key)) { event.preventDefault(); open(record); } }}><td>{record.employeeName}</td><td>{record.type}</td><td>{dateLabel(record.from)} to {dateLabel(record.to)}</td><td>{record.dates.length}</td><td>{dateLabel(dateKey(record.events[0].at))}</td><td><span className="leave-status" data-status={record.status}>{record.status}</span></td></tr>)}</tbody></table></div>
      {snapshot && !records.length && <p className="leave-empty">{management && view === 'review' ? 'No leave requests awaiting your review.' : 'No leave requests match this view.'}</p>}
      {selectedRecord && <LeaveDetails key={selectedRecord.id} record={selectedRecord} leaves={leaves} onClose={() => setSelected(null)} />}
      <LeaveActionDialog leaves={leaves} />
    </>}
  </main>;
}
