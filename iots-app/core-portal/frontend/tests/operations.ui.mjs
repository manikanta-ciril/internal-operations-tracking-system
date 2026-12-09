import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url),{harness}=require('../../backend/tests/operations-harness.cjs'),policy=require('../../backend/src/operations/policy'),files=require('../../backend/src/operations/files');
const app=harness(),browser=await chromium.launch({channel:'msedge',headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}});
let employeeId=3;const errors=[];page.on('pageerror',error=>errors.push(error.message));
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
async function action(name,fill){await page.getByRole('button',{name,exact:true}).last().click();if(fill)await fill();await page.getByLabel('Update notes',{exact:true}).fill('Checked the source and recorded the next action.');await page.getByRole('button',{name:'Save update',exact:true}).click();await page.locator('dialog').waitFor({state:'detached'});}
async function advance(stage){await action('Complete stage',()=>page.getByLabel('Next stage',{exact:true}).selectOption(stage));}
async function attach(category='Deliverable'){await action('Add document',async()=>{await page.getByLabel('Document category').selectOption(category);await page.getByLabel('Document',{exact:true}).setInputFiles({name:'deliverable.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n'+'test evidence '.repeat(2000))});});}

async function chooseOffice(label,name){await page.getByRole('button',{name:label,exact:true}).last().click();await page.getByRole('option').filter({hasText:name}).click();}
try{
 await mount('/operations/call-coordination');await page.getByRole('heading',{name:'No records yet'}).waitFor();
 await page.getByRole('button',{name:'New record'}).click();await page.getByLabel('Record title').fill('Office vertical member follow-up');await chooseOffice('Member office','First member office');await page.getByLabel('Meeting type',{exact:true}).selectOption('Vertical');await page.getByLabel('Meeting date',{exact:true}).fill(policy.today());await page.getByLabel('Purpose / requirements',{exact:true}).fill('Confirm office requirements');await page.getByLabel('Meeting outcome',{exact:true}).fill('Office requirements discussed.');await page.getByLabel('Update notes',{exact:true}).fill('Contact the member office about available requirements.');await page.getByRole('button',{name:'Create record',exact:true}).click();
 await page.getByRole('button',{name:'Log communication',exact:true}).waitFor();
 await page.getByRole('tab',{name:/Communication/}).click();
 await action('Log communication',async()=>{await page.getByLabel('Recipient / contact').fill('Member representative');await page.getByLabel('Outcome',{exact:true}).fill('Connected');await page.getByLabel('Schedule next follow-up').check();await page.getByLabel('Next action',{exact:true}).fill('Confirm available office locations');});
 await advance('Held');await attach('Minutes of meeting');await advance('Minutes recorded');await action('Complete follow-up');await advance('Closed');
 const call=[...app.state.records.values()].find(row=>row.payload.module==='call-coordination');assert.equal(call.payload.stage,'Closed');assert.equal(call.payload.communications.length,1);
 const project=await app.request('POST','/api/auth/operations/records',2,{ownerId:3,eventId:crypto.randomUUID(),module:'conferences',type:'annual',title:'Annual conference project',dueDate:policy.today(),values:{eventDate:policy.today(),venue:'Conference venue',financialYear:'2026'},note:'Coordinate the annual conference deliverables.'});assert.equal(project.statusCode,201);
 await mount('/operations/conferences/new');await page.getByLabel('Record title').fill('Final conference presentation');await page.getByLabel('Deliverable',{exact:true}).selectOption('Presentation');await page.getByLabel('Conference project',{exact:true}).selectOption(project.body.id);await page.getByLabel('Update notes',{exact:true}).fill('Prepare the conference presentation for review.');await page.getByRole('button',{name:'Create record',exact:true}).click();await page.getByRole('button',{name:'Log communication',exact:true}).waitFor();
 await attach();await advance('Preparation');await advance('Designer / printer coordination');await advance('Review');await action('Send to GM/SM');
 const deliverable=[...app.state.records.values()].find(row=>row.payload.type==='deliverable');const path='/operations/conferences/'+deliverable.id;
 employeeId=2;await mount(path);await action('Return for correction');assert(deliverable.payload.returnReason);
 employeeId=3;await mount(path);await attach();await action('Send to GM/SM');
 employeeId=2;await mount(path);await action('Approve this stage');assert.equal(deliverable.payload.review,null);
 employeeId=3;await mount(path);await advance('Approved');await page.getByRole('button',{name:'Edit details',exact:true}).click();await page.getByLabel('Delivery confirmed on').fill(policy.today());await page.getByLabel('Update notes',{exact:true}).fill('The approved presentation has been delivered.');await page.getByRole('button',{name:'Save changes',exact:true}).click();await page.getByRole('button',{name:'Complete stage',exact:true}).waitFor();await advance('Delivered');await advance('Archived');assert.equal(deliverable.payload.stage,'Archived');assert(deliverable.payload.finalDocumentId);
 fs.mkdirSync('test-results/operations',{recursive:true});await page.screenshot({path:'test-results/operations/detail-desktop.png',fullPage:true});
 await page.getByRole('tab',{name:'Documents (2)',exact:true}).click();await page.getByText('Final archived version',{exact:true}).waitFor();await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'test-results/operations/detail-mobile.png',fullPage:true});
 for(const path of ['/crm/dbms-subscriptions','/crm/market-reports','/crm/listings','/crm/enquiries','/operations/printing-conferences','/operations/member-audits','/operations/lead-exchange','/operations/instructions']){await mount(path);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(path==='/crm/market-reports'){assert.deepEqual(await page.locator('.ops-stat-strip span').allTextContents(),['Requested','Awaiting Report','Received','Overdue follow-ups']);await page.screenshot({path:'test-results/operations/market-report-cards-mobile.png',fullPage:true});}}
 employeeId=5;await mount('/operations/conferences');assert.equal(await page.getByRole('button',{name:'New record'}).count(),0);await page.getByRole('heading',{name:'No records yet'}).waitFor();
 assert.deepEqual(errors,[]);console.log('PASS: call completion, retained communication, real file payload above 8 KB, correction, GM/SM routine approval, delivery, final archive, every module route, employee scope and mobile. No live records created.');
}finally{for(const row of app.state.records.values())for(const document of row.payload.documents||[])await files.remove(document.id);await browser.close();}
