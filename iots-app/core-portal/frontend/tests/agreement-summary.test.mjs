import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agreementSummary, isAgreementOverdue } from '../src/features/crm/agreement-summary.js';
test('Four agreement groups cover corrections, ready drafts, review and partial signatures without duplicate cards', () => {
  const records = ['Preparation', 'Returned for correction', 'Ready to send', 'Internal review', 'Legal review', 'Chairman decision', 'Signed copy under review', 'On hold', 'Awaiting signature', 'Partially signed', 'Fully signed', 'Archived', 'Rejected'].map(status => ({ status }));
  assert.deepEqual(agreementSummary(records), [['In preparation', 3], ['Awaiting review', 5], ['Awaiting signatures', 2], ['Fully signed', 1]]);
  assert.equal(isAgreementOverdue({ status: 'Preparation', dueDate: '2026-12-07' }, '2026-12-08'), true);
  for (const record of [{ status: 'Fully signed', dueDate: '2026-12-01' }, { status: 'Rejected', dueDate: '2026-12-01' }, { status: 'Preparation', dueDate: null }, { status: 'Preparation', dueDate: '2026-12-08' }]) assert.equal(isAgreementOverdue(record, '2026-12-08'), false);
});
