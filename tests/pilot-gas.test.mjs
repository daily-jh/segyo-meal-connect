import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import crypto from 'node:crypto';
import {pilotRoute} from '../server/pilot-core.mjs';
const src=fs.readFileSync('gas/Code.gs','utf8')+'\n'+fs.readFileSync('gas/Pilot.gs','utf8');
const H={recipients:['대상자번호','대상자명','도로명주소','상세주소(동·호수)','연락처','배달 유의사항','이용 상태','수령 방식','담당 사회복지사','대체 연락처','지도용 동 번호','행정동','배달팀'],teams:['봉사자번호','봉사자명','배달조','활동 상태','접속코드 검증값','연락처','소속','구분','접속코드 발급 상태'],assignments:['배정번호','일정번호','대상자번호','봉사자번호','방문 순서','제공 수량','수정 버전','확정 상태','배달팀(원본)']};
const data=()=>({recipients:[[...H.recipients],['R-2026-001','합성1','합성 주소 1','합성 상세','합성 연락','private note','이용 중','확인 필요','','','','합성동A','A팀'],['R-2026-002','합성2','합성 주소 2','합성 상세','합성 연락','','이용 중','배달','','','','합성동B','B팀'],['R-2026-003','합성3','합성 주소 3','','','','이용 중','내방','','','','합성동A','A팀']],teams:[[...H.teams],['TEAM-01','A팀','','활동 중','','','','','발급 완료'],['TEAM-02','B팀','','활동 중','','','','','발급 완료']],assignments:[[...H.assignments],['A-1','S','R-2026-003','TEAM-01','2','','1','미확정','A팀'],['A-2','S','R-2026-001','TEAM-01','1','','1','미확정','A팀'],['B-1','S','R-2026-002','TEAM-02','1','3','1','확정','B팀']]});
const ctx=()=>{const c=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},Utilities:{}});vm.runInContext(src,c);return c;};
const plain=v=>JSON.parse(JSON.stringify(v));
test('Apps Script pilotRoute_ matches Node pilotRoute for every team',()=>{const c=ctx(),d=data();for(const id of ['TEAM-01','TEAM-02'])assert.deepEqual(plain(c.pilotRoute_(d,id)),plain(pilotRoute(d,id)));});
test('Apps Script pilotRoute_ isolates teams; delivery caution only reaches the team that owns the house',()=>{const c=ctx(),d=data(),a=plain(c.pilotRoute_(d,'TEAM-01'));assert.equal(a.rows.length,1);assert.equal(a.rows[0].name,'합성1');assert.equal(a.rows[0].quantity,null);assert.equal(a.rows[0].caution,'private note');assert.ok(!JSON.stringify(plain(c.pilotRoute_(d,'TEAM-02'))).includes('private note'));assert.ok(!JSON.stringify(a).includes('합성2'));assert.throws(()=>c.pilotRoute_(d,'TEAM-09'),/FORBIDDEN/);});
test('Apps Script pilotRoute_ rejects schema drift, duplicates and demo rows',()=>{const c=ctx();let d=data();d.recipients[0][2]='주소';assert.throws(()=>c.pilotRoute_(d,'TEAM-01'),/SCHEMA_ERROR/);d=data();d.assignments.push(['A-9','S','R-2026-001','TEAM-02','5','','1','확정','B팀']);assert.throws(()=>c.pilotRoute_(d,'TEAM-01'),/SCHEMA_ERROR/);d=data();d.recipients[1][0]='R-DEMO-001';assert.throws(()=>c.pilotRoute_(d,'TEAM-01'),/SCHEMA_ERROR/);d=data();d.teams[1][3]='활동 중지';assert.throws(()=>c.pilotRoute_(d,'TEAM-01'),/FORBIDDEN/);});
test('pilotList_ stays off until the institution enables it',()=>{const c=ctx();assert.throws(()=>c.pilotList_('TEAM-01'),/NOT_CONFIGURED/);});
import {execFileSync} from 'node:child_process';
test('single-paste Apps Script bundle is up to date and valid',()=>{execFileSync('node',['tools/build-gas-bundle.mjs','--check']);const b=fs.readFileSync('gas/dist/Bundle.gs','utf8');for(const f of ['setupPilot_','issueAllPilotCodes_','auditPilotReadiness_','pilotRoute_','function login_'])assert.ok(b.includes(f));assert.ok(!/AKfycb|private_key/.test(b));});
test('setupPilot_ enables read-only pilot only for institution accounts and never production',()=>{
 const props=new Map([['PRODUCTION_ENABLED','YES']]);const store={getProperty:k=>props.get(k)||null,setProperty:(k,v)=>props.set(k,String(v)),setProperties:o=>Object.entries(o).forEach(([k,v])=>props.set(k,v)),deleteProperty:k=>props.delete(k),getProperties:()=>Object.fromEntries(props)};
 let email='someone@gmail.com';
 const c=vm.createContext({PropertiesService:{getScriptProperties:()=>store},Session:{getActiveUser:()=>({getEmail:()=>email}),getEffectiveUser:()=>({getEmail:()=>email})},Utilities:{getUuid:()=>crypto.randomUUID()},SpreadsheetApp:{getActiveSpreadsheet:()=>({getId:()=>'synthetic-sheet-id'})},Logger:{log(){}}});
 vm.runInContext(fs.readFileSync('gas/dist/Bundle.gs','utf8'),c);c.auditPilotReadiness_=()=>'AUDIT';
 assert.throws(()=>c.setupPilot_(),/FORBIDDEN/);assert.equal(props.has('PILOT_ENABLED'),false);
 email='Admin@osgwc.or.kr';assert.equal(c.setupPilot_(),'AUDIT');
 assert.equal(props.get('MODE'),'INSTITUTION_TEAM');assert.equal(props.get('PILOT_ENABLED'),'YES');assert.equal(props.get('SPREADSHEET_ID'),'synthetic-sheet-id');assert.ok(props.get('PEPPER').length>=100);assert.equal(props.get('ADMIN_EMAILS'),'admin@osgwc.or.kr');assert.equal(props.has('PRODUCTION_ENABLED'),false);
 const pepper=props.get('PEPPER');c.setupPilot_();assert.equal(props.get('PEPPER'),pepper);
 const seen=[];c.issueTeamCode_=()=>seen.push(props.get('ISSUE_TEAM_ID'));c.issueAllPilotCodes_();assert.deepEqual(seen,['TEAM-01','TEAM-02','TEAM-03','TEAM-04','TEAM-05']);
});
test('editor-runnable public wrappers exist (names ending in _ are hidden in the Apps Script run list)',()=>{const b=fs.readFileSync('gas/dist/Bundle.gs','utf8');for(const f of ['setupPilot','issueAllPilotCodes','auditPilot'])assert.match(b,new RegExp('function '+f+'\\(\\)'));});
test('TEAM-00 delivery master sees every active team read-only, labelled by team, same in Node and Apps Script',()=>{
 const c=ctx(),d=data();d.teams.push(['TEAM-00','배달 마스터','','활동 중','','','','마스터','발급 완료']);
 const g=plain(c.pilotRoute_(d,'TEAM-00')),n=plain(pilotRoute(d,'TEAM-00'));assert.deepEqual(g,n);
 assert.equal(g.master,true);assert.deepEqual(g.teams,[{id:'TEAM-01',team:'A팀',kind:'',count:1},{id:'TEAM-02',team:'B팀',kind:'',count:1}]);assert.equal(g.mode,'READ_ONLY_PILOT');assert.deepEqual(g.rows.map(r=>[r.team,r.name]),[['A팀','합성1'],['B팀','합성2']]);assert.deepEqual(g.rows.map(r=>r.caution),['private note','']);
 d.teams[2][3]='활동 중지';assert.deepEqual(plain(c.pilotRoute_(d,'TEAM-00')).rows.map(r=>r.team),['A팀']);
 d.teams[3][3]='활동 중지';assert.throws(()=>c.pilotRoute_(d,'TEAM-00'),/FORBIDDEN/);assert.throws(()=>pilotRoute(d,'TEAM-00'),/FORBIDDEN/);
 assert.throws(()=>c.pilotRoute_(data(),'TEAM-00'),/FORBIDDEN/);
 const bad=data();bad.teams.push(['TEAM-00','배달 마스터','','활동 중','','','','마스터','발급 완료']);bad.assignments.push(['A-9','S','R-2026-001','TEAM-02','5','','1','확정','B팀']);{const b=plain(c.pilotRoute_(bad,'TEAM-00'));assert.deepEqual(b,plain(pilotRoute(bad,'TEAM-00')));assert.deepEqual(b.teams.map(t=>[t.id,t.count,t.problem||'']),[['TEAM-01',0,'SCHEMA'],['TEAM-02',0,'SCHEMA']],'같은 대상자가 두 팀에 걸리면 두 팀 모두 점검으로 알린다');assert.deepEqual(b.rows,[]);assert.throws(()=>c.pilotRoute_(bad,'TEAM-02'),/SCHEMA_ERROR/);}
 assert.equal(plain(c.pilotRoute_(d,'TEAM-01')).master,undefined);
});
test('master code is issued separately without touching TEAM-01~05, and no staff TEAM-06/07 exists',()=>{
 const props=new Map();const store={getProperty:k=>props.get(k)||null,setProperty:(k,v)=>props.set(k,String(v)),deleteProperty:k=>props.delete(k),getProperties:()=>Object.fromEntries(props)};
 const c=vm.createContext({PropertiesService:{getScriptProperties:()=>store},Utilities:{},Logger:{log(){}}});vm.runInContext(fs.readFileSync('gas/dist/Bundle.gs','utf8'),c);
 const seen=[];c.issueTeamCode_=()=>seen.push(props.get('ISSUE_TEAM_ID'));
 c.issueMasterCode_();assert.deepEqual(seen,['TEAM-00']);assert.equal(typeof c.issueStaffCodes_,'undefined');
 const b=fs.readFileSync('gas/dist/Bundle.gs','utf8');for(const f of ['addDeliveryTeams','issueMasterCode'])assert.match(b,new RegExp('function '+f+'\\(\\)'));assert.doesNotMatch(b,/TEAM-0[67]|issueStaffCodes|PILOT_STAFF_TEAMS/);
});
test('addDeliveryTeams_ appends only the master row once, with no personal data',()=>{
 const props=new Map([['SPREADSHEET_ID','x']]);const store={getProperty:k=>props.get(k)||null};
 const vals=[[...H.teams],['TEAM-01','A팀','','활동 중','h','','','','발급 완료']],reg=[['배달팀 접속코드'],['팀번호','팀명','예비 접속코드','상태','발급일'],['TEAM-01','A팀','(원문 미저장)','발급 완료','']];
 const sh=a=>({getDataRange:()=>({getDisplayValues:()=>a.map(r=>r.map(String))}),appendRow:r=>a.push(r)});
 const c=vm.createContext({PropertiesService:{getScriptProperties:()=>store},Utilities:{},Logger:{log(){}},SpreadsheetApp:{openById:()=>({getSheetByName:n=>n==='배달팀 접속코드'?sh(reg):sh(vals)}),flush(){}}});
 vm.runInContext(fs.readFileSync('gas/dist/Bundle.gs','utf8'),c);c.adminIdentity_=()=>{};c.locked_=f=>f();c.sheet_=(ss,k)=>ss.getSheetByName(k);
 assert.equal(c.addDeliveryTeams_(),'추가 완료: TEAM-00');
 assert.deepEqual(vals.slice(2).map(r=>[r[0],r[1],r[3],r[7],r[8]]),[['TEAM-00','배달 마스터','활동 중','마스터','미발급']]);
 assert.deepEqual(reg.slice(3).map(r=>r[0]),['TEAM-00']);
 assert.equal(c.addDeliveryTeams_(),'추가할 행 없음(이미 있음)');assert.equal(vals.length,3);assert.equal(reg.length,4);
});
