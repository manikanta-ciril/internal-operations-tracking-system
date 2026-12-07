# CIRIL CRM connection and next API design

## Current delivery

Core Portal now has a server-to-server read-only CRM leads connection and a CRM leads page for General Manager, Senior Manager, Chairman and Lead Manager. Each request checks the employee's current database role assignments. Existing active-session, location and photo guards also apply.

The browser calls GET /api/auth/crm/leads or GET /api/auth/crm/leads/{numeric ID}. Core Portal sends its server-side bearer token to the existing CRM /api/integration/v1/leads API. Tokens never enter frontend configuration.

Supported list filters are page, per_page (1?100), status, from and to. The page currently exposes pagination and refresh. Status values are labelled as codes until the CRM lookup contract is added.

## Activate the connection

1. Deploy the existing reviewed CRM API files from CRM/latest_code/secure-api-guide/upload using that directory's deployment guide. Confirm deployed files match the live CRM version before replacing them.
2. Complete the guide's personal_access_tokens migration and token-management setup. Through the CRM browser, open /integration-access as an active administrator. Issue the expiring restricted iots-leads-readonly token. Terminal access is unnecessary.
3. Set CRM_API_BASE_URL=https://cirilcrm.in/api/integration/v1 and CRM_API_TOKEN to the issued token in Core Portal backend .env. Keep the value out of Git, chat and browser code.
4. Restart Core Portal backend. Sign in as an authorised role, then open CRM leads. An unconfigured connection displays an actionable error.
5. Confirm pagination and lead IDs against CRM. Verify employee accounts cannot access /api/auth/crm/leads.
6. Rotate the token before expiry. Update backend .env, restart and test, then revoke the old token through CRM's browser page.

Transport enforces HTTPS, with HTTP permitted only for loopback during local development. Requests time out after ten seconds. Redirects are rejected to prevent bearer-token forwarding. Responses use no-store. Upstream error bodies are withheld.

## Database findings for the expanded contract

Reviewed the supplied latest_code/cirilcrm_ciril.sql schema.

| Area | Source | Fields and meaning |
| --- | --- | --- |
| Leads | leads | Identifiers, assignments, lifecycle/status codes and timestamps |
| Lead assignment history | lead_assigns | Lead, organisation, vertical and assignment date |
| Lead remarks | lead_remarks_histrory | Lead, author, remark and date |
| Organisations | company | Organisation identifier and name |
| Member/user reference | users | Use selected public business identity fields only after role meanings are confirmed |
| Brokerage and royalty | brokerage | totalBrokerage, LGshare, LRshare, cirilRoyalty, royality and status |
| Financial allocation | financial_details | Lead shares, percentages, acceptance and supporting document references |
| Payment state | payments | lead_id, payment_date, payment_status and payment_remarks |
| Proposals | proposels | Lead, proposal metadata and file reference |

Royalty fields exist. The payments table has no amount column. A payment status alone cannot establish the amount received. Validate status meanings and the calculation/collection relationship in CRM controllers before displaying confirmed receipt totals.

## Next endpoints to implement in CRM

Use /api/integration/v1 with explicit resources. Each resource needs an allowlist of response fields, a scoped token ability, bounded pagination and integration tests.

- GET /lead-statuses and /negotiation-statuses supply human-readable labels.
- GET /organisations supplies organisation IDs and names.
- GET /members supplies agreed business contact fields, excluding credentials and personal HR details.
- GET /leads/{id}/assignments and /leads/{id}/remarks supply dated history.
- GET /leads/{id}/brokerage supplies recorded brokerage and royalty values with source and verification status.
- GET /leads/{id}/financials supplies agreed financial allocation fields.
- GET /leads/{id}/payments supplies recorded payment date, status and remarks.
- GET /leads/{id}/proposals supplies proposal metadata. File downloads require a separately authorised endpoint.
- GET /summary supplies reviewed aggregate counts and royalty figures for Chairman oversight.

These expanded resources are planned contracts. Only leads list/detail are connected in this delivery. Keep the current leads-only token restricted. Add new abilities through a reviewed CRM token policy when each new resource ships.

## IOTS roles and workflow

GM/SM control operational review. Lead Manager uses lead follow-up and royalty collection work. Chairman sees operational and revenue summaries with source dates. All three currently receive the existing lead-metadata contract. Any narrower organisation or zone visibility needs an agreed mapping before expanding financial/contact access.

For collection proof, design an IOTS record containing CRM lead ID, expected royalty, reported amount received, received date, payment reference, evidence, submitting employee and management decision. Preserve correction history. Display pending verification until GM/SM accepts the evidence. Establish actual financial definitions before implementation.

## Verification and deployment status

Client tests cover filters, invalid dates, credential handling, redirect rejection, upstream errors and employee-role denial. Frontend build checks the page integration.

A configured live token and manual GoDaddy deployment are required for a real CRM round trip. Local unit tests do not establish that live hosting is deployed or that live data was fetched.

## GitHub change scope

Commit the API client, role-protected routes, leads page, sample configuration, tests and this guide. Existing unrelated local dashboard and workflow edits must be reviewed independently before their own commit. Commit counts should reflect meaningful deliverables.

## Local expanded API (18 November)

Local runtime is CRM/latest_code/local-runtime, extracted from the supplied ZIP and using the installed vendor dependencies through a junction. It connects to the existing local cirilcrm_ciril database. PHP serves on loopback port 8080.

The copied ZIP front controller contained an early return that prevented requests from reaching Laravel. The local runtime removes that return and explicitly maps the App namespace to the extracted source. These bootstrap changes are local-runtime adaptations.

Lead lists now resolve leadStatus through lead_status_types.statu_type, negotiation_status_id through negotiation_statuses.negotiation_status, assigned_user_id through users.id, and assigned_orgid through company.id. Missing dictionary rows remain explicitly unmapped.

Lead detail returns nine separate related collections: clients, requirements, financial details, brokerage, payments, assignments, remarks, proposals and status history. Separate collections preserve one-to-many records without multiplying lead rows.

GET /resources lists 33 business resources. GET /resources/{name} paginates an explicit schema-derived column allowlist. Archive, configuration and notification categories and settings/custom_fields are excluded. Password, token, secret and DOB columns are excluded. This is business-data coverage, not unrestricted database administration or a consistent full-database snapshot.

Expanded local access uses a newly issued 30-day iots-crm-readonly token with crm:read. The previous leads token cannot call the expanded API. The local token is stored only in the ignored Core Portal backend .env.

Core Portal displays named status, assigned user name and organisation, with a View details action opening related records. Raw secondary reference fields in detail collections still need resource-specific human-readable mappings. Payment and royalty values are source records; collection verification and amount interpretation remain future work.

crm-api-upload contains the changed PHP controller, middleware, resource configuration and route file for review. Do not replace production routes blindly. TokenController and browser token management still issue leads-only tokens and require a coordinated upgrade before production release. Deploy expanded files and issue crm:read together. Local testing does not validate GoDaddy deployment.

The existing 30-request/minute limiter remains enabled and rejected excess requests during the resource smoke test as expected.

## IOTS collections workflow

CRM navigation now contains Overview and All leads. Lead details use /crm/leads/{id} within the normal portal shell.

IOTS stores expected royalty and received-amount submissions in its own crm_collections table. CRM remains the source of its existing business records. This release writes collection workflow data only into IOTS.

GM/SM can set an expected amount, planned month and mandatory reason. Lead Manager and GM/SM can submit partial collections with a received date, reference, HTTPS evidence link and notes. GM/SM approve or request changes. A submitter cannot approve their own receipt. A requested correction can be submitted as a new receipt; previous decisions remain recorded.

Amounts are INR decimal inputs converted to integer paise. The expected value can be unset. Pending receipts do not reduce outstanding. Approved receipts reduce the lead's outstanding balance. An overcollection produces a negative outstanding amount and needs management reconciliation.

The month view counts expectations by planned month and received/pending amounts by receipt date. These figures can concern different lead cohorts. The month view therefore does not subtract receipts from expectations to claim monthly outstanding.

Writes use a row lock and revision check. Receipt UUIDs make retries idempotent. Expectation changes and review decisions retain actor/date/reason records. Existing approved receipts remain read-only.

Run node database/migrate-collections.js for an existing deployment. The normal task migration also creates the new table. Local migration has been applied. No historical amounts are seeded.

Current evidence input accepts an HTTPS link. File-upload storage, payment-mode fields, collection correction automation and collection exports are future additions.

## Saved CRM JSON

Read responses are stored in .local/crm-cache at the IOTS repository root. This private backend directory is Git-ignored and outside frontend public assets. Cache filenames hash the upstream URL and token so token rotations and scope changes cannot reuse another token's snapshot. Tokens are not written inside snapshots.

Identical reads reuse their JSON for 15 minutes. Concurrent identical requests share one upstream request. Rate-limited refreshes use an older saved response when available and mark it stale, with its saved timestamp. A first request with no saved response can still hit the CRM limit. This is an on-demand response cache, not a full database export. A new date/page/detail requires its first upstream read.

## Database-backed lead synchronisation

Core Portal now serves lead lists, date/completeness filters and joined lead detail from crm_synced_leads in the IOTS database. Viewing or refreshing these screens does not fetch CRM. Collection commands validate lead existence against this synced copy.

The API process checks the worker every minute and starts a full refresh once the last successful sync is 30 minutes old. One database advisory lock prevents two API processes from synchronising the same source concurrently. Requests fetch 100 complete lead records per page with include=details, spaced 2.6 seconds apart. For the current 3,502 leads, a successful refresh takes 36 upstream requests, roughly 1,728 requests/day at 48 refreshes, excluding retries and other resource endpoints.

Every refresh builds a separate generation. The active generation changes only after all pages are imported and the unique row count matches the CRM total. Interrupted and failed runs preserve the last successful generation. Old generations are removed after publication. Reads use a consistent read transaction across state, count and page data. Token and source changes select a separate snapshot namespace.

A full refresh detects deleted records and changes to joined child data even where the lead updated_at timestamp was not updated. The source API does not provide a transactionally frozen multi-page export, so this cannot promise an exact point-in-time CRM snapshot during concurrent CRM changes. Count mismatch fails the publication and retries later.

On 429 the worker waits one minute before retrying, at most four attempts per batch. Only successful full refreshes advance last_success. Screens display sync timestamps and delayed-refresh status.

Startup creates the sync tables through an additive migration. Existing deployments can run node database/migrate-crm-sync.js explicitly. The local CRM and reviewed upload controller must support include=details. Legacy servers without it fail validation rather than replacing a joined snapshot with incomplete data.

Other /resources endpoints retain their existing on-demand JSON response cache. They are not used by the current lead screens and are not part of this lead snapshot job. IOTS expected income, collection submissions and approvals remain live IOTS records.
