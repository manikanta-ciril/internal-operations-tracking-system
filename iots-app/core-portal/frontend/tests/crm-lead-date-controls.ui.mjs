import assert from 'node:assert/strict';import {chromium} from 'playwright';
const browser=await chromium.launch({channel:'msedge',headless:true}),page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));let leadOnly=true;let leadQueries=[];
await page.route('**/api/auth/crm/**',async route=>{
 const url=new URL(route.request().url()),permissions={lead:leadOnly,manage:!leadOnly};
 if(url.pathname.endsWith('/access'))return route.fulfill({json:{permissions,employees:[],grants:[]}});
 if(url.pathname.endsWith('/overview'))return route.fulfill({json:{period:leadOnly?'all':'month',permissions,summary:{expectedCents:10000,approvedCents:5000,dueCents:5000,pendingCents:0,pendingCount:0},reviewQueue:[]}});
 leadQueries.push(url);await route.fulfill({json:{permissions,data:[{id:5953,created_at:'2026-10-01',client_details:[{companyname:'Assigned October lead'}]}],meta:{total:1,last_page:1}}});
});
async function mount(path){await page.evaluate(async path=>{
 window.testRoot?.unmount();const React=(await import('/node_modules/.vite/deps/react.js')).default,dom=await import('/node_modules/.vite/deps/react-dom_client.js'),{Navigation}=await import('/src/shared/workspace/navigation-context.js'),{default:Crm}=await import('/src/features/crm/CrmPage.jsx');document.body.innerHTML='<main id="test-root" class="employee-workspace"></main>';window.testRoot=(dom.createRoot||dom.default.createRoot)(document.getElementById('test-root'));window.testRoot.render(React.createElement(Navigation.Provider,{value:{path,navigate:()=>{}}},React.createElement(Crm)));
},path);await page.getByText('Assigned October lead',{exact:true}).waitFor();}
try{
 await page.goto('http://localhost:5174');await mount('/crm/overview');assert.equal(await page.getByRole('group',{name:'Overview month'}).count(),0);assert(!leadQueries.at(-1).searchParams.has('from'));assert(!leadQueries.at(-1).searchParams.has('to'));
 await mount('/crm');assert.equal(await page.locator('.crm-calendar').count(),0);assert.equal(await page.locator('.crm-assigned-browser').count(),1);assert(!leadQueries.at(-1).searchParams.has('from'));
 leadOnly=false;await mount('/crm/overview');assert.equal(await page.getByRole('group',{name:'Overview month'}).count(),1);assert(leadQueries.at(-1).searchParams.has('from'));await mount('/crm');assert.equal(await page.locator('.crm-calendar').count(),1);assert.deepEqual(errors,[]);console.log('PASS: Lead Manager has no overview picker/calendar or lead date restrictions; manager date controls remain.');
}finally{await browser.close();}
