const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
test('local SQL plans persist, restrict viewers and reject stale writes', { skip: process.env.IOTS_RUN_LOCAL_DB_TESTS !== '1' }, async () => {
 const pool = require('../src/database/connection');
 assert.equal(process.env.DB_NAME, 'iots_auth_temp');
 assert.equal(Number(process.env.DB_PORT), 3307);
 assert(['127.0.0.1', 'localhost'].includes(process.env.DB_HOST));
 const repository = require('../src/tasks/repository'), original = repository.context;
 const id = randomUUID(), people = [];
 let actor;
 const routes = {};
 require('../src/calendar/plans')({ get: (url, fn) => routes.get = fn, post: (url, fn) => routes.post = fn }, { pool });
 repository.context = async (unused, session, callback) => {
   const connection = await pool.getConnection();
   try { await connection.beginTransaction(); const result = await callback(connection, actor, people); await connection.commit(); return result; }
   catch (error) { await connection.rollback(); throw error; }
   finally { connection.release(); }
 };
 async function call(method, values) {
   let result;
   await routes[method]({ session: {}, [method === 'get' ? 'query' : 'body']: values }, { set() { return this; }, json(value) { result = value; } });
   return result;
 }
 const range = { from: '2026-12-01T00:00:00+05:30', to: '2027-01-01T00:00:00+05:30' };
 try {
   for (const name of ['Employee', 'Manager', 'Peer']) {
     const [row] = await pool.execute('INSERT INTO employees(username,name,password_hash) VALUES (?,?,?)', ['plan-test-' + randomUUID(), 'Disposable ' + name, 'disabled-test-password']);
     people.push({ id: row.insertId, execute: true, manager: name === 'Manager' });
   }
   actor = people[0];
   const body = { id, action: 'save', revision: 0, title: 'SQL calendar test', category: 'Meeting', startsAt: '2026-12-05T09:00:00+05:30', endsAt: '2026-12-05T10:00:00+05:30' };
   const created = await call('post', body);
   assert.equal(created.plan.revision, 1);
   assert.equal((await call('get', range)).plans.length, 1);
   actor = people[1];
   const viewed = await call('get', { ...range, employeeId: people[0].id });
   assert.equal(viewed.plans[0].title, body.title); assert.equal(viewed.canEdit, false);
   await assert.rejects(call('post', { ...body, revision: 1 }), { status: 403 });
   actor = people[2];
   await assert.rejects(call('get', { ...range, employeeId: people[0].id }), { status: 403 });
   actor = people[0];
   await assert.rejects(call('post', body), { status: 409 });
   const changed = await call('post', { ...body, title: 'Moved plan', startsAt: '2026-12-07T09:00:00+05:30', endsAt: '2026-12-07T10:00:00+05:30', revision: 1 });
   assert.equal(changed.plan.revision, 2);
   await call('post', { id, revision: 2, action: 'delete' });
   assert.equal((await call('get', range)).plans.length, 0);
   const weekly = { id, action: 'save', revision: 0, period: 'week', weekFrom: '2026-11-30', items: ['Contact members', 'Prepare weekly report'] };
   const savedWeek = await call('post', weekly);
   assert.equal(savedWeek.plan.weekTo, '2026-12-06');
   assert.equal((await call('get', range)).plans[0].items.length, 2);
   await assert.rejects(call('post', { ...weekly, id: randomUUID() }), { status: 409 });
   actor = people[1];
   const managerWeek = await call('get', { ...range, employeeId: people[0].id });
   assert.deepEqual(managerWeek.plans[0].items, weekly.items);
   assert.equal(managerWeek.canEdit, false);
   await assert.rejects(call('post', { ...weekly, revision: 1 }), { status: 403 });
   actor = people[0];
   const updatedWeek = await call('post', { ...weekly, revision: 1, items: ['Updated weekly priority'] });
   assert.equal(updatedWeek.plan.revision, 2);
   await assert.rejects(call('post', { ...weekly, revision: 1 }), { status: 409 });
   await call('post', { id, action: 'delete', revision: 2 });
   assert.equal((await call('get', range)).plans.length, 0);
 } finally {
   repository.context = original;
   await pool.execute('DELETE FROM employee_plans WHERE id=?', [id]);
   for (const person of people) await pool.execute('DELETE FROM employees WHERE id=?', [person.id]);
   await pool.end();
 }
});
