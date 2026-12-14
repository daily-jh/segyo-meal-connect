// V0.9.3: read-only provisional route for real-data review (no sheet writes, not counted as official results).
// Same rules as server/pilot-core.mjs pilotRoute; keep both in sync (tests/pilot-gas.test.mjs compares them).
const PILOT_HEADERS={
 recipients:['대상자번호','대상자명','도로명주소','상세주소(동·호수)','연락처','배달 유의사항','이용 상태','수령 방식','담당 사회복지사','대체 연락처','지도용 동 번호','행정동','배달팀'],
 teams:['봉사자번호','봉사자명','배달조','활동 상태','접속코드 검증값','연락처','소속','구분','접속코드 발급 상태'],
 assignments:['배정번호','일정번호','대상자번호','봉사자번호','방문 순서','제공 수량','수정 버전','확정 상태','배달팀(원본)']
};
function pilotClean_(x){return String(x==null?'':x).trim();}
// V3.3: 봉사자관리 J열 머리글이 '표시 이름'이면 그 칸을 화면에 '000 님'으로 보여 준다. 팀 이름(B열)은 배정을 잇는 기준이라 그대로 둔다.
function pilotLabel_(grid,t){if(!Array.isArray(grid)||!grid[0]||pilotClean_(grid[0][9])!=='표시 이름')return '';const v=pilotClean_(t&&t[9]).replace(/\s+/g,' ');if(!v||v.length>30)return '';return /님$/.test(v)?v:v+' 님';}
function pilotLabelled_(out,grid,t){const l=pilotLabel_(grid,t);if(l)out.label=l;return out;}
function pilotPositive_(x){const n=Number(x);return Number.isSafeInteger(n)&&n>0;}
function pilotRecords_(grid,key){
 if(!Array.isArray(grid)||!PILOT_HEADERS[key].every((h,i)=>grid[0]&&grid[0][i]===h))throw Error('SCHEMA_ERROR');
 const rows=grid.slice(1).filter(r=>pilotClean_(r[0]));
 const ids=rows.map(r=>pilotClean_(r[0]));
 if(new Set(ids).size!==rows.length||ids.some(id=>/^(R|V|D|S)-DEMO-/.test(id)))throw Error('SCHEMA_ERROR');
 return rows;
}
// V0.9.8: TEAM-00 = 배달 전용 마스터(모든 배달팀 명단 조회 전용). 직원 배달 A·B는 기존 실무자 팀 TEAM-04·TEAM-05.
const PILOT_MASTER_ID='TEAM-00';
// V1.1: TEAM-90 = 내방 전용 계정(지훈 팀장 요청, 2026-12-11). 대상자관리에서 수령 방식이 '내방'이고 이용 중인 분만 보여 주고,
// 배정 없이 복지관에서 받아 가신 것을 기록한다. 내방 대상자는 배달팀 명단에는 나오지 않는다(기존 규칙).
const PILOT_VISIT_ID='TEAM-90';
const OPS_VISIT_RESULTS=['VISITED','DELIVERED_PROXY','ABSENT','CANCELLED'];
function pilotVisitRoute_(data){
 const recipients=pilotRecords_(data.recipients,'recipients'),teams=pilotRecords_(data.teams,'teams');
 const t=teams.find(r=>pilotClean_(r[0])===PILOT_VISIT_ID);
 if(!t||!['활동 중','활동 확인 필요'].includes(pilotClean_(t[3])))throw Error('FORBIDDEN');
 const rows=recipients.filter(r=>pilotClean_(r[6])==='이용 중'&&pilotClean_(r[7])==='내방').map(r=>{
  const rid=pilotClean_(r[0]);if(!/^R-\d{4}-\d{3,}$/.test(rid)||!pilotClean_(r[1]))throw Error('SCHEMA_ERROR');
  return {id:'V-'+rid,recipient:rid,name:pilotClean_(r[1]),phone:pilotClean_(r[4]),caution:pilotClean_(r[5]).slice(0,300),area:pilotClean_(r[11]),receipt:'내방',assignment:'확정',quantity:1};
 }).sort((a,b)=>a.recipient.localeCompare(b.recipient)).map((r,i)=>Object.assign(r,{sequence:i+1}));
 return pilotLabelled_({team:pilotClean_(t[1])||'내방 수령',mode:'READ_ONLY_PILOT',visit:true,rows:rows},data.teams,t);
}
// V3.8.5: 한 팀의 팀 이름·배정이 어긋나도 마스터 화면 전체를 막지 않는다. 그 팀만 비우고 problem:'SCHEMA'로 알린다(2026-12-14 실제 운영 중 발견).
function pilotMasterRoute_(data){
 const teams=pilotRecords_(data.teams,'teams'),m=teams.find(r=>pilotClean_(r[0])===PILOT_MASTER_ID);
 if(!m||!['활동 중','활동 확인 필요'].includes(pilotClean_(m[3])))throw Error('FORBIDDEN');
 const rows=[],summary=[];
 teams.filter(t=>pilotClean_(t[0])!==PILOT_MASTER_ID&&/^TEAM-\d{2,}$/.test(pilotClean_(t[0]))&&['활동 중','활동 확인 필요'].includes(pilotClean_(t[3]))).sort((a,b)=>pilotClean_(a[0]).localeCompare(pilotClean_(b[0]))).forEach(t=>{let out;try{out=pilotRoute_(data,pilotClean_(t[0]));}catch(e){if(!e||e.message!=='SCHEMA_ERROR')throw e;if(typeof Logger!=='undefined')Logger.log('SCHEMA_ERROR team '+pilotClean_(t[0]));summary.push({id:pilotClean_(t[0]),team:pilotClean_(t[1])||pilotClean_(t[0]),kind:pilotClean_(t[7]),count:0,problem:'SCHEMA'});return;}const one={id:pilotClean_(t[0]),team:out.team,kind:pilotClean_(t[7]),count:out.rows.length};if(out.label)one.label=out.label;summary.push(one);out.rows.forEach(r=>{r.team=out.team;rows.push(r);});});
 return {team:pilotClean_(m[1])||'배달 마스터',mode:'READ_ONLY_PILOT',master:true,teams:summary,rows:rows};
}
function pilotRoute_(data,id){
 if(!/^TEAM-\d{2,}$/.test(id))throw Error('FORBIDDEN');
 if(id===PILOT_MASTER_ID)return pilotMasterRoute_(data);
 if(id===PILOT_VISIT_ID)return pilotVisitRoute_(data);
 const recipients=pilotRecords_(data.recipients,'recipients'),teams=pilotRecords_(data.teams,'teams'),assignments=pilotRecords_(data.assignments,'assignments');
 const t=teams.find(r=>pilotClean_(r[0])===id);
 if(!t||!['활동 중','활동 확인 필요'].includes(pilotClean_(t[3])))throw Error('FORBIDDEN');
 const live=a=>['미확정','확정'].includes(pilotClean_(a[7]));
 const selected=assignments.filter(a=>pilotClean_(a[3])===id&&live(a));
 const seen={},positions={};
 const rows=selected.map(a=>{
  const rid=pilotClean_(a[2]),r=recipients.find(x=>pilotClean_(x[0])===rid),seq=Number(a[4]);
  if(!r||!/^R-\d{4}-\d{3,}$/.test(rid)||!pilotPositive_(seq)||seen[rid]||positions[seq]||assignments.filter(x=>pilotClean_(x[2])===rid&&live(x)).length!==1||pilotClean_(r[12])!==pilotClean_(t[1])||pilotClean_(a[8])!==pilotClean_(t[1]))throw Error('SCHEMA_ERROR');
  seen[rid]=true;positions[seq]=true;
  if(pilotClean_(r[6])!=='이용 중'||pilotClean_(r[7])==='내방')return null;
  if(!pilotClean_(r[1])||!pilotClean_(r[2]))throw Error('SCHEMA_ERROR');
  return {id:pilotClean_(a[0]),sequence:seq,name:pilotClean_(r[1]),address:pilotClean_(r[2]),detail:pilotClean_(r[3]),phone:pilotClean_(r[4]),caution:pilotClean_(r[5]).slice(0,300),area:pilotClean_(r[11]),receipt:pilotClean_(r[7])||'확인 필요',assignment:pilotClean_(a[7]),quantity:pilotPositive_(a[5])?Number(a[5]):null,building:/^\d{1,4}[A-Za-z]?\s*동$/.test(pilotClean_(r[10]))?pilotClean_(r[10]).replace(/\s/g,''):''};
 }).filter(Boolean).sort((a,b)=>a.sequence-b.sequence);
 return pilotLabelled_({team:pilotClean_(t[1]),mode:'READ_ONLY_PILOT',rows:rows},data.teams,t);
}
function pilotGrid_(ss,key,cols){
 if(GRID_MEMO_){return gridOf_(key,()=>sheet_(ss,key)).slice(0,1000).map(r=>{const o=r.slice(0,cols);while(o.length<cols)o.push('');return o;});}
 const s=sheet_(ss,key),n=Math.min(Math.max(s.getLastRow(),1),1000),w=Math.max(1,Math.min(cols,s.getMaxColumns()));
 const g=s.getRange(1,1,n,w).getDisplayValues();return w<cols?g.map(r=>{const o=r.slice();while(o.length<cols)o.push('');return o;}):g;
}
function pilotData_(ss){return {recipients:pilotGrid_(ss,'RECIPIENTS',13),teams:pilotGrid_(ss,'VOLUNTEERS',10),assignments:pilotGrid_(ss,'ASSIGNMENTS',9)};}
// Called only after a valid team session. PILOT_ENABLED must be YES (set by the institution after approval).
// V1.0: 운영(PRODUCTION_ENABLED=YES)에서는 오늘 기록 상태를 붙이고, 미운영(SERVICE_OPEN≠YES)이면 봉사팀 화면을 닫는다(마스터는 항상 접속).
function pilotList_(id){
 if(P().getProperty('PILOT_ENABLED')!=='YES')throw Error('NOT_CONFIGURED');
 const s=opsState_();if(s.enabled&&id!==PILOT_MASTER_ID)opsGate_(s);tick_('운영 상태');
 const ss=GRID_MEMO_?lazyDb_():db_(),data=pilotData_(ss);tick_('시트 읽기');
 const out=pilotRoute_(data,id);tick_('명단 만들기');
 if(s.enabled){const lg=opsLogGridR_(ss);tick_('배달기록 읽기');opsMerge_(out,lg,s.date,id===PILOT_MASTER_ID);
  if(id===PILOT_MASTER_ID){try{out.followups=opsFollowList_(lg,opsMonGrid_(ss),data,s.date);}catch(_){out.followups={error:true,open:0,items:[]};}tick_('후속 조치');
   try{out.streaks=opsStreaks_(lg,data,2);}catch(_){out.streaks=[];}tick_('연속 부재');}}
 out.mode=s.enabled?'OPERATION':'READ_ONLY_PILOT';out.service=s;
 return out;
}

// ===== V1.0 운영: 배달 결과·안부 기록, 운영/미운영 스위치 =====
// PRODUCTION_ENABLED=YES : 기관이 편집기에서 enableOperation 실행(운영 기능 자체를 켬, 시작은 미운영).
// SERVICE_OPEN=YES/NO   : 마스터(TEAM-00) 화면의 운영·미운영 버튼이 바꾼다. NO이면 봉사팀은 명단을 열 수 없다.
// 기록은 배달기록 탭에 추가만 한다(수정·삭제 없음). 같은 배정은 하루 한 번만 기록되고 정정은 기관 담당자가 시트에서 한다.
const OPS_RESULT_CODE=Object.keys(RESULT_KO).reduce((m,k)=>{m[RESULT_KO[k]]=k;return m;},{});
const OPS_WELL_CODE=Object.keys(WELL_KO).reduce((m,k)=>{m[WELL_KO[k]]=k;return m;},{});
// 배달 일정(지훈 팀장 안내, 2026-12-11): 매월 둘째·넷째 월요일 09:00~18:00(한국 시간). 시간은 스크립트 속성 OPS_OPEN_HOUR/OPS_CLOSE_HOUR로 바꿀 수 있다.
// 봉사팀 화면은 마스터가 '운영'으로 켜 두었고, 지금이 배달 시간일 때만 열린다. '미운영'이면 배달 시간이어도 닫힌다.
// 마스터가 '시간 제한 없음'(SERVICE_ANYTIME=YES)을 고르면 운영 중에는 날짜·시간과 상관없이 열린다(지훈 팀장 요청, 2026-12-11).
function opsIsDeliveryDay_(y,m,d){const dow=new Date(Date.UTC(y,m,d)).getUTCDay();return dow===1&&((d>=8&&d<=14)||(d>=22&&d<=28));}
function opsWindow_(now,openHour,closeHour){
 const o=Number.isInteger(openHour)?openHour:9,c=Number.isInteger(closeHour)?closeHour:18;
 const k=new Date(now.getTime()+9*3600000),y=k.getUTCFullYear(),m=k.getUTCMonth(),d=k.getUTCDate(),h=k.getUTCHours()+k.getUTCMinutes()/60;
 const pad=n=>String(n).padStart(2,'0'),fmt=x=>x.getUTCFullYear()+'-'+pad(x.getUTCMonth()+1)+'-'+pad(x.getUTCDate());
 const today=opsIsDeliveryDay_(y,m,d),inWindow=today&&h>=o&&h<c;
 let next='';for(let i=(today&&h<c)?0:1;i<70&&!next;i++){const x=new Date(Date.UTC(y,m,d+i));if(opsIsDeliveryDay_(x.getUTCFullYear(),x.getUTCMonth(),x.getUTCDate()))next=fmt(x);}
 return {deliveryDay:today,inWindow:inWindow,next:next,hours:pad(o)+':00~'+pad(c)+':00'};
}
function opsHour_(p,k,def){const raw=p.getProperty(k);if(raw==null||String(raw).trim()==='')return def;const v=Number(raw);return Number.isInteger(v)&&v>=0&&v<=24?v:def;}
function opsState_(){
 const p=P(),enabled=p.getProperty('PRODUCTION_ENABLED')==='YES',open=enabled&&p.getProperty('SERVICE_OPEN')==='YES';
 const w=opsWindow_(new Date(),opsHour_(p,'OPS_OPEN_HOUR',9),opsHour_(p,'OPS_CLOSE_HOUR',18)),anytime=enabled&&p.getProperty('SERVICE_ANYTIME')==='YES',inWindow=anytime||w.inWindow;
 return {enabled:enabled,open:open,anytime:anytime,available:open&&inWindow,deliveryDay:w.deliveryDay,inWindow:inWindow,next:w.next,hours:w.hours,changedAt:p.getProperty('SERVICE_CHANGED_AT')||'',date:date_()};
}
function opsGate_(s){if(!s.open)throw Error('CLOSED');if(!s.inWindow)throw Error('OFF_HOURS');}
function opsPublicStatus_(){const s=opsState_();return {enabled:s.enabled,open:s.open,anytime:s.anytime,available:s.available,next:s.next,hours:s.hours};}
function opsLogGridR_(ss){if(!GRID_MEMO_)return opsLogGrid_(ss);const c=gridCacheGet_('DELIVERY_LOG');if(c)return c;const g=opsLogGrid_(ss);gridCachePut_('DELIVERY_LOG',g);return g;}
function opsLogGrid_(ss){const s=sheet_(ss,'DELIVERY_LOG'),n=Math.max(s.getLastRow(),1),g=s.getRange(1,1,n,11).getDisplayValues();if(SHEET_HEADERS.DELIVERY_LOG.some((h,i)=>g[0][i]!==h))throw Error('NOT_CONFIGURED');return g;}
function opsToday_(grid,today){
 const m={};
 for(const r of grid.slice(1)){const a=pilotClean_(r[1]);if(!a||pilotClean_(r[8])!==today)continue;m[a]={id:pilotClean_(r[0]),corrected:pilotClean_(r[3])==='정정',status:OPS_RESULT_CODE[pilotClean_(r[4])]||'RECORDED',wellness:OPS_WELL_CODE[pilotClean_(r[5])]||'',at:pilotClean_(r[6]).slice(11,16)};}
 return m;
}
function opsMerge_(out,grid,today,master){
 const m=opsToday_(grid,today);
 for(const r of out.rows){const x=m[r.id];r.status=x?x.status:'PENDING';r.wellness=x?x.wellness:'';r.recordedAt=x?x.at:'';if(master){r.reportId=x?x.id:'';r.corrected=!!(x&&x.corrected);}}
 return out;
}
function opsCheckRecord_(q){
 if(!q||typeof q.assignment_id!=='string'||!/^[A-Za-z0-9-]{1,40}$/.test(q.assignment_id)||typeof q.request_id!=='string'||!/^[a-f0-9-]{36}$/.test(q.request_id))throw Error('INVALID_REQUEST');
 if(!(RESULTS.includes(q.result)||q.result==='VISITED')||!WELL.includes(q.wellness)||(!['DELIVERED_DIRECT','VISITED'].includes(q.result)&&q.wellness==='NORMAL'))throw Error('INVALID_RESULT');
}
// Pure part, tested without Apps Script: returns the row to append, or {duplicate:true}.
function opsPlanRecord_(data,grid,id,q,today,stamp){
 if(id===PILOT_MASTER_ID)throw Error('FORBIDDEN');
 opsCheckRecord_(q);
 const route=pilotRoute_(data,id),row=route.rows.find(r=>r.id===q.assignment_id);
 if(!row)throw Error('FORBIDDEN');
 if(route.visit?!OPS_VISIT_RESULTS.includes(q.result):q.result==='VISITED')throw Error('INVALID_RESULT');
 if(row.assignment!=='확정')throw Error('NOT_CONFIRMED');
 const a=route.visit?['','','',row.recipient,'','','1']:pilotRecords_(data.assignments,'assignments').find(x=>pilotClean_(x[0])===q.assignment_id);
 const old=grid.slice(1).find(r=>pilotClean_(r[0])===q.request_id);
 if(old){if(pilotClean_(old[1])!==q.assignment_id||pilotClean_(old[2])!==id||pilotClean_(old[4])!==RESULT_KO[q.result]||pilotClean_(old[5])!==WELL_KO[q.wellness])throw Error('REQUEST_CONFLICT');return {duplicate:true};}
 if(grid.slice(1).some(r=>pilotClean_(r[1])===q.assignment_id&&pilotClean_(r[8])===today))throw Error('CONFLICT');
 return {row:[q.request_id,q.assignment_id,id,pilotClean_(a[6])||'1',RESULT_KO[q.result],WELL_KO[q.wellness],stamp,route.visit?row.recipient:pilotClean_(a[2]),today,row.quantity||'',route.visit?'':pilotClean_(a[1])],name:row.name};
}
// V3.4: 드라이브 사진 이름 = '날짜 대상자명(부재)' 또는 '(문앞)'. 누구 사진인지 폴더에서 바로 보이게. 파일 이름에 못 쓰는 글자는 뺀다.
const OPS_PHOTO_TAG={ABSENT:'부재',DELIVERED_CONTACTLESS:'문앞'};
function opsPhotoName_(date,name,result,n){const who=pilotClean_(name).replace(/[\\/:*?"<>|#%\u0000-\u001f]/g,'').replace(/\s+/g,' ').trim().slice(0,30)||'이름 미기재';return pilotClean_(date)+' '+who+'('+(OPS_PHOTO_TAG[result]||'사진')+')'+(n>1?' '+n:'')+'.jpg';}
// V3.4: 이미 올라간 사진도 같은 규칙으로 이름을 바꾼다(편집기에서 renamePhotos 실행). 배달기록 L열 사진 주소와 대상자번호(H열)를 쓴다. 사진 내용·위치는 그대로.
function renameAbsencePhotos_(){
 adminIdentity_();const ss=db_(),log=sheet_(ss,'DELIVERY_LOG').getDataRange().getDisplayValues(),names={},back={};
 pilotRecords_(pilotGrid_(ss,'RECIPIENTS',13),'recipients').forEach(r=>{names[pilotClean_(r[0])]=pilotClean_(r[1]);});
 Object.keys(RESULT_KO).forEach(k=>{back[RESULT_KO[k]]=k;});
 let renamed=0,same=0,failed=0;
 log.slice(1).forEach(r=>{
  const url=pilotClean_(r[11]),m=/\/d\/([\w-]{20,})/.exec(url)||/[?&]id=([\w-]{20,})/.exec(url);if(!m)return;
  try{
   const f=DriveApp.getFileById(m[1]),parents=f.getParents(),folder=parents.hasNext()?parents.next():null;
   for(let n=1;n<10;n++){
    const name=opsPhotoName_(r[8],names[pilotClean_(r[7])],back[pilotClean_(r[4])],n);
    if(f.getName()===name){same++;return;}
    const clash=folder?folder.getFilesByName(name):null;if(clash&&clash.hasNext())continue;
    f.setName(name);try{f.setDescription(pilotClean_(r[0]));}catch(_){}renamed++;return;
   }
   failed++;
  }catch(_){failed++;}
 });
 const out={renamed:renamed,unchanged:same,failed:failed};Logger.log(JSON.stringify(out));return out;
}
function opsRecord_(id,q){
 const s=opsState_();if(!s.enabled)throw Error('NOT_ENABLED');opsGate_(s);
 if(P().getProperty('PILOT_ENABLED')!=='YES')throw Error('NOT_CONFIGURED');
 const ss=db_(),grid=opsLogGrid_(ss);
 const plan=opsPlanRecord_(pilotData_(ss),grid,id,q,s.date,Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX"));
 if(plan.duplicate)return {saved:true,duplicate:true};
 if(q.result==='DELIVERED_CONTACTLESS'&&(q.action!=='ops.recordPhoto'||!q.photo))throw Error('PHOTO_REQUIRED');
 const log=sheet_(ss,'DELIVERY_LOG');
 if(q.action==='ops.recordPhoto'){
  if(id===PILOT_VISIT_ID||!['ABSENT','DELIVERED_CONTACTLESS'].includes(q.result)||typeof q.photo!=='string'||q.photo.length>500000||!q.photo.startsWith('/9j/'))throw Error('INVALID_REQUEST');
  const rootId=P().getProperty('ABSENCE_PHOTO_FOLDER_ID');
  if(!rootId)throw Error('PHOTO_NOT_CONFIGURED');
  let root;try{root=DriveApp.getFolderById(rootId);}catch(_){throw Error('PHOTO_NOT_CONFIGURED');}
  const child=(parent,name)=>{
   const matches=parent.getFoldersByName(name);
   return matches.hasNext()?matches.next():parent.createFolder(name);
  };
  let file;try{
  const month=child(root,s.date.slice(0,7));
  const week=child(month,Math.ceil(Number(s.date.slice(8,10))/7)+'주차');
  // V3.4: 같은 이름이 있으면 설명(요청번호)으로 같은 기록인지 보고, 다른 기록이면 ' 2', ' 3'을 붙인다.
  for(let n=1;n<10&&!file;n++){
   const name=opsPhotoName_(s.date,plan.name,q.result,n),files=week.getFilesByName(name);
   if(!files.hasNext()){file=week.createFile(Utilities.newBlob(Utilities.base64Decode(q.photo),'image/jpeg',name));try{file.setDescription(q.request_id);}catch(_){}break;}
   const f=files.next();if(f.getDescription()===q.request_id)file=f;
  }
  if(!file)throw Error('PHOTO_FAILED');
  }catch(_){throw Error('PHOTO_FAILED');}
  log.appendRow([...plan.row,file.getUrl()]);
 }else log.appendRow(plan.row);
 SpreadsheetApp.flush();
 return {saved:true};
}
function opsSetOpen_(id,open){
 if(id!==PILOT_MASTER_ID||typeof open!=='boolean')throw Error('FORBIDDEN');
 const p=P();if(p.getProperty('PRODUCTION_ENABLED')!=='YES')throw Error('NOT_ENABLED');
 const stamp=Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX");
 p.setProperties({SERVICE_OPEN:open?'YES':'NO',SERVICE_CHANGED_AT:stamp});
 try{const ss=db_(),log=sheet_(ss,'AUDIT_LOG'),h=log.getRange(1,1,1,6).getDisplayValues()[0];if(SHEET_HEADERS.AUDIT_LOG.every((x,i)=>h[i]===x))log.appendRow([Utilities.getUuid(),id,'운영 상태 변경','봉사팀 화면',open?'운영':'미운영',stamp]);}catch(_){}
 return opsState_();
}
function opsSetAnytime_(id,anytime){
 if(id!==PILOT_MASTER_ID||typeof anytime!=='boolean')throw Error('FORBIDDEN');
 const p=P();if(p.getProperty('PRODUCTION_ENABLED')!=='YES')throw Error('NOT_ENABLED');
 const stamp=Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX");
 p.setProperties({SERVICE_ANYTIME:anytime?'YES':'NO',SERVICE_CHANGED_AT:stamp});
 try{const ss=db_(),log=sheet_(ss,'AUDIT_LOG'),h=log.getRange(1,1,1,6).getDisplayValues()[0];if(SHEET_HEADERS.AUDIT_LOG.every((x,i)=>h[i]===x))log.appendRow([Utilities.getUuid(),id,'운영 시간 변경','봉사팀 화면',anytime?'시간 제한 없음':'배달 시간에만',stamp]);}catch(_){}
 return opsState_();
}

/** Institution editor only. Read-only readiness check; never output names, addresses, or codes. */
function auditPilotReadiness_(){
 adminIdentity_();const p=P(),id=p.getProperty('SPREADSHEET_ID');if(!id)throw Error('NOT_CONFIGURED');
 const ss=SpreadsheetApp.openById(id),d={recipients:pilotGrid_(ss,'RECIPIENTS',13),teams:pilotGrid_(ss,'VOLUNTEERS',10),assignments:pilotGrid_(ss,'ASSIGNMENTS',9)};
 const errors=[],warnings=[],counts=[];let r,t,a;
 try{r=pilotRecords_(d.recipients,'recipients');t=pilotRecords_(d.teams,'teams');a=pilotRecords_(d.assignments,'assignments');}catch(_){Logger.log('SCHEMA_ERROR: header, duplicate ID or demo row');return 'SCHEMA_ERROR';}
 const ids=t.map(x=>pilotClean_(x[0])).filter(x=>x!==PILOT_MASTER_ID).sort();
 for(const team of ids){try{const out=pilotRoute_(d,team);counts.push({team:team,count:out.rows.length});if(!out.rows.length)warnings.push(team+': NO_DELIVERY');}catch(_){errors.push(team+': SCHEMA_OR_ACCESS_ERROR');}}
 if(t.some(x=>pilotClean_(x[0])===PILOT_MASTER_ID)){try{counts.push({team:PILOT_MASTER_ID,count:pilotRoute_(d,PILOT_MASTER_ID).rows.length});}catch(_){errors.push(PILOT_MASTER_ID+': SCHEMA_OR_ACCESS_ERROR');}}
 const assigned=new Set(a.map(x=>pilotClean_(x[2]))),need=r.filter(x=>pilotClean_(x[7])!=='내방');if(need.some(x=>!assigned.has(pilotClean_(x[0]))))errors.push('RECIPIENT_COVERAGE');const visits=r.filter(x=>pilotClean_(x[6])==='이용 중'&&pilotClean_(x[7])==='내방').length;if(visits&&!t.some(x=>pilotClean_(x[0])===PILOT_VISIT_ID))warnings.push('VISIT_ACCOUNT_MISSING');
 const result={recipients:r.length,teams:t.filter(x=>pilotClean_(x[0])!==PILOT_MASTER_ID).length,master:t.some(x=>pilotClean_(x[0])===PILOT_MASTER_ID),assignments:a.length,counts:counts,errors:errors,warnings:warnings,ready:errors.length===0};Logger.log(JSON.stringify(result));return JSON.stringify(result);
}

// ===== V1.4 경로: 방문 순서 바꾸기와 지도 좌표(지훈 팀장 요청, 2026-12-11) =====
// 봉사팀이 화면에서 순서를 바꾸고 '확인'을 누르면 배정 탭의 '방문 순서' 값만 바꾼다(머리글·열은 그대로).
// 팀이 이미 쓰던 순서 번호 묶음을 새 순서대로 다시 나눠 주므로, 숨은 배정(이용 중지·내방)의 번호와 겹치지 않는다.
function opsPlanReorder_(data,id,order){
 if(id===PILOT_MASTER_ID||id===PILOT_VISIT_ID)throw Error('FORBIDDEN');
 if(!Array.isArray(order)||!order.length||order.length>200||order.some(x=>typeof x!=='string'||!/^[A-Za-z0-9-]{1,40}$/.test(x))||new Set(order).size!==order.length)throw Error('INVALID_REQUEST');
 const route=pilotRoute_(data,id),ids=route.rows.map(r=>r.id);
 if(ids.length!==order.length||ids.some(x=>order.indexOf(x)<0))throw Error('ORDER_CHANGED');
 const seqs=route.rows.map(r=>r.sequence).sort((a,b)=>a-b),grid=data.assignments,changes=[];
 order.forEach((aid,i)=>{const k=grid.findIndex((r,j)=>j>0&&pilotClean_(r[0])===aid);if(k<1)throw Error('ORDER_CHANGED');if(Number(grid[k][4])!==seqs[i])changes.push({row:k+1,sequence:seqs[i]});});
 return changes;
}
// V3.8.6: 마스터(TEAM-00)는 팀번호(team)를 함께 보내 그 팀의 방문 순서를 바꾼다. 운영 시간·열림 여부와 관계없이 쓸 수 있다(팀 옮기기와 같음).
function opsReorderTarget_(id,team){
 if(id!==PILOT_MASTER_ID)return id;
 if(typeof team!=='string'||!/^TEAM-\d{2,}$/.test(team)||team===PILOT_MASTER_ID||team===PILOT_VISIT_ID)throw Error('INVALID_REQUEST');
 return team;
}
function opsReorder_(id,order,team){
 if(P().getProperty('PILOT_ENABLED')!=='YES')throw Error('NOT_CONFIGURED');
 const target=opsReorderTarget_(id,team);
 const s=opsState_();if(s.enabled&&id!==PILOT_MASTER_ID)opsGate_(s);
 const ss=db_(),changes=opsPlanReorder_(pilotData_(ss),target,order);
 if(!changes.length)return {saved:true,changed:0};
 const sh=sheet_(ss,'ASSIGNMENTS'),rows=changes.map(c=>c.row),top=Math.min.apply(null,rows),n=Math.max.apply(null,rows)-top+1;
 if(sh.getRange(1,5).getDisplayValue()!=='방문 순서')throw Error('SCHEMA_ERROR');
 const rng=sh.getRange(top,5,n,1);if(rng.getFormulas().some(r=>r[0]))throw Error('SEQUENCE_FORMULA');
 const vals=rng.getValues();for(const c of changes)vals[c.row-top][0]=c.sequence;rng.setValues(vals);SpreadsheetApp.flush();
 try{const log=sheet_(ss,'AUDIT_LOG'),h=log.getRange(1,1,1,6).getDisplayValues()[0];if(SHEET_HEADERS.AUDIT_LOG.every((x,i)=>h[i]===x))log.appendRow([Utilities.getUuid(),id,'방문 순서 변경',target===id?'배정':'배정 '+target,changes.length+'건',Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX")]);}catch(_){}
 return {saved:true,changed:changes.length};
}
// 지도에 넘기는 주소: 도로명주소(+지도용 동 번호)만. 호수·층·전화번호는 지우고, 이름은 넘기지 않는다(ops.js mapQuery와 같은 규칙).
function opsMapAddress_(r){
 let a=pilotClean_(r&&r.address).replace(/\s+/g,' ');
 if(!a||a.length>160||/[\r\n;@]|01[016789][ -]?\d{3,4}[ -]?\d{4}/.test(a))return '';
 a=a.replace(/[\s,]*(?:지하\s*)?\d+\s*층(?=\s|,|$).*$/,'').replace(/[\s,]*\d+\s*호(?=\s|,|\)|$).*$/,'').replace(/[\s,]+$/,'').trim();
 const b=pilotClean_(r&&r.building);return /^\d{1,4}[A-Za-z]?동$/.test(b)&&a.indexOf(b)<0?a+' '+b:a;
}
// 경로 지도용 좌표: Apps Script 기본 지오코더(키 없음)로 주소를 좌표로 바꾸고 6시간 캐시. 실패하면 그 집만 빠진다.
function opsRoutePoints_(id){
 if(P().getProperty('PILOT_ENABLED')!=='YES')throw Error('NOT_CONFIGURED');
 if(id===PILOT_MASTER_ID||id===PILOT_VISIT_ID)throw Error('FORBIDDEN');
 const s=opsState_();if(s.enabled)opsGate_(s);
 const out=pilotRoute_(pilotData_(db_()),id),points={};let cache=null,budget=15;
 try{cache=CacheService.getScriptCache();}catch(_){}
 for(const r of out.rows){
  const q=opsMapAddress_(r);if(!q)continue;
  const key='geo:'+Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,q));
  let v=cache?cache.get(key):null;
  if(!v&&budget-->0){try{const g=Maps.newGeocoder().setLanguage('ko').setRegion('kr').geocode(q),loc=g&&g.status==='OK'&&g.results&&g.results[0]&&g.results[0].geometry.location;v=loc?Number(loc.lat).toFixed(5)+','+Number(loc.lng).toFixed(5):'none';}catch(_){v='';}if(v&&cache)try{cache.put(key,v,21600);}catch(_){}}
  if(v&&v!=='none'){const p=v.split(',').map(Number);if(p[0]>33&&p[0]<39&&p[1]>124&&p[1]<132)points[r.id]={lat:p[0],lng:p[1]};}
 }
 return {points:points};
}
// V1.7: 시범 기록 정리(지훈 2026-12-11 결정: '배달 실적만 0', 배정 제공 수량은 그대로).
// 시범 기록 = 배달기록 탭에서 서비스일자가 배달일(매월 둘째·넷째 월요일)이 아닌 줄. 실제 배달일 기록은 절대 건드리지 않는다.
// 지운 줄은 '배달기록(시범 보관)' 탭으로 옮겨 두므로 되돌릴 수 있다. 다시 실행해도 같은 줄을 두 번 옮기지 않는다.
function opsTrialPlan_(grid){
 const rows=[],dates={};let kept=0,unknown=0;
 grid.slice(1).forEach((r,i)=>{
  if(!pilotClean_(r[0])&&!pilotClean_(r[1]))return;
  const m=/^(\d{4})[-.\/]\s*(\d{1,2})[-.\/]\s*(\d{1,2})\.?$/.exec(pilotClean_(r[8]));
  if(!m){unknown++;return;}// 날짜를 읽을 수 없는 줄은 옮기지 않고 따로 알린다.
  if(opsIsDeliveryDay_(+m[1],+m[2]-1,+m[3])){kept++;return;}
  rows.push(i+2);const k=m[1]+'-'+String(m[2]).padStart(2,'0')+'-'+String(m[3]).padStart(2,'0');dates[k]=(dates[k]||0)+1;
 });
 return {rows:rows,dates:dates,kept:kept,unknown:unknown};
}
function opsTrialText_(plan,done){
 const list=Object.keys(plan.dates).sort().map(k=>k+' '+plan.dates[k]+'건').join(', ');
 return (done?'시범 기록 '+plan.rows.length+'건을 배달기록(시범 보관) 탭으로 옮겼습니다':'시범 기록 '+plan.rows.length+'건')+(list?' ('+list+')':'')+' · 배달일 기록 '+plan.kept+'건은 그대로'+(plan.unknown?' · 서비스 제공일을 읽을 수 없는 '+plan.unknown+'건은 옮기지 않음(시트에서 확인)':'');
}
function previewTrialRecords_(){
 adminIdentity_();const ss=db_(),plan=opsTrialPlan_(opsLogGrid_(ss));
 return opsTrialText_(plan,false)+(plan.rows.length?'. 지우려면 clearTrialRecords를 실행하세요.':'. 지울 시범 기록이 없습니다.');
}
function clearTrialRecords_(){
 adminIdentity_();
 return locked_(()=>{
  const ss=db_(),sh=sheet_(ss,'DELIVERY_LOG'),grid=opsLogGrid_(ss),plan=opsTrialPlan_(grid);
  if(!plan.rows.length)return '지울 시범 기록이 없습니다. 배달일 기록 '+plan.kept+'건은 그대로';
  let box=ss.getSheetByName('배달기록(시범 보관)');
  if(!box){box=ss.insertSheet('배달기록(시범 보관)');box.getRange(1,1,1,12).setValues([SHEET_HEADERS.DELIVERY_LOG.slice(0,11).concat(['옮긴 시각'])]);}
  const stamp=Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX");
  const moved=plan.rows.map(n=>sh.getRange(n,1,1,11).getValues()[0].concat([stamp]));
  box.getRange(box.getLastRow()+1,1,moved.length,12).setValues(moved);
  plan.rows.slice().sort((a,b)=>b-a).forEach(n=>sh.deleteRow(n));
  SpreadsheetApp.flush();
  try{const log=sheet_(ss,'AUDIT_LOG'),h=log.getRange(1,1,1,6).getDisplayValues()[0];if(SHEET_HEADERS.AUDIT_LOG.every((x,i)=>h[i]===x))log.appendRow([Utilities.getUuid(),'편집기','시범 기록 정리','배달기록',moved.length+'건',stamp]);}catch(_){}
  return opsTrialText_(plan,true);
 });
}

// ===== V3.8 기록 전체 초기화(지훈 팀장 "기록 0으로 전체 초기화", 2026-12-14) =====
// 첫 배달 전에 시험 기록을 모두 비운다. 지우기 전에 탭을 통째로 복사해 '배달기록 보관 날짜 시각'처럼 남기고,
// 원래 탭은 머리줄만 두고 내용만 비운다(서식·검증·열은 그대로). 명단·배정·순서·접속코드·접근기록은 건드리지 않는다.
const RESET_KEYS=['DELIVERY_LOG','MONITORING'];
function opsResetPlan_(ss){
 return RESET_KEYS.map(k=>{
  const name=SHEET_NAMES[k],sh=ss.getSheetByName(name);
  if(!sh)return {key:k,name,sheet:null,rows:0,cols:0};
  const want=SHEET_HEADERS[k],h=sh.getRange(1,1,1,want.length).getDisplayValues()[0];
  if(want.some((x,i)=>h[i]!==x))throw Error('NOT_CONFIGURED');
  return {key:k,name,sheet:sh,rows:Math.max(sh.getLastRow()-1,0),cols:Math.max(sh.getLastColumn(),want.length)};
 });
}
function opsResetText_(plan,done,tag){
 const parts=plan.map(p=>p.name+' '+p.rows+'건').join(', ');
 const total=plan.reduce((a,p)=>a+p.rows,0);
 if(!total)return '비울 기록이 없습니다('+parts+'). 이미 0건이에요.';
 return done?'기록 '+total+'건을 비웠습니다('+parts+'). 지우기 전 내용은 '+plan.filter(p=>p.rows).map(p=>"'"+p.name+' 보관 '+tag+"'").join(', ')+' 탭에 남겼어요.'
  :'비울 기록 '+total+'건('+parts+'). 비우려면 마스터 화면에서 미운영으로 바꾼(또는 closeService) 뒤 resetAllRecords를 실행하세요.';
}
function previewResetRecords_(){adminIdentity_();return opsResetText_(opsResetPlan_(db_()),false);}
function resetAllRecords_(){
 adminIdentity_();
 if(P().getProperty('SERVICE_OPEN')==='YES')throw Error('봉사팀 화면이 열려 있어요. 마스터 화면에서 미운영으로 바꾸거나 closeService를 실행한 뒤 다시 해 주세요.');
 return locked_(()=>{
  const ss=db_(),plan=opsResetPlan_(ss);
  if(!plan.some(p=>p.rows))return opsResetText_(plan,true,'');
  const tag=Utilities.formatDate(new Date(),'Asia/Seoul','yyMMdd HHmmss');
  for(const p of plan){
   if(!p.rows)continue;
   const box=p.sheet.copyTo(ss);box.setName(p.name+' 보관 '+tag);
   if(box.getLastRow()!==p.rows+1)throw Error('RESET_COPY_FAILED');// 복사가 덜 됐으면 아무것도 비우지 않는다.
  }
  for(const p of plan)if(p.rows)p.sheet.getRange(2,1,p.rows,p.cols).clearContent();
  SpreadsheetApp.flush();
  opsAudit_(ss,'편집기','기록 전체 초기화','배달기록·안부확인',plan.map(p=>p.name+' '+p.rows+'건').join(', '));
  return opsResetText_(plan,true,tag);
 });
}

// ===== V2.7 후속 조치(지훈 팀장 "이어서 고도화", 2026-12-12) =====
// 배달기록 중 부재·수령 거부·재방문 예정이거나 안부가 '담당자 확인 필요'·'긴급상황'인 기록은 후속 조치 대상이다.
// 마스터(TEAM-00) 화면에서 날짜와 상관없이 미처리 건을 모아 보고, '확인 중'·'처리 완료'와 짧은 메모를 안부확인 탭에 남긴다.
// 보고번호 = 배달기록의 요청번호. 배달기록은 그대로 두고(추가만), 처리 상태는 안부확인 탭에만 쓴다.
const FOLLOW_RESULTS=['부재·미전달','수령 거부','재방문 예정'];
const FOLLOW_WELL=['담당자 확인 필요','긴급상황'];
const FOLLOW_STATUS=['확인 중','처리 완료'];
const FOLLOW_DONE_DAYS=14;
function opsFollowNeeded_(r){return FOLLOW_RESULTS.includes(pilotClean_(r[4]))||FOLLOW_WELL.includes(pilotClean_(r[5]));}
function opsDayNo_(iso){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(pilotClean_(iso));return m?Date.UTC(+m[1],+m[2]-1,+m[3])/86400000:NaN;}
// Pure part, tested without Apps Script.
function opsFollowList_(logGrid,monGrid,data,today){
 const mon={};(monGrid||[]).slice(1).forEach(r=>{const k=pilotClean_(r[0]);if(k)mon[k]={note:pilotClean_(r[3]),status:pilotClean_(r[4])};});
 const names={},teams={};
 try{pilotRecords_(data.recipients,'recipients').forEach(r=>{names[pilotClean_(r[0])]={name:pilotClean_(r[1]),phone:pilotClean_(r[4])};});}catch(_){}
 try{pilotRecords_(data.teams,'teams').forEach(t=>{teams[pilotClean_(t[0])]=pilotClean_(t[1]);});}catch(_){}
 const now=opsDayNo_(today),items=[],fin={},gone={};
 // V3.7 정정: 같은 배정·같은 날짜에서 뒤에 정정한 기록이 있으면 앞 기록은 빼고, 정정 기록은 원래 팀으로 보인다.
 opsLatest_(logGrid).forEach(x=>{fin[pilotClean_(x.row[0])]=x.team;x.superseded.forEach(k=>{gone[k]=true;});});
 for(const r of (logGrid||[]).slice(1)){
  const id=pilotClean_(r[0]);if(!id||gone[id]||!opsFollowNeeded_(r))continue;
  const m=mon[id]||{},status=FOLLOW_STATUS.includes(m.status)?m.status:'미처리',date=pilotClean_(r[8]);
  if(status==='처리 완료'&&!(now-opsDayNo_(date)<=FOLLOW_DONE_DAYS))continue;
  const tid=fin[id]||pilotClean_(r[2]),who=names[pilotClean_(r[7])]||{};
  items.push({id:id,date:date,teamId:tid,team:teams[tid]||(tid===PILOT_VISIT_ID?'내방 수령':tid),name:who.name||'',phone:who.phone||'',
   result:OPS_RESULT_CODE[pilotClean_(r[4])]||'RECORDED',wellness:OPS_WELL_CODE[pilotClean_(r[5])]||'',urgent:pilotClean_(r[5])==='긴급상황',status:status,note:m.note||''});
 }
 const rank=x=>x.status==='처리 완료'?2:x.urgent?0:1;
 items.sort((a,b)=>rank(a)-rank(b)||b.date.localeCompare(a.date)||a.teamId.localeCompare(b.teamId));
 return {open:items.filter(x=>x.status!=='처리 완료').length,items:items.slice(0,200)};
}
function opsFollowPlan_(logGrid,monGrid,q){
 if(!q||typeof q.report_id!=='string'||!/^[a-f0-9-]{36}$/.test(q.report_id)||!FOLLOW_STATUS.includes(q.status)||typeof q.note!=='string'||q.note.length>200)throw Error('INVALID_REQUEST');
 const log=(logGrid||[]).slice(1).find(r=>pilotClean_(r[0])===q.report_id);
 if(!log||!opsFollowNeeded_(log))throw Error('FORBIDDEN');
 const note=q.note.replace(/[\r\n\t]+/g,' ').trim(),safe=/^[=+\-@]/.test(note)?"'"+note:note;
 return {index:(monGrid||[]).findIndex((r,i)=>i>0&&pilotClean_(r[0])===q.report_id),values:[q.report_id,pilotClean_(log[1]),pilotClean_(log[5]),safe,q.status]};
}
function opsMonSheet_(ss){
 let sh=ss.getSheetByName(SHEET_NAMES.MONITORING);
 if(!sh){sh=ss.insertSheet(SHEET_NAMES.MONITORING);sh.getRange(1,1,1,5).setValues([SHEET_HEADERS.MONITORING]);return sh;}
 const h=sh.getRange(1,1,1,5).getDisplayValues()[0];
 if(SHEET_HEADERS.MONITORING.some((x,i)=>h[i]!==x)){if(sh.getLastRow()<=1&&h.every(x=>!pilotClean_(x)))sh.getRange(1,1,1,5).setValues([SHEET_HEADERS.MONITORING]);else throw Error('NOT_CONFIGURED');}
 return sh;
}
function opsMonGrid_(ss){const sh=ss.getSheetByName(SHEET_NAMES.MONITORING);if(!sh)return [SHEET_HEADERS.MONITORING];const g=sh.getDataRange().getDisplayValues();return g.length&&SHEET_HEADERS.MONITORING.every((x,i)=>g[0][i]===x)?g:[SHEET_HEADERS.MONITORING];}
function opsFollowup_(id,q){
 if(id!==PILOT_MASTER_ID)throw Error('FORBIDDEN');
 if(P().getProperty('PRODUCTION_ENABLED')!=='YES')throw Error('NOT_ENABLED');
 const ss=db_(),sh=opsMonSheet_(ss),plan=opsFollowPlan_(opsLogGrid_(ss),sh.getDataRange().getDisplayValues(),q);
 if(plan.index>0)sh.getRange(plan.index+1,1,1,5).setValues([plan.values]);else sh.appendRow(plan.values);
 try{const stamp=Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX"),log=sheet_(ss,'AUDIT_LOG'),h=log.getRange(1,1,1,6).getDisplayValues()[0];if(SHEET_HEADERS.AUDIT_LOG.every((x,i)=>h[i]===x))log.appendRow([Utilities.getUuid(),id,'후속 조치',plan.values[1],q.status,stamp]);}catch(_){}
 return {saved:true,status:q.status};
}
