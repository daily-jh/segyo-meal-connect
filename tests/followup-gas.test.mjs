// V2.7 후속 조치: 부재·거부·재방문·안부 확인 필요 기록을 담당자가 끝까지 처리한다 (합성 데이터만 사용).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const H={recipients:['대상자번호','대상자명','도로명주소','상세주소(동·호수)','연락처','배달 유의사항','이용 상태','수령 방식','담당 사회복지사','대체 연락처','지도용 동 번호','행정동','배달팀'],teams:['봉사자번호','봉사자명','배달조','활동 상태','접속코드 검증값','연락처','소속','구분','접속코드 발급 상태'],assignments:['배정번호','일정번호','대상자번호','봉사자번호','방문 순서','제공 수량','수정 버전','확정 상태','배달팀(원본)']};
const LOG=['요청번호','배정번호','봉사자번호','수정 버전','배달 결과','안부 확인','기록 시각','대상자번호','서비스 제공일','제공 수량','일정번호'];
const data=()=>({recipients:[[...H.recipients],['R-2026-001','합성1','합성 주소 1','','','','이용 중','배달','','','','합성동A','A팀'],['R-2026-002','합성2','합성 주소 2','','','','이용 중','배달','','','','합성동B','B팀'],['R-2026-003','합성3','합성 주소 3','','','','이용 중','배달','','','','합성동A','A팀']],teams:[[...H.teams],['TEAM-01','A팀','','활동 중','','','','봉사자','발급 완료'],['TEAM-02','B팀','','활동 중','','','','봉사자','발급 완료'],['TEAM-00','배달 마스터','','활동 중','','','','마스터','발급 완료']],assignments:[[...H.assignments],['D-1','','R-2026-001','TEAM-01','1','2','1','확정','A팀'],['D-2','','R-2026-003','TEAM-01','2','','1','미확정','A팀'],['D-3','','R-2026-002','TEAM-02','1','3','1','확정','B팀']]});
const props=(init={})=>{const m=new Map(Object.entries(init));return {m,store:{getProperty:k=>m.has(k)?m.get(k):null,setProperty:(k,v)=>m.set(k,String(v)),setProperties:o=>Object.entries(o).forEach(([k,v])=>m.set(k,String(v))),deleteProperty:k=>m.delete(k)}};};
const load=(p)=>{const c=vm.createContext({PropertiesService:{getScriptProperties:()=>p.store},Utilities:{formatDate:()=>'2026-12-11',getUuid:()=>'u'},Logger:{log(){}}});vm.runInContext(fs.readFileSync('gas/dist/Bundle.gs','utf8'),c);return c;};
const plain=v=>JSON.parse(JSON.stringify(v));
const uuid='0f8fad5b-d9cb-469f-a165-70867728950e';
const q=(o={})=>({assignment_id:'D-1',request_id:uuid,result:'DELIVERED_DIRECT',wellness:'NORMAL',...o});


const MON=['보고번호','배정번호','안부 확인','후속 조치','처리 상태'];
const id1='11111111-1111-4111-8111-111111111111',id2='22222222-2222-4222-8222-222222222222',id3='33333333-3333-4333-8333-333333333333',id4='44444444-4444-4444-8444-444444444444',id5='55555555-5555-4555-8555-555555555555';
const logs=()=>[LOG,
 [id1,'D-1','TEAM-01','1','부재·미전달','확인하지 못함','2026-12-14T12:40:00+09:00','R-2026-001','2026-12-14','2',''],
 [id2,'D-3','TEAM-02','1','전달완료(대면)','특이사항 없음','2026-12-14T12:50:00+09:00','R-2026-002','2026-12-14','3',''],
 [id3,'D-3','TEAM-02','1','전달완료(대면)','긴급상황','2026-11-23T13:00:00+09:00','R-2026-002','2026-11-23','3',''],
 [id4,'D-1','TEAM-01','1','재방문 예정','담당자 확인 필요','2026-10-12T13:00:00+09:00','R-2026-001','2026-10-12','2',''],
 [id5,'V-R-2026-003','TEAM-90','1','부재·미전달','확인하지 못함','2026-12-14T15:00:00+09:00','R-2026-003','2026-12-14','1','']];

test('V2.7 후속 조치 목록: 부재·거부·재방문·확인 필요·긴급만 모으고, 긴급·미처리를 먼저 보여 준다',()=>{
 const c=load(props()),d=data();
 const out=plain(c.opsFollowList_(logs(),[MON],d,'2026-12-14'));
 assert.deepEqual(out.items.map(x=>x.id),[id3,id1,id5,id4],'긴급 먼저, 그다음 최근 날짜 순');
 assert.equal(out.open,4);
 const a=out.items.find(x=>x.id===id1);
 assert.deepEqual([a.date,a.team,a.name,a.result,a.wellness,a.status,a.note],['2026-12-14','A팀','합성1','ABSENT','UNCHECKED','미처리','']);
 assert.equal(out.items.find(x=>x.id===id3).urgent,true);
 assert.equal(out.items.find(x=>x.id===id5).team,'내방 수령','TEAM-90 이름이 시트에 없어도 내방 수령으로 보인다');
 assert.ok(!out.items.some(x=>x.id===id2),'정상 전달은 목록에 없다');
});
test('V2.7 처리 완료는 목록 아래로 가고, 14일이 지난 완료 건은 빠지며, 미처리 수만 센다',()=>{
 const c=load(props()),d=data();
 const mon=[MON,[id3,'D-3','긴급상황','11/23 통화, 병원 동행 연계','처리 완료'],[id4,'D-1','담당자 확인 필요','','처리 완료'],[id5,'V-R-2026-003','확인하지 못함','전화로 확인','처리 완료'],[id1,'D-1','확인하지 못함','다음 배달 때 재방문','확인 중']];
 const out=plain(c.opsFollowList_(logs(),mon,d,'2026-12-14'));
 assert.deepEqual(out.items.map(x=>[x.id,x.status]),[[id1,'확인 중'],[id5,'처리 완료']],'11월 23일·10월 12일 완료 건은 14일이 지나 빠진다');
 assert.equal(out.open,1);assert.equal(out.items[0].note,'다음 배달 때 재방문');
});
test('V2.7 후속 조치 기록 계획: 마스터 입력만 검사해 안부확인 줄을 새로 쓰거나 고친다',()=>{
 const c=load(props());
 const f=(o={})=>({report_id:id1,status:'확인 중',note:'보호자 통화 예정',...o});
 assert.deepEqual(plain(c.opsFollowPlan_(logs(),[MON],f())),{index:-1,values:[id1,'D-1','확인하지 못함','보호자 통화 예정','확인 중']});
 const mon=[MON,[id1,'D-1','확인하지 못함','보호자 통화 예정','확인 중']];
 assert.deepEqual(plain(c.opsFollowPlan_(logs(),mon,f({status:'처리 완료',note:'=HYPERLINK("x")'}))),{index:1,values:[id1,'D-1','확인하지 못함',"'=HYPERLINK(\"x\")",'처리 완료']});
 assert.throws(()=>c.opsFollowPlan_(logs(),[MON],f({report_id:id2})),/FORBIDDEN/,'정상 전달 기록은 후속 조치 대상이 아니다');
 assert.throws(()=>c.opsFollowPlan_(logs(),[MON],f({report_id:'66666666-6666-4666-8666-666666666666'})),/FORBIDDEN/);
 assert.throws(()=>c.opsFollowPlan_(logs(),[MON],f({status:'삭제'})),/INVALID_REQUEST/);
 assert.throws(()=>c.opsFollowPlan_(logs(),[MON],f({note:'가'.repeat(201)})),/INVALID_REQUEST/);
 assert.throws(()=>c.opsFollowPlan_(logs(),[MON],f({report_id:'x'})),/INVALID_REQUEST/);
});
test('V2.7 후속 조치 저장은 마스터만, 운영 기능이 켜졌을 때만 된다',()=>{
 const p=props({PILOT_ENABLED:'YES'});const c=load(p);
 assert.throws(()=>c.opsFollowup_('TEAM-01',{report_id:id1,status:'확인 중',note:''}),/FORBIDDEN/);
 assert.throws(()=>c.opsFollowup_('TEAM-00',{report_id:id1,status:'확인 중',note:''}),/NOT_ENABLED/);
 p.m.set('PRODUCTION_ENABLED','YES');
 const rows=[[...MON]];const sheet={getRange:(r,col,n,w)=>({getDisplayValues:()=>[rows[r-1]||['','','','','']],setValues:v=>{rows[r-1]=v[0];}}),getDataRange:()=>({getDisplayValues:()=>rows.map(r=>r.slice())}),appendRow:v=>rows.push(v),getLastRow:()=>rows.length};
 c.db_=()=>({getSheetByName:n=>n==='안부확인'?sheet:null});c.opsLogGrid_=()=>logs();
 assert.deepEqual(plain(c.opsFollowup_('TEAM-00',{report_id:id1,status:'확인 중',note:'통화 예정'})),{saved:true,status:'확인 중'});
 assert.deepEqual(plain(rows[1]),[id1,'D-1','확인하지 못함','통화 예정','확인 중']);
 c.opsFollowup_('TEAM-00',{report_id:id1,status:'처리 완료',note:'통화함'});
 assert.equal(rows.length,2,'같은 기록은 줄을 새로 만들지 않고 고친다');assert.equal(rows[1][4],'처리 완료');
});
test('V2.7 안부확인 탭이 없으면 머리글과 함께 만들고, 머리글이 다르면 쓰지 않는다',()=>{
 const c=load(props());let made=null;
 const fresh={getRange:()=>({getDisplayValues:()=>[['','','','','']],setValues:v=>{made=v[0];}}),getLastRow:()=>0};
 c.opsMonSheet_({getSheetByName:()=>null,insertSheet:n=>{assert.equal(n,'안부확인');return fresh;}});assert.deepEqual(plain(made),MON);
 const wrong={getRange:()=>({getDisplayValues:()=>[['다른','머리글','','','']]}),getLastRow:()=>3};
 assert.throws(()=>c.opsMonSheet_({getSheetByName:()=>wrong}),/NOT_CONFIGURED/);
});
test('V2.7 마스터 명단에 후속 조치가 붙고, 봉사팀 명단에는 붙지 않는다',()=>{
 const p=props({PILOT_ENABLED:'YES',PRODUCTION_ENABLED:'YES',SERVICE_OPEN:'YES'});const c=load(p);const d=data();
 c.db_=()=>({getSheetByName:n=>n==='안부확인'?{getDataRange:()=>({getDisplayValues:()=>[MON]})}:null});c.pilotData_=()=>d;c.opsLogGrid_=()=>logs();
 c.opsWindow_=()=>({deliveryDay:true,inWindow:true,next:'2026-12-14',hours:'12:00~17:00'});
 const m=plain(c.pilotList_('TEAM-00'));assert.equal(m.followups.open,4);
 const t=plain(c.pilotList_('TEAM-01'));assert.equal(t.followups,undefined);
 c.opsLogGrid_=()=>{throw Error('boom');};assert.throws(()=>c.pilotList_('TEAM-00'));
 c.opsLogGrid_=()=>logs();c.db_=()=>({getSheetByName:()=>{throw Error('sheet gone');}});
 assert.deepEqual(plain(c.pilotList_('TEAM-00')).followups,{error:true,open:0,items:[]},'후속 조치를 못 읽어도 마스터 명단은 열린다');
});
test('V2.7 ops.followup은 보내기 경로와 오류 목록에 있다',()=>{
 const src=fs.readFileSync('gas/dist/Bundle.gs','utf8');
 assert.match(src,/q\.action==='ops\.followup'/);
});
