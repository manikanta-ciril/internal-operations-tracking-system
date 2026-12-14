import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';

const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));

let role='lead-manager';
const permissions=()=>({id:'3',manage:['general-manager','senior-manager'].includes(role),lead:role==='lead-manager',chairman:role==='chairman'});
let welcome={
 office:{id:'9300000000000002',name:'CIRIL Hyderabad Office',zone:'South',location:'Hyderabad',joinedDate:'2026-01-10',contactNames:'Priya',emails:'priya@example.test',phones:'+91 90000 00001',verticals:'Office, Retail'},
 stage:'In coordination',
 revision:1,
 assignedTo:3,
 assignedName:'Manasa',
 assignedBy:'Ipsheeta',
 handedOverAt:'2026-01-10T09:00:00Z',
 handoffNote:'Welcome the newly paid Hyderabad office.',
 dueDate:'2026-01-20',
 paymentCycleId:'9300000000000002-2026',
 checklist:{explainedDate:'2026-01-11',explainedTo:'Priya',explanationNotes:'Shared SOP.',formattedName:'CIRIL Hyderabad Office',formattedDate:'2026-01-11',groupName:'CIRIL Official',whatsappDate:'2026-01-12',addedMemberPhone:'+91 90000 00001',stationeryMode:'order',printOrderIds:['ord-1']},
 agreement:{id:'agr-1',reference:'CIRIL/HYD/2026',status:'Signed copy under review',signatureDates:{member:'2026-01-13',chairman:'2026-01-14'},canOpen:true},
 orders:[{id:'ord-1',title:'Hyderabad Welcome Kit',stage:'Closed',values:{materialType:'Member stationery',vendorName:'Print Craft',quantity:20,deliveredQuantity:20,actualDelivery:'2026-01-15'}}],
 steps:[true,true,true,true,true],
 choices:{agreements:[{id:'agr-1',reference:'CIRIL/HYD/2026'}],orders:[{id:'ord-1',title:'Hyderabad Welcome Kit',officeMatch:true,values:{materialType:'Member stationery'}},{id:'ord-2',title:'General Stationery Pack',officeMatch:false,values:{materialType:'Letterheads'}}]},
 history:[{id:'h1',action:'assign',name:'Ipsheeta',at:'2026-01-10T09:00:00Z',stage:'Assigned',note:'Welcome the newly paid Hyderabad office.'},{id:'h2',action:'note',name:'Manasa',at:'2026-01-12T10:00:00Z',channel:'WhatsApp',note:'Added Priya to CIRIL Official group.'}],
 stationeryStatus:'Closed',
 formattedName:'CIRIL Hyderabad Office',
 contactNames:'Priya',
 whatsappDate:'2026-01-12',
};

await page.route('**/api/auth/**',async route=>{
 const url=new URL(route.request().url());
 if(url.pathname==='/api/auth/crm/member-welcome'){
  const listRecord=role==='chairman'?{office:{id:welcome.office.id,name:welcome.office.name,zone:welcome.office.zone,location:welcome.office.location},stage:welcome.stage,steps:welcome.steps}:url.searchParams.get('officeId')?welcome:{...welcome};
  return route.fulfill({json:{records:[listRecord],employees:[{id:'3',name:'Manasa'}],permissions:permissions()}});
 }
 if(url.pathname.startsWith('/api/auth/crm/member-welcome/')){
  const body=route.request().postDataJSON();
  if(body.action==='update')welcome={...welcome,checklist:{...welcome.checklist,...body.checklist},revision:welcome.revision+1};
  if(body.action==='submit')welcome={...welcome,stage:'Ready for review',revision:welcome.revision+1};
  if(body.action==='complete')welcome={...welcome,stage:'Completed',revision:welcome.revision+1};
  return route.fulfill({json:{saved:true}});
 }
 return route.fulfill({json:{items:[],alerts:[],activity:[]}});
});

async function mount(nextRole,path){
 role=nextRole;
 await page.evaluate(async({nextRole,path})=>{
  const React=(await import('/node_modules/.vite/deps/react.js')).default;
  const dom=await import('/node_modules/.vite/deps/react-dom_client.js');
  const {Workspace}=await import('/src/features/employee-workspace/context.js');
  const {Navigation}=await import('/src/shared/workspace/navigation-context.js');
  const {WorkInboxProvider}=await import('/src/features/employee-workspace/WorkInbox.jsx');
  const {default:MemberWelcome}=await import('/src/features/crm/MemberWelcome.jsx');
  await import('/src/styles/index.css');
  await import('/src/features/creative-associate/workspace/styles/workspace.css');
  await import('/src/features/employee-workspace/styles/workspace.css');
  await import('/src/features/employee-workspace/styles/employee-work.css');
  if(!window.welcomeRoot){
   document.body.classList.add('ciril-employee-work');
   document.body.innerHTML='<div id="welcome-test" class="employee-workspace native-workspace"></div>';
   const style=document.createElement('style');
   style.textContent='body{margin:0}.employee-workspace{padding:24px;background:var(--surface-soft);min-height:100vh}';
   document.head.append(style);
   window.welcomeRoot=(dom.createRoot||dom.default.createRoot)(document.getElementById('welcome-test'));
  }
  const navigate=next=>mountAt(next);
  function mountAt(next){
   window.welcomeRoot.render(React.createElement(Workspace.Provider,{value:{user:{id:'3',activeRole:nextRole,roles:[{code:nextRole}]}}},React.createElement(Navigation.Provider,{value:{path:next,href:to=>to,navigate}},React.createElement(WorkInboxProvider,null,React.createElement(MemberWelcome,{key:nextRole+next})))));
  }
  mountAt(path);
 },{nextRole,path});
}

try{
 await page.goto('http://localhost:5174');
 await mount('lead-manager','/crm/member-welcome');
 await page.getByRole('heading',{name:'Member welcome coordination',exact:true}).waitFor();
 await page.getByText('CIRIL Hyderabad Office',{exact:true}).waitFor();
 await page.getByRole('button',{name:/In coordination/}).click();
 await page.getByText('CIRIL Hyderabad Office',{exact:true}).waitFor();
 await page.getByRole('button',{name:/Completed/}).click();
 await page.getByText('No member offices match these filters.',{exact:true}).waitFor();
 await page.getByRole('button',{name:/Completed/}).click();

 fs.mkdirSync('test-results/member-welcome',{recursive:true});
 await page.screenshot({path:'test-results/member-welcome/list-desktop.png',fullPage:true});

 await mount('lead-manager','/crm/member-welcome/9300000000000002');
 await page.getByRole('heading',{name:'CIRIL Hyderabad Office',exact:true}).waitFor();
 await page.getByText('Member stationery',{exact:true}).waitFor();
 await page.getByText('Print Craft', {exact:false}).waitFor();
 await page.getByText('General Stationery Pack (Untagged print order)',{exact:true}).waitFor();
 await page.screenshot({path:'test-results/member-welcome/detail-desktop.png',fullPage:true});

 await page.evaluate(()=>document.documentElement.classList.add('dark'));
 await page.waitForTimeout(220);
 await page.screenshot({path:'test-results/member-welcome/detail-dark.png',fullPage:true});
 await page.evaluate(()=>document.documentElement.classList.remove('dark'));
 await page.waitForTimeout(220);

 await page.setViewportSize({width:390,height:844});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile horizontal overflow');
 await page.screenshot({path:'test-results/member-welcome/detail-mobile.png',fullPage:true});

 await page.setViewportSize({width:1440,height:1000});
 await mount('chairman','/crm/member-welcome/9300000000000002');
 await page.getByRole('heading',{name:'Welcome progress',exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Save checklist',exact:true}).count(),0);

 await mount('general-manager','/crm/member-welcome/9300000000000002');
 await page.getByRole('heading',{name:'GM/SM review',exact:true}).waitFor();
 await page.locator('summary',{hasText:'Link agreement'}).click();
 const assignCheck=page.getByLabel(/Reassign agreement to Manasa/);
 await assignCheck.waitFor();
 assert.equal(await assignCheck.isChecked(),false);

 assert.deepEqual(errors,[]);
 console.log('PASS: member welcome list buckets, untagged order option, rich stationery metadata, LM/Chairman/GM views, dark theme and 390px mobile zero overflow.');
}catch(error){
 console.error('PAGE ERRORS:',errors);
 console.error('BODY:',await page.locator('body').innerText().catch(()=>''));
 throw error;
}finally{
 await browser.close();
}
