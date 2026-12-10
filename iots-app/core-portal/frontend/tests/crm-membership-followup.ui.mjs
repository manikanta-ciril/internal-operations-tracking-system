import assert from "node:assert/strict";
import fs from "node:fs";
import {chromium} from "playwright";
const browser=await chromium.launch({channel:"msedge",headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on("pageerror",error=>errors.push(error.message));
let role="general-manager",followup=null;
const office={id:"1000000000000001",name:"Example Member Office",zone:"North",location:"Delhi",active:true,contactNames:"Member contact",emails:"office@example.test",phones:"12345",verticals:"Retail",record:null};
const permissions=()=>({id:role==="lead-manager"?"lm":"gm",manage:["general-manager","senior-manager"].includes(role),lead:role==="lead-manager",chairman:false});
await page.route("**/api/auth/crm/**",async route=>{
 const url=new URL(route.request().url());
 if(url.pathname.endsWith("/member-offices"))return route.fulfill({json:{year:"2026",permissions:permissions(),employees:permissions().manage?[{id:"lm",name:"Lead Manager"}]:[],importedAt:"2026-11-19T16:00:00Z",data:role==="lead-manager"&&!followup?[]:[{...office,followup}]}});
 if(url.pathname.includes("/membership-followups/")){
  const body=route.request().postDataJSON();assert.equal(body.revision,followup?.revision||0);
  if(body.action==="assign"){assert.equal(body.employeeId,"lm");followup={...followup,assignedTo:"lm",assignedName:"Lead Manager",requestedName:"Senior Manager",type:body.type,dueDate:body.dueDate,status:"Open",requestNote:body.note,history:followup?.history||[],revision:(followup?.revision||0)+1};}
  if(body.action==="update"){assert.equal(role,"lead-manager");followup={...followup,status:body.status,dueDate:body.dueDate,revision:followup.revision+1};}
  if(body.action==="complete")followup={...followup,status:"Completed",revision:followup.revision+1};
  followup.history.push({id:body.id,name:permissions().manage?"Manager":"Lead Manager",status:followup.status,note:body.note,at:new Date().toISOString()});
  return route.fulfill({json:{saved:true,record:followup}});
 }
 return route.fulfill({json:{record:{revision:0,expectedCents:100000,receipts:[],audit:[]},permissions:permissions()}});
});
async function mount(nextRole,path){role=nextRole;await page.evaluate(async({role,path})=>{
 const React=(await import("/node_modules/.vite/deps/react.js")).default,dom=await import("/node_modules/.vite/deps/react-dom_client.js"),{Navigation}=await import("/src/shared/workspace/navigation-context.js"),{default:MemberOffices}=await import("/src/features/crm/MemberOffices.jsx");
 await import("/src/features/employee-workspace/styles/employee-work.css");
 if(!window.membersRoot){document.body.innerHTML='<main id="membership-test" class="employee-workspace"></main>';const style=document.createElement("style");style.textContent="body{margin:0}.employee-workspace{--surface:#fff;--surface-soft:#f8f7f4;--ink:#292f35;--muted:#6b7175;--border:#e4e0d8;--gold:#a57e44;--gold-soft:#f1ebdf;--gold-ink:#795925;font:14px sans-serif;padding:28px;background:var(--surface-soft);min-height:100vh;box-sizing:border-box}.employee-workspace *{box-sizing:border-box}";document.head.append(style);window.membersRoot=(dom.createRoot||dom.default.createRoot)(document.getElementById("membership-test"));}
 function navigate(next){window.membersRoot.render(React.createElement(Navigation.Provider,{value:{path:next,navigate}},React.createElement(MemberOffices,{key:role})));}
 navigate(path);
},{role,path});}
try{
 await page.goto("http://localhost:5174");
 await mount("lead-manager","/crm/member-offices");await page.getByText("No membership follow-ups are assigned to you for this year.",{exact:true}).waitFor();
 await mount("senior-manager","/crm/member-offices/1000000000000001/2026");await page.getByRole("button",{name:"Flag follow-up",exact:true}).click();
 await page.getByLabel("Lead Manager",{exact:true}).selectOption("lm");await page.getByLabel("Purpose",{exact:true}).selectOption("Agreement signatures");await page.getByLabel("Follow-up due date",{exact:true}).fill("2026-11-25");await page.getByLabel("Follow-up instructions",{exact:true}).fill("Contact the member regarding annual membership renewal.");await page.getByRole("button",{name:"Save follow-up",exact:true}).click();
 await page.getByText("Follow-up saved.",{exact:true}).waitFor();assert.equal(followup.assignedTo,"lm");
 await mount("lead-manager","/crm/member-offices/1000000000000001/2026");await page.getByRole("button",{name:"Record contact update",exact:true}).click();
 await page.getByLabel("Contact outcome",{exact:true}).selectOption("Awaiting signature");await page.getByLabel("Next follow-up date",{exact:true}).fill("2026-11-26");await page.getByLabel("Who did you contact and what was discussed?",{exact:true}).fill("Contacted the member. Payment is expected after renewal confirmation.");await page.getByRole("button",{name:"Save follow-up",exact:true}).click();await page.getByText("Follow-up saved.",{exact:true}).waitFor();assert.equal(followup.status,"Awaiting signature");
 assert.equal(await page.getByRole("button",{name:"Edit annual membership fee",exact:true}).count(),0);assert.equal(await page.getByRole("button",{name:"Review and close",exact:true}).count(),0);
 assert.equal(await page.getByRole("button",{name:"Raise collection update",exact:true}).count(),0);
 fs.mkdirSync("test-results/crm-membership",{recursive:true});await page.screenshot({path:"test-results/crm-membership/lead-followup-desktop.png",fullPage:true});
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:"test-results/crm-membership/lead-followup-mobile.png",fullPage:true});
 await mount("general-manager","/crm/member-offices/1000000000000001/2026");await page.getByRole("button",{name:"Review and close",exact:true}).click();await page.getByLabel("Manager review notes",{exact:true}).fill("Contact follow-up reviewed. Monetary approval remains separate.");await page.getByRole("button",{name:"Save follow-up",exact:true}).click();await page.getByText("Follow-up saved.",{exact:true}).waitFor();assert.equal(followup.status,"Completed");
 assert.deepEqual(errors,[]);console.log("PASS: SM flags and assigns, Lead Manager contacts and schedules, fees remain read-only, no financial claim actions, GM closes, desktop/mobile.");
}finally{await browser.close();}
