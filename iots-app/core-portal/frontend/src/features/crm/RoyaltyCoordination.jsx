import './royalty-coordination.css';
import { useEffect, useState, useRef } from 'react';
import { Download, Pencil, Plus } from 'lucide-react';
import { Button } from '../../shared/work-ui/button';
import CollectionDialog from './CollectionDialog';
import { collectionApi, money } from './collection-api';

const statuses = [
  'Payment cleared',
  'Payments pending',
  'Awaiting payment from LG',
  'Awaiting royalty from LR',
];
const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

function royaltySplit(record) {
  const expected = record?.expectedCents;
  const lg = record?.lgShareCents;
  const lr = record?.lrShareCents;
  const rate = Number(record?.royaltyPercent);
  if (
    expected === null ||
    expected === undefined ||
    lg === null ||
    lg === undefined ||
    lr === null ||
    lr === undefined ||
    !Number.isFinite(rate)
  ) {
    return { lgRoyaltyCents: null, lrRoyaltyCents: null };
  }
  const computedExpected = Math.round(((lg + lr) * rate) / 100 / 100) * 100;
  const lgRoyaltyCents =
    computedExpected === expected
      ? Math.round((lg * rate) / 100 / 100) * 100
      : lg + lr > 0
        ? Math.round((expected * (lg / (lg + lr))) / 100) * 100
        : 0;
  return { lgRoyaltyCents, lrRoyaltyCents: expected - lgRoyaltyCents };
}

const toInr = value => (value == null ? null : value / 100);

export default function RoyaltyCoordination({ leadId, onSaved, membership = false, dbms = false }) {
  membership = membership || dbms;
  const base = dbms
    ? '/api/auth/crm/dbms-collections/'
    : membership
      ? '/api/auth/crm/membership-collections/'
      : '/api/auth/crm/collections/';
  const api = (id, body) => collectionApi(id, body, base);
  const paymentId = useRef(crypto.randomUUID());
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    collectionApi(leadId, undefined, base)
      .then(value => {
        if (active) setData(value);
      })
      .catch(failure => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [leadId, base]);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const next = await api(leadId, {
        ...values,
        action: dialog.split(':')[0],
        revision: data.record.revision,
        id: values.id || paymentId.current,
      });
      setData(next);
      onSaved?.(next.record);
      setDialog(null);
      paymentId.current = crypto.randomUUID();
      setNotice(membership ? 'Membership fees saved.' : 'Royalty tracking saved.');
    } catch (failure) {
      setError(failure.message);
      if (failure.status === 409) {
        try {
          setData(await api(leadId));
        } catch {}
      }
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    const { record } = data;
    const paidCents = record.receipts
      .filter(item => item.status === 'Approved')
      .reduce((sum, item) => sum + item.amountCents, 0);
    const pendingCents =
      record.expectedCents === null ? null : Math.max(0, record.expectedCents - paidCents);
    const split = royaltySplit(record);
    try {
      const { default: ExcelJS } = await import('exceljs');
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('CIRIL royalty');
      sheet.addRows([
        [
          'Lead ID',
          'Invoice ID',
          'LG share (INR)',
          'LR share (INR)',
          'Member revenue (INR)',
          'Royalty (%)',
          'LG royalty (INR)',
          'LR royalty (INR)',
          'Total CIRIL royalty (INR)',
          'Collected (INR)',
          'Pending (INR)',
          'Payment status',
          'Due date',
        ],
        [
          String(leadId),
          record.invoiceId || '',
          toInr(record.lgShareCents),
          toInr(record.lrShareCents),
          toInr(record.memberRevenueCents),
          record.royaltyPercent,
          toInr(split.lgRoyaltyCents),
          toInr(split.lrRoyaltyCents),
          toInr(record.expectedCents),
          paidCents / 100,
          toInr(pendingCents),
          record.paymentStatus || (pendingCents === 0 ? 'Payment cleared' : 'Payments pending'),
          record.expectedDate || '',
        ],
      ]);
      sheet.columns.forEach(column => {
        column.width = 23;
      });
      sheet.getRow(1).font = { bold: true };

      const summary = workbook.addWorksheet('Royalty summary');
      summary.addRows([
        ['Component', 'Amount (INR)'],
        ['Lead Giver Royalty', toInr(split.lgRoyaltyCents)],
        ['Lead Receiver Royalty', toInr(split.lrRoyaltyCents)],
        ['Total CIRIL Royalty', toInr(record.expectedCents)],
      ]);
      summary.columns.forEach(column => {
        column.width = 26;
      });
      summary.getRow(1).font = { bold: true };

      const bytes = await workbook.xlsx.writeBuffer();
      const url = URL.createObjectURL(
        new Blob([bytes], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
      );
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `CIRIL-royalty-${leadId}.xlsx`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (failure) {
      setError(failure.message || 'Royalty sheet could not be generated.');
    }
  }

  if (!data) {
    return (
      <section className="crm-collections crm-royalty-tracking">
        <p role={error ? 'alert' : 'status'}>{error || 'Loading royalty tracking...'}</p>
      </section>
    );
  }

  const { record, permissions } = data;
  const paid = record.receipts
    .filter(item => item.status === 'Approved')
    .reduce((sum, item) => sum + item.amountCents, 0);
  const due = record.expectedCents === null ? null : Math.max(0, record.expectedCents - paid);
  const outstandingLegacy = record.receipts.filter(item =>
    ['Pending', 'Manager review', 'Changes requested'].includes(item.status),
  );
  const split = royaltySplit(record);

  return (
    <section className="crm-collections crm-royalty-tracking">
      <header className="crm-collections-heading">
        <div>
          <h2>{membership ? 'Membership fees' : 'Royalty tracking'}</h2>
          <p className="crm-muted">
            {membership
              ? 'GM/SM handles fees and invoices. Lead Manager coordinates agreements after payment.'
              : 'GM/SM records accounts-verified payments. Use lead follow-ups for member communication.'}
          </p>
        </div>
        {!membership && (
          <Button variant="outline" onClick={download}>
            <Download size={16} aria-hidden="true" />
            Download royalty sheet
          </Button>
        )}
      </header>
      {notice && <p role="status">{notice}</p>}
      {error && !dialog && <p role="alert">{error}</p>}
      <dl className="crm-collection-totals crm-royalty-cards">
        {[
          [membership ? 'Annual fee' : 'Total CIRIL royalty', record.expectedCents],
          ['Collected', paid],
          ['Pending', due],
          ...(!membership ? [['Member revenue', record.memberRevenueCents]] : []),
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{money(value)}</dd>
          </div>
        ))}
      </dl>
      <dl className="crm-fields">
        {!membership && (
          <>
            <div>
              <dt>LG share</dt>
              <dd>{money(record.lgShareCents)}</dd>
            </div>
            <div>
              <dt>LR share</dt>
              <dd>{money(record.lrShareCents)}</dd>
            </div>
            <div>
              <dt>LG royalty</dt>
              <dd>{money(split.lgRoyaltyCents)}</dd>
            </div>
            <div>
              <dt>LR royalty</dt>
              <dd>{money(split.lrRoyaltyCents)}</dd>
            </div>
            <div>
              <dt>Royalty rate</dt>
              <dd>{record.royaltyPercent}%</dd>
            </div>
          </>
        )}
        <div>
          <dt>Invoice ID</dt>
          <dd>{record.invoiceId || 'Not recorded'}</dd>
        </div>
        <div>
          <dt>Payment status</dt>
          <dd>{record.paymentStatus || (due === 0 ? 'Payment cleared' : 'Payments pending')}</dd>
        </div>
        <div>
          <dt>Due date</dt>
          <dd>
            {record.expectedDate || 'Not set'}
            {due > 0 && record.expectedDate && record.expectedDate < today() ? ' / Overdue' : ''}
          </dd>
        </div>
      </dl>
      {permissions.manage && (
        <div className="crm-followup-actions">
          <Button
            variant="outline"
            onClick={() => setDialog(membership ? 'expectation' : 'royaltyShares')}
          >
            <Pencil size={16} aria-hidden="true" />
            {membership ? 'Edit annual fee' : 'Edit royalty shares'}
          </Button>
          <Button variant="outline" onClick={() => setDialog('paymentStatus')}>
            Update invoice and status
          </Button>
          <Button disabled={due === null || due === 0} onClick={() => setDialog('accountsPayment')}>
            <Plus size={16} aria-hidden="true" />
            Record accounts-verified payment
          </Button>
        </div>
      )}
      {!!outstandingLegacy.length && (
        <p className="crm-muted">
          {outstandingLegacy.length} earlier payment updates remain in history. GM/SM verifies them
          against accounts before recording payment.
        </p>
      )}
      <h3>Payment history</h3>
      {!record.receipts.length && <p className="crm-muted">No payments recorded.</p>}
      {record.receipts.map(item => (
        <article className="crm-collection-entry" key={item.id}>
          <header>
            <strong>{money(item.amountCents)}</strong>
            <span>{item.status === 'Approved' ? 'Recorded payment' : 'Earlier update / Not verified'}</span>
          </header>
          <p>
            {item.date} / {item.reference || 'No reference'}
          </p>
          <p>{item.note}</p>
          {(item.evidence?.url || item.proof)?.startsWith('/api/auth/crm/') && (
            <a href={item.evidence?.url || item.proof} target="_blank" rel="noreferrer">
              View earlier document
            </a>
          )}
          {permissions.manage && item.status !== 'Approved' && (
            <Button
              variant="outline"
              disabled={due === null || due === 0}
              onClick={() => setDialog('accountsPayment:' + item.id)}
            >
              Verify with accounts
            </Button>
          )}
        </article>
      ))}
      <h3>Update history</h3>
      {[...record.audit].reverse().map((item, index) => (
        <p className="crm-entry-note" key={item.id || index}>
          {item.name} / {item.at} / {item.reason}
        </p>
      ))}
      {dialog && (
        <CollectionDialog
          title={
            dialog.startsWith('accountsPayment')
              ? 'Record accounts-verified payment'
              : dialog === 'expectation'
                ? 'Edit annual fee'
                : dialog === 'royaltyShares'
                  ? 'Edit royalty shares'
                  : 'Invoice and payment status'
          }
          onClose={() => {
            if (!busy) setDialog(null);
          }}
        >
          <form
            className="crm-collection-form"
            onSubmit={event => {
              if (dialog.startsWith('accountsPayment:')) {
                const form = event.currentTarget;
                form.elements.namedItem('id').value = dialog.split(':')[1];
              }
              save(event);
            }}
          >
            {dialog === 'expectation' ? (
              <>
                <label>
                  Annual membership fee (INR)
                  <input
                    name="amount"
                    type="number"
                    min={paid / 100}
                    max="999999999.99"
                    step=".01"
                    required
                    defaultValue={record.expectedCents == null ? '' : record.expectedCents / 100}
                  />
                </label>
                <label>
                  Payment due date
                  <input name="date" type="date" required defaultValue={record.expectedDate || ''} />
                </label>
                <label className="crm-form-wide">
                  Reason
                  <textarea name="reason" required minLength={3} maxLength={2000} />
                </label>
              </>
            ) : dialog === 'royaltyShares' ? (
              <>
                <label>
                  LG share (INR)
                  <input
                    name="lgShare"
                    type="number"
                    min="0"
                    max="999999999.99"
                    step=".01"
                    required
                    defaultValue={record.lgShareCents == null ? '' : record.lgShareCents / 100}
                  />
                </label>
                <label>
                  LR share (INR)
                  <input
                    name="lrShare"
                    type="number"
                    min="0"
                    max="999999999.99"
                    step=".01"
                    required
                    defaultValue={record.lrShareCents == null ? '' : record.lrShareCents / 100}
                  />
                </label>
                <label>
                  CIRIL royalty (%)
                  <input
                    name="percentage"
                    type="number"
                    min="7.5"
                    max="100"
                    step=".01"
                    required
                    defaultValue={record.royaltyPercent}
                  />
                </label>
                <label>
                  Payment due date
                  <input type="date" name="date" required defaultValue={record.expectedDate || ''} />
                </label>
                <label className="crm-form-wide">
                  Reason
                  <textarea name="reason" required minLength={3} maxLength={2000} />
                </label>
                <p className="crm-muted crm-form-wide">
                  Member revenue is LG share plus LR share. CIRIL royalty uses the agreed rate,
                  rounded to a whole rupee as in CRM.
                </p>
              </>
            ) : dialog === 'paymentStatus' ? (
              <>
                <label>
                  Invoice ID
                  <input name="invoiceId" maxLength={100} defaultValue={record.invoiceId || ''} />
                </label>
                <label>
                  Payment status
                  <select
                    name="paymentStatus"
                    defaultValue={record.paymentStatus || 'Payments pending'}
                  >
                    {statuses.map(value => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              <>
                <input type="hidden" name="id" />
                <label>
                  Amount verified (INR)
                  <input
                    name="amount"
                    type="number"
                    min=".01"
                    max={(due || 0) / 100}
                    step=".01"
                    required
                  />
                </label>
                <label>
                  Received date
                  <input name="date" type="date" max={today()} required />
                </label>
                <label className="crm-form-wide">
                  Accounts statement / payment reference
                  <input name="reference" required minLength={3} maxLength={2000} />
                </label>
              </>
            )}
            {!['royaltyShares', 'expectation'].includes(dialog) && (
              <label className="crm-form-wide">
                {dialog.startsWith('accountsPayment')
                  ? 'Accounts verification notes'
                  : 'Update notes'}
                <textarea name="note" required minLength={3} maxLength={2000} />
              </label>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="crm-dialog-actions crm-form-wide">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setDialog(null)}
              >
                Cancel
              </Button>
              <Button disabled={busy}>{busy ? 'Saving...' : 'Save changes'}</Button>
            </div>
          </form>
        </CollectionDialog>
      )}
    </section>
  );
}
