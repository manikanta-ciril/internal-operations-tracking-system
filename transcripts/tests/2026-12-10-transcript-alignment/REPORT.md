# Lead Manager transcript alignment ? 10 December 2026

## Sources and precedence

This correction uses the complete `transcripts/leadmanager_exact.txt`, including the later royalty and DBMS corrections. The shorter transcript and the earlier generic approval model are not authoritative for these workflows.

Read-only reference review also covered `Downloads/DBMS-GUIDE.pptx` and `Downloads/DBMS-User-Manual.docx`. They describe the separate member property database: listing entry, imports, property exports and team access. IOTS records outreach and interest; it does not reproduce that portal or provision accounts.

Royalty calculation reference: `CIRIL/CRM/latest_code/local-runtime/app/Http/Controllers/Leads/BrokerageController.php` and its verification-app copy. CRM calculates LG/LR monetary shares from brokerage, then rounds the combined CIRIL royalty to a whole rupee. IOTS accepts the monetary shares directly and the agreed rate, retaining this rounding rule. Source CRM remains read-only.

## Responsibilities implemented

| Work | Lead / Operations Manager | GM/SM | Chairman |
|---|---|---|---|
| Membership fees and invoices | View assigned office context; no payment claims | Set annual fee, record accounts-verified payments and invoice status | View financial results |
| New-member handoff | Coordinate signatures, name formatting, WhatsApp group addition and welcome stationery | Review prospect interest, manage financial onboarding and assign paid-office follow-up | Sign own membership agreement |
| Royalty | Log member communication and follow-up on assigned leads | Maintain LG/LR amounts, agreed rate, invoice, due date and accounts-verified payments | View collected/pending totals by lead; no receipt approval |
| DBMS | Record office interest, discussion date, follow-up date and remarks | View coordination and assign where needed | View interest tracking |
| Annual market reports | Collect/refine inputs, review vendor draft and coordinate quantities/delivery | Review content, coordinate third-party drafting and review draft | Approve current publication PDFs |
| Design | Provide reviewed source content | Coordinate through assigned Coordinator | View authorised report context |

## Changes

### DBMS

New records use a compact coordination form: member office, Interested/Not interested, discussion date, follow-up date and remarks. There is no annual-term, billing, agreement or Chairman-approval requirement on this form. Titles and audit notes derive from the office and remarks. Office cards show the latest interest and follow-up; earlier records remain distinguishable and readable.

### Memberships, agreements and royalty

Financial POST actions require GM/SM. New financial updates do not enter the old proof/Chairman queue. Existing approved amounts and historical proof remain stored; earlier unverified claims are not silently treated as collected. GM/SM can verify an earlier claim against accounts, preserving its previous value in the audit history.

Membership follow-up purposes now cover agreement signatures, name formatting, WhatsApp group addition and welcome stationery. Full recorded membership payment is checked before new agreement creation or post-payment follow-up assignment. BDE Interested approval hands the record to the GM/SM discussion stage; BDE cannot advance management onboarding. Onboarding progression checks full payment.

Royalty uses LG share plus LR share as member revenue and applies the configurable agreed royalty rate. The result rounds to a whole rupee as in CRM. GM/SM records statement/payment reference, received date and verification notes. Invoice/status search and a royalty Excel download are available. Due dates identify overdue balances. Chairman and LM views expose no financial-write controls.

Agreement fixes prevent a sent action from discarding signature progress. Once both signatures exist, the empty signature-picker action disappears. Ready to send is grouped with signature coordination. Agreement signature evidence remains independent from money.

### Market report handoff

New annual projects use:

1. Office input requests and accepted source files.
2. GM/SM content review.
3. Third-party vendor draft coordinated by GM/SM.
4. Current draft reviewed by three distinct people: LM, GM/SM and the named additional reviewer.
5. Coordinator assigns Designer; Designer supplies Office, Retail and Logistic And Warehouse publication PDFs.
6. Coordinator reviews design; GM/SM reviews report; Chairman approves the current book PDFs.
7. Confirm quantities and vendor handoff, then record dispatch, delivery and evidence.

Replacing a vendor draft requires fresh confirmations. Design is bound to approved content and the vendor-draft version. Earlier report projects retain their original workflow instead of being destructively migrated. Quantity editing now shows one office at a time while retaining every office's saved allocation.

Quarterly exchange supports all seven CRM verticals, removes the 100-result truncation gate, provides performance/board notes and document categories, and supports sharing reviewed findings with Chairman. Board feedback does not introduce a mandatory Chairman financial approval.

### Work links and layout

Home for LM/GM/SM/Chairman opens the populated operational overview. Lead/royalty detail is visible without a collapsed disclosure, with collected/pending amounts by lead. The presentation-data button is removed from normal navigation.

Calendar shows assigned operational events using event/meeting dates alongside personal plans. It links to the source record and does not make private plans editable by other employees.

Daily report allows individual activity selection. Included activity is stored as separate source-linked report rows, not appended wholesale to Other work. Current open operational work can be included as carry forward. The server reconstructs selected activity from the employee's own dated inbox rather than trusting client-supplied work descriptions. Tasks completed on the selected IST date remain eligible.

Employee directory now shows operational/CRM workload and dated activity alongside tasks and reports. Leave requests are shown on the selected day. Unimplemented Performance/Appraisal tabs are no longer offered.

Other corrections include Instagram audits, conference membership-certificate deliverables, zonal-pair options, enquiry daily counts, the required Assigned enquiry step, intake listings in related-record selection, alphanumeric office routes, filter alignment, shared border/card token aliases and mobile royalty-heading layout.

## Verification and limits

- 105 focused backend checks passed across finance, agreements, operations, inbox, membership/lead follow-ups and directory tests.
- One real local SQL workflow test passed using existing employee roles; no new accounts were created. Labelled test operations, agreements, future-year fee fixture and uploaded files were removed.
- Five frontend summary/report-policy tests passed.
- Eight browser fixture suites passed: transcript alignment, coordinated workflows, operations, operations hub, office selector, membership fees, membership follow-ups and member workflows.
- The transcript-alignment browser check covers four widths (1440, 1024, 768, 390), a saved DBMS discussion, management-only financial controls, a partial payment, direct share save, the generated Excel contents, selected daily-report rows and calendar event-date links.
- Production build passed; existing large-chunk warning remains.
- Focused Hallmark stylesheet scan: no failures, reflexes or warnings. Its render tier could not run because Puppeteer was unavailable. Playwright captures were inspected directly.
- A full six-account browser acceptance walkthrough of every new branch was not repeated. Local SQL role checks and browser fixtures are identified separately rather than presented as that acceptance.
- Email, WhatsApp group changes, external accounts statements, portal publication and vendor delivery remain external work recorded in IOTS.
- No workflow reset, account change, attendance change or source-CRM write was performed.

Rollback anchor: `checkpoint/before-transcript-alignment-2026-12-10`.
