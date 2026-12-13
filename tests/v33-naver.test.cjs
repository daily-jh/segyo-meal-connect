const test=require('node:test'),assert=require('node:assert');
const fs=require('node:fs'),vm=require('node:vm');const o=(()=>{const c=vm.createContext({window:{}});vm.runInContext(fs.readFileSync('ops.js','utf8'),c);return c.window.OpsApp;})();
const rs=[1,2,3,4,5,6,7].map(n=>({id:'R'+n,sequence:n,name:'가상'+n,address:'경기도 오산시 가상로 '+n,status:'PENDING',assignment:'확정'}));
const pts=Object.fromEntries(rs.map(r=>[r.id,{lat:37.15+r.sequence/1000,lng:127.06}]));
test('V3.3.0: naver segments carry a PC web directions link, not a place search',()=>{
 const plan=o.navigationPlan(rs,pts,{lat:37.15,lng:127.07},'naver');
 assert.equal(plan.segments.length,2);
 for(const g of plan.segments){assert.match(g.web,/^https:\/\/map\.naver\.com\/p\/directions\/[\d.]+,[\d.]+,[^/]+,,ADDRESS_POI\/[\d.]+,[\d.]+,[^/]+,,ADDRESS_POI\/[^/]+\/car$/);assert.ok(!g.web.includes('/p/search/'));}
 const [s,d,v]=plan.segments[0].web.replace('https://map.naver.com/p/directions/','').split('/');
 assert.equal(decodeURIComponent(s.split(',')[2]),'내 위치');
 assert.equal(decodeURIComponent(d.split(',')[2]),'가상6(6번)');
 assert.equal(v.split(':').length,5);
 const [s2,,v2]=plan.segments[1].web.replace('https://map.naver.com/p/directions/','').split('/');
 assert.equal(decodeURIComponent(s2.split(',')[2]),'가상6(6번)');assert.equal(v2,'-');
 // Web Mercator meters (Naver web format), not degrees
 const x=+s.split(',')[0],y=+s.split(',')[1];
 assert.ok(Math.abs(x-127.07*20037508.34/180)<0.01);assert.ok(y>4.4e6&&y<4.5e6);
 assert.ok(!decodeURIComponent(plan.segments[0].web).includes('가상로'),'no addresses in the link');
 assert.equal(o.navigationPlan(rs,pts,{lat:37.15,lng:127.07},'kakao').segments[0].web,'');
});
test('V3.3.0: PC copy no longer says only the destination is searched',()=>{
 const src=fs.readFileSync('ops.js','utf8');
 assert.ok(!src.includes('도착지 위치만'));assert.ok(!src.includes('도착지 지도 보기'));assert.ok(src.includes('네이버지도 경로 보기'));
});
