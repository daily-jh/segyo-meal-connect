// V3.8 기록 전체 초기화 검사. 가짜 스프레드시트와 합성 데이터만 사용.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const LOG=['요청번호','배정번호','봉사자번호','수정 버전','배달 결과','안부 확인','기록 시각','대상자번호','서비스 제공일','제공 수량','일정번호'];
const MON=['보고번호','배정번호','안부 확인','후속 조치','처리 상태'];
const AUD=['기록번호','사용자','수행 업무','접근 대상','처리 결과','기록 시각'];
function fakeSheet(ss,name,rows){
 const sh={name,rows:rows.map(r=>r.slice()),
  getName:()=>sh.name,setName(n){if(ss.sheets.some(x=>x!==sh&&x.name===n))throw Error('dup');sh.name=n;return sh;},
  getLastRow:()=>{let n=0;sh.rows.forEach((r,i)=>{if(r.some(v=>String(v)!==''))n=i+1;});return n;},
  getLastColumn:()=>Math.max(0,...sh.rows.map(r=>r.length)),
  getRange:(r,c,nr,nc)=>({
   getDisplayValues:()=>Array.from({length:nr},(_,i)=>Array.from({length:nc},(_,j)=>String((sh.rows[r-1+i]||[])[c-1+j]??''))),
   clearContent(){for(let i=0;i<nr;i++){const row=sh.rows[r-1+i];if(row)for(let j=0;j<nc;j++)row[c-1+j]='';}ss.cleared.push([sh.name,r,nr,nc]);},
  }),
  appendRow(v){sh.rows.splice(sh.getLastRow(),0,v.slice());},
  copyTo(target){if(ss.failCopy)return fakeSheet(target,'사본',[sh.rows[0]]);return fakeSheet(target,'사본 '+sh.name,sh.rows);},
 };ss.sheets.push(sh);return sh;
}
function setup(o={}){
 const ss={sheets:[],cleared:[],failCopy:!!o.failCopy,getSheetByName:n=>ss.sheets.find(s=>s.name===n)||null};
 const log=[LOG];for(let i=1;i<=o.logs;i++)log.push(['q'+i,'A-'+i,'TEAM-01','1','전달완료(대면)','특이사항 없음','2026-12-11T10:00:00+09:00','R-'+i,'2026-12-11','1','S-1',i===2?'https://drive.example/photo':'']);
 fakeSheet(ss,'배달기록',log);
 if(o.mon!==false){const m=[MON];for(let i=1;i<=(o.mon||0);i++)m.push(['q'+i,'A-'+i,'담당자 확인 필요','전화','처리 완료']);fakeSheet(ss,'안부확인',m);}
 fakeSheet(ss,'접근기록',[AUD,['x','편집기','이전 기록','','','']]);
 fakeSheet(ss,'대상자관리',[['대상자번호'],['R-1']]);
 const store={_m:{SPREADSHEET_ID:'s',...(o.props||{})},getProperty(k){return this._m[k]??null;},getProperties(){return {...this._m};},setProperty(k,v){this._m[k]=String(v);},deleteProperty(k){delete this._m[k];}};
 const c=vm.createContext({PropertiesService:{getScriptProperties:()=>store},Utilities:{formatDate:(d,z,f)=>f==='yyMMdd HHmmss'?'261214 083000':'2026-12-14T08:30:00+09:00',getUuid:()=>'u'},Logger:{log(){}},SpreadsheetApp:{flush(){}},CacheService:{getScriptCache:()=>({removeAll(){}})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})}});
 vm.runInContext(fs.readFileSync('gas/dist/Bundle.gs','utf8'),c);
 c.adminIdentity_=()=>'admin';c.db_=()=>ss;
 return {c,ss};
}
const tab=(ss,n)=>ss.sheets.find(s=>s.name===n);
test('V3.8 미리 보기는 건수만 알려 주고 아무것도 바꾸지 않는다',()=>{
 const {c,ss}=setup({logs:3,mon:1});const m=c.previewResetRecords();
 assert.match(m,/비울 기록 4건\(배달기록 3건, 안부확인 1건\)/);assert.match(m,/closeService/);
 assert.equal(ss.cleared.length,0);assert.equal(ss.sheets.length,4);
});
test('V3.8 초기화: 보관 탭에 통째로 복사한 뒤 원래 탭은 머리줄만 남기고, 다른 탭은 그대로',()=>{
 const {c,ss}=setup({logs:3,mon:2});const m=c.resetAllRecords();
 assert.match(m,/기록 5건을 비웠습니다/);assert.match(m,/'배달기록 보관 261214 083000'/);assert.match(m,/'안부확인 보관 261214 083000'/);
 const box=tab(ss,'배달기록 보관 261214 083000');assert.equal(box.getLastRow(),4);assert.equal(box.rows[2][11],'https://drive.example/photo','사진 링크 열까지 보관');
 assert.equal(tab(ss,'배달기록').getLastRow(),1);assert.deepEqual(tab(ss,'배달기록').rows[0],LOG);
 assert.equal(tab(ss,'안부확인').getLastRow(),1);assert.equal(tab(ss,'안부확인 보관 261214 083000').getLastRow(),3);
 assert.deepEqual(ss.cleared.find(x=>x[0]==='배달기록'),['배달기록',2,3,12]);
 assert.equal(tab(ss,'대상자관리').rows.length,2);
 const aud=tab(ss,'접근기록');assert.equal(aud.getLastRow(),3,'이전 접근기록은 남기고 초기화 한 줄 추가');assert.equal(aud.rows[2][2],'기록 전체 초기화');
 // 초기화 뒤 새 기록은 2번째 줄부터 다시 쌓인다.
 tab(ss,'배달기록').appendRow(['n1']);assert.equal(tab(ss,'배달기록').rows[1][0],'n1');
});
test('V3.8 초기화 막기: 봉사팀 화면이 열려 있으면, 복사가 덜 되면, 머리줄이 다르면',()=>{
 let {c,ss}=setup({logs:2,props:{SERVICE_OPEN:'YES'}});
 assert.throws(()=>c.resetAllRecords(),/closeService/);assert.equal(ss.cleared.length,0);
 ({c,ss}=setup({logs:2,failCopy:true}));assert.throws(()=>c.resetAllRecords(),/RESET_COPY_FAILED/);assert.equal(ss.cleared.length,0);assert.equal(tab(ss,'배달기록').getLastRow(),3);
 ({c,ss}=setup({logs:2}));tab(ss,'배달기록').rows[0][4]='결과';assert.throws(()=>c.resetAllRecords(),/NOT_CONFIGURED/);assert.equal(ss.cleared.length,0);
});
test('V3.8 비울 게 없으면 아무것도 만들지 않고, 안부확인 탭이 없어도 된다',()=>{
 const {c,ss}=setup({logs:0,mon:false});const m=c.resetAllRecords();
 assert.match(m,/비울 기록이 없습니다\(배달기록 0건, 안부확인 0건\)/);assert.equal(ss.sheets.length,3);assert.equal(tab(ss,'접근기록').getLastRow(),2);
});
test('V3.8 검수: 기록 고치기·팀 옮기기 뒤에는 20초 임시 저장을 바로 비운다',()=>{
 const code=fs.readFileSync('gas/Code.gs','utf8');const m=/finally\{if\((\[[^\]]*\])\.includes\(q\.action\)\)clearGridCache_\(\);\}/.exec(code);
 assert.ok(m);const list=JSON.parse(m[1].replace(/'/g,'"'));
 for(const a of ['ops.record','ops.recordPhoto','ops.reorder','ops.correct','ops.reassign','delivery.submit'])assert.ok(list.includes(a),a);
 assert.match(fs.readFileSync('gas/Setup.gs','utf8'),/function resetAllRecords\(\)\{clearGridCache_\(\);/);
});

test('V3.8.5 마스터 명단: 한 팀 이름이 어긋나도 전체를 막지 않고 그 팀만 problem으로 알린다', () => {
  const H = { recipients: ['대상자번호','대상자명','도로명주소','상세주소(동·호수)','연락처','배달 유의사항','이용 상태','수령 방식','담당 사회복지사','대체 연락처','지도용 동 번호','행정동','배달팀'], teams: ['봉사자번호','봉사자명','배달조','활동 상태','접속코드 검증값','연락처','소속','구분','접속코드 발급 상태'], assignments: ['배정번호','일정번호','대상자번호','봉사자번호','방문 순서','제공 수량','수정 버전','확정 상태','배달팀(원본)'] };
  const c = vm.createContext({ PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) }, Utilities: { formatDate: () => '2026-12-14', getUuid: () => 'u' }, Logger: { log() {} } });
  vm.runInContext(fs.readFileSync('gas/dist/Bundle.gs', 'utf8'), c);
  const data = { recipients: [H.recipients, ['R-2026-001','합성1','합성 주소 1','','','','이용 중','배달','','','','합성동','A팀'], ['R-2026-002','합성2','합성 주소 2','','','','이용 중','배달','','','','합성동','B팀']],
    teams: [H.teams, ['TEAM-00','배달 마스터','','활동 중','','','','마스터','발급 완료'], ['TEAM-01','A팀','','활동 중','','','','봉사자','발급 완료'], ['TEAM-02','B팀 님','','활동 중','','','','봉사자','발급 완료']],
    assignments: [H.assignments, ['D-1','','R-2026-001','TEAM-01','1','1','1','확정','A팀'], ['D-2','','R-2026-002','TEAM-02','1','1','1','확정','B팀']] };
  const out = JSON.parse(JSON.stringify(c.pilotRoute_(data, 'TEAM-00')));
  assert.equal(out.master, true);
  assert.deepEqual(out.rows.map(r => r.id), ['D-1']);
  assert.deepEqual(out.teams.map(t => [t.id, t.team, t.count, t.problem || '']), [['TEAM-01','A팀',1,''], ['TEAM-02','B팀 님',0,'SCHEMA']]);
  assert.throws(() => c.pilotRoute_(data, 'TEAM-02'), /SCHEMA_ERROR/, '그 팀 봉사자 화면은 여전히 막는다');
});

test('V3.8.6 마스터 순서 바꾸기: 마스터만 팀번호를 지정하고, 마스터·내방·잘못된 번호는 거절한다', () => {
 const src=fs.readFileSync('gas/dist/Bundle.gs','utf8');const c=vm.createContext({Logger:{log(){}}});vm.runInContext(src,c);
 assert.equal(c.opsReorderTarget_('TEAM-01','TEAM-02'),'TEAM-01','봉사팀은 자기 팀만');
 assert.equal(c.opsReorderTarget_('TEAM-00','TEAM-03'),'TEAM-03');
 for(const bad of [undefined,'','TEAM-00','TEAM-90','TEAM-1','x'])assert.throws(()=>c.opsReorderTarget_('TEAM-00',bad),/INVALID_REQUEST/,String(bad));
 assert.match(fs.readFileSync('gas/Code.gs','utf8'),/opsReorder_\(session\.id,q\.order,q\.team\)/);
 assert.match(src,/if\(s\.enabled&&id!==PILOT_MASTER_ID\)opsGate_\(s\)/,'마스터는 운영 시간과 관계없이');
});
