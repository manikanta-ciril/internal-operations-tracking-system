import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:'msedge',headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on('pageerror',error=>errors.push(error.message));
await page.route('**/api/auth/workspace/work-inbox',route=>route.fulfill({json:{alerts:[],items:[{id:'membership:1-2026',kind:'Membership follow-up',title:'Sample member office / 2026',path:'/crm/member-offices/1/2026',status:'Contacted',nextAction:'Follow up on annual payment',instructions:'Confirm the payment date.',dueDate:'2026-12-09',assignedAt:'2026-12-07T08:00:00Z'}]}}));
try{
 await page.goto('http://localhost:5174');
 await page.evaluate(async()=>{
  const React=(await import('/node_modules/.vite/deps/react.js')).default,dom=await import('/node_modules/.vite/deps/react-dom_client.js');
  const {Navigation}=await import('/src/shared/workspace/navigation-context.js'),{WorkInboxProvider}=await import((await (await fetch('/src/features/tasks/TaskList.jsx')).text()).match(/from "([^"]*WorkInbox\.jsx[^"]*)"/)[1]),{default:TaskList}=await import('/src/features/tasks/TaskList.jsx');
  await import('/src/features/employee-workspace/styles/employee-work.css');await import('/src/features/creative-associate/workspace/styles/workspace.css');
  document.body.classList.add('ciril-employee-work');document.body.innerHTML='<div id="unified-test" class="employee-workspace"></div>';
  const style=document.createElement('style');style.textContent=':root{--surface:#fff;--surface-soft:#f8f7f4;--ink:#202830;--muted:#62655f;--border:#e5e3dc;--gold:#c09860;--gold-ink:#805c32;--gold-soft:#f1ebdf}body{background:#f8f7f4;margin:0;padding:24px;font:14px sans-serif}*{box-sizing:border-box}';document.head.append(style);
  const task={id:'TASK-01',title:'Prepare office brief',status:'Assigned',category:'Operations',brief:'Prepare the requested office brief.',due:'2026-12-10',assignedAt:'2026-12-07T08:00:00Z',versions:[],events:[]};
  let viewState={};
  const root=(dom.createRoot||dom.default.createRoot)(document.getElementById('unified-test'));
  function render(){const list=React.createElement(TaskList,{tasks:[task],employee:{name:'Lead & Operations Manager',activeRole:'lead-manager'},view:'work',now:new Date('2026-12-07T10:00:00Z'),onOpen:id=>{window.nativeOpened=id;},viewState,onViewChange:change=>{viewState={...viewState,...change};render();}});root.render(React.createElement(Navigation.Provider,{value:{path:'/tasks',navigate:path=>{window.sourceOpened=path;}}},React.createElement(WorkInboxProvider,null,list)));}
  render();
 });
 try{await page.getByRole('button',{name:'Sample member office / 2026, Open task'}).waitFor({timeout:8000});}catch(error){console.log(errors,await page.locator('body').innerText());throw error;}
 assert.equal(await page.locator('.task-collection .task-card').count(),2);
 assert.equal(await page.locator('.design-summary-card[data-kind="active"] strong').innerText(),'2');
 assert.equal(await page.getByText('Nothing here yet',{exact:true}).count(),0);
 assert.equal(await page.getByRole('heading',{name:'Assigned leads, memberships and reviews'}).count(),0);
 fs.mkdirSync('test-results/unified-work',{recursive:true});await page.screenshot({path:'test-results/unified-work/desktop.png',fullPage:true});
 await page.getByLabel('Search tasks').fill('Sample member');assert.equal(await page.locator('.task-collection .task-card').count(),1);
 await page.getByRole('button',{name:'Sample member office / 2026, Open task'}).click();assert.equal(await page.evaluate(()=>window.sourceOpened),'/crm/member-offices/1/2026');
 await page.getByLabel('Search tasks').fill('');await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'test-results/unified-work/mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('PASS: one task grid, combined counters, shared search, source navigation, no false empty state and mobile');
}finally{await browser.close();}
