export const categories = ['Task plan', 'Meeting', 'Follow-up', 'Other'];
export const localTime = value => new Date(new Date(value).getTime() + 330 * 60000).toISOString().slice(0, 16);
export const instant = value => new Date(`${value}:00+05:30`).toISOString();
export const shiftDate = (date, days) => new Date(Date.parse(`${date}T12:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
export const dateTitle = date => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const timeTitle = value => new Date(value).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
export function viewRange(date, view, month) {
  if (view === 'Day') return [date, shiftDate(date, 1)];
  if (view === 'Week') {
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    const first = shiftDate(date, -((weekday + 6) % 7));
    return [first, shiftDate(first, 7)];
  }
  const first = `${month}-01`;
  const next = new Date(`${first}T12:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return [first, next.toISOString().slice(0, 10)];
}
export function plansOn(plans, date) {
  const start = Date.parse(`${date}T00:00:00+05:30`), end = start + 86400000;
  return plans.filter(plan => Date.parse(plan.startsAt) < end && Date.parse(plan.endsAt) > start);
}
export function movePlan(plan, date) {
  const startsAt = instant(`${date}T${localTime(plan.startsAt).slice(11)}`);
  return { ...plan, startsAt, endsAt: new Date(Date.parse(startsAt) + Date.parse(plan.endsAt) - Date.parse(plan.startsAt)).toISOString() };
}
