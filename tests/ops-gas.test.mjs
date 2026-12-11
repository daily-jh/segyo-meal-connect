// V1.0 운영: 배달 결과·안부 기록과 운영/미운영 스위치 (합성 데이터만 사용).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const H={recipients:['대상자번호','대상자명','도로명주소','상세주소(동·호수)','연락처','배달 유의사항','이용 상태','수령 방식','담당 사회복지사','대체 연락처','지도용 동 번호','행정동','배달팀'],teams:['봉사자번호','봉사자명','배달조','활동 상태','접속코드 검증값','연락처','소속','구분','접속코드 발급 상태'],assignments:['배정번호','일정번호','대상자번호','봉사자번호','방문 순서','제공 수량','수정 버전','확정 상태','배달팀(원본)']};
const LOG=['요청번호','배정번호','봉사자번호','수정 버전','배달 결과','안부 확인','기록 시각','대상자번호','서비스 제공일','제공 수량','일정번호'];
const data=()=>({recipients:[[...H.recipients],['R-2026-001','합성1','합성 주소 1','','','','이용 중','배달','','','','합성동A','A팀'],['R-2026-002','합성2','합성 주소 2','','','','이용 중','배달','','','','합성동B','B팀'],['R-2026-003','합성3','합성 주소 3','','','','이용 중','배달','','','','합성동A','A팀']],teams:[[...H.teams],['TEAM-01','A팀','','활동 중','','','','봉사자','발급 완료'],['TEAM-02','B팀','','활동 중','','','','봉사자','발급 완료'],['TEAM-00','배달 마스터','','활동 중','','','','마스터','발급 완료']],assignments:[[...H.assignments],['D-1','','R-2026-001','TEAM-01','1','2','1','확정','A팀'],['D-2','','R-2026-003','TEAM-01','2','','1','미확정','A팀'],['D-3','','R-2026-002','TEAM-02','1','3','1','확정','B팀']]});
const props=(init={})=>{const m=new Map(Object.entries(init));return {m,store:{getProperty:k=>m.has(k)?m.get(k):null,setProperty:(k,v)=>m.set(k,String(v)),setProperties:o=>Object.entries(o).forEach(([k,v])=>m.set(k,String(v))),deleteProperty:k=>m.delete(k)}};};
const load=(p)=>{const c=vm.createContext({PropertiesService:{getScriptProperties:()=>p.store},Utilities:{formatDate:()=>'2026-12-11',getUuid:()=>'u'},Logger:{log(){}}});vm.runInContext(fs.readFileSync('gas/dist/Bundle.gs','utf8'),c);return c;};
const plain=v=>JSON.parse(JSON.stringify(v));
const uuid='0f8fad5b-d9cb-469f-a165-70867728950e';
const q=(o={})=>({assignment_id:'D-1',request_id:uuid,result:'DELIVERED_DIRECT',wellness:'NORMAL',...o});

test('record plan writes one append-only row in the 배달기록 column order',()=>{
 const c=load(props());const plan=plain(c.opsPlanRecord_(data(),[LOG],'TEAM-01',q(),'2026-12-11','2026-12-11T10:30:00+09:00'));
 assert.deepEqual(plan.row,[uuid,'D-1','TEAM-01','1','전달완료(대면)','특이사항 없음','2026-12-11T10:30:00+09:00','R-2026-001','2026-12-11',2,'']);
});
test('record plan blocks other teams, master, unconfirmed rows and bad input',()=>{
 const c=load(props()),d=data();
 assert.throws(()=>c.opsPlanRecord_(d,[LOG],'TEAM-02',q(),'2026-12-11','t'),/FORBIDDEN/);
 assert.throws(()=>c.opsPlanRecord_(d,[LOG],'TEAM-00',q(),'2026-12-11','t'),/FORBIDDEN/);
 assert.throws(()=>c.opsPlanRecord_(d,[LOG],'TEAM-01',q({assignment_id:'D-2'}),'2026-12-11','t'),/NOT_CONFIRMED/);
 assert.throws(()=>c.opsPlanRecord_(d,[LOG],'TEAM-01',q({result:'ABSENT',wellness:'NORMAL'}),'2026-12-11','t'),/INVALID_RESULT/);
 assert.throws(()=>c.opsPlanRecord_(d,[LOG],'TEAM-01',q({result:'DROP'}),'2026-12-11','t'),/INVALID_RESULT/);
 assert.throws(()=>c.opsPlanRecord_(d,[LOG],'TEAM-01',q({request_id:'x'}),'2026-12-11','t'),/INVALID_REQUEST/);
});
test('same request is idempotent, a second record for the same day conflicts, the next day is allowed',()=>{
 const c=load(props()),d=data();const row=plain(c.opsPlanRecord_(d,[LOG],'TEAM-01',q(),'2026-12-11','t')).row;const g=[LOG,row];
 assert.deepEqual(plain(c.opsPlanRecord_(d,g,'TEAM-01',q(),'2026-12-11','t')),{duplicate:true});
 assert.throws(()=>c.opsPlanRecord_(d,g,'TEAM-01',q({result:'ABSENT',wellness:'UNCHECKED'}),'2026-12-11','t'),/REQUEST_CONFLICT/);
 assert.throws(()=>c.opsPlanRecord_(d,g,'TEAM-01',q({request_id:'1f8fad5b-d9cb-469f-a165-70867728950e'}),'2026-12-11','t'),/CONFLICT/);
 assert.ok(plain(c.opsPlanRecord_(d,g,'TEAM-01',q({request_id:'1f8fad5b-d9cb-469f-a165-70867728950e'}),'2026-12-18','t')).row);
});
test('merge shows only today\'s results by code, for team and master views',()=>{
 const c=load(props()),d=data();
 const g=[LOG,['r1','D-1','TEAM-01','1','부재·미전달','담당자 확인 필요','2026-12-11T10:31:00+09:00','R-2026-001','2026-12-11','2',''],['r0','D-3','TEAM-02','1','전달완료(대면)','특이사항 없음','2026-12-04T10:00:00+09:00','R-2026-002','2026-12-04','3','']];
 const t=plain(c.opsMerge_(c.pilotRoute_(d,'TEAM-01'),g,'2026-12-11'));
 assert.deepEqual(t.rows.map(r=>[r.id,r.status,r.wellness,r.recordedAt]),[['D-1','ABSENT','FOLLOW_UP','10:31'],['D-2','PENDING','','']]);
 const m=plain(c.opsMerge_(c.pilotRoute_(d,'TEAM-00'),g,'2026-12-11'));assert.deepEqual(m.rows.map(r=>[r.id,r.status]),[['D-1','ABSENT'],['D-2','PENDING'],['D-3','PENDING']]);
});
test('volunteer list closes while not operating; master can always open it',()=>{
 const p=props({PILOT_ENABLED:'YES',PRODUCTION_ENABLED:'YES',SERVICE_OPEN:'NO'});const c=load(p);const d=data();
 c.db_=()=>({});c.pilotData_=()=>d;c.opsLogGrid_=()=>[LOG];
 const win=inWindow=>()=>({deliveryDay:inWindow,inWindow,next:'2026-12-14',hours:'09:00~18:00'});c.opsWindow_=win(true);
 assert.throws(()=>c.pilotList_('TEAM-01'),/CLOSED/);
 const m=plain(c.pilotList_('TEAM-00'));assert.equal(m.master,true);assert.equal(m.mode,'OPERATION');assert.equal(m.service.open,false);
 p.m.set('SERVICE_OPEN','YES');const t=plain(c.pilotList_('TEAM-01'));assert.equal(t.service.open,true);assert.equal(t.service.available,true);assert.equal(t.rows[0].status,'PENDING');
 c.opsWindow_=win(false);assert.throws(()=>c.pilotList_('TEAM-01'),/OFF_HOURS/);assert.equal(plain(c.pilotList_('TEAM-00')).service.next,'2026-12-14');
 assert.throws(()=>c.opsRecord_('TEAM-01',q()),/OFF_HOURS/);c.opsWindow_=win(true);
 p.m.delete('PRODUCTION_ENABLED');const r=plain(c.pilotList_('TEAM-01'));assert.equal(r.mode,'READ_ONLY_PILOT');assert.equal(r.rows[0].status,undefined);
});
test('only the master can switch operation, and only after the institution enables it',()=>{
 const p=props({PILOT_ENABLED:'YES'});const c=load(p);c.db_=()=>{throw Error('no sheet in test');};
 assert.throws(()=>c.opsSetOpen_('TEAM-00',true),/NOT_ENABLED/);
 p.m.set('PRODUCTION_ENABLED','YES');
 assert.throws(()=>c.opsSetOpen_('TEAM-01',true),/FORBIDDEN/);assert.throws(()=>c.opsSetOpen_('TEAM-00','yes'),/FORBIDDEN/);
 assert.equal(plain(c.opsSetOpen_('TEAM-00',true)).open,true);assert.equal(p.m.get('SERVICE_OPEN'),'YES');
 assert.equal(plain(c.opsSetOpen_('TEAM-00',false)).open,false);c.opsWindow_=()=>({deliveryDay:false,inWindow:false,next:'2026-12-14',hours:'09:00~18:00'});
 assert.deepEqual(plain(c.opsPublicStatus_()),{enabled:true,open:false,anytime:false,available:false,next:'2026-12-14',hours:'09:00~18:00'});
});
test('recording needs operation enabled and open',()=>{
 const p=props({PILOT_ENABLED:'YES'});const c=load(p);
 assert.throws(()=>c.opsRecord_('TEAM-01',q()),/NOT_ENABLED/);p.m.set('PRODUCTION_ENABLED','YES');assert.throws(()=>c.opsRecord_('TEAM-01',q()),/CLOSED/);
});
test('dispatch exposes ops actions, public status and new error codes; editor switches exist',()=>{
 const b=fs.readFileSync('gas/dist/Bundle.gs','utf8');
 for(const s of ["q.action==='ops.status'","q.action==='ops.record'","q.action==='ops.setOpen'","'CLOSED','OFF_HOURS','NOT_CONFIRMED','NOT_ENABLED'",'function enableOperation()','function disableOperation()'])assert.ok(b.includes(s),s);
 assert.ok(b.indexOf("q.action==='ops.status'")<b.indexOf('const session=session_(q.token)'),'status is the only unauthenticated read');
});
test('enableOperation starts closed and needs the pilot set up first',()=>{
 const p=props();const c=load(p);c.adminIdentity_=()=>{};assert.throws(()=>c.enableOperation_(),/NOT_CONFIGURED/);
 p.m.set('PILOT_ENABLED','YES');c.enableOperation_();assert.equal(p.m.get('PRODUCTION_ENABLED'),'YES');assert.equal(p.m.get('SERVICE_OPEN'),'NO');
 c.disableOperation_();assert.equal(p.m.has('PRODUCTION_ENABLED'),false);assert.equal(p.m.has('SERVICE_OPEN'),false);
});
test('delivery window is the 2nd and 4th Monday, 09:00 to 18:00 Korea time',()=>{
 const c=load(props());const at=(iso)=>plain(c.opsWindow_(new Date(iso)));
 assert.deepEqual(at('2026-12-11T10:00:00+09:00'),{deliveryDay:false,inWindow:false,next:'2026-12-14',hours:'09:00~18:00'});
 assert.equal(at('2026-12-14T08:59:00+09:00').inWindow,false);assert.equal(at('2026-12-14T08:59:00+09:00').next,'2026-12-14');
 assert.equal(at('2026-12-14T09:00:00+09:00').inWindow,true);assert.equal(at('2026-12-14T17:59:00+09:00').inWindow,true);
 const after=at('2026-12-14T18:00:00+09:00');assert.equal(after.inWindow,false);assert.equal(after.next,'2026-12-28');
 assert.equal(at('2026-12-07T13:00:00+09:00').deliveryDay,false,'1st Monday');assert.equal(at('2026-12-21T13:00:00+09:00').deliveryDay,false,'3rd Monday');
 assert.equal(at('2026-12-28T13:00:00+09:00').inWindow,true,'4th Monday');assert.equal(at('2026-12-28T18:00:00+09:00').next,'2027-01-11');
 assert.equal(at('2026-12-14T03:30:00Z').inWindow,true,'UTC input converted to Korea time');
 assert.equal(plain(c.opsWindow_(new Date('2026-12-14T17:30:00+09:00'),12,18)).inWindow,true,'hours adjustable');
});
test('master can open without the time limit; editor shortcuts open, follow schedule and close',()=>{
 const p=props({PILOT_ENABLED:'YES',PRODUCTION_ENABLED:'YES',SERVICE_OPEN:'YES'});const c=load(p);const d=data();
 c.db_=()=>({});c.pilotData_=()=>d;c.opsLogGrid_=()=>[LOG];c.adminIdentity_=()=>{};
 c.opsWindow_=()=>({deliveryDay:false,inWindow:false,next:'2026-12-14',hours:'09:00~18:00'});
 assert.throws(()=>c.pilotList_('TEAM-01'),/OFF_HOURS/);
 assert.throws(()=>c.opsSetAnytime_('TEAM-01',true),/FORBIDDEN/);assert.throws(()=>c.opsSetAnytime_('TEAM-00','YES'),/FORBIDDEN/);
 const s=plain(c.opsSetAnytime_('TEAM-00',true));assert.equal(s.anytime,true);assert.equal(s.available,true);
 assert.equal(plain(c.pilotList_('TEAM-01')).service.available,true);assert.equal(plain(c.opsPublicStatus_()).anytime,true);
 p.m.set('SERVICE_OPEN','NO');assert.throws(()=>c.pilotList_('TEAM-01'),/CLOSED/,'미운영 still closes');
 c.followSchedule_();assert.equal(p.m.get('SERVICE_ANYTIME'),'NO');c.openAnytime_();assert.equal(p.m.get('SERVICE_OPEN'),'YES');assert.equal(p.m.get('SERVICE_ANYTIME'),'YES');
 c.closeService_();assert.equal(p.m.get('SERVICE_OPEN'),'NO');
 c.disableOperation_();assert.equal(p.m.has('SERVICE_ANYTIME'),false);assert.throws(()=>c.openAnytime_(),/NOT_ENABLED/);assert.throws(()=>c.opsSetAnytime_('TEAM-00',true),/NOT_ENABLED/);
 const b=fs.readFileSync('gas/dist/Bundle.gs','utf8');for(const f of ["q.action==='ops.setAnytime'",'function openAnytime()','function followSchedule()','function closeService()'])assert.ok(b.includes(f),f);
});

test('내방 전용 계정(TEAM-90): 내방 대상자만 보이고, 배달팀 명단에는 나오지 않으며 내방 수령으로 기록한다',()=>{
 const c=load(props()),d=data();
 d.recipients.push(['R-2026-009','합성내방','합성 주소 9','','','','이용 중','내방','','','','합성동A','']);
 d.recipients.push(['R-2026-010','합성종결','합성 주소 10','','','','종결','내방','','','','합성동A','']);
 assert.throws(()=>c.pilotRoute_(d,'TEAM-90'),/FORBIDDEN/,'계정 행이 없으면 막힘');
 d.teams.push(['TEAM-90','내방 수령','','활동 중','','','','내방','발급 완료']);
 const v=plain(c.pilotRoute_(d,'TEAM-90'));
 assert.equal(v.visit,true);assert.deepEqual(v.rows.map(r=>[r.id,r.name,r.sequence,r.assignment]),[['V-R-2026-009','합성내방',1,'확정']]);
 assert.ok(!JSON.stringify(v).includes('합성 주소 9'),'내방 명단에는 주소를 싣지 않음');
 assert.ok(!plain(c.pilotRoute_(d,'TEAM-01')).rows.some(r=>r.name==='합성내방'));
 const plan=plain(c.opsPlanRecord_(d,[LOG],'TEAM-90',q({assignment_id:'V-R-2026-009',result:'VISITED',wellness:'NORMAL'}),'2026-12-11','t'));
 assert.deepEqual(plan.row,[uuid,'V-R-2026-009','TEAM-90','1','전달완료(내방)','특이사항 없음','t','R-2026-009','2026-12-11',1,'']);
 assert.throws(()=>c.opsPlanRecord_(d,[LOG],'TEAM-90',q({assignment_id:'V-R-2026-009',result:'DELIVERED_CONTACTLESS',wellness:'UNCHECKED'}),'2026-12-11','t'),/INVALID_RESULT/);
 assert.throws(()=>c.opsPlanRecord_(d,[LOG],'TEAM-01',q({result:'VISITED'}),'2026-12-11','t'),/INVALID_RESULT/);
 assert.throws(()=>c.opsPlanRecord_(d,[LOG],'TEAM-01',q({assignment_id:'V-R-2026-009',result:'VISITED'}),'2026-12-11','t'),/FORBIDDEN/);
 const m=plain(c.pilotRoute_(d,'TEAM-00'));assert.ok(m.teams.some(t=>t.id==='TEAM-90'&&t.count===1));
});

test('배달 대상자를 시트에서 내방으로 바꾸면 배달 화면에서 빠지고 내방 명단에 들어간다(배정 줄은 그대로)',()=>{
 const c=load(props()),d=data();
 d.teams.push(['TEAM-90','내방 수령','','활동 중','','','','내방','발급 완료']);
 assert.ok(plain(c.pilotRoute_(d,'TEAM-01')).rows.some(r=>r.id==='D-1'),'바꾸기 전에는 배달 명단에 있음');
 d.recipients[1][7]='내방';
 assert.ok(!plain(c.pilotRoute_(d,'TEAM-01')).rows.some(r=>r.id==='D-1'),'내방으로 바꾸면 배달 명단에서 빠짐');
 assert.ok(plain(c.pilotRoute_(d,'TEAM-90')).rows.some(r=>r.id==='V-R-2026-001'),'내방 명단에 들어감');
 assert.equal(d.assignments.length,4,'배달배정 줄은 지우지 않음');
 d.recipients[1][7]='배달';
 assert.ok(plain(c.pilotRoute_(d,'TEAM-01')).rows.some(r=>r.id==='D-1'),'다시 배달로 바꾸면 돌아옴');
 assert.ok(!plain(c.pilotRoute_(d,'TEAM-90')).rows.some(r=>r.id==='V-R-2026-001'));
});

test('V1.4 reorder plan rewrites only 방문 순서 values within the team, and map address drops unit numbers',()=>{
 const c=load(props());const d=data();
 assert.deepEqual(plain(c.opsPlanReorder_(d,'TEAM-01',['D-2','D-1'])),[{row:3,sequence:1},{row:2,sequence:2}]);
 assert.deepEqual(plain(c.opsPlanReorder_(d,'TEAM-01',['D-1','D-2'])),[],'same order: nothing to write');
 assert.throws(()=>c.opsPlanReorder_(d,'TEAM-01',['D-1']),/ORDER_CHANGED/);
 assert.throws(()=>c.opsPlanReorder_(d,'TEAM-01',['D-1','D-3']),/ORDER_CHANGED/,'other team row');
 assert.throws(()=>c.opsPlanReorder_(d,'TEAM-01',['D-1','D-1']),/INVALID_REQUEST/);
 assert.throws(()=>c.opsPlanReorder_(d,'TEAM-00',['D-1']),/FORBIDDEN/);
 assert.equal(c.opsMapAddress_({address:'경기도 오산시 합성로 166(합성마을 8단지), 805동 1005호'}),'경기도 오산시 합성로 166(합성마을 8단지), 805동');
 assert.equal(c.opsMapAddress_({address:'합성로 12 3층'}),'합성로 12');assert.equal(c.opsMapAddress_({address:'합성로 12 010-1234-5678'}),'');
 assert.equal(c.opsMapAddress_({address:'합성로 12',building:'101동'}),'합성로 12 101동');
});

test('V1.7 trial cleanup moves only non-delivery-day records and keeps unreadable dates',async()=>{
 const c=load({store:{getProperty:()=>null}});
 const H=['요청번호','배정번호','봉사자번호','수정 버전','배달 결과','안부 확인','기록 시각','대상자번호','서비스 제공일','제공 수량','일정번호'];
 const row=(id,d)=>[id,'D-1','TEAM-01','1','전달완료','특이사항 없음','',"R-2026-001",d,'2',''];
 const plan=c.opsTrialPlan_([H,row('a','2026-12-11'),row('b','2026-12-14'),row('c','2026. 12. 10'),row('d',''),['','','','','','','','','','',''],row('e','2026-12-28')]);
 assert.deepEqual([...plan.rows],[2,4]);assert.equal(plan.kept,2);assert.equal(plan.unknown,1);
 assert.match(c.opsTrialText_(plan,false),/시범 기록 2건 \(2026-12-10 1건, 2026-12-11 1건\).*배달일 기록 2건은 그대로.*1건은 옮기지 않음/);
});
