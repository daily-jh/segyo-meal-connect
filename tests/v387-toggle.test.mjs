// V3.8.7: 배달 중 다른 저장이 잠금을 잡고 있어도 마스터의 운영·시간 설정은 바로 반영된다 (합성 데이터만).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
function mk(){
 const store={PRODUCTION_ENABLED:'YES',SERVICE_OPEN:'YES',SERVICE_ANYTIME:'YES'};
 const raw={getProperty:k=>k in store?store[k]:null,getProperties:()=>({...store}),setProperty:(k,v)=>{store[k]=String(v);},setProperties:o=>{Object.assign(store,o);},deleteProperty:k=>{delete store[k];}};
 const c=vm.createContext({PropertiesService:{getScriptProperties:()=>raw},LockService:{getScriptLock:()=>({tryLock:()=>false,releaseLock(){}})},Utilities:{formatDate:()=>'2026-12-14T13:00:00+09:00',getUuid:()=>'u'}});
 vm.runInContext(fs.readFileSync('gas/dist/Bundle.gs','utf8'),c);
 c.db_=()=>({});c.dbCheck_=()=>{};c.pilotMode_=()=>true;c.session_=()=>({id:'TEAM-00',key:'k'});c.sheet_=()=>{throw Error('no sheet');};
 return {c,store};
}
test('잠금을 못 얻는 바쁜 배달 시간에도 ‘배달 시간에만’·운영 버튼은 저장된다',()=>{
 const {c,store}=mk();
 const r=c.route_({action:'ops.setAnytime',token:'t',anytime:false});
 assert.equal(store.SERVICE_ANYTIME,'NO');assert.equal(r.anytime,false);
 c.route_({action:'ops.setOpen',token:'t',open:false});assert.equal(store.SERVICE_OPEN,'NO');
});
test('기록·순서 저장은 여전히 잠금 안에서만 처리한다',()=>{
 const {c}=mk();
 assert.throws(()=>c.route_({action:'ops.reorder',token:'t',order:[]}),/BUSY_RETRY/);
});
test('마스터 화면의 오류는 아래쪽 안내문만이 아니라 토스트로도 보인다',()=>{
 const s=fs.readFileSync('ops.js','utf8');
 assert.match(s,/function fail\(e\)\{[^\n]*say\(message\(code\)\);if\(data&&data\.master\)toast\(message\(code\)\);\}/);
});
test('V3.8.8 실제 Apps Script처럼 두 번째 값이 비어 있으면 거절하는 저장소에서도 운영·시간 설정이 저장된다',()=>{
 const store={PRODUCTION_ENABLED:'YES',SERVICE_OPEN:'YES',SERVICE_ANYTIME:'YES'};
 const raw={getProperty:k=>k in store?store[k]:null,getProperties:()=>({...store}),setProperty:(k,v)=>{store[k]=String(v);},
  setProperties:function(o,d){if(arguments.length>1&&typeof d!=='boolean')throw Error('Invalid argument: deleteAllOthers');if(d)for(const k of Object.keys(store))delete store[k];Object.assign(store,o);},deleteProperty:k=>{delete store[k];}};
 const c=vm.createContext({PropertiesService:{getScriptProperties:()=>raw},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},Utilities:{formatDate:()=>'2026-12-14T13:00:00+09:00',getUuid:()=>'u'}});
 vm.runInContext(fs.readFileSync('gas/dist/Bundle.gs','utf8'),c);
 c.db_=()=>({});c.dbCheck_=()=>{};c.pilotMode_=()=>true;c.session_=()=>({id:'TEAM-00',key:'k'});c.sheet_=()=>{throw Error('no sheet');};
 c.route_({action:'ops.setAnytime',token:'t',anytime:false});assert.equal(store.SERVICE_ANYTIME,'NO');
 c.route_({action:'ops.setOpen',token:'t',open:false});assert.equal(store.SERVICE_OPEN,'NO');assert.equal(store.PRODUCTION_ENABLED,'YES');
});
