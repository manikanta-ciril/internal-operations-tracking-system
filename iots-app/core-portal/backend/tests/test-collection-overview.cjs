const {test}=require('node:test'),assert=require('node:assert/strict');
require('../src/crm/sync').sourceKey=()=> 'test-source';
test('Lead Manager overview covers all assigned dates; manager totals remain monthly',async()=>{
 const endpoints={};let role='lead-manager';const record={expectedMonth:'2026-10',expectedCents:10000,receipts:[{date:'2026-08-01',status:'Approved',amountCents:5000},{date:'2026-11-01',status:'Pending',amountCents:2500}],audit:[]};
 const pool={execute:async(sql)=>sql.includes('employee_roles')?[[{role_code:role,name:'Reviewer'}]]:[[{lead_id:'5953',payload:record}]]};
 require('../src/crm/collections')({get:(p,f)=>endpoints[p]=f,post:()=>{}},{pool});
 async function read(){let value;await endpoints['/api/auth/crm/collections/overview']({session:{employee_id:'user'},query:{month:'2026-11'}},{set(){return this;},json(v){value=v;},status(){return this;}});return value;}
 let value=await read();assert.equal(value.period,'all');assert.equal(value.summary.expectedCents,10000);assert.equal(value.summary.approvedCents,5000);assert.equal(value.summary.pendingCents,2500);assert.equal(value.summary.dueCents,5000);
 role='general-manager';value=await read();assert.equal(value.period,'month');assert.equal(value.summary.expectedCents,0);assert.equal(value.summary.approvedCents,0);assert.equal(value.summary.pendingCents,2500);
});
