// ===== V3.7 마스터 도구(지훈 팀장 "권하는거 위주로", 2026-12-13) =====
// 1) 기록 정정: 배달기록은 지우거나 고치지 않고 '정정' 줄을 뒤에 더한다(수정 버전 칸 = '정정', 봉사자번호 = TEAM-00).
//    같은 배정·같은 날짜에서는 맨 뒤 줄이 최종 기록이다. 정정 사유는 접근기록 탭에만 남긴다.
// 2) 월별 실적: 한 달 배달기록을 최종 기록 기준으로 모아 팀별·날짜별 숫자만 돌려준다(이름·주소 없음). 화면에서 결재란과 함께 인쇄.
// 3) 배정 변경: 마스터가 한 가정을 다른 배달팀으로 옮긴다. 배정 탭 봉사자번호·방문 순서·배달팀(원본), 대상자 탭 배달팀만 바꾼다.
// 4) 연속 부재: 최근 배달일 기록이 '부재·미전달' 또는 '문앞에 두고 옴'으로 2번 이상 이어진 분을 마스터 화면에 알린다.
const OPS_CORRECT_MARK='정정';
const OPS_MISSED=['부재·미전달','전달완료(비대면)'];
// 같은 배정·같은 날짜의 줄을 묶어 맨 뒤 줄을 최종으로 본다. team은 처음 기록한 팀(정정 줄은 TEAM-00이라 원래 팀을 쓴다).
function opsLatest_(grid){
 const by={},order=[];
 (grid||[]).slice(1).forEach((r,i)=>{const a=pilotClean_(r[1]),d=pilotClean_(r[8]);if(!pilotClean_(r[0])||!a||!d)return;const k=a+'|'+d;if(!by[k]){by[k]={first:r,rows:[]};order.push(k);}by[k].rows.push({row:r,index:i+1});});
 return order.map(k=>{const g=by[k],last=g.rows[g.rows.length-1];return {key:k,row:last.row,index:last.index,team:pilotClean_(g.first[2]),corrected:g.rows.length>1,superseded:g.rows.slice(0,-1).map(x=>pilotClean_(x.row[0]))};});
}
function opsSuperseded_(grid){const s={};opsLatest_(grid).forEach(x=>x.superseded.forEach(id=>{s[id]=true;}));return s;}
function opsCheckCorrect_(q){
 if(!q||typeof q.report_id!=='string'||!/^[a-f0-9-]{36}$/.test(q.report_id)||typeof q.request_id!=='string'||!/^[a-f0-9-]{36}$/.test(q.request_id)||q.request_id===q.report_id)throw Error('INVALID_REQUEST');
 if(!(RESULTS.includes(q.result)||q.result==='VISITED')||!WELL.includes(q.wellness)||(!['DELIVERED_DIRECT','VISITED'].includes(q.result)&&q.wellness==='NORMAL'))throw Error('INVALID_RESULT');
 if(typeof q.reason!=='string')throw Error('INVALID_REQUEST');const reason=q.reason.replace(/[\r\n\t]+/g,' ').trim();
 if(reason.length<2||reason.length>100)throw Error('INVALID_REQUEST');return reason;
}
// Pure part: returns the correction row to append, or {duplicate:true}.
function opsPlanCorrect_(grid,id,q,stamp){
 if(id!==PILOT_MASTER_ID)throw Error('FORBIDDEN');
 const reason=opsCheckCorrect_(q),rows=(grid||[]).slice(1);
 const again=rows.find(r=>pilotClean_(r[0])===q.request_id);
 if(again){if(pilotClean_(again[3])!==OPS_CORRECT_MARK||pilotClean_(again[4])!==RESULT_KO[q.result]||pilotClean_(again[5])!==WELL_KO[q.wellness])throw Error('REQUEST_CONFLICT');return {duplicate:true};}
 const old=rows.find(r=>pilotClean_(r[0])===q.report_id);if(!old)throw Error('FORBIDDEN');
 if(opsSuperseded_(grid)[q.report_id])throw Error('CONFLICT');
 const visit=pilotClean_(old[2])===PILOT_VISIT_ID||/^V-R-/.test(pilotClean_(old[1]));
 if(visit?!OPS_VISIT_RESULTS.includes(q.result):q.result==='VISITED')throw Error('INVALID_RESULT');
 if(pilotClean_(old[4])===RESULT_KO[q.result]&&pilotClean_(old[5])===WELL_KO[q.wellness])throw Error('NO_CHANGE');
 const row=[q.request_id,pilotClean_(old[1]),PILOT_MASTER_ID,OPS_CORRECT_MARK,RESULT_KO[q.result],WELL_KO[q.wellness],stamp,pilotClean_(old[7]),pilotClean_(old[8]),pilotClean_(old[9]),pilotClean_(old[10])];
 return {row:row,reason:reason,before:pilotClean_(old[4])+'/'+pilotClean_(old[5])};
}
function opsAudit_(ss,who,what,target,result){try{const log=sheet_(ss,'AUDIT_LOG'),h=log.getRange(1,1,1,6).getDisplayValues()[0];if(SHEET_HEADERS.AUDIT_LOG.every((x,i)=>h[i]===x))log.appendRow([Utilities.getUuid(),who,what,target,result,Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX")]);}catch(_){}}
function opsCorrect_(id,q){
 if(id!==PILOT_MASTER_ID)throw Error('FORBIDDEN');
 if(P().getProperty('PRODUCTION_ENABLED')!=='YES')throw Error('NOT_ENABLED');
 const ss=db_(),grid=opsLogGrid_(ss),plan=opsPlanCorrect_(grid,id,q,Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX"));
 if(plan.duplicate)return {saved:true,duplicate:true};
 sheet_(ss,'DELIVERY_LOG').appendRow(plan.row);SpreadsheetApp.flush();
 opsAudit_(ss,id,'기록 정정',plan.row[1]+' '+plan.row[8],plan.before+' → '+plan.row[4]+'/'+plan.row[5]+' · 사유: '+(/^[=+\-@]/.test(plan.reason)?"'"+plan.reason:plan.reason));
 return {saved:true};
}
// Pure part: monthly totals from final records only. No names, addresses or phones.
function opsMonthly_(grid,data,month){
 if(typeof month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('INVALID_REQUEST');
 const teams={};try{pilotRecords_(data.teams,'teams').forEach(t=>{teams[pilotClean_(t[0])]=pilotClean_(t[1]);});}catch(_){}
 const done=['전달완료(대면)','전달완료(비대면)','전달완료(대리수령)','전달완료(내방)'];
 const blank=()=>({records:0,delivered:0,direct:0,contactless:0,proxy:0,visited:0,absent:0,refused:0,rescheduled:0,cancelled:0,quantity:0,followUp:0,urgent:0,corrected:0});
 const add=(o,x)=>{const res=pilotClean_(x.row[4]),well=pilotClean_(x.row[5]);o.records++;if(done.includes(res)){o.delivered++;o.quantity+=Number(pilotClean_(x.row[9]))||0;}
  if(res==='전달완료(대면)')o.direct++;else if(res==='전달완료(비대면)')o.contactless++;else if(res==='전달완료(대리수령)')o.proxy++;else if(res==='전달완료(내방)')o.visited++;else if(res==='부재·미전달')o.absent++;else if(res==='수령 거부')o.refused++;else if(res==='재방문 예정')o.rescheduled++;else if(res==='배달 취소')o.cancelled++;
  if(well==='담당자 확인 필요')o.followUp++;if(well==='긴급상황')o.urgent++;if(x.corrected)o.corrected++;};
 const list=opsLatest_(grid).filter(x=>pilotClean_(x.row[8]).slice(0,7)===month);
 const total=blank(),byTeam={},byDate={},people={};
 list.forEach(x=>{add(total,x);const tid=x.team||'';(byTeam[tid]=byTeam[tid]||blank());add(byTeam[tid],x);const d=pilotClean_(x.row[8]);(byDate[d]=byDate[d]||blank());add(byDate[d],x);if(done.includes(pilotClean_(x.row[4])))people[pilotClean_(x.row[7])]=true;});
 total.people=Object.keys(people).length;
 return {month:month,total:total,
  teams:Object.keys(byTeam).sort().map(k=>Object.assign({id:k,team:teams[k]||(k===PILOT_VISIT_ID?'내방 수령':k)},byTeam[k])),
  dates:Object.keys(byDate).sort().map(k=>Object.assign({date:k},byDate[k]))};
}
function opsMonthlyReport_(id,q){
 if(id!==PILOT_MASTER_ID)throw Error('FORBIDDEN');
 if(P().getProperty('PILOT_ENABLED')!=='YES')throw Error('NOT_CONFIGURED');
 const ss=db_();return opsMonthly_(opsLogGrid_(ss),{teams:pilotGrid_(ss,'VOLUNTEERS',10)},q&&q.month);
}
// Pure part: who has missed the last N delivery days in a row (final records only, delivery teams and visit account).
function opsStreaks_(grid,data,min){
 const need=min||2,names={},teams={},by={};
 try{pilotRecords_(data.recipients,'recipients').forEach(r=>{names[pilotClean_(r[0])]={name:pilotClean_(r[1]),team:pilotClean_(r[12]),active:pilotClean_(r[6])==='이용 중'};});}catch(_){}
 try{pilotRecords_(data.teams,'teams').forEach(t=>{teams[pilotClean_(t[0])]=pilotClean_(t[1]);});}catch(_){}
 opsLatest_(grid).forEach(x=>{const rid=pilotClean_(x.row[7]);if(!rid)return;(by[rid]=by[rid]||[]).push({date:pilotClean_(x.row[8]),res:pilotClean_(x.row[4]),team:x.team});});
 const out=[];
 Object.keys(by).forEach(rid=>{const list=by[rid].sort((a,b)=>a.date.localeCompare(b.date));let n=0;for(let i=list.length-1;i>=0&&OPS_MISSED.includes(list[i].res);i--)n++;
  const who=names[rid];if(n<need||(who&&!who.active))return;const last=list[list.length-1];
  out.push({name:who?who.name:'',team:teams[last.team]||(last.team===PILOT_VISIT_ID?'내방 수령':who&&who.team)||last.team,count:n,lastDate:last.date,absent:list.slice(-n).filter(x=>x.res==='부재·미전달').length});});
 return out.sort((a,b)=>b.count-a.count||b.lastDate.localeCompare(a.lastDate)).slice(0,100);
}
// Pure part: move one household to another delivery team. Returns the cells to write.
function opsPlanReassign_(data,grid,id,q,today){
 if(id!==PILOT_MASTER_ID)throw Error('FORBIDDEN');
 if(!q||typeof q.assignment_id!=='string'||!/^[A-Za-z0-9-]{1,40}$/.test(q.assignment_id)||typeof q.team!=='string'||!/^TEAM-\d{2,}$/.test(q.team)||q.team===PILOT_MASTER_ID||q.team===PILOT_VISIT_ID)throw Error('INVALID_REQUEST');
 const teams=pilotRecords_(data.teams,'teams'),assign=pilotRecords_(data.assignments,'assignments'),recips=pilotRecords_(data.recipients,'recipients');
 const to=teams.find(t=>pilotClean_(t[0])===q.team);if(!to||!['활동 중','활동 확인 필요'].includes(pilotClean_(to[3])))throw Error('FORBIDDEN');
 const live=a=>['미확정','확정'].includes(pilotClean_(a[7]));
 const ai=data.assignments.findIndex((r,i)=>i>0&&pilotClean_(r[0])===q.assignment_id),a=ai>0?data.assignments[ai]:null;
 if(!a||!live(a))throw Error('FORBIDDEN');
 if(pilotClean_(a[3])===q.team)throw Error('NO_CHANGE');
 if((grid||[]).slice(1).some(r=>pilotClean_(r[1])===q.assignment_id&&pilotClean_(r[8])===today))throw Error('CONFLICT');
 const rid=pilotClean_(a[2]),ri=data.recipients.findIndex((r,i)=>i>0&&pilotClean_(r[0])===rid);
 if(ri<1||!recips.length)throw Error('SCHEMA_ERROR');
 const max=assign.filter(x=>pilotClean_(x[3])===q.team&&live(x)).reduce((m,x)=>Math.max(m,Number(x[4])||0),0);
 return {assignmentRow:ai+1,recipientRow:ri+1,from:pilotClean_(a[3]),team:q.team,teamName:pilotClean_(to[1]),sequence:max+1};
}
function opsReassign_(id,q){
 if(id!==PILOT_MASTER_ID)throw Error('FORBIDDEN');
 if(P().getProperty('PILOT_ENABLED')!=='YES')throw Error('NOT_CONFIGURED');
 const s=opsState_(),ss=db_(),data=pilotData_(ss),grid=s.enabled?opsLogGrid_(ss):[[]],plan=opsPlanReassign_(data,grid,id,q,s.date);
 const as=sheet_(ss,'ASSIGNMENTS'),rs=sheet_(ss,'RECIPIENTS');
 if(as.getRange(1,4).getDisplayValue()!=='봉사자번호'||as.getRange(1,5).getDisplayValue()!=='방문 순서'||as.getRange(1,9).getDisplayValue()!=='배달팀(원본)'||rs.getRange(1,13).getDisplayValue()!=='배달팀')throw Error('SCHEMA_ERROR');
 const cells=[as.getRange(plan.assignmentRow,4,1,2),as.getRange(plan.assignmentRow,9),rs.getRange(plan.recipientRow,13)];
 if(cells.some(c=>c.getFormulas().some(r=>r.some(Boolean))))throw Error('ASSIGN_FORMULA');
 cells[0].setValues([[plan.team,plan.sequence]]);cells[1].setValue(plan.teamName);cells[2].setValue(plan.teamName);SpreadsheetApp.flush();
 opsAudit_(ss,id,'배정 변경',q.assignment_id,plan.from+' → '+plan.team+' '+plan.sequence+'번');
 return {saved:true,team:plan.teamName,sequence:plan.sequence};
}

// ===== V3.9.4 지난 배달일 사후 일괄 완료(지훈 팀장, 2026-12-30) =====
// 봉사자분들께 앱 사용 안내를 하지 못해 기록 없이 배달이 끝난 날, 담당자가 '전 가정 배달 완료'를 확인한 뒤 편집기에서 한 번에 남긴다.
// 대상: 배달팀(마스터 TEAM-00·내방 TEAM-90 제외)의 '확정' 배정 가운데 그 배달일 기록이 아직 없는 집. 이미 기록된 집은 건드리지 않는다.
// 결과 = 전달완료(대면), 안부 = 확인하지 못함(실제 안부는 모르므로 지어내지 않는다). 12번째 칸에 표시를 남기고 접근기록에 한 줄을 더한다.
// 날짜 = 오늘(한국 시간) 또는 그 전의 가장 가까운 배달일(둘째·넷째 월요일). 다시 실행해도 같은 집을 두 번 기록하지 않는다.
const OPS_BULK_MARK='사후 일괄 완료(앱 사용 안내 전, 담당자 확인)';
function opsDay_(x){const m=/^(\d{4})[-.\/]\s*(\d{1,2})[-.\/]\s*(\d{1,2})\.?$/.exec(pilotClean_(x));return m?m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0'):'';}
function opsLastDeliveryDay_(now){
 let t=now.getTime()+9*3600e3;
 for(let i=0;i<40;i++,t-=864e5){const d=new Date(t),y=d.getUTCFullYear(),m=d.getUTCMonth(),dd=d.getUTCDate();if(opsIsDeliveryDay_(y,m,dd))return y+'-'+String(m+1).padStart(2,'0')+'-'+String(dd).padStart(2,'0');}
 throw Error('최근 배달일을 찾지 못했어요.');
}
// Pure part: rows to append for one delivery day.
function opsPlanCompleteDay_(data,grid,date,stamp,uuid){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('INVALID_REQUEST');
 const teams=pilotRecords_(data.teams,'teams'),assignments=pilotRecords_(data.assignments,'assignments'),done={};
 (grid||[]).slice(1).forEach(r=>{if(pilotClean_(r[0])&&opsDay_(r[8])===date)done[pilotClean_(r[1])]=true;});
 const rows=[],byTeam={};let already=0,unconfirmed=0;
 teams.forEach(t=>{
  const id=pilotClean_(t[0]);if(id===PILOT_MASTER_ID||id===PILOT_VISIT_ID||!/^TEAM-\d{2,}$/.test(id))return;
  let route;try{route=pilotRoute_(data,id);}catch(e){if(e.message==='FORBIDDEN')return;throw e;}
  route.rows.forEach(x=>{
   if(done[x.id]){already++;return;}
   if(x.assignment!=='확정'){unconfirmed++;return;}
   const a=assignments.find(r=>pilotClean_(r[0])===x.id);
   rows.push([uuid(),x.id,id,pilotClean_(a[6])||'1',RESULT_KO.DELIVERED_DIRECT,WELL_KO.UNCHECKED,stamp,pilotClean_(a[2]),date,x.quantity||'',pilotClean_(a[1]),OPS_BULK_MARK]);
   done[x.id]=true;byTeam[route.team]=(byTeam[route.team]||0)+1;
  });
 });
 return {date:date,rows:rows,byTeam:byTeam,already:already,unconfirmed:unconfirmed};
}
function opsCompleteText_(p,saved){
 const list=Object.keys(p.byTeam).map(k=>k+' '+p.byTeam[k]+'집').join(', ');
 return p.date+' 배달 '+(saved?'완료 기록 '+p.rows.length+'건을 남겼습니다':'완료로 기록할 집 '+p.rows.length+'곳')+(list?' ('+list+')':'')+
  ' · 이미 기록이 있는 집 '+p.already+'곳은 그대로'+(p.unconfirmed?' · 배정이 미확정인 '+p.unconfirmed+'곳은 빼 두었습니다(배달배정에서 확정으로 바꾼 뒤 다시 실행)':'')+
  (saved||!p.rows.length?'':' · 남기려면 completeLastDelivery를 실행하세요.');
}
function previewCompleteLastDelivery_(){adminIdentity_();const ss=db_();return opsCompleteText_(opsPlanCompleteDay_(pilotData_(ss),opsLogGrid_(ss),opsLastDeliveryDay_(new Date()),'',()=>''),false);}
function completeLastDelivery_(){
 adminIdentity_();
 return locked_(()=>{
  const ss=db_(),stamp=Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX");
  const p=opsPlanCompleteDay_(pilotData_(ss),opsLogGrid_(ss),opsLastDeliveryDay_(new Date()),stamp,()=>Utilities.getUuid());
  if(!p.rows.length)return opsCompleteText_(p,true);
  const log=sheet_(ss,'DELIVERY_LOG');p.rows.forEach(r=>log.appendRow(r));SpreadsheetApp.flush();
  opsAudit_(ss,'편집기','사후 일괄 완료','배달기록 '+p.date,p.rows.length+'건 · 사유: 봉사자 앱 사용 안내 전, 담당자가 전 가정 배달 완료 확인');
  return opsCompleteText_(p,true);
 });
}
