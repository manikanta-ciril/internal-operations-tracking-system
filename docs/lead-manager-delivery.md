# Lead / Operations Manager delivery

Source: `Downloads/LeadManager-Dashboard.pdf` (55 pages). Preserve the existing IOTS visual language, CRM source boundaries, employee authentication and collection approvals. No live demonstration records.

## Baseline

Office directory and normalisation; annual memberships and collection reviews; granted CRM leads and member communication; annual agreement preparation, uploads, reviews, signature tracking; shared tasks, acknowledgements and daily report links exist before this delivery.

## Delivery phases

1. Implement shared operational records with module-specific fields, stage gates, persistent evidence, communication, assignments, GM/SM review and Chairman escalation.
2. Deliver DBMS coordination, report projects/submissions, printer directory/orders, vertical/client calls and client profiles, listings/enquiries, quarterly exchanges, annual/zonal conference projects/deliverables, audits and instructions.
3. Complete agreement metadata, acknowledgement, final signed-document designation and operational navigation/office workspace.
4. Connect overview, reports, exports, calendar, task inbox and daily activity. Preserve original lead and money calculations.
5. Verify role transitions, corrections, repeated requests, concurrency, attachment access, empty states and responsive screens. Produce desktop guide from the retained System Design template.

## Boundaries

IOTS records communication and external confirmations; it does not send external messages, publish portal listings, administer DBMS access, move money or upload to Drive without those services being configured. External facts require a recorded date, reference and evidence where appropriate. Forwarded enquiries are never automatically concluded deals. CRM remains authoritative for source leads and verified financial data. Annual agreement terms remain 12 months.

## Visual direction

Operate mode. Extend the existing warm-neutral workspace, shared buttons/dialogs, SVG icons and restrained gold. Left-aligned record names, compact filters, dedicated detail pages, visible next action/current owner/deadline, clear loading/empty/error states. Reuse office cards; do not replace unrelated workspace pages or global tokens.

## Artifact trail

New work is isolated under backend `src/operations`, frontend `features/operations`, additive migrations and focused tests. Existing CRM, task and agreement files receive only integration changes. Desktop output: `Lead Manager Dashboard.docx` and a searchable companion guide. Implementation/test outcomes will be appended when verified.
## Verified delivery — 8 December 2026

- Added ten operational areas and eighteen record types, real API/database persistence, module-specific fields/stages/evidence gates, communications, explicit callback completion, assignments, reviews, returns, Chairman decisions, holds and retained history.
- Added office workspace, operational overview, follow-up calendar, CSV/Excel/print-to-PDF exports and CRM-source quarterly CSV. Source lead scope must be verified by GM/SM; the report distinguishes coordinator reporting scope from original per-lead dates/verticals.
- Integrated management and employee navigation, source-derived tasks, persistent acknowledgements and own daily activity. Original CRM grants, finance receipt decisions and attendance remain authoritative.
- Extended agreements with type/prepared date, acknowledgement, final signed version/completion and linked contiguous annual renewals. Fixed the agreement upload parser boundary; real 400 KB unauthenticated requests reach authentication rather than the former 8 KB rejection.
- Final focused backend batch: **55 tests passed**, including all eighteen record lifecycles, permissions, concurrency/idempotency, file access/signatures, missing inputs, callbacks, retained restricted parent links, annual renewal immutability and audit observations at creation.
- Browser checks passed: operations three-role workflow and file upload/return/archive; overview/filter/calendar/reports and responsive screens; existing agreements; office directory; lead communication; unified task grid. Fixtures were isolated; live operations record count verified **0**.
- Frontend production build passed. Vite reports its existing large dependency chunk advisory (ExcelJS and other reporting dependencies).
- Visual review: rendered desktop/mobile fixtures inspected, including detail and overview. Hallmark app scan: 0 failures, 2 container-reuse advisories; incumbent workspace surfaces/control recipes intentionally retained. Impeccable URL captures are authentication-bound; authenticated component fixtures provide the operational-screen evidence.
- Additive migrations applied; local CRM authenticated read succeeded. IOTS API restarted with verified process identity and readiness returned true.
- Desktop guide created from the supplied System Design DOCX template: **Lead Manager Dashboard.docx**, **Lead Manager Dashboard.pdf** (17 pages), and Markdown companion. Schema validation passed; PDF rendered through Word and checked for unfilled placeholders. Reference template SHA-256 unchanged: `13504f6c221a42c1726460a9e865e563355539ff97d702d6c9b2267b4b261d76`.

## Acceptance and rollback

The guide contains fourteen three-account walkthroughs. Real business acceptance remains required before production sign-off. External messaging, portal publication, Drive uploads and DBMS administration are recorded confirmations, not automated service integrations. Operational exports do not replace financial source ledgers.

Use the delivery Git commit as the code checkpoint. Back up the database and local evidence together; Git does not restore business records. To undo code, use `git revert` for that commit and restart services. Leave additive schema/data intact unless a separate migration is reviewed. No reset or destructive data operation was run.
