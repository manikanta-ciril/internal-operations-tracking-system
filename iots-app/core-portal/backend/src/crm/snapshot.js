const { sourceKey } = require("./sync");
const { crmUrl } = require("./client");
const { withRoyaltyDefaults } = require("./royalty-defaults");
const { limited, grantClause } = require("./access");

const PAYMENT_STATUSES = new Set([
  "Payment cleared",
  "Payments pending",
  "Awaiting payment from LG",
  "Awaiting royalty from LR",
  "Royalty not set",
]);
const OVERDUE_FILTERS = new Set(["1", "true", "royalty", "followup"]);
const LOCAL_FILTERS = new Set(["search", "paymentStatus", "overdue"]);

const parseJson = value => (typeof value === "string" ? JSON.parse(value) : value);
const parseOptional = value => (value ? parseJson(value) : null);
const todayIst = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

function parseListFilters(query) {
  const search = query.search === undefined ? "" : query.search;
  const paymentStatus = query.paymentStatus === undefined ? "" : query.paymentStatus;
  const overdue = query.overdue === undefined ? "" : query.overdue;
  if (typeof search !== "string" || search.length > 80) {
    throw Object.assign(new Error("Invalid search filter."), { status: 400 });
  }
  if (typeof paymentStatus !== "string" || (paymentStatus && !PAYMENT_STATUSES.has(paymentStatus))) {
    throw Object.assign(new Error("Invalid payment status filter."), { status: 400 });
  }
  if (typeof overdue !== "string" || (overdue && !OVERDUE_FILTERS.has(overdue))) {
    throw Object.assign(new Error("Invalid overdue filter."), { status: 400 });
  }
  return {
    search: search.trim(),
    paymentStatus,
    overdue,
  };
}

function splitQuery(query, allowLocal) {
  const crmQuery = {};
  for (const [key, value] of Object.entries(query || {})) {
    if (!allowLocal || !LOCAL_FILTERS.has(key)) crmQuery[key] = value;
  }
  return crmQuery;
}

function buildCollectionSummary(lead, collectionRecord, today) {
  const merged = withRoyaltyDefaults(lead, collectionRecord || {});
  const expectedCents = merged.expectedCents ?? null;
  const paidCents = (merged.receipts || [])
    .filter(item => item.status === "Approved")
    .reduce((sum, item) => sum + item.amountCents, 0);
  const pendingCents = expectedCents === null ? null : Math.max(0, expectedCents - paidCents);
  const expectedDate = merged.expectedDate || null;
  const paymentStatus =
    expectedCents === null && !merged.paymentStatus
      ? "Royalty not set"
      : merged.paymentStatus || (pendingCents === 0 ? "Payment cleared" : "Payments pending");
  const royaltyOverdue = Boolean(pendingCents > 0 && expectedDate && expectedDate < today);
  return {
    invoiceId: merged.invoiceId || "",
    expectedCents,
    paidCents,
    pendingCents,
    expectedDate,
    paymentStatus,
    royaltyOverdue,
  };
}

function buildFollowupSummary(followupRecord, today) {
  if (!followupRecord) {
    return { lastContact: null, nextFollowup: null, openCount: 0, followupOverdue: false };
  }
  const contacts = (followupRecord.history || [])
    .filter(event => event.action === "contact" && event.contactDate)
    .sort((a, b) => b.contactDate.localeCompare(a.contactDate));
  const open = Object.values(followupRecord.open || {}).sort((a, b) =>
    a.dueDate.localeCompare(b.dueDate),
  );
  const nextFollowup = open[0] || null;
  return {
    lastContact: contacts[0]?.contactDate || null,
    nextFollowup,
    openCount: open.length,
    followupOverdue: Boolean(nextFollowup?.dueDate && nextFollowup.dueDate < today),
  };
}

function leadSearchFields(lead, collectionSummary) {
  const clientValues = (lead.client_details || []).flatMap(client => [
    client?.companyname,
    client?.firstname,
    client?.lastname,
    [client?.firstname, client?.lastname].filter(Boolean).join(" "),
  ]);
  return [
    lead.id,
    collectionSummary.invoiceId,
    ...clientValues,
    lead.organisation?.companyName,
    lead.created_by?.organisation_name,
    lead.created_by?.organisation?.companyName,
    lead.giver_organisation?.companyName,
  ]
    .filter(Boolean)
    .map(value => String(value).toLowerCase());
}

function matchesFilters(item, filters) {
  if (filters.search) {
    const needle = filters.search.toLowerCase();
    if (!leadSearchFields(item.lead, item.collectionSummary).some(field => field.includes(needle))) {
      return false;
    }
  }
  if (filters.paymentStatus && item.collectionSummary.paymentStatus !== filters.paymentStatus) {
    return false;
  }
  if (filters.overdue) {
    if (filters.overdue === "royalty" && !item.collectionSummary.royaltyOverdue) return false;
    if (filters.overdue === "followup" && !item.followupSummary.followupOverdue) return false;
    if (
      ["1", "true"].includes(filters.overdue) &&
      !item.collectionSummary.royaltyOverdue &&
      !item.followupSummary.followupOverdue
    ) {
      return false;
    }
  }
  return true;
}

function enrichRow(row, today) {
  const lead = parseJson(row.payload);
  const collectionRecord = parseOptional(row.collection_payload);
  const followupRecord = parseOptional(row.followup_payload);
  const collectionSummary = buildCollectionSummary(lead, collectionRecord, today);
  const followupSummary = buildFollowupSummary(followupRecord, today);
  return {
    lead,
    collectionSummary,
    followupSummary,
    enriched: { ...lead, collectionSummary, followupSummary },
  };
}

async function readWithinSnapshot(pool, id, query, user) {
  const filters = id ? { search: "", paymentStatus: "", overdue: "" } : parseListFilters(query || {});
  crmUrl(id ? "leads/" + id : "leads", splitQuery(query, !id));
  const source = sourceKey();
  const [[state]] = await pool.execute("SELECT * FROM crm_sync_state WHERE source_key=?", [source]);
  if (!state?.generation) {
    throw Object.assign(
      new Error(
        state?.status === "error"
          ? "CRM initial sync failed. " + state.message
          : "CRM initial sync is running. Retry shortly.",
      ),
      { status: 503 },
    );
  }
  const parts = [
    "l.source_key=?",
    "l.generation=(SELECT generation FROM crm_sync_state WHERE source_key=?)",
  ];
  const args = [source, source];
  const isLimited = limited(user);
  if (isLimited) {
    parts.push(grantClause());
    args.push(user.id);
  }
  if (id) {
    parts.push("l.id=?");
    args.push(id);
  }
  if (query?.from) {
    parts.push("l.created_date>=?");
    args.push(query.from);
  }
  if (query?.to) {
    parts.push("l.created_date<=?");
    args.push(query.to);
  }
  if (query?.status !== undefined) {
    parts.push("l.workflow_status=?");
    args.push(query.status);
  }
  if (query?.completeness) {
    parts.push("l.ready=?");
    args.push(query.completeness === "ready" ? 1 : 0);
  }
  const baseWhere = parts.join(" AND ");
  const sync = {
    lastSuccess: state.last_success,
    status: state.status,
    loaded: state.loaded,
    total: state.total,
    message: state.message,
  };
  if (isLimited) {
    delete sync.loaded;
    delete sync.total;
  }
  if (id) {
    const [[row]] = await pool.execute(
      "SELECT l.payload FROM crm_synced_leads l WHERE " + baseWhere,
      args,
    );
    if (!row) {
      throw Object.assign(
        new Error(
          isLimited
            ? "Lead unavailable or not granted. Ask GM/SM for access."
            : "CRM lead not found in synced records.",
        ),
        { status: 404 },
      );
    }
    return { data: parseJson(row.payload), source: "CIRIL CRM / IOTS synced copy", sync };
  }

  const page = Number(query?.page || 1);
  const perPage = Number(query?.per_page || 25);
  const today = todayIst();
  const hasLocalFilter = Boolean(filters.search || filters.paymentStatus || filters.overdue);
  const joins =
    "LEFT JOIN crm_collections c ON c.lead_id=l.id LEFT JOIN crm_lead_followups f ON f.lead_id=l.id";

  if (!hasLocalFilter) {
    const [[count]] = await pool.execute(
      "SELECT COUNT(*) AS total FROM crm_synced_leads l WHERE " + baseWhere,
      args,
    );
    const [rows] = await pool.query(
      `SELECT l.payload,c.payload AS collection_payload,f.payload AS followup_payload FROM crm_synced_leads l ${joins} WHERE ${baseWhere} ORDER BY CAST(l.id AS UNSIGNED) DESC LIMIT ? OFFSET ?`,
      [...args, perPage, (page - 1) * perPage],
    );
    return {
      data: rows.map(row => enrichRow(row, today).enriched),
      meta: {
        current_page: page,
        last_page: Math.max(1, Math.ceil(count.total / perPage)),
        per_page: perPage,
        total: count.total,
      },
      source: "CIRIL CRM / IOTS synced copy",
      sync,
    };
  }

  const filterParts = [...parts];
  const filterArgs = [...args];
  if (filters.search) {
    const tokens = filters.search.split(/\s+/).filter(Boolean).slice(0, 6);
    for (const token of tokens) {
      const pattern = "%" + token.replace(/[\\%_]/g, "\\$&") + "%";
      filterParts.push(
        "(l.id LIKE ? OR CAST(l.payload AS CHAR) LIKE ? OR CAST(c.payload AS CHAR) LIKE ?)",
      );
      filterArgs.push(pattern, pattern, pattern);
    }
  }
  if (
    ["Payment cleared", "Awaiting payment from LG", "Awaiting royalty from LR"].includes(
      filters.paymentStatus,
    )
  ) {
    filterParts.push("c.lead_id IS NOT NULL");
  }
  if (filters.overdue === "royalty") {
    filterParts.push("c.lead_id IS NOT NULL");
  } else if (filters.overdue === "followup") {
    filterParts.push("f.lead_id IS NOT NULL");
  } else if (filters.overdue) {
    filterParts.push("(c.lead_id IS NOT NULL OR f.lead_id IS NOT NULL)");
  }

  const [rows] = await pool.query(
    `SELECT l.payload,c.payload AS collection_payload,f.payload AS followup_payload FROM crm_synced_leads l ${joins} WHERE ${filterParts.join(" AND ")} ORDER BY CAST(l.id AS UNSIGNED) DESC`,
    filterArgs,
  );
  const matched = rows
    .map(row => enrichRow(row, today))
    .filter(item => matchesFilters(item, filters));
  const paged = matched.slice((page - 1) * perPage, page * perPage).map(item => item.enriched);
  return {
    data: paged,
    meta: {
      current_page: page,
      last_page: Math.max(1, Math.ceil(matched.length / perPage)),
      per_page: perPage,
      total: matched.length,
    },
    source: "CIRIL CRM / IOTS synced copy",
    sync,
  };
}

async function readSnapshot(pool, id, query, user) {
  const connection = await pool.getConnection();
  try {
    await connection.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
    await connection.query("START TRANSACTION READ ONLY");
    const result = await readWithinSnapshot(connection, id, query, user);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { readSnapshot, readWithinSnapshot, buildCollectionSummary, buildFollowupSummary };
