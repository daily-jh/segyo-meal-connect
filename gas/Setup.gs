// V0.9.4: one-time setup helpers. Run from the Apps Script editor by an institution (@osgwc.or.kr) account.
// setupPilot_ : 속성 자동 설정 + 읽기 전용 검수 가능 여부 점검(개인정보 출력 없음)
// issueAllPilotCodes_ : 5개 팀 접속코드 새로 발급(실행 로그에 1회 표시, 시트에는 검증값만 저장)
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

// 편집기 실행 목록에는 이름이 _로 끝나는 함수가 보이지 않으므로, 아래 공개 이름으로 실행한다.
function setupPilot(){return setupPilot_();}
function issueAllPilotCodes(){return issueAllPilotCodes_();}
function auditPilot(){return auditPilotReadiness_();}
