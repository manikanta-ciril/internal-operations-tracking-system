# Leave management delivery

## Confirmed policy

- Jan–Dec allowance: 12 casual, 12 sick and 15 paid days.
- Full annual allowance after six calendar months of probation; no prorating.
- Monday–Saturday count; Sundays do not. Informational holiday listings do not override CIRIL working-day rules.
- Employees can request today or future working days after completing probation. Pending requests reserve allowance. Approved requests deduct it. Rejection or pending cancellation releases the reservation.
- No balance carries into another year. A cross-year request uses each year's separate allowance.
- Logging in or recording punches never cancels approved leave. Punch evidence remains independently available.

## Joining dates

| Employee | Joining date | Eligible from | Basis |
|---|---|---|---|
| Praneeth | 7 April 2025 | 7 October 2025 | Provided |
| Bhavani | 2 December 2025 | 2 June 2026 | Provided |
| Sai Deepthi | 22 October 2026 | 22 April 2027 | Provided |
| Deva Manikanta | 1 September 2026 | 1 March 2027 | Provided |
| Manasa | 10 March 2025 | 10 September 2025 | Provided correction |
| Ipsheeta | 11 April 2022 | 11 October 2022 | Provided correction |
| Harshitha | 25 August 2025 | 25 February 2026 | Provided |

Unknown joining dates remain unset. GM/SM or Chairman can record them under Attendance, Employee leave and approvals. Changes are logged; dates conflicting with active leave are rejected. The migration inserts supplied profiles without overwriting existing dates on subsequent startups.

Confirmed dates above replace the earlier assumptions. `database/correct-leave-joining-dates.js` applies this explicit correction transactionally, records previous/new values, rejects active-leave conflicts and skips unchanged dates when rerun.

The profile shows a Since tag and a current-year total out of 39. This total subtracts approved leave only; pending reservations are labelled separately. Detailed per-type available balances still reserve pending days to prevent overspending. Plans and leave details are stacked beside the calendar with independent keyboard-accessible scrolling. Expand/Collapse changes the plans pane height without moving the calendar or resetting its state.

## Employee walkthrough

1. Sign in through the existing authentication flow. Open Attendance.
2. Select today's date or a future date. Choose Request leave, immediately before Add plan.
3. Choose Casual, Sick or Paid, start/end dates and reason. Send leave request.
4. Pending leave appears on the calendar with a dashed outline. The request shows reviewer status and dated history.
5. Read balances below the calendar. Each type shows annual entitlement, approved days, pending days and remaining available days with the requested red-to-green meter.
6. Cancel your own pending request if needed. Approved requests remain read-only for employees.

## Review walkthrough

1. GM/SM opens Requests & approvals. Leave requests opens by default, with Awaiting my review selected. Existing work requests remain in their own tab.
2. Select a table row, or focus it and press Enter. The detail dialog shows employee, requested timestamp, dates, working-day count, reason, joining date, eligibility, annual balance and history.
3. Choose Approve leave for a direct final decision, Reject with a reason, or Request Chairman approval with a reason.
4. Chairman opens Requests & approvals from the sidebar and approves or rejects only requests awaiting Chairman. Forwarding reserves leave but does not count as approved leave.
5. The employee and GM/SM receive normal notification-pane entries. Leave events do not generate blocking assignment popups.
6. When the only GM/SM requests personal leave, it goes to Chairman. Nobody can approve their own request.

All requests and My requests retain decided records. Older pending records remain visible regardless of their year. The dialog offers a balance-year selector for cross-year requests. Successful decisions refresh the displayed balance; stale writes, self-approval and repeat approval are rejected. If the decision saves but the refresh fails, the UI reports that distinction and disables further decisions until data reloads. Attendance remains an alternative view of the same leave records.

## Data and safeguards

- `employee_leave_profiles`: employee ID, joining date, assumed flag and update timestamp.
- `employee_leave_requests`: UUID, employee ID, revision, creation timestamp and payload with charged working dates and append-only decision history.
- GET `/api/auth/workspace/leaves?year=2026`: own records; GM/SM and Chairman can view team records.
- POST same path: request, cancel, approve, reject, escalate or management joining-date update.
- Existing authenticated session and attendance-entry requirements stay intact. This feature does not introduce a separate leave-only sign-in bypass.
- Employee row locking serializes balance checks and writes. Overlap, insufficient allowance, incomplete probation, self-review, stale revision and incorrect review stage are rejected.
- Requests and notifications commit together in the existing transaction. No email sending or external payroll integration.

## Verification and boundaries

Focused policy/API tests and component browser tests cover probation boundaries, month-end/leap calculations, annual balances, Sunday exclusion, cross-year allocation, overlapping requests, stale revisions, access boundaries, GM/SM escalation, Chairman approval and responsive layout. Fixtures remain outside live workflow tables.

Half-days, medical attachments, manager revocation of approved leave, payroll deductions and carry-forward rules are outside this change. The existing contribution heatmap remains office-evidence based; leave status appears in the detailed attendance calendar.

## File trail

- Backend: `database/migrate-leaves.js`, `src/calendar/leave-policy.js`, `src/calendar/leaves.js`, route registration and startup migration.
- Frontend: `LeaveManagement.jsx`, `leaves.css`, `AttendancePage.jsx`, additive toolbar slot in `PlansCalendar.jsx`.
- Tests: `test-leaves.cjs`, `test-leave-api.cjs`, `leaves.ui.mjs`.

## Delivery verification, 8 December 2026

- 58 backend tests passed across leave policy/API and existing inbox, operations and agreement regressions.
- Headless Edge component test passed: request-before-plan order, request, pending calendar marker, GM/SM escalation, Chairman approval and mobile overflow checks.
- Frontend production build passed. Existing large-bundle advisory remains.
- Hallmark source scan: zero failures, reflex findings or warnings. Its render tier lacked puppeteer-core; Playwright supplied desktop/mobile captures instead. Independent finish review: ship.
- Additive migration applied; API restarted and readiness returned true. Live leave-request count remained zero.
- System Design template cloned and schema-validated; Desktop DOCX/PDF rendered and checked, six pages, no unfilled placeholders. Reference SHA-256 unchanged.
- Real employee/GM/Chairman account acceptance and payroll integration were not exercised.

### Joining-date and layout refinement

- Confirmed corrections applied to live profiles with before/after audit entries; rerunning the correction script made no additional changes.
- Six leave policy/API tests passed with the corrected probation dates. Browser tests passed for Since tags, approved-only total, immediate pending-label refresh, expand/collapse, genuine scrolling with seven plans, both scroll regions, mobile layout and role decisions.
- Production build and source style checks passed. Independent finish review: ship. Desktop guide regenerated and rendered with confirmed dates.

### Requests and approvals integration

- Fixed `/requests` routing, which previously displayed task requests without the leave ledger. Employee, GM/SM and Chairman now use the same leave table and row detail dialog. Work-request functionality remains separate and available.
- Tested manager direct approval, forwarding with a required note, Chairman approval, keyboard row access, mobile dialog layout, actual balance refresh and repeat-approval protection.
- Market Reports summary now has exactly four cards in order: Requested, Awaiting Report, Received, Overdue follow-ups. Requested counts recorded CIRIL requests; Awaiting Report excludes received/closed work; Received includes recorded receipts; overdue follow-ups require an actual open follow-up date before today. Legacy report projects do not inflate office report counts.
- Verification: 44 focused backend/regression tests, the summary-count unit test and both operational/leave browser suites passed. Production build passed; API readiness passed after restart. Independent dialog finish review: ship. Source lint has zero failures/reflex findings; its success-copy warning is a false positive because decisions post to the authenticated API before success is shown. No live test requests were created.
