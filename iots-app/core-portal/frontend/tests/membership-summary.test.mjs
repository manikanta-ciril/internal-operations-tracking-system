import assert from 'node:assert/strict';
import {membershipSummary} from '../src/features/crm/membership-summary.js';
const office={record:{expectedCents:8500000,expectedDate:'2026-11-20',receipts:[{status:'Approved',amountCents:6000000},{status:'Manager review',amountCents:2500000}]}};
let value=membershipSummary(office,'2026-11-30');assert.equal(value.due,2500000);assert.equal(value.pending,2500000);assert.equal(value.status,'Partly paid');assert(value.overdue);assert.equal(value.next.owner,'GM/SM');
assert.equal(membershipSummary({},'2026-11-30').status,'Fee not set');
assert.equal(membershipSummary({record:{expectedCents:0,receipts:[]}},'2026-11-30').status,'Paid');
console.log('PASS: membership summary partial payment, pending balance, overdue, unset versus zero');
