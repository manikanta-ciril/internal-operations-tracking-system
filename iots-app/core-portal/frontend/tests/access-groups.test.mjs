import {test} from "node:test";import assert from "node:assert/strict";import {accessGroups} from "../src/features/crm/access-groups.js";
test("month conversion renders as one assignment group without technical identifiers",()=>{
 const source="3564fb8a-4571-4eaf-a2c3-752d3f78d447";
 const grants=[5944,5945].map(id=>({id:String(id),employee_id:"lead",scope_value:String(id),reason:`Converted from month 2026-10 grant ${source}. Need to work on attested leads.`}));
 const groups=accessGroups(grants);assert.equal(groups.length,1);assert.equal(groups[0].month,"2026-10");assert.equal(groups[0].leads.length,2);assert.equal(groups[0].reason,"Need to work on attested leads.");
 assert.equal(accessGroups([...grants,{...grants[0],id:"another",employee_id:"other"}]).length,2);
 assert.equal(accessGroups([{id:"single",reason:"Assigned follow-up",scope_value:"5953"}])[0].reason,"Assigned follow-up");
});

test("new month grant stays one entry, separate from an overlapping individual grant",()=>{
 const groups=accessGroups([{id:"month",employee_id:"lead",scope_type:"month",scope_value:"2026-10",reason:"October follow-up"},{id:"lead",employee_id:"lead",scope_type:"lead",scope_value:"5953",reason:"Specific follow-up"}]);
 assert.equal(groups.length,2);assert.equal(groups[0].wholeMonth,true);assert.equal(groups[0].month,"2026-10");assert.equal(groups[0].leads.length,1);assert.equal(groups[1].leads[0].scope_value,"5953");
});
