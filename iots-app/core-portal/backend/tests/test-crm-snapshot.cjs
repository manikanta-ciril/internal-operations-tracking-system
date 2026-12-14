process.env.CRM_API_BASE_URL = "https://crm.example/api/integration/v1";
process.env.CRM_API_TOKEN = "fixture-token";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readWithinSnapshot } = require("../src/crm/snapshot");

const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

function shiftDay(offset) {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

function makePool(rows) {
  const calls = [];
  const pool = {
    async execute(sql, args = []) {
      calls.push({ method: "execute", sql, args });
      if (sql.includes("FROM crm_sync_state")) {
        return [[{ generation: "gen-1", status: "ready", last_success: "2026-12-14T00:00:00Z", loaded: rows.length, total: rows.length, message: null }]];
      }
      if (sql.includes("COUNT(*) AS total")) {
        return [[{ total: rows.length }]];
      }
      return [rows];
    },
    async query(sql, args = []) {
      calls.push({ method: "query", sql, args });
      return [rows];
    },
  };
  return { pool, calls };
}

function sampleRows() {
  return [
    {
      id: "5953",
      payload: JSON.stringify({
        id: "5953",
        status: "Concluded",
        created_at: "2026-10-05T10:00:00Z",
        client_details: [{ companyname: "ES Logistics Pvt Ltd" }],
        organisation: { companyName: "Mumbai Partner Office" },
        created_by: { organisation_name: "Bengaluru Giver Office" },
        brokerage: [{ cirilRoyalty: "30000" }],
      }),
      collection_payload: JSON.stringify({
        invoiceId: "INV-2026-091",
        paymentStatus: "Awaiting royalty from LR",
        expectedCents: 3000000,
        expectedDate: shiftDay(-3),
        receipts: [{ id: "r1", status: "Approved", amountCents: 1000000 }],
        audit: [{ action: "expectation" }],
      }),
      followup_payload: JSON.stringify({
        history: [{ action: "contact", contactDate: "2026-12-01" }],
        open: { "3": { id: "f1", ownerId: 3, ownerName: "Manasa", dueDate: shiftDay(5), nextAction: "Chase LR share" } },
      }),
    },
    {
      id: "5954",
      payload: JSON.stringify({
        id: "5954",
        status: "Open",
        created_at: "2026-10-08T10:00:00Z",
        client_details: [{ firstname: "Asha", lastname: "Rao" }],
        organisation: { companyName: "Hyderabad Commercial" },
        giver_organisation: { companyName: "Chennai Associates" },
      }),
      collection_payload: JSON.stringify({
        invoiceId: "INV-2026-099",
        paymentStatus: "Payment cleared",
        expectedCents: 1500000,
        expectedDate: shiftDay(-10),
        receipts: [{ id: "r2", status: "Approved", amountCents: 1500000 }],
        audit: [{ action: "expectation" }],
      }),
      followup_payload: null,
    },
    {
      id: "5955",
      payload: JSON.stringify({
        id: "5955",
        status: "In progress",
        created_at: "2026-10-10T10:00:00Z",
        client_details: [{ companyname: "Apex Warehousing" }],
        organisation: { companyName: "Pune Logistics Desk" },
      }),
      collection_payload: null,
      followup_payload: JSON.stringify({
        history: [{ action: "contact", contactDate: "2026-11-20" }],
        open: { "3": { id: "f2", ownerId: 3, ownerName: "Manasa", dueDate: shiftDay(-1), nextAction: "Follow up on agreement" } },
      }),
    },
  ];
}

test("snapshot search filters by Lead ID, Invoice ID, Client Name, or Office within LM grant scope", async () => {
  const { pool, calls } = makePool(sampleRows());
  const lmUser = { id: 3, lead: true, manage: false, chairman: false };

  const byInvoice = await readWithinSnapshot(pool, null, { search: "INV-2026-091" }, lmUser);
  assert.equal(byInvoice.meta.total, 1);
  assert.equal(byInvoice.data[0].id, "5953");
  assert.equal(byInvoice.data[0].collectionSummary.invoiceId, "INV-2026-091");
  assert.equal(byInvoice.data[0].collectionSummary.pendingCents, 2000000);
  assert.equal(byInvoice.data[0].collectionSummary.royaltyOverdue, true);
  assert.equal(byInvoice.sync.total, undefined);
  assert(calls.some(c => c.sql.includes("crm_lead_grants") && c.args.includes(3)));

  const byClient = await readWithinSnapshot(pool, null, { search: "asha rao" }, lmUser);
  assert.equal(byClient.meta.total, 1);
  assert.equal(byClient.data[0].id, "5954");
  const multiWordQuery = calls.findLast(c => c.method === "query");
  assert(multiWordQuery.args.includes("%asha%") && multiWordQuery.args.includes("%rao%"));

  const byOffice = await readWithinSnapshot(pool, null, { search: "bengaluru giver" }, lmUser);
  assert.equal(byOffice.meta.total, 1);
  assert.equal(byOffice.data[0].id, "5953");

  const byId = await readWithinSnapshot(pool, null, { search: "5955" }, lmUser);
  assert.equal(byId.meta.total, 1);
  assert.equal(byId.data[0].collectionSummary.paymentStatus, "Royalty not set");
  assert.equal(byId.data[0].followupSummary.lastContact, "2026-11-20");
});

test("snapshot filters by paymentStatus and overdue accurately", async () => {
  const { pool } = makePool(sampleRows());
  const gmUser = { id: 2, manage: true };

  const cleared = await readWithinSnapshot(pool, null, { paymentStatus: "Payment cleared" }, gmUser);
  assert.deepEqual(cleared.data.map(d => d.id), ["5954"]);

  const awaitingLr = await readWithinSnapshot(pool, null, { paymentStatus: "Awaiting royalty from LR" }, gmUser);
  assert.deepEqual(awaitingLr.data.map(d => d.id), ["5953"]);

  const notSet = await readWithinSnapshot(pool, null, { paymentStatus: "Royalty not set" }, gmUser);
  assert.deepEqual(notSet.data.map(d => d.id), ["5955"]);

  const overdue = await readWithinSnapshot(pool, null, { overdue: "1" }, gmUser);
  assert.deepEqual(overdue.data.map(d => d.id), ["5953", "5955"]);
});

test("snapshot rejects malformed local filters while preserving crmUrl boundary checks", async () => {
  const { pool } = makePool([]);
  const gmUser = { id: 2, manage: true };
  await assert.rejects(() => readWithinSnapshot(pool, null, { search: "x".repeat(81) }, gmUser), { status: 400 });
  await assert.rejects(() => readWithinSnapshot(pool, null, { paymentStatus: "UnknownStatus" }, gmUser), { status: 400 });
  await assert.rejects(() => readWithinSnapshot(pool, null, { overdue: "invalid" }, gmUser), { status: 400 });
  await assert.rejects(() => readWithinSnapshot(pool, null, { page: "0" }, gmUser), { status: 400 });
});
