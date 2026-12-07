const fs=require("node:fs"),path=require("node:path"),{randomUUID}=require("node:crypto");
function makePage(){
 const nonce=randomUUID().replaceAll("-",""),name="iots-local-reset-"+randomUUID().replaceAll("-","")+".html",expires=Date.now()+30*60*1000;
 const directory=path.resolve(__dirname,"../iots-app/core-portal/frontend/public"),target=path.join(directory,name);
 fs.writeFileSync(target,`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>IOTS local reset</title><style>body{font:16px system-ui;max-width:650px;margin:80px auto;padding:24px;line-height:1.6}</style><h1>IOTS local browser reset</h1><p id="status">Checking this reset request...</p><script type="module">
const status=document.getElementById('status');
try{
 if(!['localhost','127.0.0.1'].includes(location.hostname)||location.port!=='5174'||location.hash!=='#${nonce}'||Date.now()>${expires})throw Error('This reset link is invalid or expired. Run reset_all.bat again.');
 history.replaceState(null,'',location.pathname);
 const registrations=await navigator.serviceWorker?.getRegistrations()||[];await Promise.all(registrations.map(item=>item.unregister()));
 if(window.caches)await Promise.all((await caches.keys()).map(name=>caches.delete(name)));
 if(!indexedDB.databases)throw Error('This browser cannot enumerate local databases. Clear IOTS site data in browser settings.');
 for(const database of await indexedDB.databases())if(database.name)await new Promise((resolve,reject)=>{const request=indexedDB.deleteDatabase(database.name),timer=setTimeout(()=>reject(Error('Close other IOTS tabs and retry: a local database is still open.')),8000);request.onsuccess=()=>{clearTimeout(timer);resolve()};request.onerror=()=>{clearTimeout(timer);reject(Error('A local database could not be cleared.'))};request.onblocked=()=>{clearTimeout(timer);reject(Error('Close other IOTS tabs and run the reset again.'))}});
 localStorage.clear();sessionStorage.clear();
 for(const cookie of document.cookie.split(';'))document.cookie=cookie.split('=')[0].trim()+'=; Max-Age=0; path=/';
 status.textContent='IOTS local data cleared. Opening the fresh sign-in page...';setTimeout(()=>location.replace('/'),700);
}catch(error){status.textContent='Reset needs attention: '+error.message;}
</script></html>`,{flag:"wx"});
 return "http://localhost:5174/"+name+"#"+nonce;
}
module.exports={makePage};if(require.main===module)console.log(makePage());
