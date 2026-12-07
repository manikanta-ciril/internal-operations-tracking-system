const {test}=require("node:test");
const assert=require("node:assert/strict");
const {cents,apply}=require("../src/crm/collection-policy");
const manager={id:"manager",name:"Manager",manage:true},lead={id:"lead",name:"Lead Manager",lead:true},chairman={id:"chairman",name:"Chairman",chairman:true};
const fresh=()=>({expectedCents:100000,expectedMonth:null,receipts:[],audit:[]});
const proof={id:"proof-1",name:"receipt.pdf",url:"/api/auth/crm/collections/1/evidence/proof-1"};
const receipt={action:"receipt",id:"11111111-1111-4111-8111-111111111111",amount:"100",date:"2026-01-01",reference:"BANK-001",evidence:proof,note:"Member payment received"};
const approval={action:"review",id:receipt.id,decision:"Approved",note:"Payment proof checked",previewVerified:true,confirmation:"i checked and approve this proof"};
test("money is exact; expectation requires GM/SM and audits date and percentage",()=>{
 assert.equal(cents("12.34"),1234);for(const value of ["-1","1.234","1e3","NaN","1000000000"])assert.throws(()=>cents(value));
 const r=fresh(),command={action:"expectation",amount:"1000.50",date:"2026-11-30",percentage:"8",reason:"Verified agreement"};
 assert.throws(()=>apply(r,command,lead),{status:403});apply(r,command,manager);assert.equal(r.expectedCents,100050);assert.equal(r.expectedDate,"2026-11-30");assert.equal(r.expectedMonth,"2026-11");assert.equal(r.royaltyPercent,8);assert.equal(r.audit.length,1);
});
test("manager receipts require proof and only Chairman can approve after preview and typed confirmation",()=>{
 const r=fresh();assert.throws(()=>apply(r,{...receipt,evidence:null},manager));assert.throws(()=>apply(r,receipt,lead),{status:403});
 apply(r,receipt,manager);assert.equal(r.receipts[0].status,"Pending");assert.equal(apply(r,receipt,manager),false);
 assert.throws(()=>apply(r,approval,manager),{status:403});assert.throws(()=>apply(r,{...approval,previewVerified:false},chairman),/Preview/);assert.throws(()=>apply(r,{...approval,confirmation:"approve"},chairman),/Type:/);
 apply(r,approval,chairman);assert.equal(r.receipts[0].status,"Approved");assert.equal(r.receipts[0].amountCents,10000);assert.equal(r.receipts[0].reviewedBy,"chairman");assert.throws(()=>apply(r,approval,chairman),{status:409});
});
test("Lead Manager raises communication; GM/SM attach proof; Chairman makes final decision",()=>{
 const r=fresh();apply(r,{...receipt,action:"raise",evidence:undefined,communication:"Called member; payment confirmed"},lead);assert.equal(r.receipts[0].status,"Manager review");assert.equal(r.receipts[0].proof,undefined);
 assert.throws(()=>apply(r,approval,chairman),{status:409});assert.throws(()=>apply(r,{action:"forward",id:receipt.id,evidence:proof,note:"Verified bank receipt",reference:"BANK-001"},lead),{status:403});
 apply(r,{action:"forward",id:receipt.id,evidence:proof,note:"Verified bank receipt",reference:"BANK-001"},manager);assert.equal(r.receipts[0].status,"Pending");assert.equal(r.receipts[0].forwardedBy,"manager");apply(r,approval,chairman);assert.equal(r.receipts[0].status,"Approved");assert.equal(r.receipts[0].communication,"Called member; payment confirmed");
});
test("raised and pending amounts reserve expected royalty; returned proof may be corrected",()=>{
 const r={...fresh(),expectedCents:10000};apply(r,{...receipt,amount:"60"},manager);
 assert.throws(()=>apply(r,{...receipt,id:"22222222-2222-4222-8222-222222222222",amount:"41"},manager),/cannot exceed/);
 assert.throws(()=>apply(r,{action:"expectation",amount:"50",date:"2026-11-30",reason:"Reduce amount"},manager),/cannot be lower/);
 assert.throws(()=>apply(r,{action:"expectation",amount:"100",percentage:"7",date:"2026-11-30",reason:"Wrong percentage"},manager),/percentage/);
 apply(r,{...approval,decision:"Changes requested",confirmation:undefined,previewVerified:false},chairman);assert.equal(r.receipts[0].status,"Changes requested");
 apply(r,{action:"forward",id:receipt.id,evidence:{...proof,id:"proof-2"},note:"Corrected bank proof",reference:"BANK-001"},manager);assert.equal(r.receipts[0].previousEvidence[0].id,"proof-1");assert.equal(r.receipts[0].evidence.id,"proof-2");
});

test("Lead Manager proof stays unapproved until manager verification and can be forwarded without replacement",()=>{
 const r=fresh();apply(r,{...receipt,action:"raise",hasProof:true,communication:"Member confirmed transfer"},lead);
 assert.equal(r.receipts[0].status,"Manager review");assert.equal(r.receipts[0].leadEvidence.id,proof.id);
 assert.throws(()=>apply(r,approval,chairman),{status:409});
 apply(r,{action:"forward",id:receipt.id,note:"Reviewed, need your review on this proof",reference:"BANK-001"},manager);
 assert.equal(r.receipts[0].evidence.id,proof.id);assert.equal(r.receipts[0].forwardedBy,manager.id);
 const missing=fresh();assert.throws(()=>apply(missing,{...receipt,evidence:undefined,action:"raise",hasProof:true,communication:"Member confirmed transfer"},lead),/Attach/);
});
