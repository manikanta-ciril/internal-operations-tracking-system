import { useEffect, useId, useRef, useState } from 'react';
import { CheckCircle2, Clock3, MessageSquare, Plus, RefreshCw } from 'lucide-react';
import { Button } from '../../shared/work-ui/button';
import CollectionDialog from './CollectionDialog';
import { leadSummary } from './lead-summary';
import './lead-followups.css';

const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
const addDays = (value, days) => {
  const d = new Date(`${value || today()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const day = value => new Date(`${value}T12:00:00`).toLocaleDateString('en-IN', { dateStyle: 'medium' });
const channels = ['Call', 'Email', 'WhatsApp', 'Meeting', 'Other'];
const outcomes = [
  'Reached',
  'No answer',
  'Awaiting member response',
  'Information received',
  'Rescheduled',
  'No further follow-up',
];

export default function LeadFollowups({ leadId, lead }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [schedule, setSchedule] = useState(true);
  const [contactDate, setContactDate] = useState(today());
  const [dueDate, setDueDate] = useState(today());
  const eventId = useRef(crypto.randomUUID());
  const officeList = useId();
  const endpoint = `/api/auth/crm/lead-followups/${leadId}`;

  async function request(options, signal) {
    const response = await fetch(endpoint, { credentials: 'same-origin', ...options, signal });
    const body = await response.json();
    if (!response.ok) throw new Error(body.message || 'Communication could not be loaded.');
    return body;
  }

  async function load(signal) {
    try {
      const body = await request({}, signal);
      if (!signal?.aborted) {
        setResult(body);
        setError('');
      }
    } catch (failure) {
      if (!signal?.aborted) setError(failure.message);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [leadId]);

  const record = result?.record;
  const permissions = result?.permissions || {};
  const summary = leadSummary(lead);
  const offices = [...new Set([summary.giverFirm, summary.receiverFirm].filter(Boolean))];
  const open = Object.values(record?.open || {}).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  function show(value) {
    const currentToday = today();
    eventId.current = crypto.randomUUID();
    setError('');
    setSchedule(true);
    setContactDate(currentToday);
    setDueDate(record?.open?.[String(permissions.id)]?.dueDate || currentToday);
    setDialog(value);
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const body = Object.fromEntries(new FormData(event.currentTarget));
    Object.assign(body, {
      action: dialog === 'contact' ? 'contact' : 'close',
      scheduleNext: schedule,
      followupId: dialog === 'contact' ? undefined : dialog,
      eventId: eventId.current,
      revision: record.revision,
    });
    try {
      setResult(
        await request({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
      );
      setDialog(null);
      setNotice(
        body.action === 'contact' ? 'Member communication recorded.' : 'Follow-up closed.',
      );
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="lead-followups" aria-label="Member communication and follow-ups">
      <header className="lead-followup-heading">
        <div>
          <h2>
            <MessageSquare size={19} aria-hidden="true" />
            Member communication and follow-ups
          </h2>
          <p className="crm-muted">
            Keep contact notes and the next member follow-up on this lead. Messages are logged here,
            not sent from this form.
          </p>
        </div>
        {result && (permissions.lead || permissions.manage) && (
          <Button variant="outline" onClick={() => show('contact')}>
            <Plus size={16} aria-hidden="true" />
            Log communication
          </Button>
        )}
      </header>
      {notice && <p role="status">{notice}</p>}
      {error && !dialog && (
        <div role="alert">
          <p>{error}</p>
          <Button variant="outline" onClick={() => load()}>
            <RefreshCw size={14} aria-hidden="true" />
            Reload communication
          </Button>
        </div>
      )}
      {!result ? (
        <p role="status">Loading communication…</p>
      ) : (
        <>
          <div className="lead-followup-due">
            <h3>
              <Clock3 size={16} aria-hidden="true" />
              Next follow-ups <span>{open.length}</span>
            </h3>
            {open.length ? (
              open.map(item => (
                <article key={item.id}>
                  <div>
                    <strong>{item.nextAction}</strong>
                    <p>
                      {item.memberOffice} · {item.ownerName}
                    </p>
                    <small className={item.dueDate < today() ? 'lead-followup-overdue' : ''}>
                      {item.dueDate < today()
                        ? 'Overdue · '
                        : item.dueDate === today()
                          ? 'Due today · '
                          : ''}
                      {day(item.dueDate)}
                    </small>
                  </div>
                  {(permissions.manage || String(item.ownerId) === String(permissions.id)) && (
                    <Button variant="outline" onClick={() => show(item.id)}>
                      <CheckCircle2 size={15} aria-hidden="true" />
                      Close follow-up
                    </Button>
                  )}
                </article>
              ))
            ) : (
              <p className="crm-muted">No member follow-up is scheduled for this lead.</p>
            )}
          </div>
          <h3 className="lead-followup-history-title">Communication history</h3>
          {record.history.length ? (
            <ol className="lead-followup-history">
              {[...record.history].reverse().map(entry => (
                <li key={entry.id}>
                  <header>
                    <strong>
                      {entry.action === 'close'
                        ? 'Follow-up closed'
                        : `${entry.channel} · ${entry.outcome}`}
                    </strong>
                    <small>
                      {entry.contactDate
                        ? day(entry.contactDate)
                        : new Date(entry.at).toLocaleDateString('en-IN', {
                            timeZone: 'Asia/Kolkata',
                          })}
                    </small>
                  </header>
                  {entry.memberOffice && (
                    <p className="crm-muted">
                      {entry.memberOffice} · {entry.contactPerson}
                    </p>
                  )}
                  <p className="lead-followup-note">{entry.note}</p>
                  {entry.nextAction && (
                    <p className="crm-muted">
                      Recorded next action: {entry.nextAction} · {day(entry.dueDate)}
                    </p>
                  )}
                  <small className="crm-muted">
                    Recorded by {entry.name} ·{' '}
                    {new Date(entry.at).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}{' '}
                    IST
                  </small>
                </li>
              ))}
            </ol>
          ) : (
            <div className="lead-followup-empty">
              <MessageSquare size={25} aria-hidden="true" />
              <p>No member communication recorded yet.</p>
              <small>Log a call, email, WhatsApp conversation or meeting to start the history.</small>
            </div>
          )}
        </>
      )}
      {dialog && (
        <CollectionDialog
          title={dialog === 'contact' ? 'Log member communication' : 'Close member follow-up'}
          onClose={() => {
            if (!busy) setDialog(null);
          }}
        >
          {error && <p role="alert">{error}</p>}
          <form className="crm-collection-form" onSubmit={save}>
            {dialog === 'contact' && (
              <>
                <label>
                  Contact date
                  <input
                    name="contactDate"
                    type="date"
                    required
                    max={today()}
                    value={contactDate}
                    onChange={event => {
                      const nextDate = event.target.value;
                      setContactDate(nextDate);
                      if (nextDate && (!dueDate || dueDate < nextDate)) {
                        setDueDate(nextDate);
                      }
                    }}
                  />
                </label>
                <label>
                  Channel
                  <select aria-label="Channel" name="channel">
                    {channels.map(value => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label className="crm-form-wide">
                  Member office
                  <input
                    name="memberOffice"
                    list={officeList}
                    defaultValue={offices[0] || ''}
                    required
                    minLength={2}
                    maxLength={300}
                  />
                  <datalist id={officeList}>
                    {offices.map(value => (
                      <option key={value} value={value} />
                    ))}
                  </datalist>
                </label>
                <label className="crm-form-wide">
                  Contact person
                  <input
                    name="contactPerson"
                    required
                    minLength={2}
                    maxLength={200}
                    placeholder="Name of the member representative"
                  />
                </label>
                <label className="crm-form-wide">
                  Outcome
                  <select aria-label="Outcome" name="outcome">
                    {outcomes.map(value => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <label className="crm-form-wide">
              {dialog === 'contact' ? 'What was discussed?' : 'Closure notes'}
              <textarea name="note" required minLength={2} maxLength={2000} />
            </label>
            {dialog === 'contact' && (
              <>
                <label className="crm-form-wide lead-followup-check">
                  <input
                    type="checkbox"
                    checked={schedule}
                    onChange={event => setSchedule(event.target.checked)}
                  />
                  Schedule the next follow-up
                </label>
                {schedule ? (
                  <>
                    <label className="crm-form-wide">
                      Next action
                      <input name="nextAction" required minLength={2} maxLength={500} />
                    </label>
                    <div className="crm-form-wide lead-followup-window">
                      <label>
                        Follow-up due
                        <input
                          name="dueDate"
                          type="date"
                          min={contactDate}
                          required
                          value={dueDate}
                          onChange={event => setDueDate(event.target.value)}
                        />
                      </label>
                      <div
                        className="lead-followup-presets"
                        role="group"
                        aria-label="Royalty sheet follow-up window"
                      >
                        {[7, 10].map(days => {
                          const target = addDays(contactDate, days);
                          return (
                            <Button
                              key={days}
                              type="button"
                              variant="outline"
                              aria-pressed={dueDate === target}
                              onClick={() => setDueDate(target)}
                            >
                              +{days} days
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="crm-form-wide crm-muted">
                    This update will close your previous open communication follow-up on this lead,
                    if any. The history stays available.
                  </p>
                )}
              </>
            )}
            <div className="crm-dialog-actions crm-form-wide">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setDialog(null)}
              >
                Cancel
              </Button>
              <Button disabled={busy}>{busy ? 'Saving…' : 'Save communication'}</Button>
            </div>
          </form>
        </CollectionDialog>
      )}
    </section>
  );
}
