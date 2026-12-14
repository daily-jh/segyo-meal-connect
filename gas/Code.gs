// V0.9: isolated PoC, institution admin and explicitly enabled team modes.
const HEADERS={RECIPIENTS:['recipient_id','name','address','detail','phone','note','active','receipt_type','caseworker','contact_alternative','map_building'],VOLUNTEERS:['volunteer_id','name','team','active','code_hash','phone','organization'],SCHEDULE:['schedule_id','date','start','end','active','description'],ASSIGNMENTS:['assignment_id','schedule_id','recipient_id','volunteer_id','sequence','quantity','row_version'],DELIVERY_LOG:['request_id','assignment_id','volunteer_id','row_version','result','wellness','created_at','recipient_id','service_date','quantity','schedule_id'],MONITORING:['report_id','assignment_id','wellness','follow_up','status'],SETTINGS:['key','value'],AUDIT_LOG:['event_id','actor','action','target','outcome','timestamp']};
const SHEET_NAMES={"RECIPIENTS":"대상자관리","VOLUNTEERS":"봉사자관리","SCHEDULE":"배달일정","ASSIGNMENTS":"배달배정","DELIVERY_LOG":"배달기록","MONITORING":"안부확인","SETTINGS":"시스템설정","AUDIT_LOG":"접근기록"};
const SHEET_HEADERS={"RECIPIENTS":["대상자번호","대상자명","도로명주소","상세주소(동·호수)","연락처","배달 유의사항","이용 상태","수령 방식","담당 사회복지사","대체 연락처","지도용 동 번호"],"VOLUNTEERS":["봉사자번호","봉사자명","배달조","활동 상태","접속코드 검증값","연락처","소속"],"SCHEDULE":["일정번호","회기일","시작시간","종료시간","운영 상태","일정 내용"],"ASSIGNMENTS":["배정번호","일정번호","대상자번호","봉사자번호","방문 순서","제공 수량","수정 버전"],"DELIVERY_LOG":["요청번호","배정번호","봉사자번호","수정 버전","배달 결과","안부 확인","기록 시각","대상자번호","서비스 제공일","제공 수량","일정번호"],"MONITORING":["보고번호","배정번호","안부 확인","후속 조치","처리 상태"],"SETTINGS":["설정 항목","설정값"],"AUDIT_LOG":["기록번호","사용자","수행 업무","접근 대상","처리 결과","기록 시각"]};
const RESULT_KO={"DELIVERED_DIRECT":"전달완료(대면)","DELIVERED_CONTACTLESS":"전달완료(비대면)","DELIVERED_PROXY":"전달완료(대리수령)","VISITED":"전달완료(내방)","ABSENT":"부재·미전달","REFUSED":"수령 거부","RESCHEDULED":"재방문 예정","CANCELLED":"배달 취소"};
const WELL_KO={"UNCHECKED":"확인하지 못함","NORMAL":"특이사항 없음","FOLLOW_UP":"담당자 확인 필요","URGENT":"긴급상황"};
function sheet_(ss,key){const s=ss.getSheetByName(SHEET_NAMES[key]);if(!s)throw Error('NOT_CONFIGURED');return s;}
function decode_(map,value){return Object.keys(map).find(k=>map[k]===value)||'';}
function decodeCell_(name,key,value){if(key==='result'&&name==='DELIVERY_LOG')return decode_(RESULT_KO,value);if(key==='wellness')return decode_(WELL_KO,value);return value;}
const RESULTS=['DELIVERED_DIRECT','DELIVERED_CONTACTLESS','DELIVERED_PROXY','ABSENT','REFUSED','RESCHEDULED','CANCELLED'];
const WELL=['UNCHECKED','NORMAL','FOLLOW_UP','URGENT'];
// V1.9.1: 스크립트 속성은 읽을 때마다 구글 서비스를 부르기 때문에(로그인 한 번에 수십 번) 웹 요청 하나 동안만 한 번에 읽어 둔다.
// 쓰기는 바로 저장하고 읽어 둔 값도 같이 바꾼다. 잠금을 얻은 직후에는 다시 읽는다(기다리는 사이 다른 요청이 바꾼 값을 놓치지 않도록).
// 웹 요청 밖(편집기·트리거·시험)에서는 예전처럼 매번 읽는다.
let PROP_MAP_=null;
const PROP_WRAP_={
 raw:()=>PropertiesService.getScriptProperties(),
 getProperty:k=>{if(PROP_MAP_)return Object.prototype.hasOwnProperty.call(PROP_MAP_,k)?PROP_MAP_[k]:null;return PROP_WRAP_.raw().getProperty(k);},
 getProperties:()=>PROP_MAP_?Object.assign({},PROP_MAP_):PROP_WRAP_.raw().getProperties(),
 setProperty:(k,v)=>{PROP_WRAP_.raw().setProperty(k,v);if(PROP_MAP_)PROP_MAP_[k]=String(v);return PROP_WRAP_;},
 // V3.8.8: 두 번째 값을 비워 둔 채(undefined) 넘기면 Apps Script가 오류를 내서 운영·시간 버튼이 저장되지 않았다. 지울 때만 true를 넘긴다.
 setProperties:(o,d)=>{if(d)PROP_WRAP_.raw().setProperties(o,true);else PROP_WRAP_.raw().setProperties(o);if(PROP_MAP_){if(d)PROP_MAP_={};for(const k of Object.keys(o))PROP_MAP_[k]=String(o[k]);}return PROP_WRAP_;},
 deleteProperty:k=>{PROP_WRAP_.raw().deleteProperty(k);if(PROP_MAP_)delete PROP_MAP_[k];return PROP_WRAP_;}
};
const P=()=>PROP_WRAP_;
function propsRefresh_(){if(PROP_MAP_){try{PROP_MAP_=PROP_WRAP_.raw().getProperties();}catch(_){}}}
function withPropCache_(fn){let ok=false;try{const r=PROP_WRAP_.raw();if(typeof r.getProperties==='function'){PROP_MAP_=r.getProperties();ok=true;}}catch(_){PROP_MAP_=null;}try{return fn();}finally{if(ok)PROP_MAP_=null;}}
// 단계별 걸린 시간(밀리초). 응답의 perf에 담겨 주소 끝에 ?speed=1을 붙이면 화면 아래에 보인다. 개인정보는 들어가지 않는다.
let PERF_=null;
function perfStart_(){PERF_={t0:Date.now(),last:Date.now(),steps:[]};}
function tick_(label){if(!PERF_)return;const n=Date.now();PERF_.steps.push([label,n-PERF_.last]);PERF_.last=n;}
function perfOut_(){if(!PERF_)return null;const o={total:Date.now()-PERF_.t0,steps:PERF_.steps};PERF_=null;return o;}
// 읽기 전용 요청 하나 동안 같은 시트를 두 번 읽지 않는다.
let GRID_MEMO_=null;
// V1.9.3: 읽기 전용 요청(로그인·명단)은 시트 내용을 20초 동안 임시 저장해 시트 열기·읽기를 건너뛴다.
// 쓰기(기록·순서 변경)·편집 트리거·편집기 실행 때는 바로 비운다. 시트를 손으로 고친 값은 최대 20초 늦게 보인다.
const GRID_CACHE_SEC=20,GRID_CACHE_KEYS=['RECIPIENTS','VOLUNTEERS','ASSIGNMENTS','DELIVERY_LOG'];
function gridCacheGet_(name){try{const c=CacheService.getScriptCache().get('grid:'+name);return c?JSON.parse(c):null;}catch(_){return null;}}
function gridCachePut_(name,v){try{const j=JSON.stringify(v);if(j.length<90000)CacheService.getScriptCache().put('grid:'+name,j,GRID_CACHE_SEC);}catch(_){}}
function clearGridCache_(){try{CacheService.getScriptCache().removeAll(GRID_CACHE_KEYS.map(k=>'grid:'+k));}catch(_){}}
function lazyDb_(){return {getSheetByName:n=>db_().getSheetByName(n)};}
function gridOf_(name,s){if(GRID_MEMO_&&GRID_MEMO_[name])return GRID_MEMO_[name];if(GRID_MEMO_){const c=gridCacheGet_(name);if(c){GRID_MEMO_[name]=c;return c;}}const sh=typeof s==='function'?s():s;const v=sh.getDataRange().getDisplayValues();if(GRID_MEMO_){GRID_MEMO_[name]=v;gridCachePut_(name,v);}return v;}
function digest_(s){return Utilities.computeHmacSha256Signature(String(s),P().getProperty('PEPPER')).map(x=>(x&255).toString(16).padStart(2,'0')).join('');}
function now_(){return Date.now();}
function date_(){return Utilities.formatDate(new Date(),'Asia/Seoul','yyyy-MM-dd');}
function teamMode_(){return P().getProperty('MODE')==='INSTITUTION_TEAM'&&P().getProperty('TEAM_ACCESS_ENABLED')==='YES';}
// V1.9: 한 번 실행 안에서 스프레드시트를 여러 번 열지 않는다(요청마다 openById 3~4회 → 1회).
let DB_MEMO_=null,DB_MEMO_ID_='';
function dbCheck_(){if((P().getProperty('MODE')!=='POC_ONLY'&&!teamMode_())||String(P().getProperty('PEPPER')||'').length<32||!P().getProperty('SPREADSHEET_ID'))throw Error('NOT_CONFIGURED');}
function db_(){dbCheck_();const id=P().getProperty('SPREADSHEET_ID');if(!DB_MEMO_||DB_MEMO_ID_!==id){DB_MEMO_=SpreadsheetApp.openById(id);DB_MEMO_ID_=id;}return DB_MEMO_;}
function records_(name){const v=gridOf_(name,()=>sheet_(db_(),name));if(!v.length||SHEET_HEADERS[name].some((h,i)=>v[0][i]!==h))throw Error('NOT_CONFIGURED');const extra=teamMode_()&&name==='ASSIGNMENTS'?['확정 상태','배달팀(원본)']:teamMode_()&&name==='VOLUNTEERS'?['구분','접속코드 발급 상태']:[];if(extra.some((h,i)=>v[0][HEADERS[name].length+i]!==h))throw Error('NOT_CONFIGURED');const rows=v.slice(1).filter(r=>r[0]);if(teamMode_()&&(new Set(rows.map(r=>r[0])).size!==rows.length||rows.some(r=>/^(R|V|D|S)-DEMO-/.test(r[0])||(name==='DELIVERY_LOG'&&(/^D-DEMO-/.test(r[1])||/^R-DEMO-/.test(r[7]))))))throw Error('NOT_CONFIGURED');return rows.map(r=>Object.assign(Object.fromEntries(HEADERS[name].map((k,i)=>[k,decodeCell_(name,k,r[i]||'')])),name==='ASSIGNMENTS'&&extra.length?{confirmed:r[7]}:name==='VOLUNTEERS'&&extra.length?{issued:r[8]}:{}));}
function json_(v){return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON);}
function locked_(fn){const l=LockService.getScriptLock();if(!l.tryLock(8000))throw Error('BUSY_RETRY');try{tick_('잠금 대기');propsRefresh_();return fn();}finally{l.releaseLock();}}
function doGet(e){if(e&&e.parameter&&e.parameter.view==='team'){if(teamMode_())return HtmlService.createHtmlOutputFromFile('Team').setTitle('세교 맛-잇다 배달팀');return HtmlService.createHtmlOutput('<p>배달팀 서비스가 아직 활성화되지 않았습니다.</p>');}if(e&&e.parameter&&e.parameter.view==='admin'){try{adminIdentity_();if(teamMode_())throw Error('FORBIDDEN');if(P().getProperty('MODE')==='INSTITUTION_ADMIN')institutionDb_();else db_();return HtmlService.createHtmlOutputFromFile('Admin').setTitle('세교 맛-잇다 기관 관리자');}catch(_){return HtmlService.createHtmlOutput('<p>기관 관리자 접근이 확인되지 않았습니다.</p>');}}return json_({ok:false,error:'POST_REQUIRED'});}
function doPost(e){try{const raw=e&&e.postData&&e.postData.contents;if(!raw||raw.length>502000)throw Error('INVALID_REQUEST');const q=JSON.parse(raw);if(!q||typeof q.action!=='string'||(raw.length>5000&&q.action!=='ops.recordPhoto'))throw Error('INVALID_REQUEST');return json_({ok:true,data:route_(q)});}catch(e){const allowed=['NOT_CONFIGURED','SCHEMA_ERROR','INVALID_REQUEST','AUTH_REQUIRED','AUTH_FAILED','LOCKED','FORBIDDEN','CONFLICT','BUSY_RETRY','INVALID_RESULT','REQUEST_CONFLICT','CLOSED','OFF_HOURS','NOT_CONFIRMED','NOT_ENABLED','ORDER_CHANGED','SEQUENCE_FORMULA','NO_CHANGE','ASSIGN_FORMULA','PHOTO_NOT_CONFIGURED','PHOTO_FAILED','PHOTO_REQUIRED'];return json_({ok:false,error:allowed.includes(e.message)?e.message:'SERVER_ERROR'});}}
// V1.9: 읽기 전용 요청은 전역 잠금을 기다리지 않는다(여러 팀이 동시에 접속해도 줄 서지 않음). 기록·순서 저장·로그인(세션 발급)은 그대로 잠금 안에서 처리한다.
// 읽는 도중 다른 쪽이 시트를 고치는 아주 짧은 순간에 SCHEMA_ERROR가 나면 잠금 안에서 한 번 더 읽는다.
function readFree_(fn){try{return fn();}catch(e){if(e&&e.message==='SCHEMA_ERROR')return locked_(fn);throw e;}}
function route_(q){
 return withPropCache_(()=>{
  const timed=q.action==='auth.login'||q.action==='pilot.list';
  if(timed){perfStart_();GRID_MEMO_={};}
  try{
   const out=routeInner_(q);
   if(timed&&out&&typeof out==='object'&&out.rows){tick_('보내기 준비');out.perf=perfOut_();}
   return out;
  }finally{GRID_MEMO_=null;PERF_=null;}
 });
}
function routeInner_(q){
 if(q.action==='ops.status'){dbCheck_();return opsPublicStatus_();}
 if(q.action==='auth.login'||q.action==='pilot.list')dbCheck_();else db_();tick_('시트 열기');
 if(q.action==='auth.login'){const r=locked_(()=>login_(q.code));tick_('그 밖');if(pilotMode_()&&P().getProperty('PILOT_ENABLED')==='YES'){try{const d=readFree_(()=>pilotList_(r.id));d.token=r.token;return d;}catch(_){}}return {token:r.token};}
 if(q.action==='pilot.list')return readFree_(()=>dispatch_(q));
 // V3.8.7: 운영·시간 설정은 스크립트 속성 한 번만 바꾸므로 전역 잠금을 기다리지 않는다. 배달 중 사진·기록 저장이 잠금을 오래 잡아도 마스터 버튼이 막히지 않게(지훈 2026-12-14).
 if(q.action==='ops.setAnytime'||q.action==='ops.setOpen')return dispatch_(q);
 try{return locked_(()=>dispatch_(q));}finally{if(['ops.recordPhoto','ops.record','ops.reorder','ops.correct','ops.reassign','delivery.submit'].includes(q.action))clearGridCache_();}
}
function pilotMode_(){return teamMode_()&&P().getProperty('PILOT_ENABLED')==='YES';}
function eligibleTeam_(v){return (active_(v.active)||(pilotMode_()&&v.active==='활동 확인 필요'))&&(!teamMode_()||(/^TEAM-[0-9]{2,}$/.test(v.volunteer_id)&&v.issued==='발급 완료'&&/^[a-f0-9]{64}$/.test(v.code_hash)));}
function active_(v){return ['이용 중','활동 중','운영 중'].includes(String(v).trim());}
function session_(token){if(typeof token!=='string'||!/^([a-f0-9]{64})$/.test(token))throw Error('AUTH_REQUIRED');const k='session:'+digest_(token);const s=JSON.parse(P().getProperty(k)||'null');if(!s||s.exp<=now_()||!Number.isFinite(s.last)||now_()-s.last>=15*60*1000||!records_('VOLUNTEERS').some(v=>v.volunteer_id===s.id&&eligibleTeam_(v)&&v.code_hash===s.credential)){P().deleteProperty(k);throw Error('AUTH_REQUIRED');}s.last=now_();P().setProperty(k,JSON.stringify(s));return {id:s.id,key:k};}
function cleanupSessions_(){const p=P(),t=now_();for(const [k,v] of Object.entries(p.getProperties())){if(!k.startsWith('session:'))continue;try{const s=JSON.parse(v);if(!s||s.exp<=t||!Number.isFinite(s.last)||t-s.last>=15*60*1000)p.deleteProperty(k);}catch(_){p.deleteProperty(k);}}}
function login_(code){if(typeof code!=='string'||code.length<20||code.length>128)throw Error('AUTH_FAILED');const p=P(),g='rate:global',t=now_();const hash=digest_(code);const v=records_('VOLUNTEERS').find(x=>eligibleTeam_(x)&&x.code_hash===hash);tick_('코드 대조(명단 읽기)');if(!v){const global=JSON.parse(p.getProperty(g)||'null')||{n:0,until:0};const open=global.until>t;if(open&&global.n>=5)throw Error('LOCKED');p.setProperty(g,JSON.stringify({n:open?global.n+1:1,until:open?global.until:t+900000}));throw Error('AUTH_FAILED');}for(const [k,value] of Object.entries(p.getProperties())){if(!k.startsWith('session:'))continue;try{const o=JSON.parse(value);if(!o||o.id===v.volunteer_id||o.exp<=t||!Number.isFinite(o.last)||t-o.last>=15*60*1000)p.deleteProperty(k);}catch(_){p.deleteProperty(k);}}tick_('이전 세션 정리');const token=digest_(Utilities.getUuid()+':'+Utilities.getUuid()+':'+t);const key='session:'+digest_(token);p.setProperty(key,JSON.stringify({id:v.volunteer_id,exp:t+6*3600000,last:t,credential:v.code_hash}));tick_('세션 저장');return {token,id:v.volunteer_id};}
function fakeRecipient_(r){return /^R-DEMO-\d{2,4}$/.test(r.recipient_id)&&/^가상대상자 [가-힣]$/.test(r.name)&&/^가상로 \d{1,4}$/.test(r.address)&&/^가상아파트 \d{1,4}동 \d{1,4}호$/.test(r.detail)&&r.phone==='시연번호 없음'&&!r.contact_alternative;}
function assigned_(id){const schedules=records_('SCHEDULE').filter(s=>s.date===date_()&&active_(s.active)&&inWindow_(s)).map(s=>s.schedule_id);const all=records_('ASSIGNMENTS');const rows=all.filter(a=>a.volunteer_id===id&&schedules.includes(a.schedule_id)&&(!teamMode_()||a.confirmed==='확정'));if(teamMode_()){const pos=x=>Number.isInteger(Number(x))&&Number(x)>0;for(const a of rows){if(!pos(a.sequence)||!pos(a.quantity)||!pos(a.row_version)||all.filter(x=>x.confirmed==='확정'&&x.schedule_id===a.schedule_id&&x.recipient_id===a.recipient_id).length!==1||rows.filter(x=>x.schedule_id===a.schedule_id&&x.sequence===a.sequence).length!==1)throw Error('NOT_CONFIGURED');}}return rows;}
function inWindow_(s){const now=Utilities.formatDate(new Date(),'Asia/Seoul','HH:mm');return /^\d\d:\d\d$/.test(s.start)&&/^\d\d:\d\d$/.test(s.end)&&now>=s.start&&now<=s.end;}
function permittedRecipient_(r){return teamMode_()?(/^R-\d{4}-\d{3,}$/.test(r.recipient_id)&&!!r.name&&!!r.address&&r.receipt_type==='배달'):fakeRecipient_(r);}
function dispatch_(q){if(q.action==='auth.login'){const r=login_(q.code);if(pilotMode_()&&P().getProperty('PILOT_ENABLED')==='YES'){try{const d=pilotList_(r.id);d.token=r.token;return d;}catch(_){}}return {token:r.token};}if(q.action==='ops.status')return opsPublicStatus_();const session=session_(q.token);if(q.action==='auth.logout'){P().deleteProperty(session.key);return {done:true};}if(q.action==='pilot.list'){if(!pilotMode_())throw Error('NOT_CONFIGURED');return pilotList_(session.id);}if(q.action==='ops.recordPhoto'&&(!q.photo||!['ABSENT','DELIVERED_CONTACTLESS'].includes(q.result)))throw Error('INVALID_REQUEST');if(q.action==='ops.record'||q.action==='ops.recordPhoto'){if(!pilotMode_())throw Error('NOT_CONFIGURED');return opsRecord_(session.id,q);}if(q.action==='ops.setOpen'){if(!pilotMode_())throw Error('NOT_CONFIGURED');return opsSetOpen_(session.id,q.open);}if(q.action==='ops.reorder'){if(!pilotMode_())throw Error('NOT_CONFIGURED');return opsReorder_(session.id,q.order,q.team);}if(q.action==='route.points'){if(!pilotMode_())throw Error('NOT_CONFIGURED');return opsRoutePoints_(session.id);}if(q.action==='ops.followup'){if(!pilotMode_())throw Error('NOT_CONFIGURED');return opsFollowup_(session.id,q);}if(q.action==='ops.setAnytime'){if(!pilotMode_())throw Error('NOT_CONFIGURED');return opsSetAnytime_(session.id,q.anytime);}if(q.action==='ops.correct'){if(!pilotMode_())throw Error('NOT_CONFIGURED');return opsCorrect_(session.id,q);}if(q.action==='ops.monthly'){if(!pilotMode_())throw Error('NOT_CONFIGURED');return opsMonthlyReport_(session.id,q);}if(q.action==='ops.reassign'){if(!pilotMode_())throw Error('NOT_CONFIGURED');return opsReassign_(session.id,q);}if(!['delivery.list','delivery.submit'].includes(q.action))throw Error('FORBIDDEN');if(teamMode_()&&(pilotMode_()||P().getProperty('PRODUCTION_ENABLED')!=='YES'))throw Error('FORBIDDEN');const assigned=assigned_(session.id);if(q.action==='delivery.list'){const recipients=records_('RECIPIENTS'),logs=records_('DELIVERY_LOG');return {team:teamMode_()?records_('VOLUNTEERS').find(v=>v.volunteer_id===session.id)?.name||'배달팀':'시연 배달팀',date:date_(),rows:assigned.sort((a,b)=>String(a.schedule_id).localeCompare(String(b.schedule_id))||Number(a.sequence)-Number(b.sequence)).flatMap(a=>{const r=recipients.find(r=>r.recipient_id===a.recipient_id&&active_(r.active));if(!r)return [];if(!permittedRecipient_(r))throw Error('FORBIDDEN');const last=logs.find(l=>l.assignment_id===a.assignment_id);if(last&&!RESULTS.includes(last.result))throw Error('NOT_CONFIGURED');return [{id:a.assignment_id,schedule_id:a.schedule_id,sequence:Number(a.sequence),name:r.name,address:r.address,detail:r.detail,phone:r.phone,note:teamMode_()?'배달 시 특이사항은 담당자에게 문의하세요.':'가상 배달 유의사항',map_allowed:false,map_building:/^\d{1,4}[A-Za-z]?\s*동$/.test(r.map_building)?r.map_building:'',qty:Number(a.quantity),version:Number(a.row_version),status:last?last.result:'PENDING'}];})};}if(q.action==='delivery.submit'){const a=assigned.find(a=>a.assignment_id===q.assignment_id);if(!a||!records_('RECIPIENTS').some(r=>r.recipient_id===a.recipient_id&&active_(r.active)&&permittedRecipient_(r)))throw Error('FORBIDDEN');if(typeof q.request_id!=='string'||!/^[-a-f0-9]{36}$/.test(q.request_id)||!RESULTS.includes(q.result)||!WELL.includes(q.wellness)||(q.result!=='DELIVERED_DIRECT'&&q.wellness==='NORMAL'))throw Error('INVALID_RESULT');const logs=records_('DELIVERY_LOG');const old=logs.find(l=>l.request_id===q.request_id);if(old){if(old.assignment_id!==a.assignment_id||old.volunteer_id!==session.id||Number(old.row_version)!==q.row_version||old.result!==q.result||old.wellness!==q.wellness)throw Error('REQUEST_CONFLICT');return {saved:true,duplicate:true};}if(Number(a.row_version)!==q.row_version||logs.some(l=>l.assignment_id===a.assignment_id))throw Error('CONFLICT');const round=records_('SCHEDULE').find(s=>s.schedule_id===a.schedule_id);const qty=Number(a.quantity);if(!round||!/^\d{4}-\d{2}-\d{2}$/.test(round.date)||!Number.isInteger(qty)||qty<1)throw Error('INVALID_REQUEST');sheet_(db_(),'DELIVERY_LOG').appendRow([q.request_id,a.assignment_id,session.id,q.row_version,RESULT_KO[q.result],WELL_KO[q.wellness],Utilities.formatDate(new Date(),'Asia/Seoul',"yyyy-MM-dd'T'HH:mm:ssXXX"),a.recipient_id,round.date,qty,a.schedule_id]);SpreadsheetApp.flush();return {saved:true};}throw Error('FORBIDDEN');}

/** Manual editor initialization only. Existing institution PoC workbook, no overwrites. */
function connectExistingDemo(){
 adminIdentity_();
 const p=P(),id=p.getProperty('SPREADSHEET_ID'),code=p.getProperty('DEMO_CODE_A');
 if(p.getProperty('MODE')!=='POC_ONLY'||!id||!p.getProperty('PEPPER')||p.getProperty('PEPPER').length<32||!code||code.length<20)throw Error('Set MODE, SPREADSHEET_ID, PEPPER and DEMO_CODE_A');
 return locked_(()=>{
  const ss=db_();
  for(const [name,headers] of Object.entries(HEADERS)){
   const s=sheet_(ss,name);
   const actual=s.getRange(1,1,1,headers.length).getDisplayValues()[0];
   if(actual.some((v,i)=>v!==SHEET_HEADERS[name][i]))throw Error('Schema mismatch: '+name);
  }
  if(!ss.getSheetByName('월별실적'))throw Error('Missing monthly report');
  if(!records_('RECIPIENTS').every(fakeRecipient_))throw Error('POC_ONLY: fake data required');
  const vs=sheet_(ss,'VOLUNTEERS'),rows=records_('VOLUNTEERS');
  if(rows.length!==1||rows[0].volunteer_id!=='V-DEMO-A')throw Error('Unexpected PoC volunteer schema');
  if(rows[0].code_hash)throw Error('Already initialized; do not overwrite');
  vs.getRange(2,5).setValue(digest_(code));p.deleteProperty('DEMO_CODE_A');SpreadsheetApp.flush();
  return 'Connected PoC workbook: '+ss.getName();
 });
}

/** Admin read-only gate. Explicit Google identity and allowlist; deny on empty identity. */
function adminIdentity_(){
 const email=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase();
 const effective=String(Session.getEffectiveUser().getEmail()||'').trim().toLowerCase();
 const allow=String(P().getProperty('ADMIN_EMAILS')||'').split(',').map(v=>v.trim().toLowerCase());
 if(!email||email!==effective||!email.endsWith('@osgwc.or.kr')||!allow.includes(email))throw Error('FORBIDDEN');
 return email;
}
function adminSnapshot(year,month){
 adminIdentity_();if(P().getProperty('MODE')!=='POC_ONLY')throw Error('FORBIDDEN');
 if(!Number.isInteger(year)||year<2020||year>2100||!Number.isInteger(month)||month<1||month>12)throw Error('INVALID_REQUEST');
 return locked_(()=>{
 const ss=db_(),r=records_('RECIPIENTS'),v=records_('VOLUNTEERS'),logs=records_('DELIVERY_LOG');if(!r.every(fakeRecipient_))throw Error('FORBIDDEN');const prefix=year+'-'+String(month).padStart(2,'0');
 const l=logs.filter(x=>x.service_date.startsWith(prefix)),d=l.filter(x=>x.result.startsWith('DELIVERED_'));
 return {year,month,activeRecipients:r.filter(x=>active_(x.active)).length,activeVolunteers:v.filter(x=>active_(x.active)).length,processed:l.length,delivered:d.length,people:new Set(d.map(x=>x.recipient_id)).size,quantity:d.reduce((n,x)=>n+Number(x.quantity||0),0),volunteers:new Set(l.map(x=>x.volunteer_id)).size,followup:l.filter(x=>['FOLLOW_UP','URGENT'].includes(x.wellness)).length,trend:Array.from({length:12},(_,i)=>logs.filter(x=>x.service_date.startsWith(year+'-'+String(i+1).padStart(2,'0'))&&x.result.startsWith('DELIVERED_')).length),sheetUrl:ss.getUrl()};
 });
}


// Institution-only read mode. Public POST/volunteer routes remain POC_ONLY.
function institutionDb_(){
 adminIdentity_();
 if(P().getProperty('MODE')!=='INSTITUTION_ADMIN'||!P().getProperty('SPREADSHEET_ID'))throw Error('NOT_CONFIGURED');
 return SpreadsheetApp.openById(P().getProperty('SPREADSHEET_ID'));
}
function institutionRows_(ss,key,extra){
 const headers=SHEET_HEADERS[key].concat(extra||[]);
 const v=sheet_(ss,key).getDataRange().getDisplayValues();
 if(!v.length||headers.some((h,i)=>v[0][i]!==h))throw Error('NOT_CONFIGURED');
 return v.slice(1).filter(r=>r[0]);
}
function adminDashboardData(year,month){
 adminIdentity_();
 if(!Number.isInteger(year)||year<2020||year>2100||!Number.isInteger(month)||month<1||month>12)throw Error('INVALID_REQUEST');
 if(P().getProperty('MODE')==='POC_ONLY')return Object.assign({mode:'POC_ONLY'},adminSnapshot(year,month));
 return locked_(()=>{
  const ss=institutionDb_();
  const r=institutionRows_(ss,'RECIPIENTS',['행정동','배달팀','검수사항','원본 연번','향후 종결 안내','원본 배달 유의사항']);
  const t=institutionRows_(ss,'VOLUNTEERS',['구분','접속코드 발급 상태']);
  const a=institutionRows_(ss,'ASSIGNMENTS',['확정 상태','배달팀(원본)']);
  const s=institutionRows_(ss,'SCHEDULE',[]);
  const l=institutionRows_(ss,'DELIVERY_LOG',[]);
  const unique=rows=>new Set(rows.map(x=>x[0])).size===rows.length;
  if(![r,t,a,s,l].every(unique)||r.some(x=>/^R-DEMO-/.test(x[0]))||t.some(x=>/^V-DEMO-/.test(x[0]))||a.some(x=>/^D-DEMO-/.test(x[0]))||s.some(x=>/^S-DEMO-/.test(x[0]))||l.some(x=>/^D-DEMO-/.test(x[1])||/^R-DEMO-/.test(x[7])))throw Error('NOT_CONFIGURED');
  const rid=new Set(r.map(x=>x[0])),tid=new Set(t.map(x=>x[0])),sid=new Set(s.map(x=>x[0]));
  const invalid=a.filter(x=>!rid.has(x[2])||(x[1]&&!sid.has(x[1]))||(x[3]&&!tid.has(x[3]))||(x[7]==='확정'&&(!x[3]||!Number.isInteger(Number(x[4]))||Number(x[4])<1||!Number.isInteger(Number(x[5]))||Number(x[5])<1))).length;
  const prefix=year+'-'+String(month).padStart(2,'0'),period=l.filter(x=>String(x[8]).startsWith(prefix)),done=period.filter(x=>String(x[4]).startsWith('전달완료'));
  return {mode:'INSTITUTION_ADMIN',year,month,activeRecipients:r.filter(x=>x[6]==='이용 중').length,activeVolunteers:t.filter(x=>x[3]==='활동 중').length,registeredTeams:t.length,pendingTeams:t.filter(x=>x[3]==='활동 확인 필요').length,pendingAssignments:a.filter(x=>x[7]==='미확정').length,confirmedAssignments:a.filter(x=>x[7]==='확정').length,invalidAssignments:invalid,endingRecipients:r.filter(x=>x[15]).length,processed:period.length,delivered:done.length,people:new Set(done.map(x=>x[7])).size,quantity:done.reduce((n,x)=>n+(Number(x[9])||0),0),volunteers:new Set(period.map(x=>x[2])).size,followup:period.filter(x=>['담당자 확인 필요','긴급상황'].includes(x[5])).length,trend:Array.from({length:12},(_,i)=>l.filter(x=>String(x[8]).startsWith(year+'-'+String(i+1).padStart(2,'0'))&&String(x[4]).startsWith('전달완료')).length),recipients:r.map(x=>[x[0],x[1],x[11]||'',x[6]||'',x[12]||'',x[15]||'']),teams:t.map(x=>[x[0],x[1],x[7]||'',x[3]||'',x[8]||'']),schedules:s.filter(x=>String(x[1]).startsWith(prefix)).map(x=>[x[0],x[1],x[2],x[3],x[4]]),sheetUrl:ss.getUrl()};
 });
}

// HTMLService bridge: no credentials or personal data in public Pages.
function teamRequest(q){if(!teamMode_())return {ok:false,error:'NOT_CONFIGURED'};try{if(!q||typeof q.action!=='string'||JSON.stringify(q).length>5000)throw Error('INVALID_REQUEST');return {ok:true,data:locked_(()=>{db_();return dispatch_(q);})};}catch(e){const allowed=['NOT_CONFIGURED','SCHEMA_ERROR','INVALID_REQUEST','AUTH_REQUIRED','AUTH_FAILED','LOCKED','FORBIDDEN','CONFLICT','BUSY_RETRY','INVALID_RESULT','REQUEST_CONFLICT','CLOSED','OFF_HOURS','NOT_CONFIRMED','NOT_ENABLED','ORDER_CHANGED','SEQUENCE_FORMULA','NO_CHANGE','ASSIGN_FORMULA'];return {ok:false,error:allowed.includes(e.message)?e.message:'SERVER_ERROR'};}}
// Editor only: rotate a single code into the private issue register; never auto-activate a team.
function issueTeamCode_(){adminIdentity_();const p=P();if(p.getProperty('MODE')!=='INSTITUTION_TEAM'||String(p.getProperty('PEPPER')||'').length<32||!p.getProperty('SPREADSHEET_ID'))throw Error('NOT_CONFIGURED');const id=p.getProperty('ISSUE_TEAM_ID');if(!/^TEAM-\d{2,}$/.test(id||''))throw Error('INVALID_REQUEST');return locked_(()=>{const ss=SpreadsheetApp.openById(p.getProperty('SPREADSHEET_ID')),vs=sheet_(ss,'VOLUNTEERS'),register=ss.getSheetByName('배달팀 접속코드'),v=vs.getDataRange().getDisplayValues(),r=register&&register.getDataRange().getDisplayValues();if(!r||v[0][0]!=='봉사자번호'||v[0][4]!=='접속코드 검증값'||v[0][8]!=='접속코드 발급 상태'||r[1][0]!=='팀번호'||r[1][2]!=='예비 접속코드')throw Error('NOT_CONFIGURED');const vi=v.map((x,i)=>x[0]===id?i:-1).filter(i=>i>0),ri=r.map((x,i)=>x[0]===id?i:-1).filter(i=>i>1);if(vi.length!==1||ri.length!==1)throw Error('NOT_CONFIGURED');const code=Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'');vs.getRange(vi[0]+1,9).setValue('재발급 중');vs.getRange(vi[0]+1,5).setValue(digest_(code));register.getRange(ri[0]+1,3,1,3).setValues([['(원문 미저장)','발급 완료',date_()]]);Logger.log('['+id+'] 새 접속코드(이 화면에서만 확인, 안전하게 전달 후 실행기록 삭제): '+code);vs.getRange(vi[0]+1,9).setValue('발급 완료');p.deleteProperty('ISSUE_TEAM_ID');SpreadsheetApp.flush();return '발급 완료: '+id;});}
