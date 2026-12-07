import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url),{apply}=require('../../backend/src/crm/lead-followup-policy');
const browser=await chromium.launch({channel:'msedge',headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}});
let user={id:3,name:'Lead & Operations Manager',lead:true},record={revision:0,history:[],open:{}};
const errors=[];page.on('pageerror',error=>errors.push(error.message));
await page.route('**/api/auth/crm/lead-followups/42',async route=>{
 if(route.request().method()==='POST'){const body=route.request().postDataJSON();assert.equal(body.revision,record.revision);apply(record,body,user);record.revision++;}
 return route.fulfill({json:{record,permissions:user}});
});
async function mount(){
 await page.goto('http://localhost:5174');
 await page.evaluate(async()=>{
  const React=(await import('/node_modules/.vite/deps/react.js')).default,dom=await import('/node_modules/.vite/deps/react-dom_client.js'),{default:Followups}=await import('/src/features/crm/LeadFollowups.jsx');
  await import('/src/features/employee-workspace/styles/employee-work.css');await import('/src/features/crm/crm.css');
  document.body.classList.add('ciril-employee-work');document.body.innerHTML='<main id="communication-test" class="employee-workspace"></main>';
  const style=document.createElement('style');style.textContent='body{margin:0;background:#f8f7f4}.employee-workspace{--card:#fff;--surface:#fff;--surface-soft:#f8f7f4;--ink:#202830;--muted:#62655f;--border:#e5e3dc;--gold:#c09860;--gold-soft:#f1ebdf;--gold-ink:#805c32;font:14px sans-serif;padding:24px}*{box-sizing:border-box}';document.head.append(style);
  (dom.createRoot||dom.default.createRoot)(document.getElementById('communication-test')).render(React.createElement(Followups,{leadId:'42',lead:{created_by:{organisation_name:'Giver member office'},organisation:{companyName:'Receiver member office'}}}));
 });
 await page.getByRole('heading',{name:'Communication history'}).waitFor();
}
try{
 await mount();await page.getByText('No member communication recorded yet.').waitFor();
 await page.getByRole('button',{name:'Log communication'}).click();
 await page.getByLabel('Contact date').fill('2026-12-01');await page.getByLabel('Channel',{exact:true}).selectOption('WhatsApp');
 await page.getByLabel('Member office',{exact:true}).fill('Receiver member office');await page.getByLabel('Contact person').fill('Member representative');
 await page.getByLabel('Outcome',{exact:true}).selectOption('Awaiting member response');await page.getByLabel('What was discussed?').fill('Requested confirmation of site visit availability.');
 await page.getByLabel('Next action',{exact:true}).fill('Confirm site visit date with member');await page.getByLabel('Follow-up due').fill('2026-12-15');
 await page.getByRole('button',{name:'Save communication',exact:true}).click();await page.locator('dialog').waitFor({state:'detached'});
 assert.equal(Object.keys(record.open).length,1);await page.getByText('WhatsApp · Awaiting member response',{exact:true}).waitFor();
 fs.mkdirSync('test-results/lead-followups',{recursive:true});await page.screenshot({path:'test-results/lead-followups/desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'test-results/lead-followups/mobile.png',fullPage:true});
 await page.getByRole('button',{name:'Close follow-up',exact:true}).click();await page.getByLabel('Closure notes').fill('Member confirmed the visit date.');await page.getByRole('button',{name:'Save communication',exact:true}).click();await page.locator('dialog').waitFor({state:'detached'});
 assert.equal(Object.keys(record.open).length,0);assert.equal(record.history.length,2);await page.getByText('Follow-up closed',{exact:true}).waitFor();
 user={id:1,name:'Chairman',chairman:true};await mount();assert.equal(await page.getByRole('button',{name:'Log communication'}).count(),0);assert.equal(await page.getByText('WhatsApp · Awaiting member response',{exact:true}).count(),1);
 assert.deepEqual(errors,[]);console.log('PASS: member contact, scheduled follow-up, retained history, closure reason, Chairman read-only view and mobile layout. No live fixture inserted.');
}finally{await browser.close();}
