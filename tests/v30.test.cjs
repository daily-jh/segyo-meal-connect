const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const read=f=>fs.readFileSync(f,'utf8');
function loadOps(){const c=vm.createContext({window:{}});vm.runInContext(read('ops.js'),c);return c.window.OpsApp;}

test('V3.0 기록 선택지는 실제 배달 흐름(만나서 전달·문앞)을 먼저 보여 주고 안부를 미리 골라 준다',()=>{
 const o=loadOps();
 assert.deepEqual(JSON.parse(JSON.stringify(o.RESULTS.slice(0,2).map(r=>r[0]))),['DELIVERED_DIRECT','DELIVERED_CONTACTLESS']);
 assert.equal(o.RESULTS[0][1],'만나서 전달');assert.equal(o.RESULTS[1][1],'문앞에 두고 옴');
 assert.equal(o.defaultWellness('DELIVERED_DIRECT'),'NORMAL');assert.equal(o.defaultWellness('VISITED'),'NORMAL');
 assert.equal(o.defaultWellness('DELIVERED_CONTACTLESS'),'UNCHECKED');assert.equal(o.defaultWellness('ABSENT'),'UNCHECKED');assert.equal(o.defaultWellness(''),'');
 for(const r of ['DELIVERED_CONTACTLESS','ABSENT'])assert.ok(o.wellnessAllowed(r,o.defaultWellness(r)),r);
});

test('V3.0 다음 집 길안내 주소는 고른 지도 앱을 따르고 동·호수를 싣지 않는다',()=>{
 const o=loadOps(),r={address:'경기도 오산시 합성로 166, 805동 1005호'};
 assert.match(o.navHref(r,'google'),/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
 assert.match(o.navHref(r,'kakao'),/^https:\/\/map\.kakao\.com\/link\/search\//);
 assert.match(o.navHref(r,'naver'),/^https:\/\/map\.naver\.com\/p\/search\//);
 for(const p of ['google','kakao','naver'])assert.ok(!decodeURIComponent(o.navHref(r,p)).includes('1005호'),p);
 assert.equal(o.navHref({address:''},'google'),'');
});

test('V3.0 화면 구조: 홈 바로가기, 아래 탭 4개, 순서 바꾸기는 지도 화면 안에',()=>{
 const html=read('index.html');
 const quick=html.match(/<nav class="ops-quick"[\s\S]*?<\/nav>/)[0];
 for(const t of ['id="homeNav"','data-page-target="map"','data-page-target="order"','data-page-target="records"','href="tel:0312908501"'])assert.ok(quick.includes(t),t);
 assert.match(quick,/id="homeNav"[^>]*rel="noopener noreferrer"[^>]*referrerpolicy="no-referrer"/);
 const dock=html.match(/<nav class="ops-dock ops-page-dock"[\s\S]*?<\/nav>/)[0];
 assert.equal((dock.match(/<button/g)||[]).length,4);assert.ok(!dock.includes('tabOrder'));
 const map=html.match(/<section id="mapDialog"[\s\S]*?<\/section>/)[0];
 assert.ok(map.includes('id="tabOrder"')&&map.includes('id="mapRouteAll"'));
 assert.ok(map.indexOf('id="mapRouteAll"')<map.indexOf('id="mapStops"'),'한 번에 경로가 지도 미리보기보다 위');
 assert.match(html,/세교 맛-잇다 V3\.9\.1/);
});

test('V3.0 CSS는 app.css 하나로 합쳐져 있고 원본과 같다',async()=>{
 const {build,ORDER}=await import('../tools/build-css.mjs');
 assert.equal(read('app.css'),build());
 const html=read('index.html');assert.equal((html.match(/rel="stylesheet"/g)||[]).length,1);
 for(const f of ORDER)assert.ok(read('app.css').includes('/* '+f+' */'),f);
 assert.ok(ORDER.indexOf('v30.css')===ORDER.length-10&&ORDER.at(-9)==='v31.css'&&ORDER.at(-8)==='v32.css'&&ORDER.at(-7)==='v33.css'&&ORDER.at(-6)==='v34.css'&&ORDER.at(-5)==='v35.css'&&ORDER.at(-4)==='v36.css'&&ORDER.at(-3)==='v37.css'&&ORDER.at(-2)==='v38.css'&&ORDER.at(-1)==='v39.css');
});

test('V3.0 서비스 워커는 같은 출처 화면 파일만 저장하고 API·설정·저장소는 건드리지 않는다',()=>{
 const sw=read('sw.js'),reg=read('sw-register.js');
 assert.match(sw,/req\.method!=='GET'\)return/);assert.match(sw,/url\.origin!==self\.location\.origin\)return/);
 assert.match(sw,/config\\\.js/);assert.match(sw,/meal-pilot/);
 assert.match(sw,/const CACHE='meal-v3\.9\.1'/);
 for(const src of [sw,reg])assert.ok(!/localStorage|sessionStorage|indexedDB|innerHTML|eval\(/.test(src));
 assert.match(reg,/location\.protocol!=='https:'/);
 assert.ok(read('index.html').includes('<script src="sw-register.js" defer></script>'));
});
