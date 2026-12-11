import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const bundle=fs.readFileSync('gas/dist/Bundle.gs','utf8');
const H={rec:['대상자번호','대상자명','도로명주소','상세주소(동·호수)','연락처','배달 유의사항','이용 상태','수령 방식','담당 사회복지사','대체 연락처','지도용 동 번호','행정동','배달팀','검수사항'],as:['배정번호','일정번호','대상자번호','봉사자번호','방문 순서','제공 수량','수정 버전','확정 상태','배달팀(원본)'],log:['기록번호','사용자','수행 업무','접근 대상','처리 결과','기록 시각']};
function ctx(){
 const sheets={대상자관리:[[...H.rec],['R-2026-001','합성1','주소','','','','이용 중','내방','','','','동A','A팀','']],배달배정:[[...H.as],['A-1','S','R-2026-001','TEAM-01','1','','1','미확정','A팀'],['A-2','S','R-2026-002','TEAM-01','2','','1','확정','A팀']],접근기록:[[...H.log]]};
 const rng=(name,row,col,nr,nc,ss)=>({getDisplayValues:()=>Array.from({length:nr},(_,i)=>Array.from({length:nc},(_,j)=>String((sheets[name][row-1+i]||[])[col-1+j]??''))),getDisplayValue:()=>String((sheets[name][row-1]||[])[col-1]??''),setValue:v=>{(sheets[name][row-1]=sheets[name][row-1]||[])[col-1]=v;},getRow:()=>row,getColumn:()=>col,getNumRows:()=>nr,getNumColumns:()=>nc,getSheet:()=>mk(name,ss)});
 const ss={getSheetByName:n=>sheets[n]?mk(n,ss):null};
 const mk=(name,s)=>({getName:()=>name,getParent:()=>s,getRange:(r,c,nr=1,nc=1)=>rng(name,r,c,nr,nc,s),getDataRange:()=>({getDisplayValues:()=>sheets[name].map(r=>r.map(String))}),appendRow:r=>sheets[name].push(r)});
 const c=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},Utilities:{getUuid:()=>'u',formatDate:()=> '2026-12-11T10:00:00+09:00'},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},Logger:{log(){}}});
 vm.runInContext(bundle,c);return {c,sheets,ss,edit:(row,value,col=8)=>{sheets.대상자관리[row-1][col-1]=value;return {range:rng('대상자관리',row,col,1,1,ss),user:{getEmail:()=>'staff@osgwc.or.kr'}};}};
}
test('내방 선택: 팀 칸은 내방, 진행 중 배정은 제외 처리, 확정은 자동으로 만들지 않음',()=>{const f=ctx();f.c.onRecipientEdit(f.edit(2,'내방'));assert.equal(f.sheets.대상자관리[1][12],'내방');assert.equal(f.sheets.배달배정[1][7],'제외(내방)');assert.equal(f.sheets.배달배정[2][7],'확정');assert.equal(f.sheets.접근기록.length,2);assert.ok(!JSON.stringify(f.sheets.접근기록).includes('합성1'));});
test('내방 → 배달: 제외됐던 배정을 미확정으로 되살리고 원래 팀으로 복원',()=>{const f=ctx();f.c.onRecipientEdit(f.edit(2,'내방'));f.c.onRecipientEdit(f.edit(2,'배달'));assert.equal(f.sheets.대상자관리[1][12],'A팀');assert.equal(f.sheets.배달배정[1][7],'미확정');});
test('배달 선택 시 배정 이력이 없으면 배정 필요 메모만 남김',()=>{const f=ctx();f.sheets.배달배정.splice(1,1);f.sheets.대상자관리[1][12]='내방';f.c.onRecipientEdit(f.edit(2,'배달'));assert.equal(f.sheets.대상자관리[1][12],'');assert.equal(f.sheets.대상자관리[1][13],'배달팀 배정 필요');f.c.onRecipientEdit(f.edit(2,'배달'));assert.equal(f.sheets.대상자관리[1][13],'배달팀 배정 필요');});
test('이미 팀이 있는 배달 대상자나 확인 필요·다른 칸 편집은 건드리지 않음',()=>{const f=ctx();f.sheets.대상자관리[1][12]='B팀';f.c.onRecipientEdit(f.edit(2,'배달'));assert.equal(f.sheets.대상자관리[1][12],'B팀');f.c.onRecipientEdit(f.edit(2,'확인 필요'));f.c.onRecipientEdit(f.edit(2,'x',2));assert.equal(f.sheets.대상자관리[1][12],'B팀');assert.equal(f.sheets.배달배정[1][7],'미확정');assert.equal(f.sheets.접근기록.length,1);});
test('머리글이 다르면 아무 것도 쓰지 않음',()=>{const f=ctx();f.sheets.대상자관리[0][12]='팀';const before=JSON.stringify(f.sheets.배달배정);f.c.onRecipientEdit(f.edit(2,'내방'));assert.equal(JSON.stringify(f.sheets.배달배정),before);});
test('편집 연동 설치 함수는 기관 계정만 실행 가능',()=>{const f=ctx();assert.throws(()=>f.c.installSheetLinks(),/FORBIDDEN|Error/);});
function teamCtx(){const f=ctx();f.sheets.대상자관리[1][7]='배달';
 f.sheets.봉사자관리=[['봉사자번호','봉사자명','배달조','활동 상태'],['TEAM-00','배달 마스터','','활동 중'],['TEAM-01','A팀','','활동 중'],['TEAM-02','B팀','','활동 중'],['TEAM-90','내방','','활동 중']];
 f.sheets.배달배정=[[...H.as],['A-1','S','R-2026-001','TEAM-01','2','','1','확정','A팀'],['A-2','S','R-2026-002','TEAM-01','1','','1','확정','A팀'],['A-3','S','R-2026-003','TEAM-01','3','','1','확정','A팀'],['B-1','S','R-2026-004','TEAM-02','1','','1','확정','B팀']];
 f.assignEdit=(row,value,old)=>{f.sheets.배달배정[row-1][8]=value;const ss={getSheetByName:n=>f.ss.getSheetByName(n),toast(){}};const r=f.ss.getSheetByName('배달배정').getRange(row,9);return {range:r,oldValue:old,user:{getEmail:()=>'staff@osgwc.or.kr'}};};
 return f;}
test('V1.8 배달팀(원본)을 바꾸면 봉사자번호·순서·대상자 배달팀이 함께 바뀌고 원래 팀 순서는 빈틈없이 정리',()=>{
 const f=teamCtx();f.c.onRecipientEdit(f.assignEdit(2,'B팀','A팀'));
 assert.deepEqual(f.sheets.배달배정[1].slice(2,9),['R-2026-001','TEAM-02',2,'','1','확정','B팀']);
 assert.equal(Number(f.sheets.배달배정[2][4]),1);assert.equal(f.sheets.배달배정[3][4],2,'A팀 남은 집 1,2로 정리');
 assert.equal(f.sheets.대상자관리[1][12],'B팀');assert.ok(f.sheets.접근기록.some(r=>r[2]==='배달팀 변경'));
});
test('V1.8 없는 팀·마스터·내방 이름은 되돌리고 아무것도 바꾸지 않음',()=>{
 for(const bad of ['C팀','배달 마스터','내방']){const f=teamCtx();const before=JSON.stringify(f.sheets.배달배정.map(r=>r.slice(0,8)));f.c.onRecipientEdit(f.assignEdit(2,bad,'A팀'));
  assert.equal(f.sheets.배달배정[1][8],'A팀',bad);assert.equal(JSON.stringify(f.sheets.배달배정.map(r=>r.slice(0,8))),before,bad);}
});
test('V1.8 팀별 확인 탭 수식은 팀 번호·진행 중 배정·이용 중만 고른다',()=>{
 const f=teamCtx();const fx=f.c.linkTeamFormula_('TEAM-01');
 assert.match(fx,/^=ARRAYFORMULA\(/);assert.match(fx,/배달배정!D2:D="TEAM-01"/);assert.match(fx,/="이용 중"/);assert.match(fx,/SORT\(/);
});
test('V1.9 여러 칸을 한꺼번에 바꾸면 다 맞추고, 이미 맞는 줄·없는 팀은 건드리지 않음',()=>{
 const f=teamCtx();
 for(const id of ['R-2026-002','R-2026-003','R-2026-004'])f.sheets.대상자관리.push([id,'합성','주소','','','','이용 중','배달','','','','동A',id==='R-2026-004'?'B팀':'A팀','']);
 f.sheets.대상자관리[1][12]='A팀';
 f.sheets.배달배정[1][8]='B팀';f.sheets.배달배정[2][8]='B팀';f.sheets.배달배정[3][8]='C팀';// 1·2번 집은 B팀으로, 3번은 없는 팀
 const r=f.c.linkTeamSync_(f.ss,'I');
 assert.equal(r.moved,2);assert.equal(r.skipped.length,1);assert.equal(r.same,1);
 assert.deepEqual(f.sheets.배달배정.slice(1,3).map(x=>x[3]),['TEAM-02','TEAM-02']);
 assert.deepEqual(f.sheets.배달배정.slice(1,3).map(x=>Number(x[4])).sort(),[2,3],'B팀 맨 끝 순서로 이어 붙음');
 assert.equal(f.sheets.배달배정[3][3],'TEAM-01','없는 팀은 그대로');
 assert.deepEqual(f.sheets.대상자관리.slice(1,3).map(x=>x[12]),['B팀','B팀']);
 assert.match(r.text,/배달팀 변경 반영 2건.*1건/);
 const again=f.c.linkTeamSync_(f.ss,'I');assert.equal(again.moved,0);
});
