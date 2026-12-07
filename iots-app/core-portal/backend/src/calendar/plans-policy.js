const { requireThat, text, optionalText } = require('../tasks/policy');
const categories = ['Task plan', 'Meeting', 'Follow-up', 'Other'];
function timestamp(value) {
  requireThat(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value), 'Choose a valid date and time with a timezone.');
  const date = value.slice(0, 10), day = Date.parse(`${date}T00:00:00Z`);
  requireThat(Number.isFinite(day) && new Date(day).toISOString().slice(0, 10) === date && Number.isFinite(Date.parse(value)), 'Choose a valid calendar date.');
  return Date.parse(value);
}
function range(from, to) {
  const start = timestamp(from), end = timestamp(to);
  requireThat(Number.isFinite(start) && Number.isFinite(end) && end > start && end - start <= 42 * 86400000,
    'Choose a calendar range of up to 42 days.');
  return [new Date(start), new Date(end)];
}
function validate(body) {
  requireThat(body && typeof body === 'object', 'Enter plan details.');
  requireThat(body.period === undefined || ['day', 'week'].includes(body.period), 'Choose daily or weekly planning.');
  if (body.period === 'week') {
    const first = timestamp(`${body.weekFrom}T00:00:00Z`);
    requireThat(new Date(first).getUTCDay() === 1 && first >= Date.UTC(2020, 0) && first + 7 * 86400000 < Date.UTC(2100, 0), 'Choose a valid Monday to start the week.');
    requireThat(Array.isArray(body.items) && body.items.length > 0 && body.items.length <= 20, 'Enter between 1 and 20 weekly plans.');
    const weekTo = new Date(first + 6 * 86400000).toISOString().slice(0, 10);
    return { period: 'week', title: 'Weekly plans', category: 'Task plan', weekFrom: body.weekFrom, weekTo,
      startsAt: new Date(first - 330 * 60000).toISOString(),
      endsAt: new Date(first + 7 * 86400000 - 330 * 60000).toISOString(),
      items: body.items.map(item => text(item, 'a weekly plan', 180)), description: optionalText(body.description, 2000), location: '', taskId: null };
  }
  const startsAt = timestamp(body.startsAt), endsAt = timestamp(body.endsAt);
  requireThat(Number.isFinite(startsAt) && Number.isFinite(endsAt) && endsAt > startsAt && endsAt - startsAt <= 7 * 86400000,
    'Choose an end time after the start, within seven days.');
  requireThat(startsAt >= Date.UTC(2020, 0) && endsAt < Date.UTC(2100, 0), 'Choose a date between 2020 and 2099.');
  requireThat(categories.includes(body.category), 'Choose a plan category.');
  requireThat(!body.taskId || typeof body.taskId === 'string' && body.taskId.length <= 64, 'Choose an assigned task.');
  return { period: 'day', title: text(body.title, 'a plan title', 180), startsAt: new Date(startsAt).toISOString(),
    endsAt: new Date(endsAt).toISOString(), location: optionalText(body.location, 300),
    description: optionalText(body.description, 2000), category: body.category, taskId: body.taskId || null };
}
function authorize(actor, employeeId, writing = false) {
  requireThat(writing ? String(actor.id) === String(employeeId) && actor.execute :
    String(actor.id) === String(employeeId) || actor.manager, 'You cannot access this employee calendar.', 403);
}
module.exports = { categories, range, validate, authorize };
