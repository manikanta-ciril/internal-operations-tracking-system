import assert from "node:assert/strict";
import fs from "node:fs";
import {chromium} from "playwright";
const browser=await chromium.launch({channel:"msedge",headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on("pageerror",error=>errors.push(error.message));
let role="general-manager",accessCalls=0;
const permissions=()=>({id:"fixture",manage:["general-manager","senior-manager"].includes(role),lead:role==="lead-manager",chairman:role==="chairman"});
const office={id:"1000000000000001",name:"Member office with a longer registered company name",zone:"East",location:"Bhubaneswar",active:true,contactNames:"Member office contact",emails:"membership.contact.for.the.office@example.test",phones:"12345",verticals:"Office Space / Retail / Land",followup:null};
await page.route("**/api/auth/crm/**",route=>{
 const path=new URL(route.request().url()).pathname;
 if(path.endsWith("/access")){accessCalls++;return route.fulfill({json:{permissions:permissions(),grants:[],employees:[]}});}
 if(path.endsWith("/member-offices"))return route.fulfill({json:{permissions:permissions(),employees:[],importedAt:"2026-11-19T16:00:00Z",data:[{...office,followup:role==="lead-manager"?{assignedTo:"fixture",assignedName:"Lead Manager",requestedName:"General Manager",type:"Payment due",dueDate:"2026-11-25",status:"Open",requestNote:"Contact the member about the annual membership renewal.",history:[],revision:1}:null}]}});
 return route.fulfill({json:{record:{revision:0,expectedCents:null,receipts:[],audit:[]},permissions:permissions()}});
});
async function mount(nextRole,access=false){role=nextRole;await page.evaluate(async({role,access})=>{
 const React=(await import("/node_modules/.vite/deps/react.js")).default,dom=await import("/node_modules/.vite/deps/react-dom_client.js"),{Workspace}=await import("/src/features/employee-workspace/context.js"),{Navigation}=await import("/src/shared/workspace/navigation-context.js"),{default:Members}=await import("/src/features/crm/MemberOffices.jsx"),{default:Access}=await import("/src/features/crm/LeadAccess.jsx");
 await import("/src/features/employee-workspace/styles/employee-work.css");
 if(!window.cardsRoot){document.body.innerHTML='<main id="cards-test" class="employee-workspace"></main>';const style=document.createElement("style");style.textContent="body{margin:0}.employee-workspace{--surface:#fff;--surface-soft:#f8f7f4;--ink:#292f35;--muted:#6b7175;--border:#e4e0d8;--gold:#a57e44;--gold-soft:#f1ebdf;--gold-ink:#795925;color:var(--ink);font:14px sans-serif;padding:28px;background:var(--surface-soft);min-height:100vh;box-sizing:border-box}.employee-workspace *{box-sizing:border-box}.dark .employee-workspace{--surface:#242b32;--surface-soft:#2a313a;--ink:#f4f4f4;--muted:#bfc4c8;--border:#4a4943;--gold:#d2ae73}";document.head.append(style);window.cardsRoot=(dom.createRoot||dom.default.createRoot)(document.getElementById("cards-test"));}
 window.cardsRoot.render(React.createElement(Workspace.Provider,{value:{user:{roles:[{code:role}]}}},React.createElement(Navigation.Provider,{value:{path:"/crm/member-offices/1000000000000001/2026",navigate:()=>{}}},React.createElement(access?Access:Members,{key:role+(access?"access":"members")}))));
},{role,access});}
try{
 await page.goto("http://localhost:5174");
 for(const nextRole of ["general-manager","senior-manager","lead-manager","chairman"]){
  await page.setViewportSize({width:1440,height:1000});await mount(nextRole);
  await page.getByRole("heading",{name:"Office details",exact:true}).waitFor();
  const left=await page.locator(".crm-member-contact").boundingBox(),right=await page.locator(".crm-membership-followup").boundingBox();
  assert(Math.abs(left.y-right.y)<1,nextRole);assert(left.x+left.width<right.x,nextRole);assert(Math.abs(left.height-right.height)<1,nextRole);
  assert.equal(await page.locator(".crm-member-contact dt svg").count(),8);assert.equal(await page.getByRole("heading",{name:"Membership follow-up",exact:true}).count(),1);
  if(nextRole==="chairman")assert.equal(await page.getByRole("button",{name:"Flag follow-up",exact:true}).count(),0);
  if(nextRole==="lead-manager")assert.equal(await page.getByRole("button",{name:"Record contact update",exact:true}).count(),1);
  await page.setViewportSize({width:390,height:844});
  const mobileLeft=await page.locator(".crm-member-contact").boundingBox(),mobileRight=await page.locator(".crm-membership-followup").boundingBox();assert(mobileRight.y>=mobileLeft.y+mobileLeft.height);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await page.setViewportSize({width:1440,height:1000});await mount("general-manager");await page.getByRole("button",{name:"Flag follow-up",exact:true}).waitFor();fs.mkdirSync("test-results/crm-membership",{recursive:true});await page.screenshot({path:"test-results/crm-membership/detail-cards-desktop.png",fullPage:true});
 await page.evaluate(()=>document.documentElement.classList.add("dark"));await page.screenshot({path:"test-results/crm-membership/detail-cards-dark.png",fullPage:true});await page.evaluate(()=>document.documentElement.classList.remove("dark"));
 await page.setViewportSize({width:1024,height:768});const tabletLeft=await page.locator(".crm-member-contact").boundingBox(),tabletRight=await page.locator(".crm-membership-followup").boundingBox();assert(tabletRight.y>=tabletLeft.y+tabletLeft.height);
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:"test-results/crm-membership/detail-cards-mobile.png",fullPage:true});
 for(const nextRole of ["general-manager","senior-manager","lead-manager"]){await mount(nextRole,true);await page.getByRole("region",{name:"Lead visibility"}).waitFor().catch(async()=>{await page.locator(".crm-access-bar").waitFor();});assert.equal(await page.locator(".crm-access-bar").count(),1);}
 accessCalls=0;await mount("chairman",true);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));assert.equal(await page.locator(".crm-access-bar").count(),0);assert.equal(accessCalls,0);assert.equal(await page.getByText("Lead Manager access is controlled by GM/SM.",{exact:true}).count(),0);
 assert.deepEqual(errors,[]);console.log("PASS: four roles share side-by-side cards and field icons; mobile stacks without overflow; Chairman has no access banner or request; GM/SM and Lead Manager retain access controls.");
}finally{await browser.close();}
