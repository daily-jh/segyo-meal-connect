// V3.7 마스터 도구(정정·월별 실적·배정 변경·연속 부재) 서버 순수 함수 검사. 합성 데이터만 사용.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const H={recipients:['대상자번호','대상자명','도로명주소','상세주소(동·호수)','연락처','배달 유의사항','이용 상태','수령 방식','담당 사회복지사','대체 연락처','지도용 동 번호','행정동','배달팀'],teams:['봉사자번호','봉사자명','배달조','활동 상태','접속코드 검증값','연락처','소속','구분','접속코드 발급 상태','표시 이름'],assignments:['배정번호','일정번호','대상자번호','봉사자번호','방문 순서','제공 수량','수정 버전','확정 상태','배달팀(원본)']};
const LOG=['요청번호','배정번호','봉사자번호','수정 버전','배달 결과','안부 확인','기록 시각','대상자번호','서비스 제공일','제공 수량','일정번호'];
const data=()=>({recipients:[[...H.recipients],['R-1','합성1','합성 주소 1','','','','이용 중','배달','','','','합성동A','A팀'],['R-2','합성2','합성 주소 2','','','','이용 중','배달','','','','합성동B','B팀'],['R-3','합성3','합성 주소 3','','','','이용 종료','배달','','','','합성동A','A팀']],
 teams:[[...H.teams],['TEAM-01','A팀','','활동 중','','','','봉사자','발급 완료',''],['TEAM-02','B팀','','활동 중','','','','봉사자','발급 완료',''],['TEAM-03','C팀','','활동 중단','','','','봉사자','발급 완료',''],['TEAM-00','배달 마스터','','활동 중','','','','마스터','발급 완료','']],
 assignments:[[...H.assignments],['D-1','','R-1','TEAM-01','1','2','1','확정','A팀'],['D-2','','R-3','TEAM-01','2','1','1','확정','A팀'],['D-3','','R-2','TEAM-02','1','3','1','확정','B팀'],['D-4','','R-2','TEAM-02','2','1','1','종료','B팀']]});
const props=(init={})=>{const m=new Map(Object.entries(init));return {getProperty:k=>m.has(k)?m.get(k):null,setProperty:(k,v)=>m.set(k,String(v)),deleteProperty:k=>m.delete(k)};};
const load=()=>{const c=vm.createContext({PropertiesService:{getScriptProperties:()=>props()},Utilities:{formatDate:()=>'2026-12-14',getUuid:()=>'u'},Logger:{log(){}}});vm.runInContext(fs.readFileSync('gas/dist/Bundle.gs','utf8'),c);return c;};
const plain=v=>JSON.parse(JSON.stringify(v));
const u=n=>String(n).repeat(8)+'-'+String(n).repeat(4)+'-4'+String(n).repeat(3)+'-8'+String(n).repeat(3)+'-'+String(n).repeat(12);
const logs=()=>[LOG,
 [u(1),'D-1','TEAM-01','1','부재·미전달','확인하지 못함','2026-11-30T12:40:00+09:00','R-1','2026-11-30','2',''],
 [u(2),'D-1','TEAM-01','1','전달완료(비대면)','확인하지 못함','2026-12-14T12:40:00+09:00','R-1','2026-12-14','2',''],
 [u(3),'D-3','TEAM-02','1','부재·미전달','확인하지 못함','2026-12-14T12:50:00+09:00','R-2','2026-12-14','3',''],
 [u(4),'D-3','TEAM-02','1','부재·미전달','담당자 확인 필요','2026-11-30T13:00:00+09:00','R-2','2026-11-30','3',''],
 [u(5),'D-2','TEAM-01','1','부재·미전달','확인하지 못함','2026-11-30T13:10:00+09:00','R-3','2026-11-30','1',''],
 [u(6),'D-2','TEAM-01','1','부재·미전달','확인하지 못함','2026-12-14T13:10:00+09:00','R-3','2026-12-14','1','']];
const cq=(o={})=>({report_id:u(3),request_id:u(9),result:'DELIVERED_DIRECT',wellness:'NORMAL',reason:'전화로 다시 확인해 보니 직접 전달함',...o});

test('V3.7 정정: 마스터만, 원래 기록 뒤에 정정 줄을 더하고 같은 요청은 한 번만 쓴다',()=>{
 const c=load(),g=logs();
 assert.throws(()=>c.opsPlanCorrect_(g,'TEAM-01',cq(),'t'),/FORBIDDEN/);
 const p=plain(c.opsPlanCorrect_(g,'TEAM-00',cq(),'2026-12-14T15:00:00+09:00'));
 assert.deepEqual(p.row,[u(9),'D-3','TEAM-00','정정','전달완료(대면)','특이사항 없음','2026-12-14T15:00:00+09:00','R-2','2026-12-14','3','']);
 assert.equal(p.before,'부재·미전달/확인하지 못함');
 g.push(p.row);
 assert.deepEqual(plain(c.opsPlanCorrect_(g,'TEAM-00',cq(),'t')),{duplicate:true},'같은 요청번호는 다시 쓰지 않는다');
 assert.throws(()=>c.opsPlanCorrect_(g,'TEAM-00',cq({result:'ABSENT',wellness:'UNCHECKED'}),'t'),/REQUEST_CONFLICT/);
 assert.throws(()=>c.opsPlanCorrect_(g,'TEAM-00',cq({request_id:u(8)}),'t'),/CONFLICT/,'이미 정정된 앞 기록은 다시 고치지 않는다');
});
test('V3.7 정정 입력 검사: 사유 2~100자, 바뀐 것이 없으면 거절, 내방 기록은 내방 결과만',()=>{
 const c=load(),g=logs();
 assert.throws(()=>c.opsPlanCorrect_(g,'TEAM-00',cq({reason:'a'}),'t'),/INVALID_REQUEST/);
 assert.throws(()=>c.opsPlanCorrect_(g,'TEAM-00',cq({reason:'가'.repeat(101)}),'t'),/INVALID_REQUEST/);
 assert.throws(()=>c.opsPlanCorrect_(g,'TEAM-00',cq({result:'ABSENT',wellness:'NORMAL'}),'t'),/INVALID_RESULT/);
 assert.throws(()=>c.opsPlanCorrect_(g,'TEAM-00',cq({result:'ABSENT',wellness:'UNCHECKED'}),'t'),/NO_CHANGE/);
 assert.throws(()=>c.opsPlanCorrect_(g,'TEAM-00',cq({result:'VISITED'}),'t'),/INVALID_RESULT/);
 assert.throws(()=>c.opsPlanCorrect_(g,'TEAM-00',cq({report_id:u(7)}),'t'),/FORBIDDEN/);
 const v=[...g,[u(7),'V-R-1','TEAM-90','1','부재·미전달','확인하지 못함','2026-12-14T16:00:00+09:00','R-1','2026-12-14','1','']];
 assert.equal(plain(c.opsPlanCorrect_(v,'TEAM-00',cq({report_id:u(7),result:'VISITED'}),'t')).row[4],'전달완료(내방)');
 assert.throws(()=>c.opsPlanCorrect_(v,'TEAM-00',cq({report_id:u(7)}),'t'),/INVALID_RESULT/);
 assert.equal(plain(c.opsPlanCorrect_(g,'TEAM-00',cq({reason:'  줄\n바꿈  '}),'t')).reason,'줄 바꿈');
});
test('V3.7 정정 뒤: 오늘 화면은 정정 결과, 후속 조치 목록은 앞 기록을 빼고 원래 팀으로 보인다',()=>{
 const c=load(),g=logs();
 const fix=[u(9),'D-3','TEAM-00','정정','전달완료(대면)','특이사항 없음','2026-12-14T15:00:00+09:00','R-2','2026-12-14','3',''];
 const before=plain(c.opsFollowList_(g,null,data(),'2026-12-14')).items.map(x=>x.id);
 assert.ok(before.includes(u(3)));
 g.push(fix);
 const after=plain(c.opsFollowList_(g,null,data(),'2026-12-14'));
 assert.ok(!after.items.some(x=>x.id===u(3)),'정정된 부재 기록은 후속 조치에서 빠진다');
 const t=plain(c.opsToday_(g,'2026-12-14'));assert.equal(t['D-3'].status,'DELIVERED_DIRECT');assert.equal(t['D-3'].corrected,true);assert.equal(t['D-3'].id,u(9));
 g.push([u(8),'D-3','TEAM-00','정정','부재·미전달','담당자 확인 필요','2026-12-14T15:30:00+09:00','R-2','2026-12-14','3','']);
 const again=plain(c.opsFollowList_(g,null,data(),'2026-12-14')).items.find(x=>x.id===u(8));
 assert.equal(again.team,'B팀','정정 줄도 처음 기록한 팀 이름으로 보인다');
 const out={rows:[{id:'D-3'},{id:'D-1'}]};c.opsMerge_(out,g,'2026-12-14',true);
 assert.deepEqual(plain(out.rows).map(r=>[r.reportId,r.corrected]),[[u(8),true],[u(2),false]]);
 const team={rows:[{id:'D-3'}]};c.opsMerge_(team,g,'2026-12-14',false);assert.equal(team.rows[0].reportId,undefined,'봉사자 화면에는 기록 번호를 보내지 않는다');
});
test('V3.7 월별 실적: 최종 기록만 세고, 팀·날짜별 숫자만 돌려준다(이름 없음)',()=>{
 const c=load(),g=logs();
 g.push([u(9),'D-3','TEAM-00','정정','전달완료(대면)','특이사항 없음','2026-12-14T15:00:00+09:00','R-2','2026-12-14','3','']);
 const m=plain(c.opsMonthly_(g,data(),'2026-12'));
 assert.equal(m.total.records,3);assert.equal(m.total.delivered,2);assert.equal(m.total.quantity,5);assert.equal(m.total.absent,1);assert.equal(m.total.corrected,1);assert.equal(m.total.people,2);
 assert.deepEqual(m.teams.map(t=>[t.team,t.records,t.delivered]),[['A팀',2,1],['B팀',1,1]],'정정 기록은 원래 팀 실적으로 센다');
 assert.deepEqual(m.dates.map(d=>d.date),['2026-12-14']);
 assert.ok(!JSON.stringify(m).includes('합성'),'이름·주소가 들어가지 않는다');
 assert.equal(plain(c.opsMonthly_(g,data(),'2026-11')).total.followUp,1);
 assert.throws(()=>c.opsMonthly_(g,data(),'2026-13'),/INVALID_REQUEST/);
});
test('V3.7 연속 부재: 최근 배달일 부재·문앞이 2번 이상 이어진 이용 중인 분만 알린다',()=>{
 const c=load(),g=logs();
 const s=plain(c.opsStreaks_(g,data(),2));
 assert.deepEqual(s.map(x=>[x.name,x.team,x.count,x.absent,x.lastDate]),[['합성1','A팀',2,1,'2026-12-14'],['합성2','B팀',2,2,'2026-12-14']],'이용 종료인 합성3은 빠진다');
 g.push([u(9),'D-3','TEAM-00','정정','전달완료(대면)','특이사항 없음','2026-12-14T15:00:00+09:00','R-2','2026-12-14','3','']);
 assert.deepEqual(plain(c.opsStreaks_(g,data(),2)).map(x=>x.name),['합성1'],'정정으로 전달이 되면 연속이 끊긴다');
});
test('V3.7 배정 변경: 활동 중인 팀으로만, 오늘 기록이 있으면 거절, 새 팀의 마지막 순서 뒤에 붙인다',()=>{
 const c=load(),d=data(),g=logs();
 assert.throws(()=>c.opsPlanReassign_(d,g,'TEAM-01',{assignment_id:'D-1',team:'TEAM-02'},'2026-12-21'),/FORBIDDEN/);
 const p=plain(c.opsPlanReassign_(d,g,'TEAM-00',{assignment_id:'D-1',team:'TEAM-02'},'2026-12-21'));
 assert.deepEqual(p,{assignmentRow:2,recipientRow:2,from:'TEAM-01',team:'TEAM-02',teamName:'B팀',sequence:2},'종료된 D-4 순서는 세지 않는다');
 assert.throws(()=>c.opsPlanReassign_(d,g,'TEAM-00',{assignment_id:'D-1',team:'TEAM-02'},'2026-12-14'),/CONFLICT/);
 assert.throws(()=>c.opsPlanReassign_(d,g,'TEAM-00',{assignment_id:'D-1',team:'TEAM-01'},'2026-12-21'),/NO_CHANGE/);
 assert.throws(()=>c.opsPlanReassign_(d,g,'TEAM-00',{assignment_id:'D-1',team:'TEAM-03'},'2026-12-21'),/FORBIDDEN/,'활동 중단 팀');
 for(const t of ['TEAM-00','TEAM-90'])assert.throws(()=>c.opsPlanReassign_(d,g,'TEAM-00',{assignment_id:'D-1',team:t},'2026-12-21'),/INVALID_REQUEST/);
 assert.throws(()=>c.opsPlanReassign_(d,g,'TEAM-00',{assignment_id:'D-4',team:'TEAM-01'},'2026-12-21'),/FORBIDDEN/,'종료된 배정');
 assert.throws(()=>c.opsPlanReassign_(d,g,'TEAM-00',{assignment_id:'D-9',team:'TEAM-01'},'2026-12-21'),/FORBIDDEN/);
});
test('V3.7 새 요청은 모두 마스터 전용으로 연결되고, 새 거절 코드는 화면까지 전달된다',()=>{
 const src=fs.readFileSync('gas/Code.gs','utf8');
 for(const a of ['ops.correct','ops.monthly','ops.reassign'])assert.ok(src.includes(`q.action==='${a}'`),a);
 assert.equal((src.match(/'NO_CHANGE','ASSIGN_FORMULA'/g)||[]).length,2);
 const m=fs.readFileSync('gas/Master.gs','utf8');
 for(const f of ['opsCorrect_','opsMonthlyReport_','opsReassign_'])assert.match(m,new RegExp(`function ${f}\\(id,q\\)\\{\\n if\\(id!==PILOT_MASTER_ID\\)throw Error\\('FORBIDDEN'\\)`),f);
 assert.match(m,/getFormulas\(\)/,'수식 칸은 덮어쓰지 않는다');
});
