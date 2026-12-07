import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(12000);
const errors=[];page.on('pageerror',e=>errors.push(e.message));
let permissions={id:'lead',lead:true},record={revision:0,expectedCents:70000000,royaltyPercent:7.5,expectedDate:'2026-11-20',receipts:[],audit:[]};
let proofType='image/png',proofBody;
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/p8AAAAASUVORK5CYII=','base64');
await page.route('**/api/auth/crm/**',async route=>{
 if(route.request().url().includes('/evidence/'))return route.fulfill({status:200,contentType:proofType,headers:{'X-Proof-Preview':'preview-ticket'},body:proofBody||png});
 if(route.request().method()==='POST'){
  const b=route.request().postDataJSON();
  if(b.action==='raise'){assert(b.file?.data);assert(b.hasProof);assert(b.communication);record.receipts.push({id:b.id,amountCents:Number(b.amount)*100,date:b.date,note:b.note,communication:b.communication,submittedBy:'lead',submittedName:'Lead Manager',status:'Manager review',evidence:{id:'lead-proof',name:'member-receipt.png'},proof:'/api/auth/crm/collections/5953/evidence/lead-proof'});}
  if(b.action==='forward'){assert(!b.file);Object.assign(record.receipts[0],{evidence:{id:'proof-1',name:'bank-receipt.png'},proof:'/api/auth/crm/collections/5953/evidence/proof-1',reference:b.reference,managerNote:b.note,forwardedBy:'manager',forwardedName:'General Manager',status:'Pending'});}
  if(b.action==='review'){assert.equal(b.confirmation,'i checked and approve this proof');assert.equal(b.previewToken,'preview-ticket');Object.assign(record.receipts[0],{status:b.decision,reviewedName:'Chairman',reviewNote:b.note});}
  record.audit.push({action:b.action,name:permissions.id,at:new Date().toISOString(),reason:b.note||'Collection updated'});record.revision++;
 }
 await route.fulfill({json:{record,permissions}});
});
async function mount(){
 await page.evaluate(async()=>{
  window.crmRoot?.unmount();
  const React=(await import('/node_modules/.vite/deps/react.js')).default;
  const dom=await import('/node_modules/.vite/deps/react-dom_client.js');
  const {default:Collections}=await import('/src/features/crm/Collections.jsx');
  await import('/src/features/crm/crm.css');await import('/src/features/employee-workspace/styles/employee-work.css');
  document.body.innerHTML='<div id="crm-test" class="employee-workspace"></div>';
  const style=document.createElement('style');style.textContent='body{margin:0}.employee-workspace{--surface:#fff;--card:#fff;--surface-soft:#f8f7f4;--ink:#292f35;--muted:#6b7175;--border:#e4e0d8;--gold:#a57e44;--gold-soft:#f1ebdf;--gold-ink:#795925;font:14px sans-serif;padding:28px;background:var(--surface-soft);min-height:100vh;box-sizing:border-box}.employee-workspace *{box-sizing:border-box}';document.head.append(style);
  window.crmRoot=(dom.createRoot||dom.default.createRoot)(document.getElementById('crm-test'));window.crmRoot.render(React.createElement(Collections,{leadId:'5953'}));
 });
 await page.getByRole('heading',{name:'Collection history',exact:true}).waitFor();
}
try{
 await page.goto('http://localhost:5174');await mount();
 await page.getByRole('button',{name:'Raise collection update',exact:true}).last().click();
 assert.equal(await page.locator('input[type=file]').count(),0);await page.getByLabel('Do you have payment proof?').selectOption('yes');await page.locator('input[type=file]').setInputFiles({name:'member-receipt.png',mimeType:'image/png',buffer:png});
 await page.getByLabel('Amount received (INR)').fill('50000');await page.getByLabel('Received date').fill('2026-11-19');await page.getByLabel('Member communication').fill('Called member; UPI payment was confirmed today.');await page.getByLabel('Collection notes').fill('Member confirmed royalty payment.');await page.getByRole('button',{name:'Send to managers'}).click();await page.getByText('Collection update sent to GM/SM for verification.',{exact:true}).waitFor();assert.equal(record.receipts[0].status,'Manager review');
 permissions={id:'manager',manage:true};await mount();await page.getByRole('button',{name:'Verify & send to Chairman'}).click();assert.equal(await page.getByLabel('Amount received (INR)').getAttribute('readonly'),'');await page.getByLabel('Payment reference').fill('UPI-ROYALTY-001');await page.getByLabel('Manager verification notes').fill('Checked member confirmation against payment proof.');assert.equal(await page.locator('input[type=file]').getAttribute('required'),null);await page.getByRole('button',{name:'Send to Chairman',exact:true}).click();await page.getByText('GM/SM verification recorded. Sent to the Chairman for final approval.',{exact:true}).waitFor();assert.equal(record.receipts[0].status,'Pending');assert.equal(await page.getByRole('button',{name:'Review proof',exact:true}).count(),0);
 fs.mkdirSync('test-results/crm-royalty',{recursive:true});await page.screenshot({animations:'disabled',path:'test-results/crm-royalty/compact-history.png',fullPage:true});
 permissions={id:'chairman',chairman:true};await mount();await page.getByRole('button',{name:'Review proof',exact:true}).click();await page.getByText('Proof preview opened',{exact:true}).waitFor();
 const approve=page.getByRole('button',{name:'Approve collection'});assert(await approve.isDisabled());await page.getByLabel('Chairman notes').fill('Receipt and collection details verified.');await page.getByLabel('Type to confirm:',{exact:false}).fill('approve');assert(await approve.isDisabled());await page.getByLabel('Type to confirm:',{exact:false}).fill('i checked and approve this proof');assert(await approve.isEnabled());await page.screenshot({animations:'disabled',path:'test-results/crm-royalty/chairman-review.png'});await approve.click();await page.getByText(/Chairman approval recorded\./).waitFor();assert.equal(record.receipts[0].status,'Approved');
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({animations:'disabled',path:'test-results/crm-royalty/compact-mobile.png',fullPage:true});
 record.receipts[0].status='Pending';proofType='application/pdf';
 const objects=['<</Type/Catalog/Pages 2 0 R>>','<</Type/Pages/Kids[3 0 R]/Count 1>>','<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>','<</Length 48>>\nstream\nBT /F1 14 Tf 20 100 Td (Payment receipt) Tj ET\nendstream','<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
 let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});const start=Buffer.byteLength(pdf);pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n'+start+'\n%%EOF';proofBody=Buffer.from(pdf);
 await page.setViewportSize({width:1440,height:1000});await mount();await page.getByRole('button',{name:'Review proof',exact:true}).click();await page.getByText('Proof preview opened',{exact:true}).waitFor();assert.equal(await page.getByTitle('Payment proof preview').count(),1);await page.screenshot({animations:'disabled',path:'test-results/crm-royalty/pdf-preview.png'});await page.keyboard.press('Escape');
 record.audit=Array.from({length:16},(_,index)=>({action:'review',name:'Chairman',at:new Date().toISOString(),reason:'Payment evidence and member confirmation checked. Update '+index}));
 await mount();const scroll=page.getByRole('region',{name:'Scrollable change history'});
 assert.equal(await page.locator('.crm-collection-history').evaluate(el=>getComputedStyle(el).borderTopWidth),'0px');
 assert(await scroll.evaluate(el=>el.clientHeight<=280&&el.scrollHeight>el.clientHeight));
 await scroll.focus();await page.keyboard.press('End');await page.waitForFunction(()=>document.querySelector('.crm-audit-scroll').scrollTop>0);
 assert.equal(await scroll.locator('li').count(),16);
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('.crm-audit-scroll')).maskImage!=='none');
 await page.screenshot({animations:'disabled',path:'test-results/crm-royalty/scroll-history.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(await scroll.evaluate(el=>el.clientHeight<=280));
 assert.deepEqual(errors,[]);console.log('PASS: Lead Manager communication, manager proof/notes forwarding, Chairman preview and exact typed confirmation, compact history and mobile layout.');
}finally{await browser.close();}
