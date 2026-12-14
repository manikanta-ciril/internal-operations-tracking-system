process.env.CRM_API_BASE_URL='http://127.0.0.1:8080/api/integration/';process.env.CRM_API_TOKEN='fixture-token';
const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {apply}=require('../src/crm/lead-followup-policy');
const lead={id:3,name:'Lead manager',lead:true},manager={id:2,name:'GM/SM',manage:true};
const fresh=()=>({history:[],open:{}});
const command=extra=>({action:'contact',eventId:randomUUID(),contactDate:'2026-01-01',channel:'Call',outcome:'Awaiting member response',memberOffice:'Member office',contactPerson:'Office contact',note:'Discussed requirement and requested an update.',scheduleNext:true,nextAction:'Call member for requirement confirmation',dueDate:'2026-12-15',...extra});
test('communication history is retained while next follow-up updates, closes and reopens',()=>{
 const record=fresh(),first=command();apply(record,first,lead);assert.equal(record.open['3'].id,first.eventId);
 const second=command({channel:'Email',note:'Sent the requested requirement details.'});apply(record,second,lead);
 assert.equal(record.history.length,2);assert.equal(record.open['3'].id,second.eventId);assert.equal(record.history[0].note,first.note);
 assert.equal(apply(record,second,lead),false);assert.equal(record.history.length,2);
 apply(record,{action:'close',eventId:randomUUID(),followupId:second.eventId,note:'Member confirmed the requirement.'},manager);
 assert.equal(Object.keys(record.open).length,0);assert.equal(record.history.at(-1).action,'close');
 apply(record,command(),lead);assert(record.open['3']);
 apply(record,command({scheduleNext:false,outcome:'No further follow-up'}),lead);assert.equal(Object.keys(record.open).length,0);
});
test('other employees cannot close or replay another employee update; Chairman is read-only',()=>{
 const record=fresh(),body=command();apply(record,body,lead);
 assert.throws(()=>apply(record,body,{...lead,id:4}),{status:403});
 assert.throws(()=>apply(record,{action:'close',eventId:randomUUID(),followupId:body.eventId,note:'Closing contact.'},{...lead,id:4}),{status:403});
 assert.throws(()=>apply(record,command(),{id:1,chairman:true}),{status:403});
});
test('contact details and scheduled dates are required; future contact and backwards follow-ups are rejected',()=>{
 for(const extra of [{memberOffice:''},{contactPerson:''},{note:''},{channel:'SMS'},{outcome:'Invalid'},{contactDate:'2999-01-01'},{dueDate:'2025-12-31'},{nextAction:''},{scheduleNext:undefined}])assert.throws(()=>apply(fresh(),command(extra),lead));
});
test('communication tasks and own report activity stay scoped to current CRM grants',async()=>{
 const {readInbox}=require('../src/workspace/work-inbox');const record=fresh();apply(record,command(),lead);
 const pool={execute:async sql=>{
  if(sql.includes('FROM crm_synced_leads'))return [[{id:'42',payload:{status:'Open'}}]];
  if(sql.includes('FROM crm_lead_followups'))return [[{lead_id:'42',payload:record}]];
  return [[]];
 }};
 const inbox=await readInbox(pool,lead);assert.equal(inbox.items.length,1);assert.equal(inbox.items[0].dueDate,'2026-12-15');assert.equal(inbox.activity.length,1);assert.match(inbox.activity[0].message,/Call \/ Member office/);
 assert.equal((await readInbox(pool,{id:4})).items.length,0);
 const revoked={execute:async sql=>sql.includes('FROM crm_lead_followups')?[[{lead_id:'42',payload:record}]]:[[]]};
 assert.equal((await readInbox(revoked,lead)).activity.length,0);
});
test('card summaries apply current lead grants and return only communication summary fields',async()=>{
 const register=require('../src/crm/lead-followups');const routes={};let query='',args=[];
 const record=fresh();apply(record,command(),lead);
 const pool={execute:async(sql,values)=>{
  if(sql.includes('FROM employee_roles'))return [[{role_code:'lead-manager',name:lead.name}]];
  query=sql;args=values;return [[{lead_id:'42',payload:record}]];
 }};
 register({get:(path,handler)=>routes[path]=handler,post:()=>{}},{pool});
 const res={set(){return this;},json(body){this.body=body;},status(code){this.code=code;return this;}};
 await routes['/api/auth/crm/lead-followups']({session:{employee_id:3},query:{ids:'42,42'}},res);
 assert.match(query,/crm_lead_grants/);assert.equal(args.at(-1),3);assert.equal(args.filter(value=>value==='42').length,1);assert.equal(res.body.data[0].lastContact,'2026-01-01');assert.equal(res.body.data[0].openCount,1);assert.equal(res.body.data[0].history,undefined);
});
