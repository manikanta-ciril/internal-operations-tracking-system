# Lead & Operations Manager: role-specific dashboard

Workflow review draft — 9 December 2026. Common employee options are outside this guide. These are proposed corrected workflows, not a claim that every stage is implemented.

## Operations overview

Sidebar: CRM. Application route: /dashboard/lead-manager/crm/overview

Understand what needs attention, what is waiting on others and what moved in the selected period.

**Starts when:** Open the page at the start of the day.

**Flow:** Review snapshot → Open source work → Record next action

1. Select the period, member office or vertical where relevant.
2. Check overdue work, today's actions, signatures, replies and decisions waiting on others.
3. Open a count or card to see its source records. Do the work on that source page; return here for the updated snapshot.

**Files and communication:** No separate document upload is needed here. Open the linked source record to see its files.

**Complete when:** Each figure opens the records behind it; the next owner and deadline are visible.

**Confirm / development note:** Membership and DBMS figures remain office-level. Historical reporting does not hide today's unresolved work. This page summarises work; it does not create another approval queue.

## Offices directory

Sidebar: Member Offices. Application route: /dashboard/lead-manager/crm/offices-directory

Find the correct member office, its contacts, zone and supported verticals.

**Starts when:** Search for an office before calling it or creating related work.

**Flow:** Find office → Check details → Open related work

1. Browse office profile cards and search by office/contact or city. Filter by zone and supported verticals.
2. When several verticals are selected, match offices supporting all selected verticals. Normalise case and names, including Logistic And Warehouse.
3. Open an office for contacts and related membership, agreement and DBMS records. Use permitted icon edits or manual office creation without duplicating an existing office.

**Files and communication:** The directory is the shared office reference. Contact and office changes retain an edit history; it is not an agreement or payment-proof folder.

**Complete when:** The right office is selected and its details can be reused in the work record.

**Confirm / development note:** Reuse API-sourced records and permitted local additions. Changes must not silently overwrite authoritative CRM fields or expose passwords.

## Office memberships

Sidebar: Member Offices. Application route: /dashboard/lead-manager/crm/member-offices

See an office's annual membership and perform a specifically assigned follow-up. GM/SM owns onboarding, invoices and finance.

**Starts when:** GM/SM records membership progress or assigns LM a follow-up.

**Flow:** GM/SM manages membership → LM follows assigned action → GM/SM receives update

1. Select the membership year and office; open its structured membership details.
2. View membership status, annual fee, approved receipts, pending amounts and due date. Keep DBMS charges separate.
3. Record a requested contact, outcome and next follow-up. If payment is reported within LM's assignment, raise the update with amount/date and communication details.
4. GM/SM verifies the collection and proof; Chairman approves or returns financial receipts. LM sees the result and any next action.

**Files and communication:** Invoices and financial coordination belong to GM/SM/Accounts. Attach communication or receipt proof to the relevant annual membership record. Agreement files remain on Membership agreements.

**Complete when:** LM's assigned action has an outcome. Membership completion is determined by the authorised owner; a follow-up note alone does not activate membership.

**Confirm / development note:** New-member advance percentages and invoice milestones are not fixed in this guide. Annual renewal remains the working billing cycle.

## My assigned leads

Sidebar: Member Offices. Application route: /dashboard/lead-manager/crm

Follow assigned CRM leads, record member communication and coordinate royalty collection.

**Starts when:** GM/SM assigns a specific lead or a month of leads.

**Flow:** LM reports update → GM/SM verifies proof → Chairman decides

1. Open the assigned lead; check giver/receiver office, deal stage, latest communication and next action.
2. Log contact date/channel, person contacted, outcome and follow-up due date. Keep deal conclusion separate from payment status.
3. For reported payment, use Raise collection update: amount, received date, communication and notes; attach proof if available.
4. GM/SM verifies, supplies/checks proof and forwards the receipt. Chairman approves or returns it with a reason.
5. For returned work, correct the same receipt and resubmit. Keep the history and notify the next owner.

**Files and communication:** Keep proof and receipt history on the lead. Expected royalty must be set by GM/SM. Show approved, pending, outstanding and available-to-report amounts before submission.

**Complete when:** A contact action closes with an outcome; a collection closes only after the authorised decision. Pending proof does not reduce the approved outstanding balance.

**Confirm / development note:** Existing grants control visibility, including later CRM syncs in an assigned month. Assignment acknowledgement is not proof that the lead was followed up.

## Market reports

Sidebar: Member Offices. Application route: /dashboard/lead-manager/crm/market-reports

Coordinate the annual report from member data collection through design, final approval, printing and distribution.

**Starts when:** Open one annual report project with Office, Retail and Logistic And Warehouse publications (CRM vertical IDs 2, 4 and 6).

**Flow:** Member inputs / LM → Design task / Coordinator → Final PDF / Chairman

1. LM requests member data using the Excel template and records office, period, request date and follow-up due date.
2. Record received sheets, check completeness, obtain corrections and refine/consolidate inputs. Retain creation and update timestamps.
3. Send the checked content/files into the linked design task. Coordinator & Executive assigns the Graphic Designer with a brief and deadline.
4. Designer uploads a draft. LM, GM/SM and an assigned additional reviewer check it; Coordinator consolidates design corrections. Keep versions and reviewer responses.
5. After corrections, send the exact final PDF version to Chairman. Returned work carries a reason; a changed final PDF requires a new approval.

**Files and communication:** Member Excel submissions -> checked content -> Designer draft versions -> reviewed final PDF. Keep all linked to the parent report project; do not create separate disconnected report projects.

**Complete when:** The exact final PDF is approved and ready for the confirmed print quantity handoff.

**Confirm / development note:** Confirm whether refined content reaches Coordinator directly from LM or through GM/SM. External drafting support can be linked if used; internal Designer assignment is confirmed. Office inputs use Requested / Awaiting report / Received / Corrections required; overdue is a deadline indicator.

## Market reports — printing and distribution

Sidebar: Member Offices. Application route: /dashboard/lead-manager/crm/market-reports

Continue the same Market reports project after final content approval. This is not another sidebar option.

**Starts when:** Collect publication-wise copy requirements before releasing the print order.

**Flow:** Confirm office quantities → LM briefs vendor → Vendor delivers / LM tracks

1. Record quantities for each office and each of the three publications, including extra copies.
2. Choose the cycle rule: minimum for each publication, minimum across all publications, or Policy not confirmed. Support both rules without silently choosing one.
3. LM sends the approved PDF version, confirmed quantities and office delivery instructions to the vendor. Link printing work instead of re-entering the same order.
4. Vendor prints and distributes. LM records communication, dispatch dates, dispatched/delivered quantities and delivery confirmations.
5. Track shortages, damage and replacements. Keep unresolved items open until resolved or an authorised exception is recorded.

**Files and communication:** Approved PDF + publication-wise totals + office delivery list -> vendor. Vendor proof/confirmation -> same project and linked printing order. Record actual external sending; uploading a file does not send an email.

**Complete when:** Required copies are accounted for, delivery issues are resolved or formally recorded, and final documents are retained.

**Confirm / development note:** For a minimum of 10 each, the three-publication total is 30. For 10 combined, retain each publication's allocation and validate the total. A policy change flags affected offices and preserves entered quantities.

## Membership agreements

Sidebar: Member Offices. Application route: /dashboard/lead-manager/crm/membership-agreements

Collect Chairman and member signatures on the Legal-prepared membership agreement.

**Starts when:** GM/SM receives the Legal-prepared agreement and assigns signature coordination to LM.

**Flow:** GM/SM sends agreement → LM collects both signatures → Retain signed copy

1. Open the office's agreement and confirm the correct version, membership term and instructions.
2. Record sending for Chairman signature and member signature. Track each independently with sent/received dates and reminders.
3. Attach returned signatures or the signed agreement. Follow up on whichever signature remains pending.
4. Upload the complete signed copy, notify GM/SM and close signature coordination. If corrections change the agreement, retain the earlier version and confirm re-signing requirements.

**Files and communication:** Legal -> GM/SM -> LM -> Chairman/member signatures -> final signed copy accessible to authorised management. Keep upload history and versions; never overwrite the executed agreement.

**Complete when:** Both required signatures and the final signed copy are recorded.

**Confirm / development note:** A signature request is not a payment approval. LM does not replace Legal or GM/SM in drafting, commercial terms or onboarding ownership.

## DBMS subscriptions

Sidebar: Member Offices. Application route: /dashboard/lead-manager/crm/dbms-subscriptions

Coordinate member interest, the subscription agreement, payment review and annual renewal.

**Starts when:** Open a member office card and record whether DBMS has been introduced.

**Flow:** Discuss interest → Agreement and payment → Confirm / renew

1. Record contact date, person, communication and interest: Not discussed, Introduced, Interested, Not interested or Deferred as applicable.
2. For interested offices, record requirements, next action and agreement coordination. Keep agreement version, signature confirmation and annual dates.
3. When payment is reported, raise the subscription collection update. GM/SM verifies proof; Chairman reviews the financial receipt.
4. Record access/activation confirmation from the authorised team, subscription term and renewal follow-up.

**Files and communication:** Attach the DBMS agreement and payment proof to the subscription/receipt. Membership agreement and annual membership receipts remain separate.

**Complete when:** The recorded outcome is clear: uninterested/deferred, awaiting an owner, or confirmed subscription with follow-up/renewal dates.

**Confirm / development note:** Recording payment does not automatically provision DBMS access. Interest, agreement, approved payment and access confirmation are separate facts.

## Listings

Sidebar: Office Space portal. Application route: /dashboard/lead-manager/crm/listings

Track properties received from member offices before and after manual upload to officespace.ciril.in.

**Starts when:** A member submits property information/photos, normally through the source form.

**Flow:** Receive / check → Request missing details → Upload / confirm

1. Record office, property name/city, source reference and received date.
2. Check required information and photo quality. Mark Needs details and record the request/next follow-up if incomplete.
3. Once ready, manually upload/update the property in the portal. Record published URL, actual upload date and work performed.
4. Carry unfinished properties forward automatically. Retain reasons for delay, withdrawal or corrections.

**Files and communication:** Property details/photos -> LM checks -> manual portal upload. Retain source files and any publication evidence on the property work record.

**Complete when:** The listing upload is confirmed with its portal reference, or the item is closed with a documented reason.

**Confirm / development note:** The current posted-work log needs intake stages. This guide defines that correction; it does not claim automatic portal publishing.

## Enquiries

Sidebar: Office Space portal. Application route: /dashboard/lead-manager/crm/enquiries

Record incoming enquiries and forwarding to the relevant member office.

**Starts when:** GM/SM generally reviews the shared enquiry inbox and passes coordination to LM; LM may record a received enquiry too.

**Flow:** Receive / assign → Forward to office → Record outcome if received

1. Save original received date, source, client/contact, requirement, location and related property/lead where known.
2. Record assignment and choose the relevant member office. Forward using the actual communication channel and record recipient/date.
3. Add a follow-up only when needed or instructed. Keep any member response and reported conclusion separately.
4. If rerouted, retain earlier office, date and reason rather than overwriting the routing history.

**Files and communication:** Original enquiry -> assigned LM record -> forwarding details/evidence -> response if received. A resulting CRM lead should be linked to the enquiry.

**Complete when:** The forwarding task is complete when forwarding is confirmed. Any separately required response or follow-up remains open.

**Confirm / development note:** The discussion says enquiry follow-up is not currently routine, while the older KRA mentions follow-up. Do not impose it on every enquiry without agreeing that policy. Forwarded is not Client answered or Deal concluded.

## Call coordination

Sidebar: Operations. Application route: /dashboard/lead-manager/operations/call-coordination

Organise vertical calls, client meetings and one-to-one office meetings; retain minutes and actions.

**Starts when:** A recurring vertical meeting is due, a client meeting is requested, or an office one-to-one is planned.

**Flow:** Schedule / invite → Hold meeting / minutes → Assign follow-up

1. Select meeting type, vertical/office/client, date/time, Zoom details and participating offices. Record invitations/calendar sharing.
2. Hold the meeting; record attendance, outcome and upload minutes. Include decks/source information for client meetings.
3. Create only the agreed follow-up actions, with owner and due date. Link any lead updates, audit findings or office issues to their source.
4. Open previous meetings and minutes by office or period. Retain revisions if minutes change.

**Files and communication:** Meeting brief/deck -> participants; minutes and action list -> same meeting record, visible to permitted management. Manual uploads are sufficient; Zoom integration is not required.

**Complete when:** The meeting is recorded, minutes are available and agreed actions have owners. Completing the meeting does not close unfinished follow-ups.

**Confirm / development note:** Monthly pattern: Office first Friday; Hotels first Saturday; Retail second Saturday; Logistic And Warehouse third Saturday. Confirm fourth-Saturday wording and client-meeting vertical coverage. One-to-one meetings need a clearly identifiable type within this page, not another unconfirmed sidebar option.

## Quarterly lead exchange

Sidebar: Operations. Application route: /dashboard/lead-manager/operations/lead-exchange

Prepare office-wise financial-year quarterly summaries using CRM leads and verified member outcomes.

**Starts when:** The quarterly reporting cycle starts; current KRA scope is Retail, Land and Logistic And Warehouse.

**Flow:** Analyse CRM leads → Verify / prepare summary → Share / retain record

1. Select financial year, quarter, office and vertical. Review giver/receiver leads without counting the same lead twice in an aggregate.
2. Verify concluded and other outcomes through vertical/one-to-one discussions. Record source/date when an office reports a conclusion.
3. Prepare the office summary; retain linked leads and any required management review.
4. Send the summary to the office and record actual recipient, date, channel and next action.

**Files and communication:** CRM source records -> working analysis -> final office summary -> sharing evidence. Keep the report linked to the quarter and office.

**Complete when:** The office summary can be traced to the source leads and its sharing is recorded.

**Confirm / development note:** Do not invent performance colours or thresholds. Confirm scoring parameters and any mandatory review gate before implementing them.

## Printing and stationery

Sidebar: Operations. Application route: /dashboard/lead-manager/operations/printing-conferences

Coordinate print briefs, proofs, quantities, stock and delivery for assigned operational work.

**Starts when:** A market report, member stationery requirement or conference needs printed material.

**Flow:** Brief / stock check → Proof / authorised decision → Vendor delivery / check

1. Link the source project, office/event, vendor, required items, specifications, quantities and deadline. Check available stock where relevant.
2. Send the brief, retain the proof version and record corrections. Route cost/vendor decisions to the authorised manager.
3. Release the approved version and confirmed quantity. Record actual vendor communication and the expected delivery.
4. Check delivered quantities and quality; record shortages/damage and follow-up.

**Files and communication:** Source brief -> print proof versions -> approved print file -> vendor delivery evidence. Market-report orders must reference the approved report PDF.

**Complete when:** Required material is received/distributed as applicable and open quality/quantity issues are resolved.

**Confirm / development note:** Use this page for execution of the linked print order. Do not duplicate the parent report's input/design records or conference event ownership.

## Conferences

Sidebar: Operations. Application route: /dashboard/lead-manager/operations/conferences

Track LM's preparation and coordination responsibilities for zonal and annual events.

**Starts when:** GM/SM plans the event and assigns LM's deliverables.

**Flow:** Receive deliverable → Coordinate data / materials → Confirm readiness

1. For zonal conferences, prepare business statistics/lead analysis and raw presentation content. GM/SM owns the event.
2. Hand assigned design content to Coordinator & Executive for Designer assignment and revisions. Link the final presentation and shared/Drive reference.
3. For the annual conference, track certificates, stationery, ID cards, nameplates, stock checks, quantities and printer readiness.
4. Record proofs, corrections, actual deliveries and unresolved issues against the event/deliverable.

**Files and communication:** LM source statistics/raw content -> Coordinator/Designer task -> final presentation/creative file. Print deliverables link to Printing and stationery.

**Complete when:** Each assigned deliverable has an accepted output/readiness confirmation. The event owner decides full event closure.

**Confirm / development note:** Do not assign hotel booking or all event ownership to LM solely because a conference task appears here. Keep a deliverable owner and deadline for each item.

## Member audits

Sidebar: Operations. Application route: /dashboard/lead-manager/operations/member-audits

Check member stationery, website and LinkedIn against the agreed requirements and follow corrections.

**Starts when:** A scheduled audit/recheck is due or a finding is raised during an office discussion.

**Flow:** Inspect / evidence → Request correction → Recheck / confirm

1. Select office and audit type; use the applicable checklist and inspection date.
2. Record findings, evidence, corrective action, responsible person and due/recheck date.
3. Discuss findings in a linked one-to-one meeting where useful. Record member response and corrections.
4. Recheck the evidence and record the result; obtain management closure confirmation where the agreed workflow requires it.

**Files and communication:** Inspection evidence -> member correction request -> response/corrected evidence -> recheck record. Retain findings rather than deleting them after closure.

**Complete when:** Findings are resolved and rechecked, or an authorised exception remains visible with a reason.

**Confirm / development note:** The discussion describes stationery quarterly and website/LinkedIn monthly; a yearly expectation was also mentioned. Confirm schedule. Instagram was suggested and needs an agreed checklist; it is not automatically a separate audit duty.

## Decisions and instructions

Sidebar: Operations. Application route: /dashboard/lead-manager/operations/instructions

Keep assigned management instructions and their follow-up attached to the original decision.

**Starts when:** Chairman or GM/SM issues an instruction relevant to LM.

**Flow:** Receive instruction → Do assigned work → Report outcome / close

1. Read the instruction, purpose, source decision, owner and due date. Acknowledge the assignment.
2. For a direct Chairman instruction, GM/SM can see progress. For Chairman -> GM/SM -> LM, keep the original decision and GM/SM assignment together.
3. Record work, communication and evidence. If blocked, identify the required help and next owner.
4. Submit the outcome to the specified reviewer; correct returned work on the same record.

**Files and communication:** Original instruction/decision -> assigned action -> outcome evidence and reviewer response. Related operational records should be linked rather than recreated.

**Complete when:** The assigned outcome is recorded and any required reviewer confirms completion.

**Confirm / development note:** Routine progress does not need Chairman approval. This page handles specific instructions; it must not turn every operational record into a management instruction.

## Follow-up calendar

Sidebar: Operations. Application route: /dashboard/lead-manager/operations/calendar

See upcoming and overdue actions across LM's operational records.

**Starts when:** A source record has a meeting, reminder, signature request, renewal or delivery deadline.

**Flow:** Source sets deadline → Calendar shows action → Open source / update

1. Review due-today, overdue and upcoming work. Identify the current owner.
2. Open the source record to complete, reschedule or record an outcome; keep any reason for a date change.
3. A completed action leaves the open calendar while its history remains on the source.

**Files and communication:** No separate file store or duplicate follow-up is needed. Files remain on the underlying lead, meeting, agreement or project.

**Complete when:** Calendar and source record show the same owner, date and status.

**Confirm / development note:** Keep older unresolved work visible when changing reporting months. No due date must be explicit; do not silently invent a deadline.

## Operational reports

Sidebar: Operations. Application route: /dashboard/lead-manager/operations/reports

Review and export source-linked operational activity by period, office, vertical or work area.

**Starts when:** LM or management needs a period summary or supporting records.

**Flow:** Choose reporting scope → Inspect source records → Export / share when needed

1. Choose reporting scope. Show dated milestones separately from current open work.
2. Open source records to check their outcomes, owners, files and decision history.
3. Export the available CSV, Excel or PDF/print view. Record actual external sharing where relevant.

**Files and communication:** Exports are snapshots of source records. Keep the source links and reporting period clear; an export does not replace an approved agreement, receipt or final report PDF.

**Complete when:** The displayed totals reconcile to their records and the exported scope is clear.

**Confirm / development note:** This is not Daily work report, which is a common employee option and outside this guide. Operational reports should not attribute a manager's approval to LM as work performed.

## Source and scope

Sidebar labels and routes checked against iots-app/core-portal/frontend/src/features/employee-workspace/components/EmployeeWorkLayout.jsx and features/operations/module-routes.js. Workflows use transcripts/leadmanager.txt, the staff KRA workbook and subsequent user clarifications. The transcript ends mid-sentence in the royalty demonstration. This guide does not independently verify the audio.
