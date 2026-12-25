// 세교 맛-잇다 서비스 워커. 같은 출처의 화면 파일(HTML·CSS·JS·글꼴·그림)만 저장해 두고 다시 열 때 빨리 띄운다.
// 명단과 기록(API), config.js, 다른 사이트 요청은 절대 저장하거나 가로채지 않는다. 새 버전을 낼 때 CACHE 이름을 바꾼다.
const CACHE='meal-v3.9.3';
const PRE=['./','app.css?v=3.9.3','ops.js?v=3.9.3','master.js?v=3.9.3','ui.js','textsize.js','brand.js','weather.js?v=2.1.0','sw-register.js','assets/fonts/SUIT-Variable.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(PRE)).catch(()=>{}).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('meal-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
function keep(req,res){if(res&&res.ok&&res.type==='basic'){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{});}return res;}
self.addEventListener('fetch',e=>{
 const req=e.request;if(req.method!=='GET')return;
 const url=new URL(req.url);if(url.origin!==self.location.origin)return;
 const path=url.pathname;if(/\/config\.js$|\/sw\.js$|\/meal-pilot\//.test(path))return;
 if(req.mode==='navigate'){e.respondWith(fetch(req).then(res=>keep(req,res)).catch(()=>caches.match(req).then(m=>m||caches.match('./'))));return;}
 if(!/\.(css|js|woff2|webp|jpg|jpeg|png|svg|webmanifest)$/.test(path))return;
 if(url.search){e.respondWith(caches.match(req).then(m=>m||fetch(req).then(res=>keep(req,res))));return;}
 e.respondWith(caches.match(req).then(m=>{const net=fetch(req).then(res=>keep(req,res)).catch(()=>m);return m||net;}));
});
