import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs';
const browser=await chromium.launch({channel:'msedge',headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}});
const ack=new Set(),errors=[];let fail=true;
page.on('pageerror',error=>errors.push(error.message));
const alerts=[{id:'a'.repeat(64),popupReason:'assignment',title:'New work assigned',recordTitle:'Sample membership',message:'Contact the member before the due date.',actorName:'GM/SM',at:'2026-12-07T09:00:00Z',path:'/crm/member-offices/123/2026'},{id:'b'.repeat(64),popupReason:'chairman-approval',title:'Chairman decision recorded',recordTitle:'Lead 42',message:'Collection approved.',actorName:'Chairman',at:'2026-12-07T10:00:00Z',path:'/crm/leads/42'}];
await page.route('**/api/auth/workspace/work-inbox**',route=>{
 if(route.request().method()==='POST'){
  if(fail){fail=false;return route.fulfill({status:503,json:{message:'Please retry acknowledgement.'}});}
  ack.add(route.request().postDataJSON().id);return route.fulfill({json:{acknowledged:true}});
 }
 return route.fulfill({json:{items:[{id:'lead:42',kind:'Assigned CRM lead',title:'Lead 42 / Sample client',status:'Assigned',path:'/crm/leads/42',nextAction:'Contact member',dueDate:null},{id:'membership:123-2026',kind:'Membership follow-up',title:'Sample membership / 2026',status:'Open',path:'/crm/member-offices/123/2026',nextAction:'Payment due',dueDate:'2026-12-08'}],alerts:alerts.filter(alert=>!ack.has(alert.id)),activity:[]}});
});
try{
 await page.goto('http://localhost:5174');
 await page.evaluate(async()=>{
  const React=(await import('/node_modules/.vite/deps/react.js')).default,dom=await import('/node_modules/.vite/deps/react-dom_client.js');
  const {Navigation}=await import('/src/shared/workspace/navigation-context.js'),{WorkInboxProvider,AssignedWorkGrid}=await import('/src/features/employee-workspace/WorkInbox.jsx');
  document.body.innerHTML='<div id="inbox-test"></div>';
  const style=document.createElement('style');style.textContent=':root{--surface:#fff;--ink:#202830;--muted:#62655f;--border:#e5e3dc;--gold-ink:#805c32}body{background:#f8f7f4;padding:24px;font:14px sans-serif}*{box-sizing:border-box}';document.head.append(style);
  const root=(dom.createRoot||dom.default.createRoot)(document.getElementById('inbox-test'));
  window.mountInbox=key=>root.render(React.createElement(Navigation.Provider,{value:{path:'/tasks',navigate:path=>{window.openedPath=path;}}},React.createElement(WorkInboxProvider,{key},React.createElement(AssignedWorkGrid))));
  window.mountInbox('one');
 });
 await page.getByRole('dialog').waitFor();
 await page.keyboard.press('Escape');assert.equal(await page.getByRole('dialog').count(),1);
 await page.getByRole('button',{name:'OK',exact:true}).click();await page.getByRole('alert').filter({hasText:'Please retry'}).waitFor();assert.equal(ack.size,0);
 await page.getByRole('button',{name:'OK',exact:true}).click();await page.getByRole('heading',{name:'Chairman decision recorded',exact:true}).waitFor();assert.equal(ack.size,1);
 fs.mkdirSync('test-results/work-inbox',{recursive:true});await page.screenshot({path:'test-results/work-inbox/acknowledgement.png'});
 await page.getByRole('button',{name:'OK and open record'}).click();await page.getByRole('dialog').waitFor({state:'detached'});assert.equal(await page.evaluate(()=>window.openedPath),'/crm/leads/42');assert.equal(ack.size,2);
 assert.equal(await page.locator('.linked-work-grid article').count(),2);
 await page.evaluate(()=>window.mountInbox('two'));await page.getByRole('button',{name:'Open record'}).first().waitFor();assert.equal(await page.getByRole('dialog').count(),0);
 await page.screenshot({path:'test-results/work-inbox/desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'test-results/work-inbox/mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('PASS: linked lead/membership cards, non-dismissible queued alerts, retry, explicit acknowledgement, persistence, direct navigation, mobile');
}finally{await browser.close();}
