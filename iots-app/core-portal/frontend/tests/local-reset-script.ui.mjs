import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {createRequire} from "node:module";
import {chromium} from "playwright";
const require=createRequire(import.meta.url),{makePage}=require("../../../../start_everything/make-cleanup-page.cjs");
const url=makePage(),parsed=new URL(url),file=path.resolve("public",parsed.pathname.slice(1));
assert(/^iots-local-reset-[a-f0-9]{32}\.html$/.test(path.basename(file)));assert.equal(path.dirname(file),path.resolve("public"));
const browser=await chromium.launch({channel:"msedge",headless:true}),page=await browser.newPage();
await page.route("**/api/**",route=>route.fulfill({status:503,json:{message:"Isolated reset test"}}));
try{
 await page.goto("http://localhost:5174");
 await page.evaluate(async()=>{
  localStorage.setItem("reset-fixture","keep-until-valid-request");sessionStorage.setItem("reset-fixture","session");
  const cache=await caches.open("reset-fixture-cache");await cache.put("/reset-fixture",new Response("fixture"));
  await new Promise((resolve,reject)=>{const request=indexedDB.open("reset-fixture-db",1);request.onupgradeneeded=()=>request.result.createObjectStore("fixture");request.onsuccess=()=>{request.result.close();resolve()};request.onerror=reject;});
 });
 await page.goto(url.replace(parsed.hash,"#invalid"));await page.getByText("Reset needs attention:",{exact:false}).waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem("reset-fixture")),"keep-until-valid-request");
 await page.goto("about:blank");await page.goto(url);await page.waitForURL(value=>value.hostname==="localhost"&&value.port==="5174"&&value.pathname==="/");
 const result=await page.evaluate(async()=>({local:localStorage.getItem("reset-fixture"),session:sessionStorage.getItem("reset-fixture"),caches:await caches.keys(),databases:(await indexedDB.databases()).map(item=>item.name)}));
 assert.equal(result.local,null);assert.equal(result.session,null);assert.deepEqual(result.caches,[]);assert.deepEqual(result.databases,[]);
 console.log("PASS: invalid reset link preserves data; valid one-time local page clears isolated IOTS local/session storage, IndexedDB and Cache Storage, then returns to sign-in.");
}finally{await browser.close();fs.unlinkSync(file);}
