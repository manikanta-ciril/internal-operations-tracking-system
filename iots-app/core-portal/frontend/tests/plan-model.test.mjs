import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localTime, instant, viewRange, plansOn, movePlan } from '../src/features/employee-plans/plan-model.js';
test('IST round trips and month/year/week boundaries', () => {
  assert.equal(instant('2026-12-05T09:00'), '2026-12-05T03:30:00.000Z');
  assert.equal(localTime('2026-12-05T03:30:00Z'), '2026-12-05T09:00');
  assert.deepEqual(viewRange('2026-12-31', 'Month', '2026-12'), ['2026-12-01', '2027-01-01']);
  assert.deepEqual(viewRange('2026-12-06', 'Week', '2026-12'), ['2026-11-30', '2026-12-07']);
});
test('overnight plans, exclusive end and move retain duration', () => {
  const plan = { startsAt: instant('2026-12-05T23:30'), endsAt: instant('2026-12-06T00:00') };
  assert.equal(plansOn([plan], '2026-12-05').length, 1);
  assert.equal(plansOn([plan], '2026-12-06').length, 0);
  const moved = movePlan(plan, '2026-12-10');
  assert.equal(localTime(moved.startsAt), '2026-12-10T23:30');
  assert.equal(localTime(moved.endsAt), '2026-12-11T00:00');
});
