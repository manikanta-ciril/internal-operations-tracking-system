const {test}=require("node:test");
const assert=require("node:assert/strict");
const {royaltyDefaults,withRoyaltyDefaults}=require("../src/crm/royalty-defaults");
const {storeEvidence,removeEvidence}=require("../src/crm/collection-evidence");
test("CRM royalty defaults retain actual money and use 7.5 only for missing percentage",()=>{
 assert.equal(royaltyDefaults({}).royaltyPercent,7.5);assert.equal(royaltyDefaults({}).expectedCents,null);
 const lead={financial_details:[{financial_ciril_share:"8"}],brokerage:[{cirilRoyalty:"1234.56"}]};
 assert.equal(royaltyDefaults(lead).expectedCents,123456);assert.equal(royaltyDefaults(lead).royaltyPercent,8);
 assert.equal(withRoyaltyDefaults(lead,{expectedCents:null,receipts:[],audit:[]}).expectedCents,123456);
 assert.equal(withRoyaltyDefaults(lead,{expectedCents:500,royaltyPercent:9,receipts:[],audit:[{action:"expectation"}]}).expectedCents,500);
});
test("payment proof validates file signatures, type and size",async()=>{
 for(const file of [{name:"proof.svg",data:Buffer.from("<svg/>").toString("base64")},{name:"proof.pdf",data:Buffer.from("not a PDF").toString("base64")},{name:"proof.pdf",data:Buffer.alloc(2*1024*1024+1,65).toString("base64")}])await assert.rejects(storeEvidence(file,"1"),{status:422});
 const saved=await storeEvidence({name:"receipt.pdf",data:Buffer.from("%PDF-1.7 test receipt").toString("base64")},"1");
 try {assert.equal(saved.type,"application/pdf");assert.match(saved.url,/collections\/1\/evidence\//);}finally{await removeEvidence(saved.id);}
});
