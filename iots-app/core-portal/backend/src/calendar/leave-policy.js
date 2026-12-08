const requireThat = (condition, message, status = 400) => require('../tasks/policy').requireThat(condition, message, status);
const allowances = { Casual: 12, Sick: 12, Paid: 15 };
const active = request => ['Pending GM/SM', 'Pending Chairman', 'Approved'].includes(request.status);
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
function date(value) {
  requireThat(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value, 'Choose a valid date.');
  return value;
}
function eligibleFrom(joined) {
  if (!joined) return null;
  date(joined);
  const start = new Date(`${joined}T12:00:00Z`);
  const result = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 6, 1, 12));
  const last = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(start.getUTCDate(), last));
  return result.toISOString().slice(0, 10);
}
function workingDates(from, to) {
  date(from); date(to);
  requireThat(from <= to && Date.parse(to) - Date.parse(from) <= 366 * 86400000, 'Choose a leave range of up to one year.');
  const dates = [];
  for (const day = new Date(`${from}T12:00:00Z`); day.toISOString().slice(0, 10) <= to; day.setUTCDate(day.getUTCDate() + 1)) {
    if (day.getUTCDay() !== 0) dates.push(day.toISOString().slice(0, 10));
  }
  return dates;
}
function balances(requests, year, joined, asOf = today()) {
  const eligible = eligibleFrom(joined);
  const available = eligible && eligible <= `${year}-12-31` && eligible <= asOf;
  return Object.entries(allowances).map(([type, annual]) => {
    const count = status => requests.filter(item => item.type === type && status(item.status))
      .reduce((sum, item) => sum + item.dates.filter(day => day.startsWith(`${year}-`)).length, 0);
    const used = count(status => status === 'Approved');
    const pending = count(status => status.startsWith('Pending'));
    return { type, annual, entitlement: available ? annual : 0, used, pending, remaining: (available ? annual : 0) - used - pending };
  });
}
function validateRequest(body, profile, requests, asOf = today()) {
  requireThat(Object.hasOwn(allowances, body.type), 'Choose Casual, Sick or Paid leave.');
  const eligible = eligibleFrom(profile.joinedDate);
  requireThat(eligible, 'Ask GM/SM to record your joining date before requesting leave.');
  requireThat(asOf >= eligible, `Leave is available after probation ends on ${eligible}.`);
  const dates = workingDates(body.from, body.to);
  requireThat(body.from >= asOf, 'Request leave for today or a future date.');
  requireThat(dates.length && dates[0] >= eligible, 'Choose eligible working days after probation.');
  requireThat(typeof body.reason === 'string' && body.reason.trim().length >= 3 && body.reason.length <= 1500, 'Enter a reason between 3 and 1500 characters.');
  const occupied = new Set(requests.filter(active).flatMap(item => item.dates));
  requireThat(!dates.some(day => occupied.has(day)), 'These dates overlap an existing pending or approved leave.');
  for (const year of new Set(dates.map(day => day.slice(0, 4)))) {
    const balance = balances(requests, year, profile.joinedDate, asOf).find(item => item.type === body.type);
    requireThat(dates.filter(day => day.startsWith(year)).length <= balance.remaining, `Not enough ${body.type.toLowerCase()} leave remaining for ${year}.`);
  }
  return { type: body.type, from: body.from, to: body.to, dates, reason: body.reason.trim() };
}
function transition(request, action, actor, note, asOf = today()) {
  const owner = String(request.employeeId) === String(actor.id);
  if (action === 'cancel') {
    requireThat(owner && request.status.startsWith('Pending'), 'Only your pending requests can be cancelled.', 403);
    return 'Cancelled';
  }
  requireThat(!owner, 'You cannot review your own leave request.', 403);
  const canReview = request.status === 'Pending GM/SM' ? actor.manager : request.status === 'Pending Chairman' && actor.oversight;
  requireThat(canReview, 'This request is not awaiting your review.', 403);
  requireThat(['approve', 'reject', 'escalate'].includes(action), 'Choose a valid leave decision.');
  requireThat(action !== 'escalate' || (actor.manager && request.status === 'Pending GM/SM'), 'Only GM/SM can request Chairman approval.', 403);
  requireThat(action === 'approve' || (typeof note === 'string' && note.trim().length >= 3), 'Record the reason for this decision.');
  requireThat(typeof note !== 'string' || note.length <= 1500, 'Keep the decision note under 1500 characters.');
  requireThat(action !== 'approve' || request.to >= asOf, 'This request has ended. Reject it and record the reason.');
  return { approve: 'Approved', reject: 'Rejected', escalate: 'Pending Chairman' }[action];
}
module.exports = { allowances, active, today, date, eligibleFrom, workingDates, balances, validateRequest, transition };
