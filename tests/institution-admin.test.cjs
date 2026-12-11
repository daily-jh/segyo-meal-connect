const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('gas/Code.gs','utf8');
function fixture(){
 const props={MODE:'INSTITUTION_ADMIN',SPREADSHEET_ID:'synthetic',ADMIN_EMAILS:'admin@osgwc.or.kr'};
 const identity={active:'admin@osgwc.or.kr',effective:'admin@osgwc.or.kr'};
 let opened=0;
 const c=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},Session:{getActiveUser:()=>({getEmail:()=>identity.active}),getEffectiveUser:()=>({getEmail:()=>identity.effective})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({value:JSON.parse(s),setMimeType(){return this}})}});
 vm.runInContext(source,c);
 const h=vm.runInContext('SHEET_HEADERS',c);
 const data={'대상자관리':[h.RECIPIENTS.concat(['행정동','배달팀','검수사항','원본 연번','향후 종결 안내','원본 배달 유의사항']),['R-TEST','가상 검수 이름','private address','private detail','private phone','private note','이용 중','확인 필요','','','','테스트동','미배정','','1','향후 확인','private source note']],'봉사자관리':[h.VOLUNTEERS.concat(['구분','접속코드 발급 상태']),['TEAM-TEST','테스트팀','테스트팀','활동 확인 필요','private hash','','','봉사자','미발급']],'배달배정':[h.ASSIGNMENTS.concat(['확정 상태','배달팀(원본)']),['D-TEST','','R-TEST','','','','1','미확정','미배정']],'배달일정':[h.SCHEDULE],'배달기록':[h.DELIVERY_LOG]};
 c.SpreadsheetApp={openById:()=>{opened++;return {getUrl:()=> 'https://example.invalid/synthetic',getSheetByName:n=>data[n]?{getDataRange:()=>({getDisplayValues:()=>data[n]})}:null}}};
 return {c,props,identity,data,opened:()=>opened};
}
test('institution dashboard requires active and effective allowlisted identity before sheet read',()=>{const f=fixture();for(const [a,e] of [['','admin@osgwc.or.kr'],['other@osgwc.or.kr','other@osgwc.or.kr'],['admin@osgwc.or.kr','other@osgwc.or.kr']]){f.identity.active=a;f.identity.effective=e;assert.throws(()=>f.c.adminDashboardData(2026,12),/FORBIDDEN/)}assert.equal(f.opened(),0)});
test('institution mode reads current roster and pending assignment, omits private details and credentials',()=>{const f=fixture(),s=f.c.adminDashboardData(2026,12);assert.equal(s.mode,'INSTITUTION_ADMIN');assert.equal(s.activeRecipients,1);assert.equal(s.registeredTeams,1);assert.equal(s.pendingAssignments,1);assert.equal(s.invalidAssignments,0);assert.equal(s.recipients.length,1);assert.ok(!JSON.stringify(s).includes('private '));});
test('institution mode does not activate volunteer POST API',()=>{const f=fixture();assert.equal(f.c.doPost({postData:{contents:JSON.stringify({action:'delivery.list'})}}).value.error,'NOT_CONFIGURED');assert.equal(f.opened(),0)});
test('demo contamination and incorrect header fail closed',()=>{const f=fixture();f.data['대상자관리'][1][0]='R-DEMO-01';assert.throws(()=>f.c.adminDashboardData(2026,12),/NOT_CONFIGURED/);f.data['대상자관리'][1][0]='R-TEST';f.data['대상자관리'][0][12]='wrong';assert.throws(()=>f.c.adminDashboardData(2026,12),/NOT_CONFIGURED/)});
test('unresolved assignment reference flagged',()=>{const f=fixture();f.data['배달배정'][1][2]='missing';assert.equal(f.c.adminDashboardData(2026,12).invalidAssignments,1)});
test('confirmed biweekly assignment without schedule id is not flagged',()=>{const f=fixture();f.data['봉사자관리'][1][0]='TEAM-TEST';f.data['배달배정'][1]=['D-TEST','','R-TEST','TEAM-TEST','1','1','1','확정','미배정'];assert.equal(f.c.adminDashboardData(2026,12).invalidAssignments,0);f.data['배달배정'][1][5]='';assert.equal(f.c.adminDashboardData(2026,12).invalidAssignments,1)});
