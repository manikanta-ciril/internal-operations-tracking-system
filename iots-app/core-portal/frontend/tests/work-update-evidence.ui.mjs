import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
const fixture=JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
assert.match(fixture.database,/^iots_tasks_browser_\d+$/);
const browser=await chromium.launch({channel:"msedge",headless:true});
const contexts=[];const errors=[];
fs.mkdirSync("test-results/work-update-evidence",{recursive:true});
async function account(name){const context=await browser.newContext({viewport:{width:1440,height:1000}});contexts.push(context);await context.addCookies([fixture.sessions[name].cookie]);const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));return page;}
async function post(page,path,body){const response=await page.request.post(fixture.base+"/api/auth/tasks"+path,{data:body,headers:{"Idempotency-Key":crypto.randomUUID()}});const value=await response.json();assert(response.ok(),value.message);return value.task;}
async function save(page){const response=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes('/actions'));await page.getByRole('button',{name:'Save work update',exact:true}).click();const r=await response;const data=await r.json();assert(r.ok(),data.message);return data.task;}
try{
 const gm=await account('ipsheeta');let task=await post(gm,'',{title:'API connection work log test',brief:'Configure and verify the read-only API response.',ownerId:fixture.sessions.manikanta.id,reviewerId:fixture.sessions.ipsheeta.id,due:new Date(Date.now()+172800000).toISOString(),criteria:['Verify response'],deliverables:['Response evidence']});
 task=await post(gm,`/${task.id}/actions`,{action:'assign',revision:task.revision});
 const employee=await account('manikanta');let reads=0;
 await employee.route('**/api/auth/tasks',async route=>{if(route.request().method()==='GET'&&++reads<=2)return route.fulfill({status:503,contentType:'text/plain',body:''});return route.continue();});
 await employee.goto(`${fixture.base}/dashboard/it-system-analyst/tasks/${task.id}`);
 await employee.getByRole('button',{name:'Start task',exact:true}).waitFor();assert(reads>=3);
 assert.equal(await employee.getByRole('button',{name:'Retry',exact:true}).count(),0);
 await employee.getByRole('button',{name:'Start task',exact:true}).click();
 await employee.getByLabel(/Describe what you have worked on/).waitFor();
 await employee.getByLabel(/Describe what you have worked on/).fill('Reviewed the connection and documented the required fields.');
 await employee.locator('#work-progress').fill('20');await employee.locator('#work-effort').fill('30');
 task=await save(employee);assert.equal(task.progress,20);assert.equal(task.notes.at(-1).attachments.length,0);
 await employee.locator('.work-update-evidence summary').click();
 const uploaded=employee.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/files'));
 await employee.locator('.work-log-section input[type=file]').setInputFiles({name:'api-response.txt',mimeType:'text/plain',buffer:Buffer.from('Read-only API response verified.')});
 assert((await uploaded).ok());
 await employee.getByLabel('Work links',{exact:true}).fill('https://example.test/api-response');
 await employee.getByLabel(/Describe what you have worked on/).fill('Tested the API response and attached the result.');
 await employee.locator('#work-progress').fill('40');await employee.locator('#work-effort').fill('15');
 task=await save(employee);assert.equal(task.notes.at(-1).attachments[0].name,'api-response.txt');assert.deepEqual(task.notes.at(-1).links,['https://example.test/api-response']);
 await employee.reload();await employee.getByRole('tab',{name:'Activity',exact:true}).click();
 await employee.getByRole('link',{name:'https://example.test/api-response',exact:true}).waitFor();
 await gm.goto(`${fixture.base}/dashboard/general-manager/team-work/${task.id}`);
 await gm.getByRole('link',{name:'https://example.test/api-response',exact:true}).first().waitFor();
 await employee.getByRole('link',{name:'Daily work report',exact:true}).click();
 await employee.getByRole('checkbox',{name:/API connection work log test/}).check();
 for(let i=0;i<6;i++)await employee.getByRole('button',{name:'Continue',exact:true}).click();
 const progress=employee.getByRole('progressbar',{name:`Reported progress for ${task.id}`});await progress.waitFor();assert.equal(await progress.getAttribute('value'),'40');
 await employee.screenshot({path:'test-results/work-update-evidence/report-desktop.png',fullPage:true});
 await employee.goto(`${fixture.base}/dashboard/it-system-analyst/tasks/${task.id}`);
 await employee.getByLabel(/Describe what you have worked on/).waitFor();
 await employee.locator('.work-update-evidence summary').click();
 await employee.screenshot({path:'test-results/work-update-evidence/log-desktop.png',fullPage:true});
 await employee.setViewportSize({width:390,height:844});
 assert(await employee.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await employee.screenshot({path:'test-results/work-update-evidence/log-mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);
 console.log('PASS: transient startup recovery, IT-role note-only update, optional file/link persistence, manager evidence, report progress and mobile layout.');
}finally{for(const context of contexts)await context.close();await browser.close();}
