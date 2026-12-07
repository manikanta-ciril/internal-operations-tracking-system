import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url),policy=require('../../backend/src/crm/agreement-policy');
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
page.on('pageerror',error=>errors.push(error.message));
let user={id:3,name:'Lead & Operations Manager',lead:true},record=null;
await page.route('**/api/auth/crm/membership-agreements**',async route=>{
 const request=route.request();
 if(request.method()==='POST'){
  const body=request.postDataJSON();
  if(body.action){policy.apply(record,body,user,null,body.document?{id:`file-${record.documents.length}`,name:body.document.name,url:'/document'}:null);record.revision++;}
  else record={id:body.eventId,officeId:'7',officeName:'Example Member Office',reference:body.reference,startDate:body.startDate,endDate:body.endDate,dueDate:body.dueDate,assignedTo:3,assignedName:'Lead & Operations Manager',status:'Preparation',revision:0,documents:[],history:[{id:'initial',action:'assign',actor:3,name:user.name,at:new Date().toISOString(),note:body.note}]};
  return route.fulfill({json:body.action?{saved:true}:{id:record.id}});
 }
 return route.fulfill({json:{permissions:user,offices:[{id:'7',name:'Example Member Office'}],employees:[{id:3,name:'Lead & Operations Manager'}],data:record?[{...record,owner:policy.owner(record),actions:policy.actions(record,user)}]:[]}});
});
async function mount(path='/crm/membership-agreements'){
 await page.goto('http://localhost:5174');
 await page.evaluate(async initial=>{
  const React=(await import('/node_modules/.vite/deps/react.js')).default,dom=await import('/node_modules/.vite/deps/react-dom_client.js'),{Navigation}=await import('/src/shared/workspace/navigation-context.js'),{default:Agreements}=await import('/src/features/crm/MembershipAgreements.jsx');
  await import('/src/features/employee-workspace/styles/employee-work.css');document.body.classList.add('ciril-employee-work');
  document.body.innerHTML='<main id="agreements-test" class="employee-workspace"></main>';
  const style=document.createElement('style');style.textContent='body{margin:0;background:#f8f7f4}.employee-workspace{--card:#fff;--surface:#fff;--surface-soft:#f8f7f4;--ink:#202830;--muted:#62655f;--border:#e5e3dc;--gold:#c09860;--gold-soft:#f1ebdf;--gold-ink:#805c32;font:14px sans-serif;padding:28px;min-height:100vh}*{box-sizing:border-box}';document.head.append(style);
  const root=(dom.createRoot||dom.default.createRoot)(document.getElementById('agreements-test'));function navigate(path){root.render(React.createElement(Navigation.Provider,{value:{path,navigate}},React.createElement(Agreements)));}navigate(initial);
 },path);
}
async function action(label,fill){await page.getByRole('button',{name:label,exact:true}).click();if(fill)await fill();await page.getByLabel('Update or decision notes').fill('Checked the current version and recorded the next step.');await page.getByRole('button',{name:'Save update',exact:true}).click();await page.locator('dialog').waitFor({state:'detached'});}
try{
 await mount();await page.getByRole('heading',{name:'No agreements recorded yet'}).waitFor();
 await page.getByRole('button',{name:'New agreement',exact:true}).click();
 await page.getByLabel('Member office',{exact:true}).last().selectOption('7');await page.getByLabel('Agreement reference').fill('AGR-2026-01');
 await page.getByLabel('Valid from').fill('2026-01-01');await page.getByLabel('Valid until').fill('2026-12-31');await page.getByLabel('Next action due').fill('2026-12-15');await page.getByLabel('Preparation instructions').fill('Prepare the annual membership agreement.');await page.getByRole('button',{name:'Save update'}).click();await page.getByRole('heading',{name:'Agreement details',exact:true}).waitFor();
 const upload=()=>page.getByLabel('Document',{exact:true}).setInputFiles({name:'agreement.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 test fixture')});
 await action('Upload draft',upload);await action('Submit for internal review');assert.equal(record.status,'Internal review');
 user={id:2,name:'GM/SM',manage:true};await mount(`/crm/membership-agreements/${record.id}`);await action('Escalate to Chairman',()=>page.getByLabel('Next action due').fill('2026-12-12'));
 user={id:1,name:'Chairman',chairman:true};await mount(`/crm/membership-agreements/${record.id}`);await action('Record approval');assert.equal(record.status,'Internal review');
 user={id:2,name:'GM/SM',manage:true};await mount(`/crm/membership-agreements/${record.id}`);await action('Approve review');
 user={id:3,name:'Lead & Operations Manager',lead:true};await mount(`/crm/membership-agreements/${record.id}`);
 await action('Record sent to member',async()=>{await page.getByLabel('Member contact or email').fill('Member office contact');await page.getByLabel('Sent date',{exact:true}).fill('2026-12-07');await page.getByLabel('Next action due').fill('2026-12-15');});
 await action('Upload signed copy',upload);
 user={id:2,name:'GM/SM',manage:true};await mount(`/crm/membership-agreements/${record.id}`);await action('Approve review');assert.equal(record.status,'Fully signed');
 fs.mkdirSync('test-results/agreements',{recursive:true});await page.screenshot({path:'test-results/agreements/detail-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'test-results/agreements/detail-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'All agreements'}).click();await page.getByRole('button',{name:'Open agreement'}).waitFor();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.getByLabel('Find an agreement').fill('no matching office');await page.getByRole('heading',{name:'No agreements match these filters'}).waitFor();
 assert.deepEqual(errors,[]);console.log('PASS: create, version uploads, three-role escalation, signatures, final verification, mobile overflow and empty filter state. No live fixture inserted.');
}finally{await browser.close();}
