const test=require('node:test');
const assert=require('node:assert/strict');
const {waitForApi}=require('./wait-for-api.cjs');
test('waits for ready response and rejects an exited backend',async()=>{
 const original=global.fetch;let calls=0;
 global.fetch=async()=>Response.json({ready:++calls>1});
 try{
  await waitForApi('http://test',{exitCode:null},{attempts:3,delay:1});assert.equal(calls,2);
  await assert.rejects(waitForApi('http://test',{exitCode:1}),/exited/);
 }finally{global.fetch=original;}
});
