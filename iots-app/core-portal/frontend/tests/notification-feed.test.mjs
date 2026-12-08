import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadNotificationFeed,markNotificationFeedRead} from '../src/features/employee-workspace/notification-feed.js';

test('account and source notifications share the pane and retain separate read endpoints',async()=>{
 const hash='a'.repeat(64),calls=[];
 const request=async(path,options)=>{
  calls.push({path,options});
  if(path==='/notifications')return {notifications:[{id:1,title:'Account notice',createdAt:'2026-12-08T08:00:00Z',readAt:null}],unread:1};
  if(path==='/work-inbox')return {notifications:[{id:'work:'+hash,title:'Chairman approved',createdAt:'2026-12-08T09:00:00Z',readAt:null,path:'/crm/dbms-subscriptions/one'}]};
  return {saved:true};
 };
 const feed=await loadNotificationFeed(request);assert.equal(feed.unread,2);assert.equal(feed.notifications[0].title,'Chairman approved');
 await markNotificationFeedRead([1,'work:'+hash],request);
 assert.deepEqual(calls.at(-2),{path:'/notifications/read',options:{body:{ids:[1]}}});
 assert.deepEqual(calls.at(-1),{path:'/work-inbox/notifications/read',options:{body:{ids:[hash]}}});
 assert(!calls.some(item=>item.path==='/work-inbox/acknowledge'));
});
test('older unread work remains reachable ahead of newer read history',async()=>{
 const work=Array.from({length:100},(_,i)=>({id:'work:'+i,createdAt:'2026-12-08T09:00:00Z',readAt:'2026-12-08T10:00:00Z'}));
 work.push({id:'work:older',createdAt:'2026-11-01T09:00:00Z',readAt:null});
 const feed=await loadNotificationFeed(async path=>path==='/notifications'?{notifications:[],unread:0}:{notifications:work});
 assert.equal(feed.unread,1);assert.equal(feed.notifications[0].id,'work:older');
});
