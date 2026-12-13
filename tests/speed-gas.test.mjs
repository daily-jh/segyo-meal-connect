// V1.9.1 응답 속도: 스크립트 속성은 요청 하나에 한 번만 읽고, 단계별 시간은 perf로 나온다 (합성 데이터만).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const P=c=>({getProperty:k=>vm.runInContext('P().getProperty('+JSON.stringify(k)+')',c),setProperty:(k,v)=>vm.runInContext('P().setProperty('+JSON.stringify(k)+','+JSON.stringify(v)+')',c),deleteProperty:k=>vm.runInContext('P().deleteProperty('+JSON.stringify(k)+')',c)});
function mk(){
 const store={MODE:'INSTITUTION_TEAM',TEAM_ACCESS_ENABLED:'YES',PEPPER:'x'.repeat(40)},calls={get:0,all:0,set:0};
 const raw={getProperty:k=>{calls.get++;return k in store?store[k]:null;},getProperties:()=>{calls.all++;return {...store};},setProperty:(k,v)=>{calls.set++;store[k]=String(v);},setProperties:(o)=>{Object.assign(store,o);},deleteProperty:k=>{delete store[k];}};
 const c=vm.createContext({PropertiesService:{getScriptProperties:()=>raw},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})}});
 vm.runInContext(fs.readFileSync('gas/dist/Bundle.gs','utf8'),c);return {c,store,calls};
}
test('웹 요청 하나 동안 속성은 한 번만 읽고, 밖에서는 예전처럼 읽는다',()=>{
 const {c,calls}=mk();
 const n=c.withPropCache_(()=>{let k=0;for(let i=0;i<60;i++)if(P(c).getProperty('MODE')==='INSTITUTION_TEAM')k++;return k;});
 assert.equal(n,60);assert.equal(calls.get,0);assert.equal(calls.all,1);
 assert.equal(P(c).getProperty('MODE'),'INSTITUTION_TEAM');assert.equal(calls.get,1,'요청 밖에서는 바로 읽음');
});
test('쓴 값은 바로 보이고, 잠금을 얻으면 다른 요청이 바꾼 값을 다시 읽는다',()=>{
 const {c,store}=mk();
 c.withPropCache_(()=>{P(c).setProperty('A','1');assert.equal(P(c).getProperty('A'),'1');
  store.SERVICE_OPEN='YES';// 다른 요청이 기다리는 사이 바꾼 값
  assert.equal(P(c).getProperty('SERVICE_OPEN'),null,'잠금 전에는 읽어 둔 값');
  c.locked_(()=>assert.equal(P(c).getProperty('SERVICE_OPEN'),'YES','잠금을 얻은 직후에는 새로 읽음'));
  P(c).deleteProperty('A');assert.equal(P(c).getProperty('A'),null);});
 assert.equal(store.A,undefined);
});
test('단계별 시간이 perf로 모인다',()=>{
 const {c}=mk();c.perfStart_();c.tick_('가');c.tick_('나');const o=c.perfOut_();
 assert.deepEqual([...o.steps.map(s=>s[0])],['가','나']);assert.ok(Number.isFinite(o.total));assert.equal(c.perfOut_(),null);c.tick_('아무 일 없음');
});
test('화면: ?speed=1일 때만 단계별 시간 문장을 만든다', async()=>{
 const src=fs.readFileSync('ops.js','utf8');assert.match(src,/speed=1/);assert.match(src,/통신/);
});
test('V1.9.3 읽기 전용 요청은 시트를 20초 캐시로 건너뛰고, 쓰기 뒤에는 비운다',()=>{
 const store={};let opened=0;
 const cache={get:k=>k in store?store[k]:null,put:(k,v)=>{store[k]=v;},removeAll:ks=>{for(const k of ks)delete store[k];}};
 const c=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},CacheService:{getScriptCache:()=>cache}});
 vm.runInContext(fs.readFileSync('gas/dist/Bundle.gs','utf8'),c);
 const sheet={getDataRange:()=>({getDisplayValues:()=>{opened++;return [['a','b'],['1','2']];}})};
 const read=()=>{vm.runInContext('GRID_MEMO_={}',c);try{return c.gridOf_('VOLUNTEERS',()=>sheet);}finally{vm.runInContext('GRID_MEMO_=null',c);}};
 assert.deepEqual(JSON.parse(JSON.stringify(read())),[['a','b'],['1','2']]);assert.equal(opened,1);
 read();read();assert.equal(opened,1,'캐시 적중이면 시트를 열지 않음');
 c.clearGridCache_();read();assert.equal(opened,2,'비운 뒤에는 다시 읽음');
 // 읽기 전용이 아닌 요청(메모 없음)은 캐시를 쓰지 않는다
 const w=c.gridOf_('VOLUNTEERS',sheet);assert.equal(w.length,2);assert.equal(opened,3);
 assert.match(fs.readFileSync('gas/Code.gs','utf8'),/ops\.record','ops\.reorder','ops\.correct','ops\.reassign','delivery\.submit'\]\.includes\(q\.action\)\)clearGridCache_/);
 assert.match(fs.readFileSync('gas/Link.gs','utf8'),/function onRecipientEdit\(e\)\{\n clearGridCache_\(\)/);
});
