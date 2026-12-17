// Rede primeiro: atualizações chegam na hora; o cache só serve sem conexão.
const C='rota-v2';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(e.request.method!=='GET'||(u.origin!==location.origin&&u.host!=='cdn.jsdelivr.net'))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const x=r.clone();caches.open(C).then(c=>c.put(e.request,x))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||Response.error())))});
