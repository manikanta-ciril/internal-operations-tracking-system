const { test } = require('node:test');
const assert = require('node:assert/strict');
const policy = require('../src/calendar/plans-policy');
test('calendar visibility is self or GM/SM, with owner-only changes', () => {
  policy.authorize({ id: 1, execute: true }, 1, true);
  policy.authorize({ id: 2, manager: true }, 1);
  assert.throws(() => policy.authorize({ id: 2, manager: true }, 1, true), { status: 403 });
  assert.throws(() => policy.authorize({ id: 2, execute: true }, 1), { status: 403 });
  assert.throws(() => policy.authorize({ id: 2, oversight: true }, 1), { status: 403 });
});
test('calendar validates time ranges, categories and text', () => {
  const plan = { title: ' Client follow-up ', startsAt: '2026-12-05T09:00:00+05:30', endsAt: '2026-12-05T10:00:00+05:30', category: 'Follow-up' };
  assert.equal(policy.validate(plan).startsAt, '2026-12-05T03:30:00.000Z');
  assert.equal(policy.validate(plan).title, 'Client follow-up');
  for (const changed of [{ endsAt: plan.startsAt }, { startsAt: 'bad' }, { title: ' ' }, { category: 'Unknown' }, { taskId: {} }])
    assert.throws(() => policy.validate({ ...plan, ...changed }), { status: 422 });
  assert.throws(() => policy.range('2026-01-01T00:00:00Z', '2027-01-01T00:00:00Z'), { status: 422 });
  assert.throws(() => policy.validate({ ...plan, startsAt: '2026-02-30T09:00:00+05:30' }), { status: 422 });
  assert.equal(policy.range('2026-12-01T00:00:00Z', '2027-01-01T00:00:00Z').length, 2);
});
test('routes deny other employees and stale changes before writing', async () => {
  const repository = require('../src/tasks/repository');
  const original = repository.context;
  let actor = { id: 1, execute: true }, writes = 0;
  const previous = { id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', employeeId: 2, revision: 3 };
  const connection = { execute: async sql => {
    if (sql.startsWith('SELECT payload')) return [[{ payload: previous }]];
    writes++; return [{ affectedRows: 1 }];
  }};
  repository.context = async (pool, session, callback) => callback(connection, actor, [{ id: 1 }, { id: 2 }]);
  try {
    const routes = {};
    require('../src/calendar/plans')({ get: (url, handler) => routes.get = handler, post: (url, handler) => routes.post = handler }, { pool: {} });
    const res = { json() {}, set() { return this; } };
    await assert.rejects(routes.get({ session: {}, query: { employeeId: 2 } }, res), { status: 403 });
    await assert.rejects(routes.post({ session: {}, body: { ...previous, action: 'delete' } }, res), { status: 403 });
    actor = { id: 2, execute: true };
    await assert.rejects(routes.post({ session: {}, body: { ...previous, revision: 2, action: 'delete' } }, res), { status: 409 });
    assert.equal(writes, 0);
    await routes.post({ session: {}, body: { ...previous, action: 'delete' } }, res);
    assert.equal(writes, 1);
  } finally { repository.context = original; }
});
test('weekly plans are one Monday-Sunday set without per-day times', () => {
  const value = policy.validate({ period: 'week', weekFrom: '2026-12-28', items: [' Call members ', 'Prepare report'] });
  assert.equal(value.weekTo, '2027-01-03');
  assert.equal(value.startsAt, '2026-12-27T18:30:00.000Z');
  assert.equal(value.endsAt, '2027-01-03T18:30:00.000Z');
  assert.deepEqual(value.items, ['Call members', 'Prepare report']);
  for (const changed of [{ weekFrom: '2026-12-29' }, { weekFrom: '2026-02-30' }, { items: [] }, { items: [' '] }, { items: Array(21).fill('Plan') }, { items: [123] }])
    assert.throws(() => policy.validate({ period: 'week', weekFrom: '2026-12-28', items: ['Call'], ...changed }), { status: 422 });
});
