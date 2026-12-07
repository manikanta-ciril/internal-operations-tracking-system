import assert from 'node:assert/strict';
import {linkedTasks} from '../src/features/tasks/linked-work.js';
const source={id:'membership:1',kind:'Membership follow-up',path:'/crm/member-offices/1/2026',title:'Member / 2026',status:'Contacted',dueDate:'2026-12-09',nextAction:'Payment due'};
let tasks=linkedTasks([source,{id:'native',kind:'Task'}]);assert.equal(tasks.length,1);assert.equal(tasks[0].status,'In progress');assert.equal(tasks[0].due,'2026-12-09');assert.equal(tasks[0].sourcePath,source.path);
tasks=linkedTasks([source,{...source,id:'review:1',kind:'Membership review',status:'Changes requested'}]);assert.equal(tasks.length,1);assert.equal(tasks[0].status,'Changes requested');
assert.equal(linkedTasks([{...source,status:'In review'}])[0].status,'In review');
assert.equal(linkedTasks([{...source,status:'Completed'}])[0].status,'Completed');
assert.equal(linkedTasks([{...source,status:'Open'}])[0].status,'Assigned');
console.log('PASS: operational work uses task statuses, source links, deadlines and one card per source');
