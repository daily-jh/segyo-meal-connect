// V0.9.4: one-time setup helpers. Run from the Apps Script editor by an institution (@osgwc.or.kr) account.
// setupPilot_ : 속성 자동 설정 + 읽기 전용 검수 가능 여부 점검(개인정보 출력 없음)
// issueAllPilotCodes_ : 봉사 배달팀 5개(TEAM-01~05) 접속코드 새로 발급(실행 로그에 1회 표시, 시트에는 검증값만 저장)
// issueMasterCode_ : 배달 전용 마스터 코드만 따로 발급(다른 팀 코드는 그대로). 직원 배달 A·B는 TEAM-04·05라서 issueAllPilotCodes_로 함께 발급된다.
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

// V0.9.8: 배달 전용 마스터(TEAM-00) 행만 시트에 추가한다(이미 있으면 건너뜀, 개인정보 미기록). 직원 배달 A·B는 기존 TEAM-04·05라 따로 만들지 않는다.
function addDeliveryTeams_(){
 adminIdentity_();const p=P(),id=p.getProperty('SPREADSHEET_ID');if(!id)throw Error('NOT_CONFIGURED');
 return locked_(()=>{
  const ss=SpreadsheetApp.openById(id),vs=sheet_(ss,'VOLUNTEERS'),register=ss.getSheetByName('배달팀 접속코드');
  const v=vs.getDataRange().getDisplayValues(),r=register&&register.getDataRange().getDisplayValues();
  if(!r||v[0][0]!=='봉사자번호'||v[0][7]!=='구분'||r[1][0]!=='팀번호'||r[1][2]!=='예비 접속코드')throw Error('NOT_CONFIGURED');
  const rows=[[PILOT_MASTER_ID,'배달 마스터','마스터']],added=[];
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
function issueMasterCode_(){return issueCodesFor_([PILOT_MASTER_ID]);}
// V1.1: 내방 전용 계정(TEAM-90) 행을 봉사자관리·배달팀 접속코드 탭에 추가한다(이미 있으면 건너뜀). 코드는 issueVisitCode로 따로 발급한다.
function addVisitAccount_(){
 adminIdentity_();const p=P(),id=p.getProperty('SPREADSHEET_ID');if(!id)throw Error('NOT_CONFIGURED');
 return locked_(()=>{
  const ss=SpreadsheetApp.openById(id),vs=sheet_(ss,'VOLUNTEERS'),register=ss.getSheetByName('배달팀 접속코드');
  const v=vs.getDataRange().getDisplayValues(),r=register&&register.getDataRange().getDisplayValues();
  if(!r||v[0][0]!=='봉사자번호'||v[0][7]!=='구분'||r[1][0]!=='팀번호'||r[1][2]!=='예비 접속코드')throw Error('NOT_CONFIGURED');
  let added=false;
  if(!v.some(x=>x[0]===PILOT_VISIT_ID)){vs.appendRow([PILOT_VISIT_ID,'내방 수령','','활동 중','','','','내방','미발급']);added=true;}
  if(!r.some(x=>x[0]===PILOT_VISIT_ID))register.appendRow([PILOT_VISIT_ID]);
  SpreadsheetApp.flush();
  return added?'추가 완료: '+PILOT_VISIT_ID+' 내방 수령':'추가할 행 없음(이미 있음)';
 });
}
function issueVisitCode_(){return issueCodesFor_([PILOT_VISIT_ID]);}

// V1.0: 운영 기능 켜기/끄기(기관 계정, 편집기). 켜면 미운영 상태로 시작하고, 마스터 화면의 운영 버튼으로 연다.
function enableOperation_(){adminIdentity_();const p=P();if(p.getProperty('PILOT_ENABLED')!=='YES')throw Error('NOT_CONFIGURED');p.setProperties({PRODUCTION_ENABLED:'YES',SERVICE_OPEN:'NO'});return '운영 기능 켜짐(현재 미운영). 마스터 화면에서 운영 버튼을 누르면 봉사팀 화면이 열립니다.';}
function disableOperation_(){adminIdentity_();const p=P();p.deleteProperty('PRODUCTION_ENABLED');p.deleteProperty('SERVICE_OPEN');p.deleteProperty('SERVICE_ANYTIME');return '운영 기능 꺼짐: 기록 불가, 명단은 읽기 전용 검수로 돌아감.';}
// 편집기에서 바로 여는 함수: 운영 + 시간 제한 없음. 다시 배달 시간에만 열려면 followSchedule, 닫으려면 마스터 화면의 미운영 또는 closeService.
function openAnytime_(){adminIdentity_();const p=P();if(p.getProperty('PRODUCTION_ENABLED')!=='YES')throw Error('NOT_ENABLED');p.setProperties({SERVICE_OPEN:'YES',SERVICE_ANYTIME:'YES',SERVICE_CHANGED_AT:Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX")});return '운영 중 · 시간 제한 없음: 봉사팀 화면이 지금 열려 있어요.';}
function followSchedule_(){adminIdentity_();const p=P();p.setProperties({SERVICE_ANYTIME:'NO',SERVICE_CHANGED_AT:Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX")});return '배달 시간(둘째·넷째 월요일)에만 열리도록 돌아갔어요.';}
function closeService_(){adminIdentity_();const p=P();p.setProperties({SERVICE_OPEN:'NO',SERVICE_CHANGED_AT:Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX")});return '미운영: 봉사팀 화면이 닫혔어요.';}

// 편집기 실행 목록에는 이름이 _로 끝나는 함수가 보이지 않으므로, 아래 공개 이름으로 실행한다.
function setupPilot(){clearGridCache_();return setupPilot_();}
function issueAllPilotCodes(){clearGridCache_();try{return issueAllPilotCodes_();}finally{clearGridCache_();}}
function auditPilot(){return auditPilotReadiness_();}
// V3.4: 드라이브 부재·문앞 사진 이름을 '날짜 대상자명(부재)'로 바꾼다. 편집기에서 한 번 실행.
function renamePhotos(){return renameAbsencePhotos_();}
function addDeliveryTeams(){return addDeliveryTeams_();}
function issueMasterCode(){return issueMasterCode_();}
function addVisitAccount(){const m=addVisitAccount_();Logger.log(m);return m;}
function issueVisitCode(){return issueVisitCode_();}
function enableOperation(){const m=enableOperation_();Logger.log(m);return m;}
function disableOperation(){return disableOperation_();}
function openAnytime(){const m=openAnytime_();Logger.log(m);return m;}
function followSchedule(){const m=followSchedule_();Logger.log(m);return m;}
function closeService(){const m=closeService_();Logger.log(m);return m;}
function previewTrialRecords(){const m=previewTrialRecords_();Logger.log(m);return m;}
function clearTrialRecords(){clearGridCache_();const m=clearTrialRecords_();clearGridCache_();Logger.log(m);return m;}
function previewResetRecords(){const m=previewResetRecords_();Logger.log(m);return m;}
function resetAllRecords(){clearGridCache_();const m=resetAllRecords_();clearGridCache_();Logger.log(m);return m;}
function previewCompleteLastDelivery(){const m=previewCompleteLastDelivery_();Logger.log(m);return m;}
function completeLastDelivery(){clearGridCache_();const m=completeLastDelivery_();clearGridCache_();Logger.log(m);return m;}
