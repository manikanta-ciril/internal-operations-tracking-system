import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [], requests = [];
page.on('pageerror', error => errors.push(error.message));
let actor = { id: 3, manager: false, oversight: false }, plans = [];
const balance = [{ type: 'Casual', annual: 12, entitlement: 12, remaining: 12, used: 0, pending: 0 }, { type: 'Sick', annual: 12, entitlement: 12, remaining: 12, used: 0, pending: 0 }, { type: 'Paid', annual: 15, entitlement: 15, remaining: 15, used: 0, pending: 0 }];
const employees = [{ id: 3, name: 'Sample employee', joinedDate: '2025-03-10', eligibleFrom: '2025-09-10', balances: balance }, { id: 2, name: 'GM/SM', joinedDate: '2022-04-11', eligibleFrom: '2022-10-11', balances: balance }];
await page.route('**/api/auth/workspace/leaves**', route => {
  if (route.request().method() === 'POST') {
    const body = route.request().postDataJSON();
    if (body.action === 'request') requests.push({ ...body, id: 'sample-leave', employeeId: 3, employeeName: 'Sample employee', status: 'Pending GM/SM', revision: 1, dates: [body.from], events: [{ status: 'Pending GM/SM', at: '2026-12-08T08:00:00Z', name: 'Sample employee', note: body.reason }] });
    else { const request = requests.find(item => item.id === body.id); request.status = body.action === 'approve' ? 'Approved' : 'Pending Chairman'; request.revision++; }
    return route.fulfill({ json: { saved: true } });
  }
  const derivedEmployees = employees.map(employee => ({ ...employee, balances: balance.map(item => {
    const matching = requests.filter(request => request.employeeId === employee.id && request.type === item.type);
    const used = matching.filter(request => request.status === 'Approved').reduce((sum, request) => sum + request.dates.length, 0);
    const pending = matching.filter(request => request.status.startsWith('Pending')).reduce((sum, request) => sum + request.dates.length, 0);
    return { ...item, used, pending, remaining: item.entitlement - used - pending };
  }) }));
  return route.fulfill({ json: { actor, employees: derivedEmployees, requests, year: '2026', today: '2026-12-08' } });
});
await page.route('**/api/auth/workspace/plans**', route => route.fulfill({ json: { plans, canEdit: true } }));
await page.route('**/api/auth/tasks**', route => route.fulfill({ json: { tasks: [], currentUser: { id: 3 } } }));
await page.route('**/api/auth/workspace/calendar/holidays**', route => route.fulfill({ json: { events: [] } }));
try {
  await page.goto('http://localhost:5174');
  await page.evaluate(async () => {
    const React = (await import('/node_modules/.vite/deps/react.js')).default;
    const dom = await import('/node_modules/.vite/deps/react-dom_client.js');
    const { Navigation } = await import('/src/shared/workspace/navigation-context.js');
    const { Workspace } = await import('/src/features/employee-workspace/context.js');
    const { default: AttendancePage } = await import('/src/features/employee-attendance/AttendancePage.jsx');
    const { default: ProfileLeaveSummary } = await import('/src/features/employee-attendance/ProfileLeaveSummary.jsx');
    for (const href of ['/src/features/employee-workspace/styles/workspace.css', '/src/features/employee-workspace/styles/profile.css', '/src/shared/ui/ui.css', '/src/features/employee-attendance/attendance-activity.css', '/src/features/creative-associate/workspace/styles/workspace.css']) { const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = href; document.head.append(link); }
    document.body.innerHTML = '<main class="employee-workspace" style="padding:24px"><div id="leave-test"></div></main>';
    const root = (dom.createRoot || dom.default.createRoot)(document.getElementById('leave-test'));
    window.mountLeaves = key => root.render(React.createElement(Navigation.Provider, { value: { path: '/attendance/2026-12-10', navigate() {}, href: path => path } }, React.createElement(Workspace.Provider, { value: { data: { punches: [], policy: { workingDays: [1, 2, 3, 4, 5, 6] } } } }, React.createElement(ProfileLeaveSummary, { key: `profile-${key}` }), React.createElement(AttendancePage, { key }))));
    window.mountLeaves('employee');
  });
  await page.getByRole('button', { name: 'Request leave', exact: true }).click();
  await page.getByLabel('Reason', { exact: true }).fill('Personal appointment');
  await page.getByRole('button', { name: 'Send leave request', exact: true }).click();
  await page.locator('.leave-record').waitFor();
  assert.equal(requests.length, 1);
  await page.locator('[data-date="2026-12-10"].leave-pending').waitFor();
  await page.getByText('Since 10 Mar 2025', { exact: true }).waitFor();
  await page.locator('.profile-leave-total small').filter({ hasText: '1 pending' }).waitFor();
  assert.equal(await page.getByRole('progressbar', { name: 'Total leave remaining after approved leave' }).getAttribute('aria-valuenow'), '39');
  assert.equal(await page.locator('.plans-side-stack>.leave-workspace').count(), 1);
  assert.equal(await page.locator('.plans-side-stack>.plans-day-pane').evaluate(node => getComputedStyle(node).overflowY), 'auto');
  assert.equal(await page.locator('.plans-side-stack>.leave-workspace').evaluate(node => getComputedStyle(node).overflowY), 'auto');
  const compactHeight = await page.locator('.plans-day-pane').evaluate(node => node.getBoundingClientRect().height);
  await page.getByRole('button', { name: 'Expand plans', exact: true }).click();
  assert(await page.locator('.plans-day-pane').evaluate(node => node.getBoundingClientRect().height) > compactHeight);
  await page.getByRole('button', { name: 'Collapse plans', exact: true }).click();
  const buttons = await page.locator('.attendance-calendar-actions button').allTextContents();
  assert.deepEqual(buttons, ['Request leave', 'Add plan']);
  fs.mkdirSync('test-results/leaves', { recursive: true });
  await page.screenshot({ path: 'test-results/leaves/desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: 'test-results/leaves/mobile.png', fullPage: true });
  actor = { id: 2, manager: true, oversight: false };
  await page.evaluate(() => window.mountLeaves('manager'));
  await page.getByRole('button', { name: 'Employee leave and approvals' }).click();
  await page.getByRole('button', { name: 'Request Chairman approval' }).click();
  await page.getByLabel('Decision note', { exact: false }).fill('Please confirm staffing coverage');
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await page.locator('.leave-record .leave-status').filter({ hasText: 'Pending Chairman' }).waitFor();
  actor = { id: 1, manager: false, oversight: true };
  await page.evaluate(() => window.mountLeaves('chairman'));
  await page.getByRole('button', { name: 'Employee leave and approvals' }).click();
  await page.getByRole('button', { name: 'Approve leave', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await page.locator('.leave-record .leave-status').filter({ hasText: 'Approved' }).waitFor();
  actor = { id: 3, manager: false, oversight: false };
  await page.evaluate(() => window.mountLeaves('employee-approved'));
  await page.locator('.profile-leave-total strong').filter({ hasText: '38 / 39 days' }).waitFor();
  plans = Array.from({ length: 7 }, (_, index) => ({ id: `plan-${index}`, title: `Scheduled work ${index + 1}`, category: 'Meeting', startsAt: '2026-12-10T08:00:00Z', endsAt: '2026-12-10T09:00:00Z', description: 'Review the assigned office work.' }));
  await page.evaluate(() => window.mountLeaves('employee-many-plans'));
  await page.locator('.plan-entry').last().waitFor();
  assert.equal(await page.locator('.plan-entry').count(), 7);
  assert(await page.locator('.plans-day-pane').evaluate(node => node.scrollHeight > node.clientHeight));
  assert(await page.locator('.leave-workspace').evaluate(node => node.scrollHeight > node.clientHeight));
  assert.deepEqual(errors, []);
  console.log('PASS: since tag, approved-only total, stacked scroll regions, plans expansion, request form, calendar markers, GM/SM escalation, Chairman approval, desktop and mobile.');
} finally { await browser.close(); }
