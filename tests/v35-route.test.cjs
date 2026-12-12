// V3.5 경로 카드: 지도 앱에 대상자명(n번), 화면은 앱 고르기·순서·길안내 버튼 하나. 합성 데이터만.
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),vm=require('node:vm');
const o=(()=>{const c=vm.createContext({window:{}});vm.runInContext(fs.readFileSync('ops.js','utf8'),c);return c.window.OpsApp;})();
const rs=[1,2,3].map(n=>({id:'R'+n,sequence:n,name:'합성'+n,address:'경기도 오산시 합성로 '+n,status:'PENDING',assignment:'확정'}));
const pts=Object.fromEntries(rs.map(r=>[r.id,{lat:37.15+r.sequence/1000,lng:127.06}]));
test('V3.5: naver app and kakao routes name each stop 대상자명(n번)',()=>{
 const n=o.navigationPlan(rs,pts,{lat:37.15,lng:127.07},'naver').segments[0],u=new URL(n.url.replace('nmap://','https://x/'));
 assert.equal(u.searchParams.get('sname'),'내 위치');assert.equal(u.searchParams.get('v1name'),'합성1(1번)');assert.equal(u.searchParams.get('dname'),'합성3(3번)');
 assert.match(decodeURIComponent(n.web),/합성2\(2번\),,ADDRESS_POI/);
 const k=o.navigationPlan(rs,pts,{lat:37.15,lng:127.07},'kakao').segments[0].url;assert.match(decodeURIComponent(k),/\/합성1\(1번\),37\.15\d*,127\.06\//);
 const odd=o.navigationPlan([{...rs[0],name:'가/나,다:라'}],pts,{lat:37.15,lng:127.07},'naver').segments[0];
 assert.match(decodeURIComponent(odd.web),/가 나 다 라\(1번\),,ADDRESS_POI/,'구분 기호는 이름에서 뺀다');
 assert.equal(new URL(o.navigationPlan([{...rs[0],name:''}],pts,{lat:37.15,lng:127.07},'naver').segments[0].url.replace('nmap://','https://x/')).searchParams.get('dname'),'1번');
});
test('V3.5: route card keeps only the app toggle, the order chips and one go button',()=>{
 const html=fs.readFileSync('index.html','utf8'),map=html.slice(html.indexOf('id="mapRouteAll"'),html.indexOf('id="mapStops"'));
 for(const gone of ['첫 구간','지도 앱 선택','저장된 방문 순서','경로는 저장된 방문 순서를 따라요','routeKakao','routeNaver','routeGoogle'])assert.ok(!html.includes(gone),gone);
 for(const id of ['routeApps','routeSequence','routeSegments','routeHere','tabOrder','routeGoNote'])assert.ok(map.includes('id="'+id+'"'),id);
 assert.match(map,/<select id="routeProvider"[^>]*hidden/);assert.ok(map.indexOf('value="naver"')<map.indexOf('value="google"'),'네이버지도가 기본');
 const src=fs.readFileSync('ops.js','utf8');for(const gone of ['개 구간. 저장된 순서대로','현재 위치를 확인했어요','카카오맵 길찾기는 지금 있는 곳에서'])assert.ok(!src.includes(gone),gone);
});
