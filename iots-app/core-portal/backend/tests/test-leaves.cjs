const { test } = require('node:test');
const assert = require('node:assert/strict');
const policy = require('../src/calendar/leave-policy');
const profile = { joinedDate: '2024-12-08' };
const body = { type: 'Casual', from: '2026-12-12', to: '2026-12-14', reason: 'Personal work' };
test('Six calendar months handles joining dates, month-end and leap years', () => {
  assert.equal(policy.eligibleFrom('2025-04-07'), '2025-10-07');
  assert.equal(policy.eligibleFrom('2025-12-02'), '2026-06-02');
  assert.equal(policy.eligibleFrom('2026-10-22'), '2027-04-22');
  assert.equal(policy.eligibleFrom('2026-09-01'), '2027-03-01');
  assert.equal(policy.eligibleFrom('2022-04-11'), '2022-10-11');
  assert.equal(policy.eligibleFrom('2025-03-10'), '2025-09-10');
  assert.equal(policy.eligibleFrom('2025-08-25'), '2026-02-25');
  assert.equal(policy.eligibleFrom('2023-08-31'), '2024-02-29');
  assert.equal(policy.eligibleFrom('2024-08-31'), '2025-02-28');
});
test('Full quota after probation, zero during probation; Sundays do not count', () => {
  assert.deepEqual(policy.workingDates(body.from, body.to), ['2026-12-12', '2026-12-14']);
  assert.deepEqual(policy.balances([], '2026', profile.joinedDate, '2026-12-08').map(item => item.remaining), [12, 12, 15]);
  assert.equal(policy.balances([], '2026', '2026-09-01', '2026-12-08')[0].remaining, 0);
  assert.equal(policy.balances([], '2027', '2026-09-01', '2026-12-08')[0].remaining, 0);
  assert.throws(() => policy.validateRequest(body, { joinedDate: '2026-09-01' }, [], '2026-12-08'), /probation/);
  assert.doesNotThrow(() => policy.validateRequest({ ...body, from: '2027-03-01', to: '2027-03-01' }, { joinedDate: '2026-09-01' }, [], '2027-03-01'));
});
test('Pending reserves, approved deducts, cancellation releases; overlap and overspend blocked', () => {
  const fields = policy.validateRequest(body, profile, [], '2026-12-08');
  const request = { ...fields, status: 'Pending GM/SM' };
  assert.equal(policy.balances([request], '2026', profile.joinedDate, '2026-12-08')[0].pending, 2);
  assert.equal(policy.balances([{ ...request, status: 'Approved' }], '2026', profile.joinedDate, '2026-12-08')[0].used, 2);
  assert.equal(policy.balances([{ ...request, status: 'Cancelled' }], '2026', profile.joinedDate, '2026-12-08')[0].remaining, 12);
  assert.throws(() => policy.validateRequest(body, profile, [request], '2026-12-08'), /overlap/);
  assert.throws(() => policy.validateRequest({ ...body, to: '2026-12-31' }, profile, [], '2026-12-08'), /Not enough/);
});
test('Jan–Dec quotas split cross-year ranges and reject invalid/past dates', () => {
  const fields = policy.validateRequest({ ...body, from: '2026-12-31', to: '2027-01-02' }, profile, [], '2026-12-08');
  const request = { ...fields, status: 'Approved' };
  assert.equal(policy.balances([request], '2026', profile.joinedDate, '2026-12-08')[0].used, 1);
  assert.equal(policy.balances([request], '2027', profile.joinedDate, '2026-12-08')[0].used, 2);
  assert.throws(() => policy.date('2026-02-30'), /valid date/);
  assert.throws(() => policy.validateRequest({ ...body, from: '2026-12-07' }, profile, [], '2026-12-08'), /today/);
});
test('GM/SM can approve or escalate; only Chairman reviews escalated requests; no self approval', () => {
  const request = { ...body, employeeId: 3, status: 'Pending GM/SM' };
  const manager = { id: 2, manager: true }, chairman = { id: 1, oversight: true };
  assert.equal(policy.transition(request, 'approve', manager, '', '2026-12-08'), 'Approved');
  assert.equal(policy.transition(request, 'escalate', manager, 'Please review', '2026-12-08'), 'Pending Chairman');
  const escalated = { ...request, status: 'Pending Chairman' };
  assert.throws(() => policy.transition(escalated, 'approve', manager, '', '2026-12-08'), /not awaiting/);
  assert.equal(policy.transition(escalated, 'approve', chairman, '', '2026-12-08'), 'Approved');
  assert.throws(() => policy.transition(request, 'approve', { id: 3, manager: true }, '', '2026-12-08'), /own leave/);
  assert.throws(() => policy.transition(request, 'reject', manager, '', '2026-12-08'), /reason/);
  assert.equal(policy.transition(request, 'cancel', { id: 3 }, '', '2026-12-08'), 'Cancelled');
});
