import assert from "node:assert/strict";
import fs from "node:fs";
import {chromium} from "playwright";
const browser=await chromium.launch({channel:"msedge",headless:true}),page=await browser.newPage({viewport:{width:1440,height:560}});
const errors=[];page.on("pageerror",error=>errors.push(error.message));
await page.route("**/api/**",route=>route.fulfill({status:503,json:{message:"Fixture"}}));
async function mount(role){await page.evaluate(async role=>{
 const React=(await import("/node_modules/.vite/deps/react.js")).default,dom=await import("/node_modules/.vite/deps/react-dom_client.js"),{Workspace}=await import("/src/features/employee-workspace/context.js"),{Navigation}=await import("/src/shared/workspace/navigation-context.js"),{default:Layout}=await import("/src/features/employee-workspace/components/EmployeeWorkLayout.jsx");
 if(!window.sidebarRoot){document.body.innerHTML='<div id="sidebar-test" class="employee-workspace native-workspace"></div>';const style=document.createElement("style");style.textContent="body{margin:0}.employee-workspace{--surface:#fff;--surface-soft:#f8f7f4;--ink:#292f35;--muted:#6b7175;--line:#e4e0d8;--border:#e4e0d8;--gold:#a57e44;--gold-soft:#f1ebdf;--gold-ink:#795925;font:14px sans-serif;background:var(--surface-soft)}";document.head.append(style);window.sidebarRoot=(dom.createRoot||dom.default.createRoot)(document.getElementById("sidebar-test"));}
 const user={id:"fixture",name:"Workspace member",email:"member@example.test",activeRole:role,roles:[{code:role}]};
 const context={user,notifications:{unread:0,notifications:[]},data:{settings:{availability:{status:"Available"}}},loading:false};
 localStorage.setItem("ciril-sidebar-state","expanded");
 window.sidebarRoot.render(React.createElement(Workspace.Provider,{value:context},React.createElement(Navigation.Provider,{value:{path:"/crm/overview",href:to=>to,navigate:()=>{}}},React.createElement(Layout,{key:role},React.createElement("main",{style:{minHeight:1800,padding:28}},React.createElement("h1",null,role+" dashboard"))))));
},role);try{await page.getByRole("heading",{name:role+" dashboard",exact:true}).waitFor({timeout:7000});}catch(error){console.log(errors,await page.locator("body").innerText());throw error;}}
try{
 await page.goto("http://localhost:5174");
 for(const role of ["general-manager","senior-manager","chairman","lead-manager","executive","coordinator","business-development-executive","creative-communication-associate","it-system-analyst"]){
  await mount(role);
  const region=page.getByRole("region",{name:"Scrollable sidebar navigation"});
  const dimensions=await region.evaluate(el=>({client:el.clientHeight,scroll:el.scrollHeight,bar:getComputedStyle(el).scrollbarWidth,backdrop:getComputedStyle(el.closest("aside")).backdropFilter}));
  assert.equal(dimensions.bar,"none",role);assert.equal(dimensions.backdrop,"blur(18px)");assert(dimensions.client>0);
  if(dimensions.scroll>dimensions.client){
   await page.waitForFunction(()=>document.querySelector(".sidebar-scroll").dataset.bottomScroll==="true");
   await region.evaluate(el=>{el.scrollTop=(el.scrollHeight-el.clientHeight)/2;});
   await page.waitForFunction(()=>document.querySelector(".sidebar-scroll").dataset.topBottomScroll==="true");
   assert.notEqual(await region.evaluate(el=>getComputedStyle(el).maskImage),"none");
   await region.evaluate(el=>{el.scrollTop=el.scrollHeight;});
   await page.waitForFunction(()=>document.querySelector(".sidebar-scroll").dataset.topScroll==="true"&&document.querySelector(".sidebar-scroll").dataset.bottomScroll==="false");
  }
  const bounds=await page.locator(".native-employee-sidebar").evaluate(el=>({top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom,footer:el.querySelector(".native-sidebar-footer").getBoundingClientRect().bottom}));assert(bounds.top>=0&&bounds.bottom<=561&&bounds.footer<=561,role);
 }
 await mount("general-manager");
 const icons=await page.locator('.native-navigation-scroll a').evaluateAll(nodes=>["Overview","All leads","Member offices"].map(label=>nodes.find(node=>node.getAttribute("aria-label")===label).querySelector("svg").innerHTML));assert.equal(new Set(icons).size,3);
 const region=page.getByRole("region",{name:"Scrollable sidebar navigation"});await region.focus();await page.keyboard.press("End");await page.waitForFunction(()=>document.querySelector(".sidebar-scroll").scrollTop>0);
 fs.mkdirSync("test-results/sidebar",{recursive:true});await page.screenshot({path:"test-results/sidebar/desktop.png"});
 await page.getByRole("button",{name:"Collapse sidebar",exact:true}).click();assert.equal(await page.getByRole("button",{name:"Expand sidebar",exact:true}).count(),1);
 await page.getByRole("button",{name:"Expand sidebar",exact:true}).click();await page.setViewportSize({width:390,height:844});await page.getByRole("button",{name:"Toggle navigation",exact:true}).click();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:"test-results/sidebar/mobile.png"});
 await page.goto("http://localhost:5174/creative-associate.html");await page.setViewportSize({width:1280,height:420});
 const preview=page.getByRole("region",{name:"Scrollable sidebar navigation"});await preview.waitFor();
 const previewStyles=await preview.evaluate(el=>({bar:getComputedStyle(el).scrollbarWidth,blur:getComputedStyle(el.closest("aside")).backdropFilter}));assert.equal(previewStyles.bar,"none");assert.equal(previewStyles.blur,"blur(18px)");
 await page.screenshot({path:"test-results/sidebar/creative-preview.png"});
 assert.deepEqual(errors,[]);console.log("PASS: all nine role sidebars, unique CRM icons, no native scrollbar, frosted surfaces, overflow fades, keyboard scroll, fixed footer, collapsed and mobile navigation.");
}finally{await browser.close();}
