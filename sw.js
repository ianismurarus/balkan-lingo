// Aplicația fără internet: întâi rețeaua, iar dacă lipsește sau e lentă, copia salvată.
// Nu trebuie schimbat nimic aici când modifici codul sau adaugi lecții.
const CACHE='reci',WAIT=3000;
const CATALOGS=['lessons/sr/index.json']; // o limbă nouă = încă o linie
const SHELL=['./','manifest.json','ui.json','sounds.js','kilim.svg','kilim-bar.svg','kilim-gold.svg','lessons/sr/en.json','lessons/sr/audio.json','icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png','icons/apple-touch-icon.png'];
const scope=new URL('./',location.href);

// Salvează toate lecțiile din listă, ca să meargă offline și cele nedeschise încă.
async function saveLessons(cache,catalogUrl,list,onlyMissing){
await Promise.allSettled(list.chapters.flatMap(c=>c.lessons).map(async l=>{
const url=new URL(l.id+'.json',catalogUrl).href;
if(onlyMissing&&await cache.match(url))return;
await cache.add(new Request(url,{cache:'no-cache'}));
}));
}

self.addEventListener('install',e=>e.waitUntil((async()=>{
const cache=await caches.open(CACHE);
await cache.addAll([...SHELL,...CATALOGS].map(u=>new Request(u,{cache:'no-cache'})));
for(const c of CATALOGS){
const url=new URL(c,scope).href;
await saveLessons(cache,url,await (await cache.match(url)).json(),false);
}
await self.skipWaiting();
})()));

self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));

self.addEventListener('fetch',e=>{
const req=e.request,url=new URL(req.url);
if(req.method!=='GET'||!url.href.startsWith(scope.href))return;
let key=url.origin+url.pathname;
if(req.mode==='navigate'){
if(key!==scope.href&&key!==scope.href+'index.html')return;
key=scope.href;
}
e.respondWith(answer(e,key));
});

async function answer(e,key){
const cache=await caches.open(CACHE);
// Înregistrările nu se schimbă sub același nume: dacă sunt salvate, nu mai folosesc internetul.
if(key.endsWith('.mp3')){const saved=await cache.match(key);if(saved)return saved}
const net=fetch(e.request,{cache:'no-cache'});
e.waitUntil(net.then(r=>r.clone()).then(r=>store(cache,key,r)).catch(()=>{}));
const copy=await cache.match(key);
if(!copy)return net;
const late=new Promise(ok=>setTimeout(ok,WAIT,copy));
return Promise.race([net.then(r=>r.status>=500?copy:r,()=>copy),late]);
}

async function store(cache,key,r){
if(!r.ok)return;
await cache.put(key,r.clone());
if(CATALOGS.some(c=>new URL(c,scope).href===key))await saveLessons(cache,key,await r.json(),true);
}
