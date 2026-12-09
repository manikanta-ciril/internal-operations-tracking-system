# Lead workflow implementation — 9 December 2026

## Intent and boundaries
- Update live role-specific workflows; do not edit OperationsHub.jsx or redesign Operations overview.
- Preserve CRM read-only source, collection authorization/proof gates, attendance, existing records and routes.
- User transcript path outside the project does not exist; use project transcripts/leadmanager.txt and Business-CRM/ciril_crm_detail.pdf.
- Checkpoint: checkpoint/before-lead-workflow-2026-12-09.

## Confirmed decisions
- GM/SM reviews refined market-report content before Coordinator receives it.
- Coordinator assigns Designer; design outputs and corrections stay linked to the report.
- Three publications: Office (2), Retail (4), Logistic And Warehouse (6).
- Quantity rule configurable: per publication / combined total / not confirmed. Vendor distributes; LM coordinates.
- Fourth Saturday: Land and Logistic And Warehouse together.
- Audit schedules manually configurable; no fixed monthly/quarterly auto-assignment.
- Routine review closes with the responsible reviewer; do not forward every operation to Chairman.
- Chairman retains collections decisions, agreement signature action and final PDF approval.

## Build batches
1. Versioned operational types for listing intake, enquiry forwarding, meetings, annual report, design and BDE prospects. Legacy types remain readable.
2. Stage-specific review authority, immutable approved PDF binding, parent-linked files/actions, quantities and distribution validation.
3. Role navigation, lean forms, explicit next action/owner, report production panel and review/file links.
4. Agreement independent signatures and Legal/GM handoff, keeping old records readable.
5. Tests: policies, routes, role visibility, returned/resubmitted work, receipts regression, daily inbox and responsive UI.

## Files / progress
- Implemented backend workflow version 2, role navigation, lean record forms, report production panel, quantity/delivery editor, and independent agreement signature tracking.
- Existing unversioned records retain their earlier approval path. Operations overview remains unchanged.
- No operational data reset performed. Database acceptance fixtures are removed after the test.

## Walkthrough
1. Lead/Operations Manager opens Market reports and creates an annual report, selects participating offices and the Coordinator. Linked office input records start at To request. Record the actual request, receive the member file, request corrections where needed, then accept each input.
2. Attach refined content and submit Content review. GM/SM approves or returns it. Approval makes the report available to the selected Coordinator.
3. Coordinator assigns a Graphic Designer with a brief and deadline. Designer uploads the PDF and submits it; Coordinator returns corrections or approves the completed assignment. Use the approved design PDF on the report.
4. Complete GM/SM draft review, then Chairman final PDF approval. Approval binds to the file version. Replacing the refined content sends work back to Content review; replacing the final PDF invalidates downstream PDF review.
5. Confirm the minimum-copy policy and office quantities, vendor contact and handoff date. Record actual dispatch, delivery, damage and evidence. Shortfalls prevent closure. Vendor distribution remains external; Lead/Operations Manager records coordination.
6. GM/SM prepares a membership agreement and hands it over for signatures. Member and Chairman signature evidence are recorded separately against the draft. Upload the combined signed copy; GM/SM confirms it. A replacement draft resets signatures without deleting prior evidence.
7. BDE records prospective-office outreach and interest. GM/SM owns discussion and onboarding decisions. Link the resulting member office before closing onboarding.
8. Listings record actual property intake and publication evidence. Enquiries record forwarding and replies. Meetings record actual attendance, minutes and next actions. Quarterly summaries load authorised CRM leads for the selected quarter, office and vertical.
9. Audit schedules remain manually configurable, including the next date. Selecting a frequency records the plan; it does not automatically create recurring tasks. Routine audit and conference work ends with GM/SM review.

## Verification
- Backend policy/route workflow suite passed, including return/resubmit, evidence gates, routine GM review and legacy approval compatibility.
- Real local SQL test passed for distinct Lead Manager, GM/SM, Coordinator, Designer, Chairman and BDE accounts. Temporary test records and files are cleaned up.
- New UI fixture checks passed: annual report, quantities, listing intake, joint meeting, prospect outreach, Coordinator assignment and Designer access, desktop/mobile overflow.
- Existing operations UI regression passed: communications, follow-up completion, corrections, routine approval, delivery and archive.
- Existing agreement UI regression passed: upload interactions and legacy three-role flow.
- Production frontend build passed (existing large-bundle warning remains).
- Hallmark static CSS review: no failures or warnings. Its browser render tier was unavailable; project Playwright supplied rendered checks.

## Acceptance still needed
- Walk through the new screens using actual signed-in accounts. The native browser host was unavailable in this session; automated UI fixtures and SQL tests are not a substitute for user acceptance.
- Email, WhatsApp, Zoom, portal publication and vendor distribution are recorded as external actions; IOTS does not send or execute them.
- Existing collection approval rules remain in their dedicated ledger; agreement signatures do not approve money.
- New report offices added after initial creation need a linked office-input record created explicitly; initial creation generates the selected office inputs automatically.
