import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import {pilotRoute} from '../server/pilot-core.mjs';
// V3.9.0: 합성 데이터만 쓴다. 실제 대상자·현관 비밀번호는 시트에만 둔다.
const ops=fs.readFileSync('ops.js','utf8'),master=fs.readFileSync('master.js','utf8'),html=fs.readFileSync('index.html','utf8');
const fixture=note=>({recipients:[['대상자번호','대상자명','도로명주소','상세주소(동·호수)','연락처','배달 유의사항','이용 상태','수령 방식','담당 사회복지사','대체 연락처','지도용 동 번호','행정동','배달팀'],['R-2026-001','합성1','합성 주소','합성 상세','합성 연락',note,'이용 중','배달','','','','지역','A']],teams:[['봉사자번호','봉사자명','배달조','활동 상태','접속코드 검증값','연락처','소속','구분','접속코드 발급 상태'],['TEAM-01','A','A','활동 중','','','','','']],assignments:[['배정번호','일정번호','대상자번호','봉사자번호','방문 순서','제공 수량','수정 버전','확정 상태','배달팀(원본)'],['A1','','R-2026-001','TEAM-01','1','','1','미확정','A']]});
test('V3.9.0 배달 유의사항(F열)은 맡은 팀 경로에 실리고 300자에서 자른다',()=>{
 assert.equal(pilotRoute(fixture('  합성 출입 안내  '),'TEAM-01').rows[0].caution,'합성 출입 안내');
 assert.equal(pilotRoute(fixture('가'.repeat(400)),'TEAM-01').rows[0].caution.length,300);
 assert.equal(pilotRoute(fixture(''),'TEAM-01').rows[0].caution,'');
});
test('V3.9.0 유의사항은 글자로만 붙이고 기록 창·마스터 미리보기에도 보인다',()=>{
 assert.match(ops,/if\(r\.caution\)\{const c=el\('p','','ops-caution'\);c\.append\(el\('strong','출입·유의 '\),document\.createTextNode\(r\.caution\)\)/);
 assert.match(ops,/\$\('recordCaution'\)/);
 assert.match(html,/<p id="recordCaution" class="ops-caution" hidden><\/p>/);
 assert.match(master,/m-pv-caution/);
 for(const bad of ['innerHTML','insertAdjacentHTML','outerHTML'])assert.ok(!ops.includes(bad)&&!master.includes(bad));
});
const body=ops.slice(ops.indexOf('async function preparePhoto'),ops.indexOf('function syncWell'));
function photoCtx({bitmap=true,imgOk=true,sizes}){
 let n=0;const revoked=[],calls=[];
 const c=vm.createContext({
  createImageBitmap:async(f,o)=>{calls.push(o||null);if(!bitmap)throw Error('decode');return {width:o?1600:4000,height:o?1200:3000,close(){}};},
  URL:{createObjectURL:()=>'blob:x',revokeObjectURL:u=>revoked.push(u)},
  Image:class{set src(_){setTimeout(()=>imgOk?(this.width=4000,this.height=3000,this.onload()):this.onerror(),0);}},
  document:{createElement:()=>({getContext:()=>({drawImage(){}}),toDataURL:()=>'data:image/jpeg;base64,/9j/'+'A'.repeat(sizes[n++]??10)})},
  Math,Error
 });
 vm.runInContext(body+';globalThis.prep=preparePhoto;',c);return {c,tries:()=>n,revoked,calls};
}
test('V3.9.0 앨범의 큰 사진은 크기를 줄여 다시 만들어 올린다',async()=>{
 const t=photoCtx({sizes:[600000,450000]});const j=await t.c.prep({});assert.ok(j.startsWith('/9j/')&&j.length<=500000);assert.equal(t.tries(),2);
 const big=photoCtx({sizes:[700000,700000,700000]});await assert.rejects(big.c.prep({}),/PHOTO_FAILED/);assert.equal(big.tries(),3);
});
test('V3.9.0 브라우저가 못 여는 사진(HEIC 등)은 따로 알려 준다',async()=>{
 const t=photoCtx({bitmap:false,imgOk:false,sizes:[]});await assert.rejects(t.c.prep({}),/PHOTO_UNREADABLE/);assert.deepEqual(t.revoked,['blob:x']);
 const ok=photoCtx({bitmap:false,imgOk:true,sizes:[100]});assert.ok((await ok.c.prep({})).startsWith('/9j/'));
 assert.match(ops,/PHOTO_UNREADABLE:'이 사진은 이 휴대폰 브라우저에서 열 수 없는 형식이에요\. 갤럭시는 카메라 설정의/);
});
test('V3.9.0 갤럭시 고화소 사진은 처음부터 줄여서 푼다',async()=>{
 const t=photoCtx({sizes:[100]});await t.c.prep({});assert.equal(t.calls[0].resizeWidth,1600);assert.equal(t.calls.length,1);
});
