import { useCrmPermissions } from './use-crm-permissions';
import { useEffect, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Button } from '../../shared/work-ui/button';
import Calendar from '../../shared/ui/Calendar';
import { dateKey, dateLabel } from '../employee-attendance/model';
import LeadDetails from './LeadDetails';
import './crm.css';
import { useWorkspaceNavigation } from '../../shared/workspace/navigation-context';
import Collections from './Collections';
import LeadFollowups from './LeadFollowups';
import { leadSummary } from './lead-summary';
import LeadAccess from './LeadAccess';
import CrmSyncStatus from './CrmSyncStatus';
import CrmOverview from './CrmOverview';
import { money } from './collection-api';

const PAYMENT_STATUS_OPTIONS = [
  'Payments pending',
  'Awaiting payment from LG',
  'Awaiting royalty from LR',
  'Payment cleared',
  'Royalty not set',
];

const todayIst = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

function paymentBadgeState(paymentStatus, isOverdue) {
  if (isOverdue) return 'danger';
  if (paymentStatus === 'Payment cleared') return 'success';
  if (paymentStatus && paymentStatus !== 'Royalty not set') return 'warning';
  return 'neutral';
}

export default function CrmPage() {
  const [completeness, setCompleteness] = useState('ready');
  const [page, setPage] = useState(1);
  const [date, setDate] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const { path, navigate } = useWorkspaceNavigation();
  const selectedId = /^\/crm\/leads\/(\d+)$/.exec(path)?.[1];
  const selection = selectedId ? { id: selectedId } : null;
  const [detail, setDetail] = useState(null);
  const [detailError, setDetailError] = useState('');
  const [followupSummaries, setFollowupSummaries] = useState(null);
  const permissions = useCrmPermissions(selectedId ? detail?.permissions : result?.permissions);
  const assignedOnly = !!(permissions?.lead && !permissions.manage && !permissions.chairman);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return undefined;
    const timer = setTimeout(() => {
      setSearch(trimmed);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput, search]);

  useEffect(() => {
    if (selectedId || !result?.data?.length || result.data.every(lead => lead.followupSummary)) {
      return;
    }
    const controller = new AbortController();
    fetch(
      '/api/auth/crm/lead-followups?' +
        new URLSearchParams({ ids: result.data.map(lead => lead.id).join(',') }),
      { credentials: 'same-origin', signal: controller.signal },
    )
      .then(async response => {
        if (!response.ok) throw new Error('Unavailable');
        return response.json();
      })
      .then(body => {
        if (!controller.signal.aborted) {
          setFollowupSummaries(Object.fromEntries(body.data.map(item => [item.leadId, item])));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFollowupSummaries(false);
      });
    return () => controller.abort();
  }, [result, selectedId]);

  useEffect(() => {
    if (selectedId || path === '/crm/overview') return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const query = new URLSearchParams({ page: String(page), per_page: '25', completeness });
    if (date && !assignedOnly) {
      query.set('from', date);
      query.set('to', date);
    }
    if (search) query.set('search', search);
    if (paymentStatus) query.set('paymentStatus', paymentStatus);
    if (overdueOnly) query.set('overdue', '1');
    fetch('/api/auth/crm/leads?' + query, {
      signal: controller.signal,
      credentials: 'same-origin',
    })
      .then(async response => {
        const value = await response.json();
        if (!response.ok) throw new Error(value.message || 'CRM leads could not be loaded.');
        return value;
      })
      .then(value => {
        if (!controller.signal.aborted) setResult(value);
      })
      .catch(failure => {
        if (!controller.signal.aborted) setError(failure.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [
    page,
    date,
    attempt,
    selectedId,
    path,
    completeness,
    assignedOnly,
    search,
    paymentStatus,
    overdueOnly,
  ]);

  useEffect(() => {
    if (!selection) return;
    setDetail(null);
    setDetailError('');
    const controller = new AbortController();
    fetch('/api/auth/crm/leads/' + encodeURIComponent(selection.id), {
      signal: controller.signal,
      credentials: 'same-origin',
    })
      .then(async response => {
        const value = await response.json();
        if (!response.ok) throw new Error(value.message || 'Lead details could not be loaded.');
        return { ...value.data, sync: value.sync, permissions: value.permissions };
      })
      .then(value => {
        if (!controller.signal.aborted) setDetail(value);
      })
      .catch(failure => {
        if (!controller.signal.aborted) setDetailError(failure.message);
      });
    return () => controller.abort();
  }, [selectedId]);

  const listTitle = assignedOnly ? 'My assigned leads' : 'All leads';
  const hasFilters = Boolean(searchInput.trim() || paymentStatus || overdueOnly);

  function resetFilters() {
    setSearchInput('');
    setSearch('');
    setPaymentStatus('');
    setOverdueOnly(false);
    setPage(1);
  }

  if (path === '/crm/overview') return <CrmOverview />;

  if (selectedId) {
    return (
      <section className="crm-workspace crm-lead-page">
        <Button variant="outline" onClick={() => navigate('/crm')}>
          Back to {assignedOnly ? 'assigned leads' : 'all leads'}
        </Button>
        <header className="crm-heading">
          <div>
            <h1>
              Lead generated by:{' '}
              {detail ? leadSummary(detail).giverFirm || leadSummary(detail).giver : 'Loading'}
            </h1>
            <div className="crm-identity-chips">
              <span className="crm-status">Lead {selectedId}</span>
              {detail && (
                <>
                  <span className="crm-status">{leadSummary(detail).vertical}</span>
                  <span className="crm-status">{detail.status || 'Status not recorded'}</span>
                  {detail.negotiation && <span className="crm-status">{detail.negotiation}</span>}
                </>
              )}
            </div>
          </div>
        </header>
        {detailError ? (
          <p role="alert">{detailError}</p>
        ) : detail && String(detail.id) === selectedId ? (
          <>
            <LeadAccess leadId={selectedId} />
            <CrmSyncStatus sync={detail.sync} />
            <LeadFollowups key={`followups-${selectedId}`} leadId={selectedId} lead={detail} />
            <Collections key={selectedId} leadId={selectedId} />
            <div className="crm-page-details">
              <LeadDetails lead={detail} />
            </div>
          </>
        ) : (
          <p role="status">Loading lead details…</p>
        )}
      </section>
    );
  }

  const today = todayIst();

  return (
    <section className="crm-workspace">
      <header className="crm-heading">
        <div>
          <h1>{listTitle}</h1>
          <p>
            {assignedOnly
              ? 'Your assigned member follow-ups and collections'
              : 'Client requirements, member follow-ups and collections'}
          </p>
        </div>
        <Button variant="outline" disabled={loading} onClick={() => setAttempt(value => value + 1)}>
          Refresh
        </Button>
      </header>
      <LeadAccess />
      <div className={assignedOnly || !permissions ? 'crm-browser crm-assigned-browser' : 'crm-browser'}>
        {permissions && !assignedOnly && (
          <aside className="crm-calendar">
            <h2>
              <CalendarDays size={16} aria-hidden="true" />
              Created date
            </h2>
            <Calendar
              describeDay={() => ({ label: 'Select date' })}
              value={date || dateKey()}
              onChange={value => {
                setDate(value);
                setPage(1);
              }}
            />
            <Button
              variant="outline"
              onClick={() => {
                setDate('');
                setPage(1);
              }}
              disabled={!date}
            >
              All dates
            </Button>
            <p>{date ? dateLabel(date) : 'Showing all dates'}</p>
          </aside>
        )}
        <section className="crm-results" aria-label="Lead results" aria-busy={loading}>
          <div className="crm-lead-sections" aria-label="Lead completeness">
            {[
              ['ready', 'Leads with details'],
              ['incomplete', 'Needs details'],
            ].map(([value, label]) => (
              <Button
                key={value}
                variant="outline"
                aria-pressed={completeness === value}
                onClick={() => {
                  setCompleteness(value);
                  setPage(1);
                }}
              >
                {label}
              </Button>
            ))}
          </div>
          <div className="crm-filter-bar" role="search" aria-label="Filter leads">
            <label className="crm-filter-search">
              <span className="sr-only">Search Lead ID, Invoice ID, Client, or Office</span>
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search Lead ID, Invoice ID, Client, or Office"
                placeholder="Search Lead ID, Invoice ID, Client, or Office"
                maxLength={80}
                value={searchInput}
                onChange={event => setSearchInput(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    setSearch(searchInput.trim());
                    setPage(1);
                  }
                }}
              />
            </label>
            <select
              aria-label="Payment status"
              value={paymentStatus}
              onChange={event => {
                setPaymentStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All payment statuses</option>
              {PAYMENT_STATUS_OPTIONS.map(option => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="outline"
              aria-pressed={overdueOnly}
              onClick={() => {
                setOverdueOnly(value => !value);
                setPage(1);
              }}
            >
              Overdue
            </Button>
            {hasFilters && (
              <Button type="button" variant="outline" onClick={resetFilters}>
                Reset
              </Button>
            )}
          </div>
          {completeness === 'incomplete' && (
            <p className="crm-muted">
              Client identity or property requirement is missing. Open the lead to review the
              available information.
            </p>
          )}
          <h2>
            {date ? 'Leads created on ' + dateLabel(date) : listTitle}{' '}
            <span>{!loading && !error ? result?.meta?.total ?? 0 : ''}</span>
          </h2>
          <CrmSyncStatus sync={result?.sync} />
          {result?.cache && (
            <p className="crm-muted">
              {result.cache.stale
                ? 'Showing saved CRM data while the request limit resets.'
                : 'Saved CRM data'}{' '}
              / {new Date(result.cache.savedAt).toLocaleString('en-IN')}
            </p>
          )}
          {loading ? (
            <p role="status">Loading leads…</p>
          ) : error ? (
            <p role="alert">{error}</p>
          ) : (
            <>
              <div className="crm-leads">
                {result?.data.map(lead => {
                  const client = lead.client_details?.[0];
                  const communication = lead.followupSummary || followupSummaries?.[String(lead.id)];
                  const collection = lead.collectionSummary;
                  const followupOverdue = Boolean(
                    communication?.nextFollowup?.dueDate &&
                      communication.nextFollowup.dueDate < today,
                  );
                  const isOverdue = Boolean(collection?.royaltyOverdue || followupOverdue);
                  const paymentLabel = collection?.paymentStatus || 'Royalty not set';
                  return (
                    <article className="crm-lead" key={lead.id}>
                      <header>
                        <span className="crm-num">Lead {lead.id}</span>
                        <div className="crm-card-badges">
                          <span className="crm-status">{lead.status || 'Status not mapped'}</span>
                          <span
                            className="crm-status"
                            data-state={paymentBadgeState(paymentLabel, isOverdue)}
                          >
                            {paymentLabel}
                          </span>
                          {isOverdue && (
                            <span className="crm-status" data-state="danger">
                              Overdue
                            </span>
                          )}
                        </div>
                      </header>
                      <h3>
                        {client?.companyname ||
                          [client?.firstname, client?.lastname].filter(Boolean).join(' ') ||
                          'Client not recorded'}
                      </h3>
                      <dl>
                        <div>
                          <dt>Assigned to</dt>
                          <dd>{lead.assigned_user?.name || 'Not assigned'}</dd>
                        </div>
                        <div>
                          <dt>Member organisation</dt>
                          <dd>{lead.organisation?.companyName || 'Not recorded'}</dd>
                        </div>
                      </dl>
                      {collection && (
                        <dl className="crm-lead-royalty">
                          <div>
                            <dt>Invoice ID</dt>
                            <dd className="crm-num">{collection.invoiceId || 'Not set'}</dd>
                          </div>
                          <div>
                            <dt>CIRIL royalty</dt>
                            <dd className="crm-num">
                              {collection.expectedCents !== null &&
                              collection.expectedCents !== undefined
                                ? money(collection.expectedCents)
                                : 'Not set'}
                            </dd>
                          </div>
                          <div>
                            <dt>Pending INR</dt>
                            <dd className="crm-num">
                              {collection.pendingCents !== null &&
                              collection.pendingCents !== undefined
                                ? money(collection.pendingCents)
                                : 'Not set'}
                            </dd>
                          </div>
                          <div>
                            <dt>Payment due</dt>
                            <dd
                              className={
                                collection.royaltyOverdue ? 'crm-num crm-lead-overdue' : 'crm-num'
                              }
                            >
                              {collection.expectedDate
                                ? dateLabel(collection.expectedDate)
                                : 'Not set'}
                            </dd>
                          </div>
                        </dl>
                      )}
                      {(communication || followupSummaries) && (
                        <dl>
                          <div>
                            <dt>Last member contact</dt>
                            <dd className="crm-num">
                              {communication?.lastContact
                                ? dateLabel(communication.lastContact)
                                : 'Not recorded'}
                            </dd>
                          </div>
                          <div>
                            <dt>Next member follow-up</dt>
                            <dd className={followupOverdue ? 'crm-lead-overdue' : undefined}>
                              {communication?.nextFollowup ? (
                                <>
                                  <span className="crm-num">
                                    {dateLabel(communication.nextFollowup.dueDate)}
                                  </span>{' '}
                                  · {communication.nextFollowup.ownerName}
                                  <br />
                                  {communication.nextFollowup.nextAction}
                                </>
                              ) : (
                                'No follow-up scheduled'
                              )}
                            </dd>
                          </div>
                        </dl>
                      )}
                      {followupSummaries === false && !lead.followupSummary && (
                        <p className="crm-muted">Open lead details to view communication tracking.</p>
                      )}
                      <footer>
                        <span className="crm-num">
                          {lead.created_at ? dateLabel(lead.created_at.slice(0, 10)) : 'Date not recorded'}
                        </span>
                        <Button variant="outline" onClick={() => navigate('/crm/leads/' + lead.id)}>
                          View details<span className="sr-only"> for lead {lead.id}</span>
                        </Button>
                      </footer>
                    </article>
                  );
                })}
              </div>
              {!result?.data.length && (
                <p className="crm-empty">
                  {hasFilters
                    ? 'No leads match the current search or filters.'
                    : assignedOnly
                      ? 'No assigned leads in this section.'
                      : 'No leads in this section for the selected dates.'}
                </p>
              )}
              <div className="crm-pagination">
                <Button
                  variant="outline"
                  aria-label="Previous page"
                  disabled={page <= 1}
                  onClick={() => setPage(value => value - 1)}
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </Button>
                <span className="crm-num">Page {page}</span>
                <Button
                  variant="outline"
                  aria-label="Next page"
                  disabled={!result?.meta || page >= result.meta.last_page}
                  onClick={() => setPage(value => value + 1)}
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </Button>
              </div>
            </>
          )}
        </section>
      </div>
    </section>
  );
}
