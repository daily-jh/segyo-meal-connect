// V3.3 봉사자 표시 이름: 봉사자관리 J열 머리글이 '표시 이름'일 때만 '000 님'으로 보인다. 팀 이름(B열)은 그대로 기준. 합성 데이터만.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import {pilotRoute} from '../server/pilot-core.mjs';
const src=fs.readFileSync('gas/Code.gs','utf8')+'\n'+fs.readFileSync('gas/Pilot.gs','utf8');
const RH=['대상자번호','대상자명','도로명주소','상세주소(동·호수)','연락처','배달 유의사항','이용 상태','수령 방식','담당 사회복지사','대체 연락처','지도용 동 번호','행정동','배달팀'];
const TH=['봉사자번호','봉사자명','배달조','활동 상태','접속코드 검증값','연락처','소속','구분','접속코드 발급 상태','표시 이름'];
const AH=['배정번호','일정번호','대상자번호','봉사자번호','방문 순서','제공 수량','수정 버전','확정 상태','배달팀(원본)'];
const data=(j=TH[9])=>({recipients:[RH,['R-2026-001','합성1','합성 주소 1','','','','이용 중','배달','','','','합성동A','합성(A)'],['R-2026-002','합성2','합성 주소 2','','','','이용 중','배달','','','','합성동A','합성(B)']],
 teams:[[...TH.slice(0,9),j],['TEAM-00','합성 마스터','','활동 중','','','','마스터','발급 완료',''],['TEAM-01','합성(A)','','활동 중','','','','','발급 완료','가상봉사'],['TEAM-02','합성(B)','','활동 중','','','','','발급 완료','가상둘 님']],
 assignments:[AH,['A-1','S','R-2026-001','TEAM-01','1','1','1','확정','합성(A)'],['A-2','S','R-2026-002','TEAM-02','1','1','1','확정','합성(B)']]});
const plain=v=>JSON.parse(JSON.stringify(v));
const gas=()=>{const c=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},Utilities:{}});vm.runInContext(src,c);return c;};
test('V3.3 표시 이름 칸이 있으면 팀 화면과 마스터에 000 님, 팀 이름 기준은 그대로',()=>{
 const c=gas(),d=data();
 const a=plain(c.pilotRoute_(d,'TEAM-01'));assert.equal(a.team,'합성(A)');assert.equal(a.label,'가상봉사 님');
 assert.equal(plain(c.pilotRoute_(d,'TEAM-02')).label,'가상둘 님','이미 님이 있으면 겹치지 않는다');
 const m=plain(c.pilotRoute_(d,'TEAM-00'));assert.deepEqual(m.teams.map(t=>[t.team,t.label]),[['합성(A)','가상봉사 님'],['합성(B)','가상둘 님']]);
 assert.deepEqual(m,plain(pilotRoute(d,'TEAM-00')),'Node와 Apps Script가 같다');
});
test('V3.3 J열 머리글이 다르거나 비어 있으면 label 없이 예전 그대로',()=>{
 const c=gas();for(const j of ['','메모']){const a=plain(c.pilotRoute_(data(j),'TEAM-01'));assert.equal(a.label,undefined);assert.deepEqual(a,plain(pilotRoute(data(j),'TEAM-01')));}
});
test('V3.3 화면은 표시 이름을 쓰고, 필터 값과 팀 연결은 팀 이름 그대로',()=>{
 const m=fs.readFileSync('master.js','utf8'),o=fs.readFileSync('ops.js','utf8');
 assert.match(o,/teamName'\)\.textContent=data\.label\|\|data\.team/);
 assert.match(m,/name:clean\(info\.label\)\|\|name/);assert.match(m,/new Option\(t\.name,t\.team\)/);
});
