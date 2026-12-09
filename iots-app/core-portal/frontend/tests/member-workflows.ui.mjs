import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url),{harness}=require('../../backend/tests/operations-harness.cjs'),today=require('../../backend/src/operations/policy').today();
const app=harness(),browser=await chromium.launch({channel:'msedge',headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
page.on('pageerror',error=>errors.push(error.message));
await page.route('**/api/auth/**',async route=>{
 const url=new URL(route.request().url()),path=url.pathname;
 if(path.includes('/operations')||path.includes('/dbms-collections')){
  const response=await app.request(route.request().method(),path,3,route.request().method()==='POST'?route.request().postDataJSON():undefined);
  return route.fulfill({status:response.statusCode,json:response.body||{}});
 }
 if(path.includes('work-inbox')){
  assert.equal(url.searchParams.get('date'),'2026-11-30');
  const activity=['/crm/market-reports/one','/crm/listings/two','/operations/member-audits/three'].map((path,i)=>({id:String(i),path,recordTitle:['Office report','Posted listing','Audit recheck'][i],title:'Work recorded',message:'Contact and outcome recorded',at:'2026-11-30T09:00:00Z'}));
  return route.fulfill({json:{activity}});
 }
 return route.fulfill({json:{data:[]}});
});
async function mount(path,daily=false){
 await page.goto('http://localhost:5174');
 await page.evaluate(async ({initial,daily})=>{
  const React=(await import('/node_modules/.vite/deps/react.js')).default,dom=await import('/node_modules/.vite/deps/react-dom_client.js'),{Navigation}=await import('/src/shared/workspace/navigation-context.js'),{default:Page}=await import('/src/features/operations/OperationsPage.jsx'),{default:Daily}=await import('/src/features/crm/MembershipReportActivity.jsx');
  document.body.innerHTML='<div class="employee-workspace" id="workflow-test"></div>';
  const style=document.createElement('style');style.textContent='body{margin:0;background:#f8f7f4}.employee-workspace{--surface:#fff;--surface-soft:#f8f7f4;--ink:#202830;--muted:#62655f;--border:#e5e3dc;--gold:#c09860;--gold-soft:#f1ebdf;--gold-ink:#805c32;font:14px sans-serif;padding:24px}*{box-sizing:border-box}';document.head.append(style);
  const root=(dom.createRoot||dom.default.createRoot)(document.getElementById('workflow-test'));
  function navigate(target){const [path,search]=target.split('?');history.replaceState(null,'',path+(search?'?'+search:''));root.render(React.createElement(Navigation.Provider,{value:{path,navigate,href:target=>target}},daily?React.createElement(Daily,{date:'2026-11-30',employeeId:3,onInclude:entries=>window.included=entries}):React.createElement(Page,{key:path})));}
  navigate(initial);
 },{initial:path,daily});
 await page.getByRole('heading',{level:daily?2:1}).waitFor();
}
async function create(){await page.getByLabel('Update notes',{exact:true}).fill('Recorded the actual work and outcome.');await page.getByRole('button',{name:'Create record',exact:true}).click();await page.getByRole('button',{name:'Log communication',exact:true}).waitFor();}

async function chooseOffice(label,name){await page.getByRole('button',{name:label,exact:true}).last().click();await page.getByRole('option').filter({hasText:name}).click();}
try{
 await mount('/crm/market-reports/new');await page.getByLabel('Record type',{exact:true}).selectOption('request');await page.getByLabel('Record title').fill('November office market report');await chooseOffice('Member office','First member office');await page.getByLabel('Report period',{exact:true}).fill('2026-11');
 assert.equal(await page.getByText('Additional record details',{exact:true}).count(),0);await create();
 await page.getByRole('button',{name:'Log communication',exact:true}).last().click();assert.equal(await page.getByLabel('Distribution recipient office').count(),0);assert.equal(await page.getByText('Member confirmed',{exact:true}).count(),0);await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await mount('/crm/market-reports/new');await page.getByLabel('Record type',{exact:true}).selectOption('request');await page.getByLabel('Record title').fill('Received November report');await chooseOffice('Member office','Second member office');await page.getByLabel('Report period',{exact:true}).fill('2026-11');await page.getByLabel('Record status').selectOption('Received');await page.getByLabel('CIRIL received on').fill(today);await create();
 assert.equal([...app.state.records.values()].find(row=>row.payload.title==='Received November report').payload.stage,'Received');
 await mount('/crm/listings/new');await page.getByLabel('Record title').fill('Posted HM Towers');await chooseOffice('Member office','First member office');
 for(const [label,value] of [['Property name','HM Towers'],['Received on',today],['Published Office Space URL','https://officespace.ciril.in/Bengaluru/office-spaces/HMTowers/433'],['Property type','Office'],['City / location','Bengaluru'],['Work performed','Posted building, area, rent and amenities']])await page.getByLabel(label,{exact:true}).fill(value);
 await create();
 await mount('/crm/enquiries/new');await page.getByLabel('Record title').fill('External client requirement');await page.getByLabel('Client type').selectOption('External client');await page.getByLabel('Enquiry received on',{exact:true}).fill(today);
 for(const [label,value] of [['Client / member contact','Client representative'],['Contact details','client@example.test'],['Requirement','Office requirement in Bengaluru']])await page.getByLabel(label,{exact:true}).fill(value);
 await create();
 await mount('/crm/dbms-subscriptions');await page.getByRole('heading',{name:'First member office',exact:true}).waitFor();await page.getByRole('button',{name:'Open office',exact:true}).first().click();await page.getByRole('button',{name:'Record introduction / new subscription term'}).click();await page.getByLabel('Record title').fill('Office DBMS introduction');await page.getByLabel('Member contact',{exact:true}).fill('Member representative');await page.getByLabel('Introduced / discussed on').fill(today);await page.getByLabel('Member requirements / interest notes').fill('Interested in annual DBMS access');await create();for(let step=0;step<2;step++){await page.getByRole('button',{name:'Complete stage',exact:true}).click();await page.getByLabel('Update notes',{exact:true}).fill('Recorded member interest');await page.getByRole('button',{name:'Save update',exact:true}).click();await page.locator('dialog').waitFor({state:'detached'});}await page.getByRole('heading',{name:'DBMS subscription payments',exact:true}).waitFor();assert.equal(await page.getByLabel('Royalty (%)').count(),0);
 fs.mkdirSync('test-results/member-workflows',{recursive:true});await page.screenshot({path:'test-results/member-workflows/dbms-desktop.png',fullPage:true});
 await mount('/daily-report',true);await page.getByRole('heading',{name:'Office Space portal',exact:true}).waitFor();assert.equal(await page.locator('.report-activity-cards article').count(),3);await page.getByRole('button',{name:'Include assigned work in report'}).click();assert.equal(await page.evaluate(()=>window.included.length),3);await page.screenshot({path:'test-results/member-workflows/daily-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'test-results/member-workflows/daily-mobile.png',fullPage:true});assert.deepEqual(errors,[]);
 console.log('PASS: monthly requested/received forms, no distribution controls, posted listing, manual external enquiry, DBMS office cards/payment panel, dated grouped daily cards and mobile. No live records.');
}catch(error){console.error(errors);console.error((await page.locator('body').innerText()).slice(-3500));throw error;}finally{await browser.close();}
