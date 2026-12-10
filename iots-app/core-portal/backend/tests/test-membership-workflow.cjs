const {test}=require('node:test');const assert=require('node:assert/strict');
const {apply}=require('../src/crm/membership-policy');
const {activity}=require('../src/crm/membership-activity');
test('legacy membership claim can be accounts-verified by GM but never resubmitted or Chairman-approved',()=>{
 const id=require('node:crypto').randomUUID(),record={year:2026,expectedCents:100000,receipts:[{id,status:'Manager review',submittedBy:'lm',amountCents:20000,note:'Earlier member claim'}],audit:[]};
 for(const action of ['raise','return','resubmit','forward','review'])assert.throws(()=>apply(record,{action,id,note:'Old flow no longer applies'},{manage:true,id:'gm'}),{status:400});
 assert.throws(()=>apply(record,{action:'review',id,note:'No Chairman financial approval'},{chairman:true,id:'cm'}),{status:403});
 apply(record,{action:'accountsPayment',id,amount:'200',date:'2026-11-30',reference:'Kolkata statement line 12',note:'Verified against accounts statement'},{manage:true,id:'gm',name:'GM'});
 assert.equal(record.receipts[0].status,'Approved');assert.equal(record.audit.at(-1).before.receipt.note,'Earlier member claim');
});

test('daily activity uses own actor, IST date, stable IDs, retains source period and deduplicates',()=>{
 const row={cycle:'123-2026',name:'Office',kind:'followup',payload:{history:[{id:'same',actor:'lm',action:'update',at:'2026-11-29T20:00:00Z',note:'Called member'},{id:'manager',actor:'gm',action:'complete',at:'2026-11-30T10:00:00Z',note:'Manager closure'}]}};
 const rows=activity([row,row],'lm','2026-11-30');assert.equal(rows.length,1);assert.equal(rows[0].cycle,'123-2026');assert.equal(rows[0].action,'Recorded member contact');
 assert.equal(activity([row],'lm','2026-11-29').length,0);
});

test('numeric employee IDs match their string query IDs for reporting',()=>{
 const rows=activity([{cycle:'123-2026',kind:'followup',name:'Office',payload:{history:[{id:'one',actor:12,action:'update',at:'2026-11-30T08:00:00Z'}]}}],'12','2026-11-30');assert.equal(rows.length,1);
});
