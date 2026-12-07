const test = require('node:test');
const assert = require('node:assert/strict');
const { applyAction } = require('../src/tasks/policy');
const actor = { id: 7, execute: true, name: 'IT test employee', roles: [{label:'IT System Analyst'}] };
const task = () => ({revision:1,status:'In progress',ownerId:7,progress:0,files:[{id:'own',name:'proof.txt',uploaderId:7,purpose:'evidence'},{id:'other',uploaderId:8,purpose:'evidence'}],notes:[],events:[],effortEntries:[],effortMinutes:0});
const run = (t, body) => applyAction(t, actor, {revision:1,action:'work-update',note:'Configured and tested the connection.',progress:20,minutes:10,...body}, []);
test('optional files and links stay attached to the exact work update',()=>{
 const t=task();run(t,{fileIds:['own'],links:['https://example.test/work']});
 assert.equal(t.notes[0].attachments[0].id,'own');
 assert.deepEqual(t.notes[0].links,['https://example.test/work']);
 assert.equal(t.events[0].attachments[0].id,'own');
 assert.deepEqual(t.events[0].links,['https://example.test/work']);
});
test('a described work update needs no attachment',()=>{const t=task();run(t,{});assert.equal(t.progress,20);});
test('blank descriptions, other-owned files and unsafe links are rejected',()=>{
 for (const body of [{note:''},{fileIds:['other']},{links:['javascript:alert(1)']},{links:['https://user:pass@example.test']}]) assert.throws(()=>run(task(),body));
});
