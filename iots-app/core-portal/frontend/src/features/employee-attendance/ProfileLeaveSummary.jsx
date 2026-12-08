import { useLeaves } from './LeaveManagement';
import { dateKey, dateLabel } from './model';

export function LeaveProfileStatus({ leaves }) {
  const { own, snapshot, error } = leaves;
  if (!snapshot) return <div className="profile-leave-summary"><p role={error ? 'alert' : 'status'}>{error || 'Loading joining date and leave balance…'}</p>{error && <button className="text-link" onClick={leaves.refresh}>Retry</button>}</div>;
  const approved = own?.balances.reduce((sum, balance) => sum + balance.used, 0) || 0;
  const pending = own?.balances.reduce((sum, balance) => sum + balance.pending, 0) || 0;
  const entitlement = own?.balances.reduce((sum, balance) => sum + balance.entitlement, 0) || 0;
  const remaining = Math.max(0, entitlement - approved);
  return <section className="profile-leave-summary" aria-label="Joining date and annual leave">
    <div><span className="profile-since">{own?.joinedDate ? `Since ${dateLabel(own.joinedDate)}` : 'Joining date not recorded'}</span>{own?.assumed && <small>Assumed joining date</small>}</div>
    <div className="profile-leave-total"><div className="leave-balance-heading"><span>{snapshot.year} leave remaining</span><strong>{remaining} / 39 days</strong></div>
      <div className="leave-meter" role="progressbar" aria-label="Total leave remaining after approved leave" aria-valuemin={0} aria-valuemax={39} aria-valuenow={remaining}><span style={{ transform: `scaleX(${remaining / 39})` }} /></div>
      <small>{approved} approved. {pending} pending, not deducted here.{entitlement === 0 ? ' Leave unavailable until eligibility is confirmed.' : ''}</small>
    </div>
  </section>;
}
export default function ProfileLeaveSummary() {
  const leaves = useLeaves(dateKey());
  return <LeaveProfileStatus leaves={leaves} />;
}
