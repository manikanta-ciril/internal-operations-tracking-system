import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
const require=createRequire(import.meta.url),policy=require('../../backend/src/crm/agreement-policy');
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
page.on('pageerror',error=>errors.push(error.message));
let user={id:2,name:'GM/SM',manage:true},record=null;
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

async function chooseOffice(label,name){await page.getByRole('button',{name:label,exact:true}).last().click();await page.getByRole('option').filter({hasText:name}).click();}
try{
 await mount();await page.getByRole('heading',{name:'No agreements recorded yet'}).waitFor();
 assert.deepEqual(await page.locator('.agreement-summary dt').allTextContents(),['In preparation','Awaiting review','Awaiting signatures','Fully signed']);
 await page.getByRole('button',{name:'Overdue follow-ups (0)',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Overdue follow-ups (0)',exact:true}).getAttribute('aria-pressed'),'true');
 await page.getByRole('button',{name:'Clear filters',exact:true}).click();
 fs.mkdirSync('test-results/agreements',{recursive:true});
 await page.screenshot({path:'test-results/agreements/summary-desktop.png',fullPage:true,animations:'disabled'});
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'test-results/agreements/summary-mobile.png',fullPage:true,animations:'disabled'});await page.setViewportSize({width:1440,height:1000});
 await page.getByRole('button',{name:'New agreement',exact:true}).click();
 await page.getByLabel('Lead & Operations Manager',{exact:true}).selectOption('3');await chooseOffice('Member office','Example Member Office');await page.getByLabel('Agreement reference').fill('AGR-2026-01');
 await page.getByLabel('Valid from').fill('2026-01-01');assert.equal(await page.getByLabel('Valid until').inputValue(),'2026-12-31');await page.getByLabel('Next action due').fill('2026-12-15');await page.getByLabel('Preparation instructions').fill('Prepare the annual membership agreement.');await page.getByRole('button',{name:'Save update'}).click();await page.getByRole('heading',{name:'Agreement details',exact:true}).waitFor();
 const upload=()=>page.getByLabel('Document',{exact:true}).setInputFiles({name:'agreement.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 test fixture')});
 await page.getByRole('button',{name:'Upload draft',exact:true}).click();
 fs.mkdirSync('test-results/agreements',{recursive:true});
 await page.getByRole('button',{name:'Browse files',exact:true}).focus();await page.mouse.move(0,0);await page.locator('.crm-action-tooltip').waitFor({state:'hidden'});await page.screenshot({path:'test-results/agreements/upload-empty.png',fullPage:true,animations:'disabled'});
 const drop=async(name,content)=>{
  const transfer=await page.evaluateHandle(({name,content})=>{const value=new DataTransfer();value.items.add(new File([content],name,{type:name.endsWith('.pdf')?'application/pdf':'text/plain'}));return value;},{name,content});
  await page.locator('.agreement-dropzone').dispatchEvent('dragenter',{dataTransfer:transfer});
  assert(await page.locator('.agreement-dropzone').evaluate(element=>element.classList.contains('is-dragging')));
  await page.locator('.agreement-dropzone').dispatchEvent('drop',{dataTransfer:transfer});await transfer.dispose();
 };
 await drop('invalid.txt','Not a document');await page.getByRole('alert').filter({hasText:'Choose a PDF'}).waitFor();
 await drop('agreement.pdf','%PDF-1.4 test fixture');await page.getByText('Ready to attach',{exact:false}).waitFor();
 assert.equal(await page.getByRole('alert').count(),0);
 await page.screenshot({path:'test-results/agreements/upload-selected.png',fullPage:true});
 await page.getByRole('button',{name:'Remove document',exact:true}).click();
 await page.getByRole('button',{name:'Browse files',exact:true}).waitFor();
 const chooserPromise=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Browse files',exact:true}).click();const chooser=await chooserPromise;
 await chooser.setFiles({name:'agreement.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 fixture')});
 await page.mouse.move(0,0);await page.locator('.crm-action-tooltip').waitFor({state:'hidden'});await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:'test-results/agreements/upload-mobile.png',fullPage:true});await page.setViewportSize({width:1440,height:1000});
 await page.getByLabel('Update or decision notes').fill('Initial draft attached for review.');await page.getByRole('button',{name:'Save update',exact:true}).click();await page.locator('dialog').waitFor({state:'detached'});
 await action('Submit for internal review');assert.equal(record.status,'Internal review');
 await action('Add document',async()=>{await page.getByLabel('Document title').fill('Member correspondence');await upload();});assert.equal(record.status,'Internal review');assert.equal(record.documents.at(-1).kind,'Supporting document');
 user={id:2,name:'GM/SM',manage:true};await mount(`/crm/membership-agreements/${record.id}`);await action('Escalate to Chairman',()=>page.getByLabel('Next action due').fill('2026-12-12'));
 user={id:1,name:'Chairman',chairman:true};await mount(`/crm/membership-agreements/${record.id}`);await action('Approve final decision');assert.equal(record.status,'Internal review');
 user={id:2,name:'GM/SM',manage:true};await mount(`/crm/membership-agreements/${record.id}`);await action('Approve and send to Chairman');user={id:1,name:'Chairman',chairman:true};await mount(`/crm/membership-agreements/${record.id}`);await action('Approve final decision');
 user={id:3,name:'Lead & Operations Manager',lead:true};await mount(`/crm/membership-agreements/${record.id}`);
 await action('Record sent to member',async()=>{await page.getByLabel('Member contact or email').fill('Member office contact');await page.getByLabel('Sent date',{exact:true}).fill('2026-12-07');await page.getByLabel('Next action due').fill('2026-12-15');});
 await action('Upload signed copy',upload);
 user={id:2,name:'GM/SM',manage:true};await mount(`/crm/membership-agreements/${record.id}`);await action('Approve and send to Chairman');user={id:1,name:'Chairman',chairman:true};await mount(`/crm/membership-agreements/${record.id}`);await action('Approve final decision');assert.equal(record.status,'Fully signed');
 fs.mkdirSync('test-results/agreements',{recursive:true});await page.screenshot({path:'test-results/agreements/detail-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'test-results/agreements/detail-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'All agreements'}).click();await page.getByRole('button',{name:'Open agreement'}).waitFor();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.getByLabel('Find an agreement').fill('no matching office');await page.getByRole('heading',{name:'No agreements match these filters'}).waitFor();
 assert.deepEqual(errors,[]);console.log('PASS: drag/drop, browse, remove, inline validation, mobile upload, supporting attachments, create, three-role escalation and final verification. No live fixture inserted.');
}finally{await browser.close();}
