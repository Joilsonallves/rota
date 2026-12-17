// ROTA service worker. Rede primeiro (atualizações chegam na hora); o cache guarda só o "casco" do app
// (código e ícones, sem dados financeiros) para abrir offline. Nunca guarda respostas do Supabase.
const V='rota-v3',SHELL=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-192.png','icon-maskable-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).catch(()=>{}).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('message',e=>{if(e.data==='skipWaiting')self.skipWaiting()});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
 if(r.method!=='GET')return;
 const meu=u.origin===location.origin,cdn=u.host==='cdn.jsdelivr.net'||u.host==='fonts.googleapis.com'||u.host==='fonts.gstatic.com';
 if(!meu&&!cdn)return; // Supabase e demais APIs passam direto, sem cache
 e.respondWith(fetch(r).then(res=>{if(res.ok&&(res.type==='basic'||res.type==='cors')){const x=res.clone();caches.open(V).then(c=>c.put(r,x))}return res})
  .catch(()=>caches.match(r,{ignoreSearch:true}).then(c=>c||(r.mode==='navigate'?caches.match('index.html'):null)||Response.error())))});
