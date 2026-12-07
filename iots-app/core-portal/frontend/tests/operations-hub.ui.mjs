import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url),{harness}=require('../../backend/tests/operations-harness.cjs');
const fixture=harness(),resources=(await fixture.request('GET','/api/auth/operations',3)).body;
const browser=await chromium.launch({channel:'msedge',headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
page.on('pageerror',error=>errors.push(error.message));
await page.route('**/api/auth/**',route=>{
 const path=new URL(route.request().url()).pathname;
 return route.fulfill({json:path==='/api/auth/operations'?resources:path.includes('work-inbox')?{items:[{id:'legacy',title:'Earlier membership review',path:'/crm/member-offices/1001/2026',owner:'GM/SM',status:'In review',dueDate:'2026-09-01'}],activity:[],alerts:[]}:path==='/api/auth/crm/access'?{permissions:{lead:true},grants:[],employees:[]}:path.includes('/collections/overview')?{summary:{expectedCents:0,approvedCents:0,dueCents:0,pendingCents:0,pendingCount:0},permissions:{lead:true},reviewQueue:[]}:path.includes('office-directory')?{data:[{id:'1001',name:'First member office',zone:'South',location:'Hyderabad',verticals:'Office, Land'}]}:path.includes('member-offices')?{data:[]}:path.includes('membership-agreements')?{data:[]}: {data:[],meta:{total:0,last_page:1}}});
});
async function mount(view){
 await page.goto('http://localhost:5174');
 await page.evaluate(async view=>{
  const React=(await import('/node_modules/.vite/deps/react.js')).default,dom=await import('/node_modules/.vite/deps/react-dom_client.js'),{Navigation}=await import('/src/shared/workspace/navigation-context.js'),{default:Hub}=await import('/src/features/operations/OperationsHub.jsx'),{default:Office}=await import('/src/features/operations/OfficeWorkspace.jsx');
  document.body.innerHTML='<div id="hub" class="employee-workspace"></div>';
  const style=document.createElement('style');style.textContent='body{margin:0;background:#f8f7f4}.employee-workspace{--surface:#fff;--surface-soft:#f8f7f4;--ink:#202830;--muted:#62655f;--border:#e5e3dc;--gold:#c09860;--gold-soft:#f1ebdf;--gold-ink:#805c32;font:14px sans-serif;padding:24px}*{box-sizing:border-box}';document.head.append(style);
  (dom.createRoot||dom.default.createRoot)(document.getElementById('hub')).render(React.createElement(Navigation.Provider,{value:{path:'/crm/offices-directory/1001',navigate:()=>{}}},view==='office'?React.createElement(Office):React.createElement(Hub,{view})));
 },view);
 if(view==='office')await page.getByRole('heading',{name:'First member office',exact:true}).waitFor();else await page.locator('.ops-filters').waitFor();
}
try{
 await mount('overview');await page.getByText('Earlier membership review',{exact:true}).waitFor();
 await page.getByLabel('CRM vertical',{exact:true}).selectOption('3');await page.getByLabel('Member office',{exact:true}).selectOption('1002');
 await page.getByLabel('Reporting mode').selectOption('year');assert.equal(await page.getByLabel('CRM vertical',{exact:true}).inputValue(),'3');assert.equal(await page.getByLabel('Member office',{exact:true}).inputValue(),'1002');
 await page.getByRole('button',{name:'Reset filters'}).click();assert.equal(await page.getByLabel('CRM vertical',{exact:true}).inputValue(),'');
 fs.mkdirSync('test-results/operations',{recursive:true});await page.screenshot({path:'test-results/operations/overview-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'test-results/operations/overview-mobile.png',fullPage:true});
 await mount('calendar');await page.getByText('Earlier membership review',{exact:false}).waitFor();
 await mount('reports');await page.getByRole('heading',{name:'No records in this reporting scope'}).waitFor();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await mount('office');await page.getByRole('tab',{name:'Communication',exact:true}).click();await page.getByRole('heading',{name:'No operational communication recorded'}).waitFor();await page.getByRole('tab',{name:'Agreements',exact:true}).click();await page.getByRole('heading',{name:'No agreement assigned to your account for this office'}).waitFor();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);console.log('PASS: overview, independent period filters, retained office/vertical, legacy waiting owner, historical calendar, report empty state and mobile.');
}catch(error){console.error(errors);console.error((await page.locator('body').innerText()).slice(0,4000));throw error;}finally{await browser.close();}
