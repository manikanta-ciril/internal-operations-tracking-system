import assert from 'node:assert/strict';import {chromium} from 'playwright';
const browser=await chromium.launch({channel:'msedge',headless:true}),page=await browser.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
await page.route('**/api/auth/crm/**',route=>route.fulfill({status:503,json:{message:'CRM unavailable for role-control test'}}));
async function mount(role,path){await page.evaluate(async({role,path})=>{
 window.testRoot?.unmount();const React=(await import('/node_modules/.vite/deps/react.js')).default,dom=await import('/node_modules/.vite/deps/react-dom_client.js');const {Workspace}=await import('/src/features/employee-workspace/context.js'),{Navigation}=await import('/src/shared/workspace/navigation-context.js'),{default:Crm}=await import('/src/features/crm/CrmPage.jsx');document.body.innerHTML='<main id="role-test" class="employee-workspace"></main>';window.testRoot=(dom.createRoot||dom.default.createRoot)(document.getElementById('role-test'));window.testRoot.render(React.createElement(Workspace.Provider,{value:{user:{roles:[{code:role}]}}},React.createElement(Navigation.Provider,{value:{path,navigate:()=>{}}},React.createElement(Crm))));
},{role,path});await page.getByRole('alert').first().waitFor();}
try{
 await page.goto('http://localhost:5174');
 for(const role of ['general-manager','senior-manager','chairman','lead-manager']){
  await mount(role,'/crm/overview');assert.equal(await page.getByRole('group',{name:'Overview month'}).count(),role==='lead-manager'?0:1,role+' overview');
  if(role!=='lead-manager'){await page.getByRole('button',{name:'Next month',exact:true}).click();assert.equal(await page.getByRole('group',{name:'Overview month'}).count(),1);}
  await mount(role,'/crm');assert.equal(await page.locator('.crm-calendar').count(),role==='lead-manager'?0:1,role+' calendar');
 }
 assert.deepEqual(errors,[]);console.log('PASS: GM, Senior Manager and Chairman retain month picker/calendar during CRM errors; Lead Manager alone hides both.');
}finally{await browser.close();}
