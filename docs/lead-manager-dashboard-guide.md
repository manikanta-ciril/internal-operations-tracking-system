# Lead Manager Dashboard

8 December 2026. Implementation and account acceptance guide.

## A. Navigation and everyday workflow

CRM: Operations overview. Member Offices: Offices directory, Office memberships, My assigned leads, Market reports, Membership agreements and DBMS subscriptions. Office Space portal: Listings and Enquiries. Operations: Call coordination, Quarterly lead exchange, Printing & conferences, Conferences, Member audits, Decisions and instructions, Follow-up calendar and Operational reports. Existing workspace pages remain available.

1. Open the module or office workspace. Create a record with type, title, office/vertical where required, owner, due date and instructions. Management can assign another employee; the Lead / Operations Manager creates work for their own account.

2. Record actual communication: date, channel, contact, outcome and discussion notes. Schedule the agreed next action and due date. A callback survives intermediate stage changes until Complete follow-up or terminal closure.

3. Upload evidence with drag and drop or Browse. Operations accepts one file up to 10 MB; agreements retain their 2 MB limit. Each upload creates a version rather than overwriting earlier evidence.

4. Complete stage offers only permitted next stages. Missing requirements remain visible. At a review gate, Send to GM/SM transfers the current action to the reviewer while retaining the assigned employee.

5. GM/SM approves and sends the work to the Chairman, or returns it with a reason and due date. Correct the same source and resubmit. Critical content replacement after final approval returns to the appropriate review gate.

6. Chairman records final approval or returns the work to GM/SM. Final approval completes the review without another GM/SM approval. GM/SM receives a pane notification; the assigned Lead Manager receives both a pane notification and an acknowledgement popup.

7. Completion/archive retains the documents, communication and dated history. Relevant work appears in shared tasks and management actions; own events feed daily activity. Only current assignments and the Lead Manager final Chairman approval require popups. Other updates stay in notifications. Popup acknowledgement and notification read state are independent; neither completes work.

Direct Chairman instruction: create Decisions and instructions, assign the employee, enter purpose/instructions and due date. GM/SM sees progress. Coordinated instruction: Chairman assigns GM/SM; GM/SM records coordination and reassigns the employee. Original instruction and decisions stay in History.

## B. Existing workflows retained and extended

Offices directory: profile cards, normalized case-insensitive verticals, intersection filtering, zones, minimal authorized edits and manual creation. Open office workspace adds a structured profile and linked operational work, communications, agreements and authorized annual memberships.

Office memberships: select office and annual year, open details, follow up and raise collection. Lead / Operations Manager submits proof; GM/SM verifies or returns; Chairman approves or returns. Only approved receipts reduce approved balance. DBMS fees are separate.

My assigned leads: existing CRM grants, lead details and royalty receipt review remain unchanged. Member contact history retains outcome and next follow-up. Deal stage and payment review stay independent.

Agreements: type/prepared date, annual dates, draft/supporting versions, internal GM/SM review, coordinated Legal response, Chairman escalation, sent recipient/channel/date, acknowledgement, partial signature, signed-copy verification, final document and archive. Renew agreement creates the next contiguous annual term. Linked renewal dates and type cannot later be changed to break that chain.

Tasks and daily report: source events for the selected day appear in scrollable cards grouped as Member Offices, Office Space portal and Operations. Cards retain source links, actual timestamps, outcomes and captured field labels. Include assigned work in report uses the existing report builder and avoids identical included lines. DBMS payment audit events also feed daily work. Seen alerts are not completed work; older deadlines stay in the calendar.

Overview: period record activity, current action ownership, module/vertical counts, urgent sources and agreement/member snapshot. Membership remains office-wide across verticals. Financial source workspace is retained separately. Operational CSV/Excel/print-to-PDF does not replace financial ledgers.

## C. Module-by-module instructions and required gates

## DBMS subscriptions | /crm/dbms-subscriptions

Start with the member office cards. Open an office and record introduction, contact and interest. Interested offices proceed to the DBMS agreement, annual dates and signed document review. GM/SM sets the subscription fee. Employee reports payment, GM/SM verifies proof and Chairman previews and approves or returns it. Approved amounts, pending receipts and outstanding balances remain in a separate DBMS ledger. Activation requires the settled approved fee and access reference, then schedules annual renewal. Billed dates cannot change; create the next annual term.

DBMS office subscription: Not discussed → Introduced → Interested → Agreement pending → Payment pending → Active → Archived.

Create with title, owner and due date; member office. Fields: Member contact, Contact details, Introduced / discussed on, Member requirements / interest notes, Subscription starts, Subscription ends, DBMS agreement reference, Agreement signed on, DBMS subscription / access reference.

Before completing Not discussed: Member contact, Introduced / discussed on.

Before completing Introduced: Member requirements / interest notes.

Before completing Agreement pending: DBMS agreement reference, Agreement signed on, Subscription starts, Subscription ends, document Signed DBMS agreement.

GM/SM review gates: Agreement pending. GM/SM can approve and send to Chairman, return with reason, or request a Chairman decision. Final approval is recorded by Chairman.

Exceptions: Not interested, Deferred. Record reason; resume only after resolving it.

## Market reports | /crm/market-reports

CIRIL requests or receives a report from a specific member office. Choose Month, Quarter, Half-year, Year or Other and the period. A monthly period uses YYYY-MM. Record Requested with request date or Received with received date. Record received report updates a request. Creation timestamp and event snapshots are server-owned. No inter-office request, distribution, production workflow or Additional record details panel is needed. Earlier project records remain readable for history.

Member market report: Requested → Received → Closed.

Create with title, owner and due date; member office. Fields: Reporting cycle (required), Report period (required), CIRIL requested on, CIRIL received on, Member contact, Contact details.

Before completing Requested: CIRIL requested on.

Before completing Received: CIRIL received on.

## Printing and stationery | /operations/printing-conferences

Keep vendor directory and print orders distinct. Link vendor/conference deliverable; retain specifications, quantity, quotations, proof, artwork, quality/damage, delivery and invoice reference. Operational approval cannot move money.

Printer / vendor: Active → Archived.

Create with title, owner and due date. Fields: Contact person, Contact details, Reporting period, CRM lead IDs, Related operational record, Requirements and background, Vendor name (required), Vendor email, Vendor phone, Vendor address, Services offered.

Print order: Request received → Requirements confirmed → Artwork ready → Quotation received → Proof approval → Printing → Quality check → Delivery → Closed.

Create with title, owner and due date. Fields: Contact person, Contact details, Reporting period, CRM lead IDs, Related operational record, Requirements and background, Material (required), Required quantity (required), Size, material and finish (required), Printer / vendor, Order date, Vendor confirmation date, Quoted INR amount, Expected delivery, Actual delivery, Delivered quantity, Damaged / incorrect quantity, Quality / replacement notes, Vendor invoice reference.

Before completing Requirements confirmed: Required quantity, Size, material and finish, Printer / vendor.

Before completing Artwork ready: document Approved artwork.

Before completing Quotation received: Quoted INR amount, document Quotation.

Before completing Proof approval: document Print proof.

Before completing Quality check: Delivered quantity, Damaged / incorrect quantity, Quality / replacement notes.

Before completing Delivery: Actual delivery, document Delivery evidence.

GM/SM review gates: Quotation received, Proof approval, Quality check. GM/SM can approve and send to Chairman, return with reason, or request a Chairman decision. Final approval is recorded by Chairman.

## Call coordination | /operations/call-coordination

Choose vertical call, client call or client profile. Log actual contact outcome and requirements, then the agreed callback. Profiles become active work only when a follow-up is scheduled. Calls can link lead, office, listing or enquiry.

Vertical call: Planned → Contact attempted → Follow-up → Outcome recorded → Closed.

Create with title, owner and due date; CRM vertical. Fields: Contact person, Contact details, Reporting period, CRM lead IDs, Related operational record, Requirements and background, Call date (required), Call purpose (required), Call outcome, Information received, Agreed actions, Related listing.

Before completing Planned: Contact person, Call outcome.

Before completing Contact attempted: Contact person, Call outcome, Information received.

Before completing Outcome recorded: Agreed actions.

Client call: New enquiry → Initial contact → Requirement understood → Office coordination → Follow-up → Outcome recorded → Closed.

Create with title, owner and due date; CRM vertical. Fields: Contact person, Contact details, Reporting period, CRM lead IDs, Related operational record, Requirements and background, Client profile, Client name (required), Call date (required), Client requirement (required), Location preference, Budget reported by client, Enquiry source, Related listing, Call outcome, Agreed actions / final outcome.

Before completing Initial contact: Contact person, Call outcome.

Before completing Requirement understood: Client requirement.

Before completing Outcome recorded: Agreed actions / final outcome.

Client profile: Active → Archived.

Create with title, owner and due date. Fields: Contact person, Contact details, Reporting period, CRM lead IDs, Related operational record, Requirements and background, Client name (required), Business / property requirement (required), Location preference, Budget reported by client, Enquiry source, Related listing.

## Listings | /crm/listings

Manually log a listing you posted or updated on officespace.ciril.in. Include the actual posted date and URL, property name/type, member office, location/address, offered area, furnishing, rent/maintenance, amenities and work performed. The URL must be the actual HTTPS portal domain. IOTS records the work; it does not publish the listing.

Listing work log: Recorded → Closed.

Create with title, owner and due date; member office. Fields: Property name (required), Posted on (required), Office Space listing URL (required), Property type (required), City / location (required), Property address, Area offered, Area unit, Furnishing, Rent / price and maintenance, Amenities, Building and property details, Work performed (required).

## Enquiries | /crm/enquiries

Manually record communication with an external client or member office. Capture contact details, actual date/channel, requirement, location/budget/area, optional related listing, outcome and next follow-up. Member enquiries require the linked member office. No portal enquiry ID or legacy routing workflow is required. Future contact dates are rejected.

Client / member enquiry: Open → Follow-up → Closed.

Create with title, owner and due date. Fields: Client type (required), Client / member contact (required), Contact details (required), Contact date (required), Channel (required), Requirement / enquiry (required), Location preference, Budget / area needed, Related portal listing URL, Conversation outcome (required), Coordinating member contact.

Before completing Follow-up: Conversation outcome.

## Quarterly lead exchange | /operations/lead-exchange

One office/quarter/vertical summary for Retail, Land or Logistic And Warehouse. Link authorized CRM IDs, verify reporting eligibility and completeness. Generate quarterly report creates a retained CSV source version. GM/SM reviews before actual sharing/acknowledgement/archive.

Quarterly office summary: Preparation → Validation → Consolidation → Report prepared → Review → Ready to share → Shared → Acknowledged → Archived.

Create with title, owner and due date; member office; CRM vertical. Fields: Contact person, Contact details, Reporting period, CRM lead IDs, Related operational record, Requirements and background, Financial year starts (required), Financial-year quarter (required), Originating office, Receiving offices (required), Exchange date, Shared date, Recipients and channel, Recipient acknowledgement date, Duplicate / completeness checks.

Before completing Validation: CRM lead IDs, Originating office, Duplicate / completeness checks.

Before completing Report prepared: document Quarterly report.

Before completing Ready to share: Shared date, Recipients and channel, document Sharing evidence.

Before completing Shared: Recipient acknowledgement date.

GM/SM review gates: Review. GM/SM can approve and send to Chairman, return with reason, or request a Chairman decision. Final approval is recorded by Chairman.

## Conferences | /operations/conferences

Annual/zonal projects cover business statistics, raw presentation, designer revisions, reviews, final approval and confirmed Drive archive. Link printing and child deliverables for presentations, IDs, nameplates or pictures. Assigned designers can act on a child without parent/finance access.

Annual conference: Business data collection → Raw presentation → Designer coordination → Creative development → Review → Corrections → Final approval → Drive upload → Archived.

Create with title, owner and due date. Fields: Contact person, Contact details, Reporting period, CRM lead IDs, Related operational record, Requirements and background, Event date (required), Venue (required), Event location, Financial year starts (required), Participating offices, Business statistics period, Designer requirements, ID card / nameplate printing orders, Confirmed Drive folder URL, Drive upload confirmed on, Event picture archive URL.

Before completing Raw presentation: Business statistics period, document Source statistics, document Raw presentation.

Before completing Designer coordination: Designer requirements.

Before completing Creative development: document Creative artwork.

Before completing Final approval: document Final presentation.

Before completing Drive upload: Confirmed Drive folder URL, Drive upload confirmed on.

GM/SM review gates: Review, Final approval. GM/SM can approve and send to Chairman, return with reason, or request a Chairman decision. Final approval is recorded by Chairman.

Zonal conference: Business data collection → Raw presentation → Designer coordination → Creative development → Review → Corrections → Final approval → Drive upload → Archived.

Create with title, owner and due date. Fields: Contact person, Contact details, Reporting period, CRM lead IDs, Related operational record, Requirements and background, Zone (required), Event date (required), Venue (required), Financial year starts (required), Participating offices, Business statistics period, Designer requirements, Confirmed Drive folder URL, Drive upload confirmed on, Event picture archive URL.

Before completing Raw presentation: Business statistics period, document Source statistics, document Raw presentation.

Before completing Designer coordination: Designer requirements.

Before completing Creative development: document Creative artwork.

Before completing Final approval: document Final presentation.

Before completing Drive upload: Confirmed Drive folder URL, Drive upload confirmed on, Event picture archive URL.

GM/SM review gates: Review, Final approval. GM/SM can approve and send to Chairman, return with reason, or request a Chairman decision. Final approval is recorded by Chairman.

Conference deliverable: Requirements → Preparation → Designer / printer coordination → Review → Approved → Delivered → Archived.

Create with title, owner and due date. Fields: Contact person, Contact details, Reporting period, CRM lead IDs, Related operational record, Requirements and background, Conference project (required), Deliverable (required), Required quantity, Requirements, Related printing order, Delivery confirmed on, Uploaded file / Drive URL.

Before completing Review: document Deliverable.

Before completing Approved: Delivery confirmed on.

GM/SM review gates: Review. GM/SM can approve and send to Chairman, return with reason, or request a Chairman decision. Final approval is recorded by Chairman.

## Member audits | /operations/member-audits

Choose stationery, website or LinkedIn. Record observations, evidence and corrective owner/action/date. Recheck with evidence; unresolved Not checked or Needs correction items block verification. GM/SM confirms closure; prior findings stay in history.

Stationery audit: Not started → In progress → Evidence required → Findings recorded → Corrections requested → Awaiting member response → Verification pending → Completed.

Create with title, owner and due date; member office. Fields: Contact person, Contact details, Reporting period, CRM lead IDs, Related operational record, Requirements and background, Audit date (required), Material inspected, Observations and deficiencies, Corrective action requested, Member correction owner, Recheck date, Recheck findings.

Before completing Evidence required: document Audit evidence.

Before completing Findings recorded: Observations and deficiencies.

Before completing Corrections requested: Corrective action requested, Member correction owner, Recheck date.

Before completing Verification pending: Recheck findings, document Recheck evidence.

GM/SM review gates: Verification pending. GM/SM can approve and send to Chairman, return with reason, or request a Chairman decision. Final approval is recorded by Chairman.

Checklist: Business card details, Letterhead details, Logo and CIRIL branding, Contact information, Office address, Approved design format, Other stationery.

Website audit: Not started → In progress → Evidence required → Findings recorded → Corrections requested → Awaiting member response → Verification pending → Completed.

Create with title, owner and due date; member office. Fields: Contact person, Contact details, Reporting period, CRM lead IDs, Related operational record, Requirements and background, Audit date (required), Website inspected (required), Observations and deficiencies, Corrective action requested, Member correction owner, Recheck date, Recheck findings.

Before completing Evidence required: document Audit evidence.

Before completing Findings recorded: Observations and deficiencies.

Before completing Corrections requested: Corrective action requested, Member correction owner, Recheck date.

Before completing Verification pending: Recheck findings, document Recheck evidence.

GM/SM review gates: Verification pending. GM/SM can approve and send to Chairman, return with reason, or request a Chairman decision. Final approval is recorded by Chairman.

Checklist: Office identity, Contact details, Office address, Logo and CIRIL affiliation, Website access, Important pages, Contact page, Property information, Broken links, Outdated content, Information consistency.

LinkedIn audit: Not started → In progress → Evidence required → Findings recorded → Corrections requested → Awaiting member response → Verification pending → Completed.

Create with title, owner and due date; member office. Fields: Contact person, Contact details, Reporting period, CRM lead IDs, Related operational record, Requirements and background, Audit date (required), Company page inspected (required), Observations and deficiencies, Corrective action requested, Member correction owner, Recheck date, Recheck findings.

Before completing Evidence required: document Audit evidence.

Before completing Findings recorded: Observations and deficiencies.

Before completing Corrections requested: Corrective action requested, Member correction owner, Recheck date.

Before completing Verification pending: Recheck findings, document Recheck evidence.

GM/SM review gates: Verification pending. GM/SM can approve and send to Chairman, return with reason, or request a Chairman decision. Final approval is recorded by Chairman.

Checklist: Company page available, Organisation name, Logo, Cover image, Description, Website link, Contact information, CIRIL branding where applicable, Recent activity, Company information, Outdated details.

## Decisions and instructions | /operations/instructions

Management issues instructions directly or through GM/SM. Employee records progress and evidence, then submits completion for review. Reassignment retains the original decision.

Management instruction: Assigned → In progress → Submitted → Completed.

Create with title, owner and due date. Fields: Contact person, Contact details, Reporting period, CRM lead IDs, Related operational record, Requirements and background, Purpose (required), Required outcome (required), Original decision reference, Work outcome.

Before completing Submitted: Work outcome.

GM/SM review gates: Submitted. GM/SM can approve and send to Chairman, return with reason, or request a Chairman decision. Final approval is recorded by Chairman.

## D. Three-account acceptance tests

## T01 Routine review

Employee creates conference deliverable linked to a project, selects type, uploads evidence and progresses to Review. Send to GM/SM. Manager approves and sends to Chairman. Chairman approves finally; GM gets pane notification and LM gets pane plus popup. Employee progresses to Approved, records delivery date, then Delivered/Archived. Expect one source, retained files and final archived version.

## T02 Returned work

GM/SM returns a review with correction and due date. Employee acknowledges, corrects/uploads and resubmits. Expect same source, both versions, return note and current manager owner.

## T03 Chairman escalation

GM/SM sends review to Chairman. Chairman approves finally or returns to GM/SM. Final approval ends that review; no duplicate manager approval is needed. GM gets notification and LM gets notification plus popup. Returned work remains with GM/SM for coordination. Actual delivery is still recorded separately.

## T04 Both instruction directions

Chairman assigns employee directly; verify employee task/alert and manager visibility. Repeat assigning GM/SM first, then manager reassigns employee. Expect original instruction and all assignment events.

## T05 Callback

Log call with actual contact/outcome/notes and next action. Complete an intermediate stage. Expect callback retained. Complete follow-up with outcome note. Expect history retained. Future contact date must be rejected.

## T06 Market reports

Create a monthly CIRIL request for one office and YYYY-MM period. Verify immutable creation time. Use Record received report with actual received date. Create a directly received report for another office. Confirm no distribution/member receipt confirmation controls or Additional record details panel. Duplicate office/period request is rejected.

## T07 Listing and enquiry

Record a posted listing with its real Office Space URL and property/work details. Log an external client enquiry and a member office conversation with outcomes and callbacks. Verify neither requires a portal enquiry ID nor offers legacy rerouting. No deal or royalty is automatically inferred.

## T08 Annual agreement

Draft, internal review, send, acknowledgement, partial signature if needed, signed-copy review and final verification. Renew: expect previous end+1 day and 12-month term. Attempt changing linked renewal dates/type: rejected.

## T09 Membership money

On annual office detail, assigned employee submits collection proof. GM/SM verifies, Chairman approves/returns. Correct and resubmit returned work. Expect only approved amounts reducing ledger balance and correct waiting owner.

## T10 Access and assignment

Unassigned employee opens another source/file: unavailable. Assign child deliverable to designer: child appears in tasks, parent remains restricted, retained link usable. New unauthorized parent/CRM link rejected.

## T11 Conflicts and retries

Save same source from two tabs: stale write conflicts. Replay same event: one event/file. Duplicate office/project request or quarterly office/vertical/cycle: conflict.

## T12 Approval content

After approval/progress, replace critical file. Expect return to review and current approval revoked. Downstream delivery evidence does not invent a content approval.

## T13 Audit recheck

Record failed checklist/evidence/member correction. Verification blocked while unresolved. Record recheck evidence and pass/not-applicable results; GM/SM confirms closure with prior finding retained.

## T14 Reports and daily work

Change month/FY/office/vertical including empty filters. Reset works. Seven master verticals remain available; membership office-wide. Older deadlines persist. Compare exports/source history and own Daily Report activity; acknowledgement does not complete task.

## E. PDF coverage and integration boundaries

Pages 1–13: existing directory, annual membership, assigned leads/royalty, communication and agreements retained; structured office workspace and agreement metadata, acknowledgement/final version/renewal extended.

Pages 14–20: DBMS coordination, report projects/member submissions, printing vendor/order pages added with persistent evidence and review.

Pages 21–33: vertical/client calls, client profiles, listing/enquiry coordination and quarterly exchange source reports added. GM/SM still verifies actual source scope.

Pages 34–42: annual/zonal projects, designer/printing deliverables and stationery/website/LinkedIn audit/rechecks added.

Pages 43–55: operational reports/exports/calendar, source relationships, role tasks, communication/history and daily activity integrated. This is workflow coverage, not a claim of pixel-identical PDF screens.

External email/WhatsApp, portal publication, DBMS account administration and Drive upload are logged confirmations. Existing financial reports retain their source workflows. Real three-account business acceptance, retention and deployment approval remain necessary.

## F. Local operation, backup and rollback

Use http://localhost:5174 and existing role accounts. Start_CIRIL_IOTS.bat starts/reuses CRM/API/database and IOTS/API/database/frontend. Stop_CIRIL_IOTS.bat provides controlled shutdown. No database directory deletion is needed.

New code is under backend/src/operations and frontend/features/operations. Additive schema is operations_records plus nullable unique membership_agreements.previous_agreement_id. Existing attendance, grants and payment approval logic remain in force.

Evidence lives in ignored local storage, including .local/operations-evidence. Back up database and files together. Git restores code, not records or uploaded evidence.

Rollback: preserve current database/evidence backup, git revert the delivery commit, then restart API/frontend. Leave additive tables/columns unless a separately reviewed migration is required. Do not reset the database to undo operational work.

Automated tests use in-memory SQL fixtures and temporary files. They do not approve real payments, contact members, publish listings or alter CRM source facts. Production account acceptance is separate.
