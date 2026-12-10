import test from 'node:test';
import assert from 'node:assert/strict';
import {openReportEntries,reportProgress} from '../src/features/daily-report/report-task-policy.js';
test('new report entries exclude closed tasks and snapshot open progress',()=>{
 const entries={a:{note:'today'},b:{note:'closed'},c:{note:'cancelled'}};
 const result=openReportEntries(entries,[{id:'a',status:'In progress',progress:40},{id:'b',status:'Completed',progress:100},{id:'c',status:'Cancelled'}]);
 assert.deepEqual(Object.keys(result),['a']);assert.equal(result.a.progress,40);assert.equal(entries.a.progress,undefined);
});
test('report progress uses server snapshot and never invents old progress',()=>{
 assert.equal(reportProgress({entries:{a:{progress:20}},taskFacts:[{taskId:'a',progress:60}]},'a'),60);
 assert.equal(reportProgress({entries:{a:{note:'old report'}}},'a'),null);
});

test('completed work stays selectable on its actual IST completion date',()=>{
 const task={id:'done',status:'Completed',progress:100,completedAt:'2026-12-09T20:00:00.000Z'};
 assert.deepEqual(Object.keys(openReportEntries({done:{note:'Completed today'}},[task],'2026-12-10')),['done']);
 assert.deepEqual(Object.keys(openReportEntries({done:{note:'Completed yesterday'}},[task],'2026-12-11')),[]);
});
