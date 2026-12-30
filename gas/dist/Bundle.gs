// 자동 생성 파일 — 직접 수정하지 말고 gas/*.gs를 고친 뒤 node tools/build-gas-bundle.mjs 실행
// ===== gas/Code.gs =====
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

// ===== gas/Pilot.gs =====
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

// ===== gas/Master.gs =====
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

// ===== gas/Setup.gs =====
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

// ===== gas/Link.gs =====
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
