import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url),{harness}=require('../../backend/tests/operations-harness.cjs'),policy=require('../../backend/src/operations/policy'),files=require('../../backend/src/operations/files');
const app=harness(),browser=await chromium.launch({channel:'msedge',headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}});
let employeeId=3;const resultDir='test-results/coordinated-workflows';fs.mkdirSync(resultDir,{recursive:true});const errors=[];page.on('pageerror',error=>errors.push(error.message));
await page.route('**/api/auth/operations**',async route=>{
 const path=new URL(route.request().url()).pathname,response=await app.request(route.request().method(),path,employeeId,route.request().method()==='POST'?route.request().postDataJSON():undefined);
 await route.fulfill({status:response.statusCode,json:response.body||{}});
});
async function mount(path){
 await page.goto('http://localhost:5174');
 await page.evaluate(async initial=>{
  const React=(await import('/node_modules/.vite/deps/react.js')).default,dom=await import('/node_modules/.vite/deps/react-dom_client.js'),{Navigation}=await import('/src/shared/workspace/navigation-context.js'),{default:Page}=await import('/src/features/operations/OperationsPage.jsx');
  await import('/src/features/employee-workspace/styles/employee-work.css');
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
 await newRecord('/crm/market-reports','Annual report fixture');
 await chooseOffice('Offices providing inputs','First member office');await page.getByRole('button',{name:'Done',exact:true}).click();await page.getByLabel('Coordinator & Executive',{exact:true}).selectOption('6');await create();
 await page.getByRole('heading',{name:'Report publications and handoffs',exact:true}).waitFor();
 await page.getByRole('button',{name:'Update quantities and delivery',exact:true}).first().click();for(const id of [2,4,6])await page.getByLabel(`1001 ${id} ordered`,{exact:true}).fill('10');await page.getByLabel('Update notes',{exact:true}).fill('Confirm draft quantities for office follow-up.');await page.getByRole('button',{name:'Save update',exact:true}).click();await page.locator('dialog').waitFor({state:'detached'});
 await page.screenshot({path:resultDir+'/annual-desktop.png',fullPage:true});await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:resultDir+'/annual-mobile.png',fullPage:true});await page.setViewportSize({width:1440,height:1000});
 await newRecord('/crm/listings','Received property fixture');await chooseOffice('Member office','First member office');for(const [label,value] of [['Property name','Example office property'],['Received on',policy.today()],['Property type','Office'],['City / location','Hyderabad']])await page.getByLabel(label,{exact:true}).fill(value);assert.equal(await page.getByLabel('Published Office Space URL',{exact:true}).getAttribute('required'),null);await create();await page.getByText('Received',{exact:true}).first().waitFor();
 await newRecord('/operations/call-coordination','Joint vertical meeting fixture');await page.getByLabel('Meeting type',{exact:true}).selectOption('Vertical');await page.getByLabel('Monthly pattern',{exact:true}).selectOption('Land and Logistic And Warehouse: fourth Saturday');await page.getByLabel('Meeting date',{exact:true}).fill('2026-12-26');await page.getByLabel('Purpose / requirements',{exact:true}).fill('Quarterly opportunities and member coordination.');await create();await page.screenshot({path:resultDir+'/meeting-desktop.png',fullPage:true});
 employeeId=7;await newRecord('/operations/membership-expansion','Membership prospect fixture');for(const [label,value] of [['Prospect organisation','Example prospect'],['City / zone','Hyderabad'],['Contact person','Representative'],['Contact details','contact@example.test']])await page.getByLabel(label,{exact:true}).fill(value);await page.getByLabel('Source',{exact:true}).selectOption('Referral');await create();await page.screenshot({path:resultDir+'/bde-desktop.png',fullPage:true});
 employeeId=6;await newRecord('/operations/design-work','Conference design fixture');await page.getByLabel('Assigned employee',{exact:true}).selectOption('4');await page.getByLabel('Design brief',{exact:true}).fill('Prepare the assigned conference presentation.');await page.getByLabel('Required output',{exact:true}).fill('Reviewed presentation PDF');await create();
 employeeId=4;await mount('/operations/design-work');await page.getByRole('button',{name:'Open record',exact:true}).first().click();await page.locator('.ops-next-action').waitFor();await page.screenshot({path:resultDir+'/designer-desktop.png',fullPage:true});await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:resultDir+'/designer-mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('PASS: annual project and quantities; property intake; joint meeting; BDE prospect; Coordinator assignment; Designer access; desktop and mobile.');
}finally{await browser.close();}
