// V1.2: 대상자관리 '수령 방식'(H열)을 고르면 시트 안의 연관 칸이 함께 바뀐다.
//  - 내방: 배달팀(M)=내방, 해당 대상자의 진행 중 배정(미확정·확정)은 '제외(내방)'으로 바뀌어 배달팀 명단에서 빠진다.
//  - 배달: 제외됐던 배정이 있으면 '미확정'으로 되살리고 배달팀(M)을 원래 팀으로 되돌린다. 없으면 검수사항(N)에 '배달팀 배정 필요'를 남긴다.
//  - 그 밖의 값(확인 필요 등)은 아무것도 바꾸지 않는다. 확정 상태는 자동으로 '확정'이 되지 않는다.
const LINK_EXCLUDED='제외(내방)',LINK_NEED='배달팀 배정 필요';
// 순수 계획 함수(테스트 가능): rec=대상자 행(14칸 이상), assigns=[{row,cells}] 해당 대상자의 배달배정 행.
function linkPlan_(rec,assigns,mode){
 const c=pilotClean_,live=x=>['미확정','확정'].includes(c(x.cells[7])),out={rec:{},assigns:[]};
 if(mode==='내방'){
  out.rec.M='내방';
  assigns.filter(live).forEach(x=>out.assigns.push({row:x.row,value:LINK_EXCLUDED}));
 }else if(mode==='배달'){
  const ex=assigns.filter(x=>c(x.cells[7])===LINK_EXCLUDED);
  if(ex.length){
   ex.forEach(x=>out.assigns.push({row:x.row,value:'미확정'}));
   const team=c(ex[ex.length-1].cells[8]);
   if(team&&(!c(rec[12])||c(rec[12])==='내방'))out.rec.M=team;
  }else if(!c(rec[12])||c(rec[12])==='내방'){
   out.rec.M='';
   if(!c(rec[13]).includes(LINK_NEED))out.rec.N=c(rec[13])?c(rec[13])+' / '+LINK_NEED:LINK_NEED;
  }
 }
 return out;
}
// 설치형 편집 트리거 처리기: 대상자관리 H열(수령 방식) 한 칸을 바꿀 때만 동작한다.
function onRecipientEdit(e){
 clearGridCache_();
 try{
  const r0=e&&e.range;if(r0&&r0.getNumColumns()===1&&r0.getRow()>=2&&r0.getNumRows()<=200){const n=r0.getSheet().getName(),col=r0.getColumn();
   if(n===SHEET_NAMES.ASSIGNMENTS&&col===9)return r0.getNumRows()===1?linkTeamEdit_(e):linkTeamSyncRun_(r0.getSheet().getParent(),'I',e);
   if(n===SHEET_NAMES.RECIPIENTS&&col===13)return r0.getNumRows()===1?linkTeamEdit_(e):linkTeamSyncRun_(r0.getSheet().getParent(),'M',e);}
  if(r0&&r0.getNumRows()!==1)return;
  const r=e&&e.range;if(!r||r.getNumRows()!==1||r.getNumColumns()!==1||r.getColumn()!==8||r.getRow()<2)return;
  const sh=r.getSheet();if(sh.getName()!==SHEET_NAMES.RECIPIENTS)return;
  locked_(()=>{
   const ss=sh.getParent(),row=r.getRow();
   if(sh.getRange(1,8).getDisplayValue()!=='수령 방식'||sh.getRange(1,13).getDisplayValue()!=='배달팀')throw Error('SCHEMA_ERROR');
   const rec=sh.getRange(row,1,1,14).getDisplayValues()[0],mode=pilotClean_(rec[7]),rid=pilotClean_(rec[0]);
   if(!/^R-\d{4}-\d{3,}$/.test(rid))return;
   const as=sheet_(ss,'ASSIGNMENTS'),g=as.getDataRange().getDisplayValues();
   if(PILOT_HEADERS.assignments.some((h,i)=>g[0][i]!==h))throw Error('SCHEMA_ERROR');
   const assigns=[];g.forEach((cells,i)=>{if(i>0&&pilotClean_(cells[2])===rid)assigns.push({row:i+1,cells:cells});});
   const plan=linkPlan_(rec,assigns,mode);
   if('M' in plan.rec)sh.getRange(row,13).setValue(plan.rec.M);
   if('N' in plan.rec)sh.getRange(row,14).setValue(plan.rec.N);
   plan.assigns.forEach(x=>as.getRange(x.row,8).setValue(x.value));
   if(!('M' in plan.rec)&&!('N' in plan.rec)&&!plan.assigns.length)return;
   try{const log=sheet_(ss,'AUDIT_LOG'),h=log.getRange(1,1,1,6).getDisplayValues()[0];if(SHEET_HEADERS.AUDIT_LOG.every((x,i)=>h[i]===x)){const who=(e.user&&e.user.getEmail&&e.user.getEmail())||'시트 편집';log.appendRow([Utilities.getUuid(),who,'수령 방식 연동',rid,mode+' → 배정 '+plan.assigns.length+'건',Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX")]);}}catch(_){}
  });
 }catch(err){Logger.log('LINK_ERROR '+err.message);}
}
// 편집기에서 한 번 실행(기관 계정): 수령 방식 칸을 목록(배달·내방·확인 필요)으로 바꾸고 편집 트리거를 설치한다. 다시 실행해도 중복 설치하지 않는다.
function installSheetLinks_(){
 adminIdentity_();const id=P().getProperty('SPREADSHEET_ID');if(!id)throw Error('NOT_CONFIGURED');
 const ss=SpreadsheetApp.openById(id),sh=sheet_(ss,'RECIPIENTS');
 if(sh.getRange(1,8).getDisplayValue()!=='수령 방식'||sh.getRange(1,13).getDisplayValue()!=='배달팀')throw Error('SCHEMA_ERROR');
 sh.getRange(2,8,Math.max(sh.getMaxRows()-1,1),1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['배달','내방','확인 필요'],true).setAllowInvalid(false).build());
 const has=ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='onRecipientEdit');
 if(!has)ScriptApp.newTrigger('onRecipientEdit').forSpreadsheet(ss).onEdit().create();
 return has?'수령 방식 목록 갱신(편집 연동은 이미 설치됨)':'수령 방식 목록과 편집 연동 설치 완료';
}
function removeSheetLinks_(){adminIdentity_();let n=0;ScriptApp.getProjectTriggers().forEach(t=>{if(t.getHandlerFunction()==='onRecipientEdit'){ScriptApp.deleteTrigger(t);n++;}});return '편집 연동 제거: '+n+'건';}
function installSheetLinks(){const m=installSheetLinks_();Logger.log(m);return m;}
function removeSheetLinks(){const m=removeSheetLinks_();Logger.log(m);return m;}

// V1.8: 배달배정 I열(배달팀(원본)) 또는 대상자관리 M열(배달팀)에서 팀 이름을 바꾸면 연관 칸을 함께 맞춘다(지훈 요청 2026-12-11).
//  - 배달배정: 봉사자번호(D)=새 팀 번호, 방문 순서(E)=새 팀 맨 끝, 배달팀(원본)(I)=새 팀 이름
//  - 대상자관리: 배달팀(M)=새 팀 이름
//  - 원래 팀에 남은 집은 순서를 1부터 빈틈없이 다시 매긴다(순서는 그대로).
//  봉사자관리에 없는 팀 이름이면 아무것도 바꾸지 않고 원래 값으로 되돌린다. 마스터(TEAM-00)·내방(TEAM-90)은 고를 수 없다(내방은 수령 방식으로).
function linkTeamPlan_(teams,assigns,rid,name){
 const c=pilotClean_,live=a=>['미확정','확정'].includes(c(a.cells[7]));
 const t=teams.find(x=>c(x[1])===c(name)&&/^TEAM-\d{2,}$/.test(c(x[0])));
 if(!t||[PILOT_MASTER_ID,PILOT_VISIT_ID].includes(c(t[0])))return {error:'UNKNOWN_TEAM'};
 const tid=c(t[0]),mine=assigns.filter(a=>c(a.cells[2])===rid&&live(a));
 if(mine.length!==1)return {error:mine.length?'MANY_ASSIGNMENTS':'NO_ASSIGNMENT'};
 const a=mine[0],from=c(a.cells[3]),out={team:c(t[1]),teamId:tid,rec:{M:c(t[1])},cells:[]};
 if(from===tid){if(c(a.cells[8])!==c(t[1]))out.cells.push({row:a.row,col:9,value:c(t[1])});return out;}
 const seqOf=x=>Number(c(x.cells[4]))||0;
 const max=assigns.filter(x=>x!==a&&live(x)&&c(x.cells[3])===tid).reduce((m,x)=>Math.max(m,seqOf(x)),0);
 out.cells.push({row:a.row,col:4,value:tid},{row:a.row,col:5,value:max+1},{row:a.row,col:9,value:c(t[1])});
 assigns.filter(x=>x!==a&&live(x)&&c(x.cells[3])===from).sort((x,y)=>seqOf(x)-seqOf(y)).forEach((x,i)=>{if(seqOf(x)!==i+1)out.cells.push({row:x.row,col:5,value:i+1});});
 out.from=from;out.sequence=max+1;return out;
}
function linkTeamEdit_(e){
 const r=e.range,sh=r.getSheet(),ss=sh.getParent(),row=r.getRow(),onAssign=sh.getName()===SHEET_NAMES.ASSIGNMENTS;
 const toast=m=>{try{ss.toast&&ss.toast(m,'세교 맛-잇다',6);}catch(_){}};
 try{
  locked_(()=>{
   const as=sheet_(ss,'ASSIGNMENTS'),g=as.getDataRange().getDisplayValues();
   if(PILOT_HEADERS.assignments.some((h,i)=>g[0][i]!==h))throw Error('SCHEMA_ERROR');
   const rs=sheet_(ss,'RECIPIENTS'),rg=rs.getDataRange().getDisplayValues();
   if(pilotClean_(rg[0][12])!=='배달팀')throw Error('SCHEMA_ERROR');
   const tg=sheet_(ss,'VOLUNTEERS').getDataRange().getDisplayValues();
   if(PILOT_HEADERS.teams.slice(0,2).some((h,i)=>tg[0][i]!==h))throw Error('SCHEMA_ERROR');
   const name=pilotClean_(r.getDisplayValue()),rid=pilotClean_(onAssign?g[row-1][2]:rg[row-1][0]);
   if(!/^R-\d{4}-\d{3,}$/.test(rid))return;
   if(!onAssign&&name==='내방')return;// 내방은 수령 방식(H열)이 처리한다.
   const assigns=[];g.forEach((cells,i)=>{if(i>0)assigns.push({row:i+1,cells:cells});});
   const plan=linkTeamPlan_(tg.slice(1),assigns,rid,name);
   if(plan.error){if(e.oldValue!==undefined)r.setValue(e.oldValue);toast(plan.error==='UNKNOWN_TEAM'?'봉사자관리에 없는 팀 이름이라 되돌렸어요: '+name:'진행 중 배정이 '+(plan.error==='NO_ASSIGNMENT'?'없어':'여러 건이라')+' 팀을 바꾸지 않았어요.');return;}
   plan.cells.forEach(x=>as.getRange(x.row,x.col).setValue(x.value));
   const ri=rg.findIndex((x,i)=>i>0&&pilotClean_(x[0])===rid);if(ri>0&&pilotClean_(rg[ri][12])!==plan.rec.M)rs.getRange(ri+1,13).setValue(plan.rec.M);
   if(plan.from){
    toast(plan.team+' '+plan.sequence+'번째로 옮겼어요. 앱 명단·경로에 바로 반영됩니다.');
    try{const log=sheet_(ss,'AUDIT_LOG'),h=log.getRange(1,1,1,6).getDisplayValues()[0];if(SHEET_HEADERS.AUDIT_LOG.every((x,i)=>h[i]===x)){const who=(e.user&&e.user.getEmail&&e.user.getEmail())||'시트 편집';log.appendRow([Utilities.getUuid(),who,'배달팀 변경','배정',plan.from+' → '+plan.teamId,Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX")]);}}catch(_){}
   }
  });
 }catch(err){Logger.log('TEAM_LINK_ERROR '+err.message);}
}
// V1.8: 팀별 확인 탭 '배달지_팀이름'. 배달배정·대상자관리를 수식으로 읽기만 하므로 팀·순서를 바꾸면 바로 따라 바뀐다.
// 편집기에서 buildTeamSheets를 한 번 실행(팀이 늘면 다시 실행). 기존 탭의 머리글·열은 건드리지 않는다.
function linkTeamFormula_(id){
 const A=SHEET_NAMES.ASSIGNMENTS,R=SHEET_NAMES.RECIPIENTS,key=A+'!C2:C',look=col=>'IFERROR(VLOOKUP('+key+','+R+'!A2:G,'+col+',FALSE),"")';
 return '=ARRAYFORMULA(IFERROR(SORT(FILTER({'+A+'!E2:E,'+look(2)+','+look(3)+','+look(4)+','+look(5)+','+look(6)+','+A+'!F2:F,'+A+'!H2:H,'+A+'!A2:A},'+A+'!D2:D="'+id+'",('+A+'!H2:H="확정")+('+A+'!H2:H="미확정"),'+look(7)+'="이용 중"),1,TRUE),"배정된 집이 없습니다"))';
}
function buildTeamSheets_(){
 adminIdentity_();const id=P().getProperty('SPREADSHEET_ID');if(!id)throw Error('NOT_CONFIGURED');
 const ss=SpreadsheetApp.openById(id),tg=sheet_(ss,'VOLUNTEERS').getDataRange().getDisplayValues();
 if(PILOT_HEADERS.teams.slice(0,4).some((h,i)=>tg[0][i]!==h))throw Error('SCHEMA_ERROR');
 const head=['방문 순서','대상자명','도로명주소','상세주소(동·호수)','연락처','배달 유의사항','제공 수량','확정 상태','배정번호'];
 const made=[];
 tg.slice(1).filter(t=>/^TEAM-\d{2,}$/.test(pilotClean_(t[0]))&&![PILOT_MASTER_ID,PILOT_VISIT_ID].includes(pilotClean_(t[0]))&&['활동 중','활동 확인 필요'].includes(pilotClean_(t[3]))).forEach(t=>{
  const name=('배달지_'+pilotClean_(t[1])).replace(/[\[\]\*\?\/\\:]/g,'').slice(0,90);
  let sh=ss.getSheetByName(name);if(sh){made.push(name+'(이미 있어 그대로 둠)');return;}sh=ss.insertSheet(name);sh.setTabColor('#1765bd');
  sh.getRange(1,1,1,head.length).setValues([head]).setFontWeight('bold').setBackground('#e8f1fc');
  sh.getRange(2,1,Math.max(sh.getMaxRows()-1,1),head.length).clearContent();
  sh.getRange(2,1).setFormula(linkTeamFormula_(pilotClean_(t[0])));sh.setFrozenRows(1);
  try{if(!sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).length)sh.protect().setDescription('자동 계산 탭: 배달배정·대상자관리에서 고치세요').setWarningOnly(true);}catch(_){}
  made.push(name);
 });
 return '팀별 확인 탭 '+made.length+'개: '+made.join(', ');
}
function buildTeamSheets(){const m=buildTeamSheets_();Logger.log(m);return m;}

// V1.9: 여러 칸을 한꺼번에 바꾼 경우(복사·붙여넣기, 아래로 채우기) 또는 메뉴/편집기에서 직접 실행할 때.
// source='I': 배달배정 배달팀(원본)을 기준으로, 'M': 대상자관리 배달팀을 기준으로 봉사자번호·순서·반대편 칸을 맞춘다. 이미 맞는 줄은 건드리지 않는다.
function linkTeamSync_(ss,source){
 const c=pilotClean_,as=sheet_(ss,'ASSIGNMENTS'),g=as.getDataRange().getDisplayValues();
 if(PILOT_HEADERS.assignments.some((h,i)=>g[0][i]!==h))throw Error('SCHEMA_ERROR');
 const rs=sheet_(ss,'RECIPIENTS'),rg=rs.getDataRange().getDisplayValues();
 if(c(rg[0][0])!=='대상자번호'||c(rg[0][12])!=='배달팀')throw Error('SCHEMA_ERROR');
 const tg=sheet_(ss,'VOLUNTEERS').getDataRange().getDisplayValues();
 if(PILOT_HEADERS.teams.slice(0,2).some((h,i)=>tg[0][i]!==h))throw Error('SCHEMA_ERROR');
 const teams=tg.slice(1),assigns=[];g.forEach((cells,i)=>{if(i>0)assigns.push({row:i+1,cells:cells});});
 const live=a=>['미확정','확정'].includes(c(a.cells[7])),res={moved:0,same:0,skipped:[],moves:[]};
 assigns.filter(live).forEach(a=>{
  const rid=c(a.cells[2]),ri=rg.findIndex((x,i)=>i>0&&c(x[0])===rid);if(ri<1)return;
  const name=source==='I'?c(a.cells[8]):c(rg[ri][12]);
  if(!name||name==='내방')return;
  const t=teams.find(x=>c(x[1])===name&&/^TEAM-\d{2,}$/.test(c(x[0])));
  if(t&&c(t[0])===c(a.cells[3])&&c(a.cells[8])===name&&c(rg[ri][12])===name){res.same++;return;}
  const plan=linkTeamPlan_(teams,assigns,rid,name);
  if(plan.error){res.skipped.push(rid+'('+name+')');return;}
  plan.cells.forEach(x=>{as.getRange(x.row,x.col).setValue(x.value);const row=assigns.find(y=>y.row===x.row);if(row)row.cells[x.col-1]=String(x.value);});
  if(c(rg[ri][12])!==plan.rec.M){rs.getRange(ri+1,13).setValue(plan.rec.M);rg[ri][12]=plan.rec.M;}
  if(plan.from)res.moves.push(plan.from+' → '+plan.teamId);
  res.moved++;
 });
 res.text='배달팀 변경 반영 '+res.moved+'건'+(res.skipped.length?' · 봉사자관리에 없는 팀이라 건너뜀 '+res.skipped.length+'건('+res.skipped.slice(0,5).join(', ')+')':'')+(res.moved?' · 앱 명단·경로에 바로 반영됩니다.':'');
 return res;
}
function linkTeamSyncRun_(ss,source,e){
 try{
  const res=locked_(()=>linkTeamSync_(ss,source));
  try{if(res.moved&&ss.toast)ss.toast(res.text,'세교 맛-잇다',8);}catch(_){}
  if(res.moved){try{const log=sheet_(ss,'AUDIT_LOG'),h=log.getRange(1,1,1,6).getDisplayValues()[0];if(SHEET_HEADERS.AUDIT_LOG.every((x,i)=>h[i]===x)){const who=(e&&e.user&&e.user.getEmail&&e.user.getEmail())||'시트 편집';log.appendRow([Utilities.getUuid(),who,'배달팀 일괄 변경','배정',res.moved+'건',Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX")]);}}catch(_){}}
  return res;
 }catch(err){Logger.log('TEAM_SYNC_ERROR '+err.message);}
}
function syncTeamsFromAssignments_(){adminIdentity_();const id=P().getProperty('SPREADSHEET_ID');if(!id)throw Error('NOT_CONFIGURED');const r=locked_(()=>linkTeamSync_(SpreadsheetApp.openById(id),'I'));return r.text;}
function syncTeamsFromRecipients_(){adminIdentity_();const id=P().getProperty('SPREADSHEET_ID');if(!id)throw Error('NOT_CONFIGURED');const r=locked_(()=>linkTeamSync_(SpreadsheetApp.openById(id),'M'));return r.text;}
function syncTeamsFromAssignments(){clearGridCache_();const m=syncTeamsFromAssignments_();clearGridCache_();Logger.log(m);return m;}
function syncTeamsFromRecipients(){clearGridCache_();const m=syncTeamsFromRecipients_();clearGridCache_();Logger.log(m);return m;}

// V1.9: 시트 드롭다운. 배달배정 확정 상태(H)·배달팀(원본)(I), 대상자관리 배달팀(M)을 목록에서 고르게 한다. 팀이 늘면 다시 실행한다.
// 팀 목록은 봉사자관리에서 읽되 마스터(TEAM-00)·내방(TEAM-90)은 뺀다(내방은 수령 방식에서 고름). 머리글·열 순서·값은 바꾸지 않는다.
function installSheetDropdowns_(){
 adminIdentity_();const id=P().getProperty('SPREADSHEET_ID');if(!id)throw Error('NOT_CONFIGURED');
 const ss=SpreadsheetApp.openById(id),as=sheet_(ss,'ASSIGNMENTS'),rs=sheet_(ss,'RECIPIENTS'),vs=sheet_(ss,'VOLUNTEERS');
 if(as.getRange(1,8).getDisplayValue()!=='확정 상태'||as.getRange(1,9).getDisplayValue()!=='배달팀(원본)'||rs.getRange(1,13).getDisplayValue()!=='배달팀')throw Error('SCHEMA_ERROR');
 const tg=vs.getDataRange().getDisplayValues();if(PILOT_HEADERS.teams.slice(0,4).some((h,i)=>tg[0][i]!==h))throw Error('SCHEMA_ERROR');
 const names=tg.slice(1).filter(t=>/^TEAM-\d{2,}$/.test(pilotClean_(t[0]))&&![PILOT_MASTER_ID,PILOT_VISIT_ID].includes(pilotClean_(t[0]))&&['활동 중','활동 확인 필요'].includes(pilotClean_(t[3]))).map(t=>pilotClean_(t[1])).filter(Boolean);
 if(!names.length)throw Error('NOT_CONFIGURED');
 const list=v=>SpreadsheetApp.newDataValidation().requireValueInList(v,true).setAllowInvalid(false).build(),rows=sh=>Math.max(sh.getMaxRows()-1,1);
 as.getRange(2,8,rows(as),1).setDataValidation(list(['미확정','확정',LINK_EXCLUDED]));
 as.getRange(2,9,rows(as),1).setDataValidation(list(names));
 rs.getRange(2,13,rows(rs),1).setDataValidation(list(names));
 return '드롭다운 설정: 확정 상태(미확정·확정·제외), 배달팀 '+names.length+'개('+names.join(', ')+')';
}
function installSheetDropdowns(){const m=installSheetDropdowns_();Logger.log(m);return m;}
// 시트에 붙은 스크립트라면 메뉴가 생긴다(독립 스크립트면 아무 일도 하지 않음).
function onOpen(){try{SpreadsheetApp.getUi().createMenu('세교 맛-잇다').addItem('배달팀 변경 반영 (배달배정 기준)','syncTeamsFromAssignments').addItem('배달팀 변경 반영 (대상자관리 기준)','syncTeamsFromRecipients').addSeparator().addItem('드롭다운 새로 설정','installSheetDropdowns').addItem('팀별 확인 탭 새로 만들기','buildTeamSheets').addToUi();}catch(_){}}
