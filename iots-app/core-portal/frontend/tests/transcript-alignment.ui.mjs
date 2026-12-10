import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url),{harness}=require('../../backend/tests/operations-harness.cjs'),policy=require('../../backend/src/operations/policy'),files=require('../../backend/src/operations/files');
const app=harness(),browser=await chromium.launch({channel:'msedge',headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}});
let employeeId=3;const resultDir='test-results/transcript-alignment';fs.mkdirSync(resultDir,{recursive:true});const errors=[];page.on('pageerror',error=>errors.push(error.message));
await page.route('**/api/auth/operations**',async route=>{
 const path=new URL(route.request().url()).pathname,response=await app.request(route.request().method(),path,employeeId,route.request().method()==='POST'?route.request().postDataJSON():undefined);
 await route.fulfill({status:response.statusCode,json:response.body||{}});
});
async function mount(path){
 await page.goto('http://localhost:5174');
 await page.evaluate(async initial=>{
  const React=(await import('/node_modules/.vite/deps/react.js')).default,dom=await import('/node_modules/.vite/deps/react-dom_client.js'),{Navigation}=await import('/src/shared/workspace/navigation-context.js'),{default:Page}=await import('/src/features/operations/OperationsPage.jsx');
  await import('/src/features/creative-associate/workspace/styles/workspace.css');await import('/src/features/employee-workspace/styles/employee-work.css');
  document.body.classList.add('ciril-employee-work');document.body.innerHTML='<main id="operations-test" class="employee-workspace"></main>';
  const style=document.createElement('style');style.textContent='body{margin:0;background:#f8f7f4}.employee-workspace{--surface:#fff;--card:#fff;--surface-soft:#f8f7f4;--ink:#202830;--muted:#62655f;--border:#e5e3dc;--gold:#c09860;--gold-soft:#f1ebdf;--gold-ink:#805c32;font:14px sans-serif;padding:24px;min-height:100vh}*{box-sizing:border-box}';document.head.append(style);
  const root=(dom.createRoot||dom.default.createRoot)(document.getElementById('operations-test'));
  function navigate(target){const [path,search]=target.split('?');window.history.replaceState(null,'',path+(search?'?'+search:''));root.render(React.createElement(Navigation.Provider,{value:{path,navigate}},React.createElement(Page,{key:path})));}navigate(initial);
 },path);
 await page.getByRole('heading',{level:1}).waitFor();await page.locator('.ops-loading').waitFor({state:'detached'});
}
async function action(name,fill){await page.getByRole('button',{name,exact:true}).first().click();if(fill)await fill();await page.getByLabel('Update notes',{exact:true}).fill('Checked the source and recorded the next action.');await page.getByRole('button',{name:'Save update',exact:true}).click();await page.locator('dialog').waitFor({state:'detached'});}
async function advance(stage){await action('Complete stage',()=>page.getByLabel('Next stage',{exact:true}).selectOption(stage));}
async function attach(){await action('Add document',async()=>{await page.getByLabel('Document category').selectOption('Deliverable');await page.getByLabel('Document',{exact:true}).setInputFiles({name:'deliverable.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n'+'test evidence '.repeat(2000))});});}

async function newRecord(path,title){await mount(path);await page.getByRole('button',{name:'New record',exact:true}).click();await page.getByLabel('Record title',{exact:true}).fill(title);}
async function create(){await page.getByLabel('Update notes',{exact:true}).fill('Test fixture only: record the next assigned action.');await page.getByRole('button',{name:'Create record',exact:true}).click();await page.locator('.ops-next-action').waitFor();}

async function chooseOffice(label,name){await page.getByRole('button',{name:label,exact:true}).last().click();await page.getByRole('option').filter({hasText:name}).click();}
try{
 await mount('/crm/dbms-subscriptions');
 await page.getByRole('button',{name:'Open office',exact:true}).first().click();
 await page.getByRole('button',{name:'Record discussion',exact:true}).click();
 assert.equal(await page.getByLabel('Record title',{exact:true}).count(),0);
 assert.equal(await page.getByLabel('Update notes',{exact:true}).count(),0);
 await page.getByLabel('Member interest',{exact:true}).selectOption('Interested');
 await page.getByLabel('Discussed on',{exact:true}).fill(policy.today());
 await page.getByLabel('Remarks',{exact:true}).fill('Demonstrated property imports and presentation exports. Member is interested.');
 const officeControl=await page.getByRole('button',{name:'Member office',exact:true}).boundingBox(),interestControl=await page.getByLabel('Member interest',{exact:true}).boundingBox();assert(Math.abs(officeControl.y-interestControl.y)<=1,'First-row office and interest controls must align.');
 for(const width of [1440,1024,768,390]){await page.setViewportSize({width,height:900});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:resultDir+'/dbms-form-'+width+'.png',fullPage:true});}
 await page.getByRole('button',{name:'Save discussion',exact:true}).click();await page.locator('.ops-next-action').waitFor();
 assert.equal([...app.state.records.values()].find(row=>row.payload.type==='coordination').payload.values.interest,'Interested');
 assert.equal(await page.getByText('DBMS subscription payments',{exact:true}).count(),0);
 await page.setViewportSize({width:1440,height:1000});
 let royalty={expectedCents:1600000,royaltyPercent:8,lgShareCents:6000000,lrShareCents:14000000,memberRevenueCents:20000000,expectedDate:policy.today(),receipts:[],audit:[],revision:0};
 const royaltyPolicy=require('../../backend/src/crm/royalty-coordination');let role='manager';
 await page.route('**/api/auth/crm/collections/6101',async route=>{
  const actor=role==='manager'?{id:2,name:'GM',manage:true}:role==='lead'?{id:3,name:'LM',lead:true}:{id:1,name:'Chairman',chairman:true};
  if(route.request().method()==='POST'){const body=route.request().postDataJSON();assert.equal(body.revision,royalty.revision);royaltyPolicy.apply(royalty,body,actor);royalty.revision++;}
  await route.fulfill({json:{record:royalty,permissions:actor}});
 });
 async function mountRoyalty(){
  await page.goto('http://localhost:5174');
  await page.evaluate(async()=>{const React=(await import('/node_modules/.vite/deps/react.js')).default,dom=await import('/node_modules/.vite/deps/react-dom_client.js'),{default:Page}=await import('/src/features/crm/Collections.jsx');await import('/src/features/creative-associate/workspace/styles/workspace.css');await import('/src/features/employee-workspace/styles/employee-work.css');await import('/src/features/crm/crm.css');await import('/src/features/employee-workspace/styles/workspace.css');document.body.classList.add('ciril-employee-work');document.body.innerHTML='<main class="employee-workspace" style="padding:24px" id="royalty-test"></main>';(dom.createRoot||dom.default.createRoot)(document.getElementById('royalty-test')).render(React.createElement(Page,{leadId:'6101'}));});
  await page.getByRole('heading',{name:'Royalty tracking',exact:true}).waitFor();
 }
 await mountRoyalty();
 await page.getByRole('button',{name:'Record accounts-verified payment',exact:true}).click();
 await page.getByLabel('Amount verified (INR)',{exact:true}).fill('6000');await page.getByLabel('Received date',{exact:true}).fill(policy.today());
 await page.getByLabel('Accounts statement / payment reference',{exact:true}).fill('Kolkata statement line 3');await page.getByLabel('Accounts verification notes',{exact:true}).fill('Accounts statement confirmed the payment.');
 await page.getByRole('button',{name:'Save changes',exact:true}).click();await page.locator('dialog').waitFor({state:'detached'});assert.equal(royalty.receipts[0].status,'Approved');
 assert.equal(royalty.expectedCents-royalty.receipts[0].amountCents,1000000);
 await page.getByRole('button',{name:'Edit royalty shares',exact:true}).click();await page.getByLabel('LG share (INR)',{exact:true}).fill('60000');await page.getByLabel('LR share (INR)',{exact:true}).fill('140000');await page.getByLabel('Reason',{exact:true}).fill('Confirmed agreed member shares');await page.getByRole('button',{name:'Save changes',exact:true}).click();await page.locator('dialog').waitFor({state:'detached'});
 const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Download royalty sheet',exact:true}).click();const download=await downloadPromise;await download.saveAs(resultDir+'/royalty-6101.xlsx');
 const ExcelJS=require('exceljs'),book=new ExcelJS.Workbook();await book.xlsx.readFile(resultDir+'/royalty-6101.xlsx');assert.equal(book.worksheets[0].getRow(2).getCell(9).value,10000);
 for(const actor of ['lead','chairman']){role=actor;await mountRoyalty();assert.equal(await page.getByRole('button',{name:'Record accounts-verified payment',exact:true}).count(),0);for(const width of [1440,390]){await page.setViewportSize({width,height:900});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:resultDir+'/royalty-'+actor+'-'+width+'.png',fullPage:true});}}
 const activity=[{id:'a1',recordTitle:'Member report',title:'Report received',message:'Office sent the requested input.',path:'/crm/market-reports/one',at:'2026-12-10T09:00:00Z'},{id:'a2',recordTitle:'Property listing',title:'Listing uploaded',message:'Published the member property.',path:'/crm/listings/two',at:'2026-12-10T10:00:00Z'}];
 await page.route('**/api/auth/workspace/work-inbox**',route=>route.fulfill({json:{activity,items:[{id:'operation:event',title:'Annual conference',calendarDate:'2026-12-20',dueDate:'2026-12-18',nextAction:'Prepare conference stationery',path:'/operations/conferences/event',owner:'You'}]}}));
 await page.goto('http://localhost:5174');
 await page.evaluate(async()=>{const React=(await import('/node_modules/.vite/deps/react.js')).default,dom=await import('/node_modules/.vite/deps/react-dom_client.js'),{Navigation}=await import('/src/shared/workspace/navigation-context.js'),{default:Page}=await import('/src/features/crm/MembershipReportActivity.jsx');await import('/src/features/employee-workspace/styles/workspace.css');document.body.classList.add('ciril-employee-work');document.body.innerHTML='<main class="employee-workspace" id="activity-test"></main>';window.included=[];(dom.createRoot||dom.default.createRoot)(document.getElementById('activity-test')).render(React.createElement(Navigation.Provider,{value:{path:'/report',navigate:()=>{},href:target=>target}},React.createElement(Page,{date:'2026-12-10',employeeId:3,onInclude:items=>window.included=items})));});
 await page.getByRole('heading',{name:'Assigned work recorded today',exact:true}).waitFor();
 await page.getByRole('checkbox').first().check();await page.getByRole('button',{name:'Include selected activity',exact:true}).click();assert.equal(await page.evaluate(()=>window.included.length),1);
 const rows=await page.evaluate(async()=>{const {reportRows}=await import('/src/features/daily-report/exportTools.js');return reportRows({date:'2026-12-10',entries:{},operationalEntries:window.included});});assert.equal(rows.length,1);assert.equal(rows[0][3],'Member report');
 await page.route('**/api/auth/workspace/plans**',route=>route.fulfill({json:{plans:[],canEdit:false}}));
 await page.goto('http://localhost:5174');
 await page.evaluate(async()=>{const React=(await import('/node_modules/.vite/deps/react.js')).default,dom=await import('/node_modules/.vite/deps/react-dom_client.js'),{Navigation}=await import('/src/shared/workspace/navigation-context.js'),{default:Page}=await import('/src/features/employee-plans/PlansCalendar.jsx');await import('/src/features/employee-workspace/styles/workspace.css');document.body.classList.add('ciril-employee-work');document.body.innerHTML='<main class="employee-workspace" id="calendar-test"></main>';(dom.createRoot||dom.default.createRoot)(document.getElementById('calendar-test')).render(React.createElement(Navigation.Provider,{value:{path:'/attendance',navigate:()=>{},href:target=>target}},React.createElement(Page,{date:'2026-12-20',employeeId:3,readOnly:true,onDateChange:()=>{}})));});
 await page.getByRole('link',{name:'Annual conference',exact:true}).waitFor();assert.equal(await page.getByText('Prepare conference stationery',{exact:true}).count(),1);
 assert.deepEqual(errors,[]);console.log('PASS: compact DBMS form, saved coordination, management-only accounts payment, partial balance, direct share save, Excel export, selectable daily-report rows, event-date calendar links and four responsive widths.');
}catch(error){console.error(errors);console.error((await page.locator('body').innerText()).slice(-2000));throw error;}finally{await browser.close();}
