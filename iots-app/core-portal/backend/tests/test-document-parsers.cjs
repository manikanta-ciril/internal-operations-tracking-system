const {test}=require('node:test'),assert=require('node:assert/strict');
test('document parsers accept real attachment payload sizes before authentication',async()=>{
 const app=require('../src/app'),pool=require('../src/database/connection'),server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 try{for(const path of ['/api/auth/operations/records','/api/auth/crm/membership-agreements/00000000-0000-0000-0000-000000000000']){
 const response=await fetch(`http://127.0.0.1:${server.address().port}${path}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({document:{data:'A'.repeat(400000)}})});
 assert([401,403].includes(response.status),`Expected authentication boundary, got ${response.status}`);
 }}finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
});
