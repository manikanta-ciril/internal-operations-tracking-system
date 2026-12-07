import test from 'node:test';
import assert from 'node:assert/strict';
import { taskApi } from '../src/features/tasks/task-api.js';
test('initial read recovers after temporary API unavailability',async()=>{
 const original=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>++calls<3?new Response('',{status:503}):Response.json({tasks:[]});
 try{assert.deepEqual((await taskApi()).tasks,[]);assert.equal(calls,3);}finally{globalThis.fetch=original;}
});
test('failed reads use loading wording; writes are not automatically replayed',async()=>{
 const original=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;return new Response('',{status:503});};
 try{
  await assert.rejects(taskApi(),/could not be loaded/);assert.equal(calls,3);
  calls=0;await assert.rejects(taskApi('/test/actions',{body:{action:'note',note:'test'}}),/could not be saved/);assert.equal(calls,1);
 }finally{globalThis.fetch=original;}
});
