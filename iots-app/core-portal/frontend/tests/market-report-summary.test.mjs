import { test } from 'node:test';
import assert from 'node:assert/strict';
import { marketReportSummary } from '../src/features/operations/market-report-summary.js';
test('Market report cards retain requested order and count requests, receipts and actual overdue follow-ups', () => {
  const request = { type: 'request', stage: 'Requested', closed: false, values: { requestDate: '2026-11-30' } };
  const records = [request, { ...request, followup: { dueDate: '2026-12-07' } },
    { ...request, stage: 'Received', values: { ...request.values, receivedDate: '2026-12-08' } },
    { ...request, stage: 'Closed', closed: true, values: { receivedDate: '2026-12-08' }, followup: { dueDate: '2026-12-01' } },
    { ...request, followup: { dueDate: '2026-12-08' } },
    { type: 'project', values: {}, followup: { dueDate: '2026-11-01' } }];
  assert.deepEqual(marketReportSummary(records, '2026-12-08'), [['Requested', 4], ['Awaiting Report', 3], ['Received', 2], ['Overdue follow-ups', 1]]);
  assert.deepEqual(marketReportSummary([], '2026-12-08').map(([, count]) => count), [0, 0, 0, 0]);
});
