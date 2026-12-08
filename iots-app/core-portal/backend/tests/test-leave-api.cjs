const { test } = require('node:test');
const assert = require('node:assert/strict');
const repository = require('../src/tasks/repository');
const policy = require('../src/calendar/leave-policy');
test('Leave API persists request, escalation, Chairman decision and notifications; protects ownership and revisions', async () => {
  const records = new Map(), notices = [], profiles = new Map([[3, { employee_id: 3, joinedDate: '2024-12-08', assumed: false }]]);
  const employees = [{ id: 1, name: 'Chairman', oversight: true }, { id: 2, name: 'GM/SM', manager: true }, { id: 3, name: 'Employee' }, { id: 4, name: 'Other employee' }];
  const connection = { execute: async (sql, args = []) => {
    if (sql.startsWith('SELECT id FROM employees')) return [[{ id: args[0] }]];
    if (sql.startsWith('SELECT employee_id FROM employee_leave_requests')) return [[records.has(args[0]) ? { employee_id: records.get(args[0]).employeeId } : undefined].filter(Boolean)];
    if (sql.startsWith('SELECT payload FROM employee_leave_requests WHERE id=')) return [[{ payload: records.get(args[0]) }]];
    if (sql.startsWith('SELECT payload FROM employee_leave_requests')) return [[...records.values()].filter(row => !sql.includes('WHERE employee_id=') || row.employeeId === args[0]).map(payload => ({ payload: structuredClone(payload) }))];
    if (sql.startsWith('SELECT employee_id,DATE_FORMAT')) return [[...profiles.values()]];
    if (sql.startsWith('INSERT INTO employee_leave_requests')) { records.set(args[0], JSON.parse(args[3])); return [{}]; }
    if (sql.startsWith('INSERT INTO employee_notifications')) { notices.push(args); return [{}]; }
    throw new Error(`Unhandled SQL: ${sql}`);
  } };
  const original = repository.context;
  repository.context = async (_pool, session, callback) => callback(connection, employees.find(employee => employee.id === session.employee_id), employees);
  const routes = {};
  require('../src/calendar/leaves')({ get: (path, handler) => { routes.GET = handler; }, post: (path, handler) => { routes.POST = handler; } }, { pool: {} });
  async function call(method, employeeId, body, query = {}) {
    let result;
    await routes[method]({ session: { employee_id: employeeId }, body, query }, { set: () => {}, json: value => { result = value; } });
    return result;
  }
  try {
    const today = policy.today();
    const working = policy.workingDates(today, new Date(Date.parse(today) + 7 * 86400000).toISOString().slice(0, 10))[0];
    const { request } = await call('POST', 3, { action: 'request', type: 'Casual', from: working, to: working, reason: 'Personal appointment' });
    assert.equal(request.status, 'Pending GM/SM');
    assert.equal(notices.at(-1)[0], 2);
    assert.equal((await call('GET', 4)).requests.length, 0);
    await assert.rejects(call('POST', 3, { action: 'approve', id: request.id, revision: 1 }), /own leave/);
    await assert.rejects(call('POST', 2, { action: 'approve', id: request.id, revision: 0 }), /changed/);
    const forwarded = await call('POST', 2, { action: 'escalate', id: request.id, revision: 1, note: 'Chairman review requested' });
    assert.equal(forwarded.request.status, 'Pending Chairman');
    assert(notices.some(notice => notice[0] === 1));
    await assert.rejects(call('POST', 2, { action: 'approve', id: request.id, revision: 2 }), /not awaiting/);
    const approved = await call('POST', 1, { action: 'approve', id: request.id, revision: 2, note: 'Approved' });
    assert.equal(approved.request.status, 'Approved');
    assert.equal(approved.request.events.length, 3);
    const mine = await call('GET', 3);
    assert.equal(mine.employees.length, 1);
    assert.equal(mine.employees[0].balances[0].used, 1);
    assert.equal(mine.employees[0].balances[0].pending, 0);
    await assert.rejects(call('POST', 3, { action: 'request', type: 'Sick', from: working, to: working, reason: 'Overlap attempt' }), /overlap/);
    const nextDay = policy.workingDates(working, new Date(Date.parse(working) + 7 * 86400000).toISOString().slice(0, 10))[1];
    const direct = await call('POST', 3, { action: 'request', type: 'Paid', from: nextDay, to: nextDay, reason: 'Direct manager decision' });
    const directDecision = await call('POST', 2, { action: 'approve', id: direct.request.id, revision: 1, note: 'Approved directly' });
    assert.equal(directDecision.request.status, 'Approved');
    await assert.rejects(call('POST', 2, { action: 'approve', id: direct.request.id, revision: 1 }), /changed/);
    await assert.rejects(call('POST', 2, { action: 'approve', id: direct.request.id, revision: 2 }), /not awaiting/);
    const afterDuplicate = await call('GET', 3);
    assert.equal(afterDuplicate.employees[0].balances.find(item => item.type === 'Paid').used, 1);
  } finally { repository.context = original; }
});
