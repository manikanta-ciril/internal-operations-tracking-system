const {test}=require('node:test');const assert=require('node:assert/strict');
const {apply}=require('../src/crm/membership-policy');
const {activity}=require('../src/crm/membership-activity');
test('manager returns to submitter, submitter resubmits, then GM forwards and Chairman decides',()=>{
 const record={year:2026,expectedCents:100000,receipts:[{id:'r',status:'Manager review',submittedBy:'lm',amountCents:20000}],audit:[]};
 assert.throws(()=>apply(record,{action:'return',id:'r',note:'Correct bank details'},{lead:true,id:'lm'}),{status:403});
 apply(record,{action:'return',id:'r',note:'Correct bank details'},{manage:true,id:'gm',name:'GM'});
 assert.equal(record.receipts[0].returnTo,'Lead Manager');
 assert.throws(()=>apply(record,{action:'resubmit',id:'r',note:'Corrected details'},{lead:true,id:'other'}),{status:403});
 apply(record,{action:'resubmit',id:'r',note:'Corrected bank details attached in notes'},{lead:true,id:'lm',name:'Manasa'});
 assert.equal(record.receipts[0].status,'Manager review');
 apply(record,{action:'forward',id:'r',note:'Verified corrected details',reference:'BANK-01',evidence:{id:'e',name:'proof.pdf',url:'/proof'}},{manage:true,id:'gm',name:'GM'});
 assert.equal(record.receipts[0].status,'Pending');
 apply(record,{action:'review',id:'r',note:'Need bank confirmation',decision:'Changes requested'},{chairman:true,id:'cm',name:'Chairman'});
 assert.equal(record.receipts[0].returnTo,'GM/SM');
});
test('daily activity uses own actor, IST date, stable IDs, retains source period and deduplicates',()=>{
 const row={cycle:'123-2026',name:'Office',kind:'followup',payload:{history:[{id:'same',actor:'lm',action:'update',at:'2026-11-29T20:00:00Z',note:'Called member'},{id:'manager',actor:'gm',action:'complete',at:'2026-11-30T10:00:00Z',note:'Manager closure'}]}};
 const rows=activity([row,row],'lm','2026-11-30');assert.equal(rows.length,1);assert.equal(rows[0].cycle,'123-2026');assert.equal(rows[0].action,'Recorded member contact');
 assert.equal(activity([row],'lm','2026-11-29').length,0);
});

test('numeric employee IDs match their string query IDs for reporting',()=>{
 const rows=activity([{cycle:'123-2026',kind:'followup',name:'Office',payload:{history:[{id:'one',actor:12,action:'update',at:'2026-11-30T08:00:00Z'}]}}],'12','2026-11-30');assert.equal(rows.length,1);
});
