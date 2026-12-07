const {test}=require("node:test");
const assert=require("node:assert/strict");
const {ready}=require("../src/crm/sync");
test("synced completeness matches meaningful client and requirement inputs",()=>{
 assert.equal(ready({client_details:[],requirements_details:[]}),false);
 assert.equal(ready({client_details:[{companyname:"   "}],requirements_details:[{transaction_type:"lease"}]}),false);
 assert.equal(ready({client_details:[{firstname:"Client"}],requirements_details:[{otherdetails:"Office requirement"}]}),true);
 assert.equal(ready({client_details:[{companyname:"Member"}],requirements_details:[{}]}),false);
});
