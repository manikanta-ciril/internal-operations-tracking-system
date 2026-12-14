import { test } from 'node:test';
import assert from 'node:assert/strict';
import { marketReportSummary } from '../src/features/operations/market-report-summary.js';

test('Market report cards retain requested order and count requests, receipts and actual overdue follow-ups', () => {
  const request = { type: 'request', stage: 'Requested', closed: false, values: { requestDate: '2026-11-30' } };
  const records = [
    request,
    { ...request, followup: { dueDate: '2026-12-07' } },
    { ...request, stage: 'Received', values: { ...request.values, receivedDate: '2026-12-08' } },
    { ...request, stage: 'Closed', closed: true, values: { receivedDate: '2026-12-08' }, followup: { dueDate: '2026-12-01' } },
    { ...request, followup: { dueDate: '2026-12-08' } },
    { type: 'project', values: {}, followup: { dueDate: '2026-11-01' } },
  ];
  assert.deepEqual(marketReportSummary(records, '2026-12-08'), [
    ['Requested', 4],
    ['Awaiting Report', 3],
    ['Received', 2],
    ['Overdue follow-ups', 1],
  ]);
  assert.deepEqual(marketReportSummary([], '2026-12-08').map(([, count]) => count), [0, 0, 0, 0]);
});

test('Newly created annual inputs and unfollowed records defaulting to creation day are not overdue on day + 1', () => {
  const records = [
    {
      type: 'annualInput',
      stage: 'To request',
      closed: false,
      createdAt: '2026-12-07T10:00:00Z',
      dueDate: '2026-12-07',
      values: {},
    },
    {
      type: 'annualInput',
      stage: 'Requested',
      closed: false,
      createdAt: '2026-12-07T10:00:00Z',
      dueDate: '2026-12-07',
      values: { requestDate: '2026-12-07' },
    },
    {
      type: 'annualInput',
      stage: 'Requested',
      closed: false,
      createdAt: '2026-12-01T10:00:00Z',
      dueDate: '2026-12-07',
      values: { requestDate: '2026-12-01' },
    },
  ];
  assert.deepEqual(marketReportSummary(records, '2026-12-08'), [
    ['Requested', 2],
    ['Awaiting Report', 2],
    ['Received', 0],
    ['Overdue follow-ups', 1],
  ]);
});
