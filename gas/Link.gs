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
 try{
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
