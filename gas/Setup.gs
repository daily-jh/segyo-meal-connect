// V0.9.4: one-time setup helpers. Run from the Apps Script editor by an institution (@osgwc.or.kr) account.
// setupPilot_ : 속성 자동 설정 + 읽기 전용 검수 가능 여부 점검(개인정보 출력 없음)
// issueAllPilotCodes_ : 봉사 배달팀 5개(TEAM-01~05) 접속코드 새로 발급(실행 로그에 1회 표시, 시트에는 검증값만 저장)
// issueStaffCodes_ / issueMasterCode_ : 직원 배달 A·B, 배달 전용 마스터 코드만 따로 발급(다른 팀 코드는 그대로)
function setupPilot_(){
 const email=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase();
 if(!email||!email.endsWith('@osgwc.or.kr'))throw Error('FORBIDDEN');
 const p=P();
 if(!p.getProperty('SPREADSHEET_ID')){const ss=SpreadsheetApp.getActiveSpreadsheet();if(!ss)throw Error('NOT_CONFIGURED');p.setProperty('SPREADSHEET_ID',ss.getId());}
 if(String(p.getProperty('PEPPER')||'').length<32)p.setProperty('PEPPER',Utilities.getUuid()+Utilities.getUuid()+Utilities.getUuid());
 const admins=String(p.getProperty('ADMIN_EMAILS')||'').split(',').map(v=>v.trim().toLowerCase()).filter(Boolean);
 if(!admins.includes(email))admins.push(email);
 p.setProperties({MODE:'INSTITUTION_TEAM',TEAM_ACCESS_ENABLED:'YES',PILOT_ENABLED:'YES',ADMIN_EMAILS:admins.join(',')});
 p.deleteProperty('PRODUCTION_ENABLED');
 return auditPilotReadiness_();
}
function issueAllPilotCodes_(){
 const p=P(),done=[];
 for(let i=1;i<=5;i++){const id='TEAM-'+String(i).padStart(2,'0');p.setProperty('ISSUE_TEAM_ID',id);issueTeamCode_();done.push(id);}
 return '발급 완료: '+done.join(', ')+' (코드는 실행 로그에서 확인)';
}

// V0.9.6: 직원 배달 A·B(TEAM-06·07)와 배달 전용 마스터(TEAM-00) 행을 시트에 추가한다(이미 있으면 건너뜀, 개인정보 미기록).
function addDeliveryTeams_(){
 adminIdentity_();const p=P(),id=p.getProperty('SPREADSHEET_ID');if(!id)throw Error('NOT_CONFIGURED');
 return locked_(()=>{
  const ss=SpreadsheetApp.openById(id),vs=sheet_(ss,'VOLUNTEERS'),register=ss.getSheetByName('배달팀 접속코드');
  const v=vs.getDataRange().getDisplayValues(),r=register&&register.getDataRange().getDisplayValues();
  if(!r||v[0][0]!=='봉사자번호'||v[0][7]!=='구분'||r[1][0]!=='팀번호'||r[1][2]!=='예비 접속코드')throw Error('NOT_CONFIGURED');
  const rows=PILOT_STAFF_TEAMS.map(x=>[x[0],x[1],'직원']).concat([[PILOT_MASTER_ID,'배달 마스터','마스터']]),added=[];
  for(const [team,name,kind] of rows){
   if(v.some(x=>x[0]===team)||v.some(x=>x[1]===name)){if(!r.some(x=>x[0]===team))register.appendRow([team]);continue;}
   vs.appendRow([team,name,'','활동 중','','','',kind,'미발급']);
   if(!r.some(x=>x[0]===team))register.appendRow([team]);
   added.push(team);
  }
  SpreadsheetApp.flush();
  return added.length?'추가 완료: '+added.join(', '):'추가할 행 없음(이미 있음)';
 });
}
function issueCodesFor_(ids){const p=P(),done=[];for(const id of ids){p.setProperty('ISSUE_TEAM_ID',id);issueTeamCode_();done.push(id);}return '발급 완료: '+done.join(', ')+' (코드는 실행 로그에서 확인)';}
function issueStaffCodes_(){return issueCodesFor_(PILOT_STAFF_TEAMS.map(x=>x[0]));}
function issueMasterCode_(){return issueCodesFor_([PILOT_MASTER_ID]);}

// 편집기 실행 목록에는 이름이 _로 끝나는 함수가 보이지 않으므로, 아래 공개 이름으로 실행한다.
function setupPilot(){return setupPilot_();}
function issueAllPilotCodes(){return issueAllPilotCodes_();}
function auditPilot(){return auditPilotReadiness_();}
function addDeliveryTeams(){return addDeliveryTeams_();}
function issueStaffCodes(){return issueStaffCodes_();}
function issueMasterCode(){return issueMasterCode_();}
