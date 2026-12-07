import assert from "node:assert/strict";
import fs from "node:fs";
import {chromium} from "playwright";
const browser=await chromium.launch({channel:"msedge",headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on("pageerror",error=>errors.push(error.message));
let record={year:2026,revision:0,expectedCents:null,receipts:[],audit:[]};
await page.route("**/api/auth/crm/**",async route=>{
 const url=new URL(route.request().url());
 if(url.pathname.endsWith("/member-offices"))return route.fulfill({json:{permissions:{id:"gm",manage:true},employees:[],year:url.searchParams.get("year"),importedAt:"2026-11-19T16:00:00Z",data:[{id:"7",name:"Example Member Office",zone:"North",location:"Delhi",record:record.expectedCents===null?null:record},{id:"8",name:"A member office with a longer registered company name",zone:"South",location:"Chennai"}]}});
 if(route.request().method()==="POST"){
  const body=route.request().postDataJSON();assert(url.pathname.includes("membership-collections"));
  if(body.action==="expectation"){assert.equal(body.percentage,undefined);record={...record,expectedCents:Math.round(Number(body.amount)*100),expectedDate:body.date,revision:1};}
  if(body.action==="receipt"){assert(body.file.data);record={...record,revision:2,receipts:[{id:body.id,status:"Pending",amountCents:50000,date:body.date,note:body.note,reference:body.reference,submittedName:"General Manager",submittedBy:"gm"}]};}
 }
 return route.fulfill({json:{record,permissions:{id:"gm",manage:true,chairman:false,lead:false}}});
});
try{
 await page.goto("http://localhost:5174");
 await page.evaluate(async()=>{
  const React=(await import("/node_modules/.vite/deps/react.js")).default,dom=await import("/node_modules/.vite/deps/react-dom_client.js"),{Navigation}=await import("/src/shared/workspace/navigation-context.js"),{default:MemberOffices}=await import("/src/features/crm/MemberOffices.jsx");
  await import("/src/features/employee-workspace/styles/employee-work.css");
  document.body.innerHTML='<main id="membership-test" class="employee-workspace"></main>';
  const style=document.createElement("style");style.textContent="body{margin:0}.employee-workspace{--surface:#fff;--card:#fff;--surface-soft:#f8f7f4;--ink:#292f35;--muted:#6b7175;--border:#e4e0d8;--gold:#a57e44;--gold-soft:#f1ebdf;--gold-ink:#795925;font:14px sans-serif;padding:28px;background:var(--surface-soft);min-height:100vh;box-sizing:border-box}.employee-workspace *{box-sizing:border-box}";document.head.append(style);
  const root=(dom.createRoot||dom.default.createRoot)(document.getElementById("membership-test"));
  function navigate(path){root.render(React.createElement(Navigation.Provider,{value:{path,navigate}},React.createElement(MemberOffices)));}
  navigate("/crm/member-offices");
 });
 try{await page.getByRole("heading",{name:"Example Member Office",exact:true}).waitFor({timeout:8000});}catch(error){console.log(await page.locator("body").innerText(),errors);throw error;}
 await page.getByRole("combobox",{name:"Membership year",exact:true}).selectOption("2026");
 await page.getByLabel("Zone",{exact:true}).selectOption("North");assert.equal(await page.getByRole("button",{name:"Open membership"}).count(),1);
 await page.getByLabel("Location",{exact:true}).selectOption("Delhi");
 await page.getByLabel("Zone",{exact:true}).selectOption("South");assert.equal(await page.getByLabel("Location",{exact:true}).inputValue(),"");
 await page.getByRole("button",{name:"Clear filters",exact:true}).click();
 await page.getByRole("button",{name:"Open membership"}).first().click();
 await page.getByRole("button",{name:"Edit annual membership fee",exact:true}).click();
 assert.equal(await page.getByLabel("Royalty (%)",{exact:true}).count(),0);
 await page.getByLabel("Annual membership fee (INR)").fill("1250.25");await page.getByLabel("Payment due date").fill("2026-11-30");await page.getByLabel("Reason for change").fill("Agreed annual membership fee");
 await page.getByRole("button",{name:"Apply changes"}).click();await page.getByRole("button",{name:"Save annual membership fee",exact:true}).click();
 await page.getByText("Changes saved.",{exact:true}).waitFor();assert.equal(record.expectedCents,125025);
 await page.getByRole("button",{name:"Record collection",exact:true}).click();
 await page.getByLabel("Amount received (INR)").fill("500");await page.getByLabel("Received date").fill("2026-11-19");await page.getByLabel("Payment reference").fill("BANK-2026-7");await page.getByLabel("Manager verification notes").fill("Annual fee proof verified");
 await page.locator('input[type="file"]').setInputFiles({name:"receipt.pdf",mimeType:"application/pdf",buffer:Buffer.from("%PDF-1.7 test")});await page.getByRole("button",{name:"Send to Chairman"}).click();await page.getByText("GM/SM verification recorded. Sent to the Chairman for final approval.",{exact:true}).waitFor();
 assert.equal(record.receipts[0].status,"Pending");
 fs.mkdirSync("test-results/crm-membership",{recursive:true});await page.screenshot({path:"test-results/crm-membership/office-desktop.png",fullPage:true});
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:"test-results/crm-membership/office-mobile.png",fullPage:true});
 await page.getByRole("button",{name:"Back to member offices"}).click();await page.getByRole("button",{name:"Open membership"}).first().waitFor();
 await page.getByRole("searchbox").fill("does-not-exist");await page.getByText("No offices match your filters.").waitFor();
 await page.getByRole("searchbox").fill("");assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:"test-results/crm-membership/directory-mobile.png",fullPage:true});await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:"test-results/crm-membership/directory-desktop.png",fullPage:true});
 assert.deepEqual(errors,[]);console.log("PASS: office directory, annual year, fee without royalty percentage, saved fee, proof-backed payment, pending approval, search and mobile layout.");
}finally{await browser.close();}
