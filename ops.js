'use strict';
// V1.0 세교 맛-잇다 운영 화면: 팀 접속코드로 오늘 배달 명단을 보고 배달 결과·안부를 기록한다.
// 마스터(TEAM-00)는 전체 현황과 운영·미운영 버튼을 본다. 미운영이면 봉사팀 화면은 닫힌다.
// 모든 값은 textContent로만 넣는다(HTML 문자열 삽입 금지). 접속코드·토큰은 저장하지 않는다.
const OpsApp=(()=>{
 const RESULTS=[
  ['DELIVERED_DIRECT','만나서 전달','직접 만나 전해 드렸어요'],
  ['DELIVERED_CONTACTLESS','문앞에 두고 옴','부재 등으로 문 앞에 두고 왔어요. 사진이 꼭 필요해요'],
  ['DELIVERED_PROXY','대리 수령','가족·이웃이 대신 받았어요'],
  ['ABSENT','부재·미전달','만나지 못했고 반찬도 두지 못했어요'],
  ['REFUSED','수령 거부','받지 않겠다고 하셨어요'],
  ['RESCHEDULED','재방문 예정','다른 시간에 다시 가요'],
  ['CANCELLED','배달 취소','오늘은 배달하지 않아요']
 ];
 // 내방 전용 계정(TEAM-90): 복지관에서 받아 가신 것을 기록한다.
 const VISIT_RESULTS=[
  ['VISITED','내방 수령','복지관에서 직접 받아 가셨어요'],
  ['DELIVERED_PROXY','대리 수령','가족·이웃이 대신 받아 가셨어요'],
  ['ABSENT','오지 않음','오늘 받으러 오지 않으셨어요'],
  ['CANCELLED','제공 안 함','이번에는 드리지 않아요']
 ];
 const WELLNESS=[
  ['NORMAL','특이사항 없음','건강하고 평소와 같아요'],
  ['UNCHECKED','확인하지 못함','안부를 확인하지 못했어요'],
  ['FOLLOW_UP','담당자 확인 필요','복지관이 다시 연락해 주세요'],
  ['URGENT','긴급상황','지금 바로 도움이 필요해요']
 ];
 const label=(list,code)=>(list.find(x=>x[0]===code)||[])[1]||'';
 const DELIVERED=['DELIVERED_DIRECT','DELIVERED_CONTACTLESS','DELIVERED_PROXY','VISITED'];
 const ERRORS={PHOTO_UNREADABLE:'이 사진은 이 휴대폰 브라우저에서 열 수 없는 형식이에요. 갤럭시는 카메라 설정의 \'고효율 사진\'을 끄고 찍거나, 여기서 카메라로 바로 찍어 주세요.',PHOTO_REQUIRED:'문앞에 두고 왔다면 사진을 꼭 첨부해 주세요.',PHOTO_FAILED:'사진을 처리하거나 저장하지 못했어요. 사진을 다시 선택하거나 담당자에게 문의해 주세요.',PHOTO_NOT_CONFIGURED:'기관 사진 저장 폴더 설정 또는 권한 확인이 필요해요. 담당자에게 문의해 주세요.',AUTH_REQUIRED:'다시 접속해 주세요.',AUTH_FAILED:'접속코드가 맞지 않아요. 다시 확인해 주세요.',SLOW:'서버 응답이 늦어 접속을 멈췄어요. 잠시 뒤 한 번 더 눌러 주세요.',LOCKED:'접속 시도가 너무 많아 잠시 막혔어요. 조금 뒤에 다시 해 주세요.',NOT_CONFIGURED:'기관 서버 준비가 끝나지 않았어요. 복지관에 알려 주세요.',SCHEMA_ERROR:'배정 명단 점검이 필요해요. 복지관에 알려 주세요.',SOURCE_UNAVAILABLE:'기관 자료에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.',FORBIDDEN:'이 배달지는 우리 팀 배정이 아니에요.',BUSY_RETRY:'다른 기록을 저장하는 중이에요. 잠시 뒤 다시 눌러 주세요.',CLOSED:'지금은 미운영이라 배달 화면이 닫혀 있어요.',OFF_HOURS:'배달 화면은 배달일(매월 둘째·넷째 월요일) 9시~18시에만 열려요.',NOT_CONFIRMED:'아직 확정되지 않은 배정이라 기록할 수 없어요. 복지관에 확인해 주세요.',NOT_ENABLED:'운영 기능이 아직 켜지지 않았어요.',CONFLICT:'이 배달지는 오늘 이미 기록되어 있어요.',REQUEST_CONFLICT:'같은 요청이 다른 내용으로 저장되어 있어요. 복지관에 알려 주세요.',INVALID_RESULT:'직접 만나서 전달한 경우에만 \'특이사항 없음\'을 고를 수 있어요.',INVALID_REQUEST:'요청을 다시 보내 주세요.',ORDER_CHANGED:'그사이 명단이 바뀌었어요. 새로고침한 뒤 다시 순서를 정해 주세요.',SEQUENCE_FORMULA:'방문 순서 칸에 수식이 있어 바꿀 수 없어요. 복지관에 알려 주세요.',NO_CHANGE:'바뀐 내용이 없어요. 결과나 안부를 다르게 골라 주세요.',ASSIGN_FORMULA:'배정 칸에 수식이 있어 바꿀 수 없어요. 시트에서 직접 고쳐 주세요.'};
 const isEndpoint=v=>/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(v)||/^https:\/\/[A-Za-z0-9.-]+\/meal-pilot\/api$/.test(v);
 // 순수 함수: 테스트에서 바로 부른다.
 // V3.6: 연결 문제로 못 보낸 것인지(다시 보내면 되는지) 가른다. 서버가 거절한 것은 다시 보내지 않는다.
 function isNetError(e,online){if(!e)return false;if(online===false)return true;if(['TypeError','AbortError','TimeoutError'].includes(e.name))return true;return /Failed to fetch|NetworkError|Load failed/i.test(String(e.message||''));}
 // V3.6: 아직 서버에 들어가지 않은 기록을 명단 위에 겹쳐 보여 준다. 서버에 이미 기록이 있으면 서버 것을 따른다.
 function overlayRows(rows,jobs){const list=Array.isArray(rows)?rows:[];if(!jobs||!jobs.length)return list;return list.map(r=>{const j=jobs.find(x=>x.rowId===r.id);return j&&(!r.status||r.status==='PENDING')?{...r,status:j.payload.result,wellness:j.payload.wellness,localOnly:true}:r;});}
 function progress(rows){const list=Array.isArray(rows)?rows:[];const done=list.filter(r=>r.status&&r.status!=='PENDING');return {total:list.length,done:done.length,left:list.length-done.length,delivered:done.filter(r=>DELIVERED.includes(r.status)).length,other:done.filter(r=>!DELIVERED.includes(r.status)).length,followUp:done.filter(r=>r.wellness==='FOLLOW_UP').length,urgent:done.filter(r=>r.wellness==='URGENT').length};}
 function pick(rows,filter){const list=(Array.isArray(rows)?rows:[]).slice().sort((a,b)=>a.sequence-b.sequence);if(filter==='pending')return list.filter(r=>!r.status||r.status==='PENDING');if(filter==='done')return list.filter(r=>r.status&&r.status!=='PENDING');return list;}
 function canRecord(data,r){return !!(data&&data.mode==='OPERATION'&&data.service&&data.service.available&&!data.master&&r&&r.assignment==='확정'&&(!r.status||r.status==='PENDING'));}
 function nextStop(rows){return pick(rows,'pending')[0]||null;}
 function canAdvance(data,r){return canRecord(data,r)&&!!(data.visit||nextStop(data.rows)?.id===r.id);}
 // V3.0: 결과를 고르면 안부를 미리 채운다(직접 만남은 특이사항 없음, 그 밖은 확인하지 못함). 봉사자가 바꿀 수 있다.
 function defaultWellness(result){return ['DELIVERED_DIRECT','VISITED'].includes(result)?'NORMAL':result?'UNCHECKED':'';}
 function wellnessAllowed(result,well){return !(well==='NORMAL'&&!['DELIVERED_DIRECT','VISITED'].includes(result));}
 function search(rows,q){const k=String(q||'').trim().replace(/\s/g,'');return k?(rows||[]).filter(r=>String(r.name||'').replace(/\s/g,'').includes(k)):(rows||[]);}
 function message(code){return ERRORS[code]||'잠시 문제가 생겼어요. 다시 해 보고, 계속되면 복지관에 알려 주세요.';}
 function dayText(iso){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||''));if(!m)return '';const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return (+m[2])+'월 '+(+m[3])+'일('+'일월화수목금토'[d.getUTCDay()]+')';}
 // 지도: 도로명주소와 지도용 동 번호만 지도 앱에 넘긴다(이름·호수·연락처는 넘기지 않는다).
 // 지도: 도로명주소와 지도용 동 번호만 지도 앱에 넘긴다. 호수·층은 지우고, 이름·연락처는 넘기지 않는다.
 function mapQuery(r){let addr=String(r&&r.address||'').trim().replace(/\s+/g,' ');if(!addr||addr.length>160||/[\r\n;@]|01[016789][ -]?\d{3,4}[ -]?\d{4}/.test(addr))return '';addr=addr.replace(/[\s,]*(?:지하\s*)?\d+\s*층(?=\s|,|$).*$/,'').replace(/[\s,]*\d+\s*호(?=\s|,|\)|$).*$/,'').replace(/[\s,]+$/,'').trim();if(!addr)return '';const b=String(r&&r.building||'').trim();return /^\d{1,4}[A-Za-z]?동$/.test(b)&&!addr.includes(b)?addr+' '+b:addr;}
 function navHref(r,provider,p){const q=mapQuery(r);if(!q)return '';if(provider==='tmap')return tmapUrl(r,p)||mapLinks(r).naver;if(provider==='kakao'||provider==='naver')return mapLinks(r)[provider];return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(q);}
 function mapLinks(r){const q=mapQuery(r);if(!q)return null;const e=encodeURIComponent(q);return {query:q,kakao:'https://map.kakao.com/link/search/'+e,naver:'https://map.naver.com/p/search/'+e};}
 // 다음 배달 시작(한국 시각)까지 남은 일·시간·분. 지난 시각이거나 값이 없으면 null.
 function until(next,hours,now){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(next||''));if(!m)return null;const h=/^(\d{1,2}):(\d{2})/.exec(String(hours||'09:00'))||[0,9,0];const t=Date.UTC(+m[1],+m[2]-1,+m[3],+h[1]-9,+h[2]);const left=Math.floor((t-now)/60000);if(!(left>0))return null;return {d:Math.floor(left/1440),h:Math.floor(left%1440/60),m:left%60};}
 // 경로 지도 링크: 남은 배달지를 지금 순서대로. 지도 앱에는 '대상자명(n번)'으로 보인다(주소 상세·동호수는 넘기지 않음).
 function stopName(r){const n=String(r&&r.name||'').replace(/[\/,:|<>\\]/g,' ').replace(/\s+/g,' ').trim().slice(0,20);return n?n+'('+r.sequence+'번)':r.sequence+'번';}
 function nextRouteLinks(rows,points,here){const r=nextStop(rows);if(!r||!mapQuery(r))return null;const p=points&&points[r.id],q=encodeURIComponent(mapQuery(r));const start=here?'&origin='+encodeURIComponent(here.lat+','+here.lng):'';return {google:'https://www.google.com/maps/dir/?api=1&destination='+q+start,kakao:p?'https://map.kakao.com/link/to/'+encodeURIComponent(stopName(r))+','+p.lat+','+p.lng:mapLinks(r).kakao,naver:mapLinks(r).naver};}
 function isPhone(){const n=typeof navigator!=='undefined'?navigator:null;if(!n)return true;return /Android|iPhone|iPad|iPod|Mobile/i.test(n.userAgent||'')||(n.maxTouchPoints>1&&/Mac/.test(n.platform||''));}
 // 네이버지도 웹 길찾기(PC): 좌표를 웹 메르카토르(m)로 바꿔 '/p/directions/출발/도착/경유지/car' 주소를 만든다. 이름은 '대상자명(n번)'·'내 위치'.
 function naverWeb(start,via,dest){const enc=encodeURIComponent,R=20037508.34,pt=p=>{const x=p.lng*R/180,y=Math.log(Math.tan((90+p.lat)*Math.PI/360))/(Math.PI/180)*R/180;return x.toFixed(6)+','+y.toFixed(6)+','+enc(p.n)+',,ADDRESS_POI';};return 'https://map.naver.com/p/directions/'+pt(start)+'/'+pt(dest)+'/'+(via.length?via.map(pt).join(':'):'-')+'/car';}
 // Complete route segments, with no silently omitted stops. Google mobile: 3 intermediates.
 // 티맵 앱 길안내(tmap://route). 목적지 한 곳만 넘긴다(이름(번호)과 좌표, 주소는 넘기지 않음). 출발은 티맵이 현재 위치로 잡는다.
 function tmapUrl(r,p){if(!r||!p||!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||p.lat<33||p.lat>39||p.lng<124||p.lng>132)return '';return 'tmap://route?rGoName='+encodeURIComponent(stopName(r))+'&rGoX='+p.lng+'&rGoY='+p.lat;}
 function navigationPlan(rows,points,here,provider){
  const list=pick(rows,'pending'),limit=provider==='google'?4:provider==='naver'?6:6;
  const valid=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&p.lat>=33&&p.lat<=39&&p.lng>=124&&p.lng<=132;
  if(!list.length)return {segments:[],missing:[],needsOrigin:false};
  if(provider==='tmap'){const r=list[0],url=tmapUrl(r,points&&points[r.id]);return url?{segments:[{url,web:'',sequences:[r.sequence],ids:[r.id]}],missing:[],needsOrigin:false}:{segments:[],missing:[r.sequence],needsOrigin:false};}
  const missing=list.filter(r=>!mapQuery(r)||(provider!=='google'&&!valid(points&&points[r.id]))).map(r=>r.sequence);
  const origin=valid(here)?here:null;
  if(missing.length||(!origin&&provider!=='google'))return {segments:[],missing,needsOrigin:!origin&&provider!=='google'};
  const enc=encodeURIComponent,segments=[];
  for(let i=0;i<list.length;i+=limit){
   const chunk=list.slice(i,i+limit),prev=i?list[i-1]:null,last=chunk.at(-1),via=chunk.slice(0,-1);
   let url='';
   if(provider==='google'){
    const start=prev?mapQuery(prev):origin?origin.lat+','+origin.lng:'';
    url='https://www.google.com/maps/dir/?api=1&travelmode=driving&dir_action=navigate&destination='+enc(mapQuery(last))+(start?'&origin='+enc(start):'')+(via.length?'&waypoints='+enc(via.map(mapQuery).join('|')):'');
   }else{
    const start=prev?points[prev.id]:origin,dest=points[last.id];
    if(provider==='kakao'){
     const chain=[{n:prev?stopName(prev):'내 위치',...start},...chunk.map(r=>({n:stopName(r),...points[r.id]}))];
     url='https://map.kakao.com/link/by/car/'+chain.map(p=>enc(p.n)+','+p.lat+','+p.lng).join('/');
    }else if(provider==='naver'){
     url='nmap://route/car?slat='+start.lat+'&slng='+start.lng+'&sname='+enc(prev?stopName(prev):'내 위치')+'&'+via.map((r,k)=>'v'+(k+1)+'lat='+points[r.id].lat+'&v'+(k+1)+'lng='+points[r.id].lng+'&v'+(k+1)+'name='+enc(stopName(r))).join('&')+(via.length?'&':'')+'dlat='+dest.lat+'&dlng='+dest.lng+'&dname='+enc(stopName(last))+'&appname='+enc('https://daily-jh.github.io/segyo-meal-connect/');
    }else throw Error('INVALID_PROVIDER');
   }
   const web=provider==='naver'?naverWeb({n:prev?stopName(prev):'내 위치',lat:(prev?points[prev.id]:origin).lat,lng:(prev?points[prev.id]:origin).lng},via.map(r=>({n:stopName(r),...points[r.id]})),{n:stopName(last),...points[last.id]}):'';
   segments.push({url,web,sequences:chunk.map(r=>r.sequence),ids:chunk.map(r=>r.id)});
  }
  return {segments,missing:[],needsOrigin:false};
 }
 function routeLinks(rows,points,here){
  const list=(rows||[]).filter(r=>(!r.status||r.status==='PENDING')&&mapQuery(r));if(!list.length)return null;
  const g=list.slice(0,10),last=g[g.length-1],enc=encodeURIComponent;
  let google='https://www.google.com/maps/dir/?api=1&destination='+enc(mapQuery(last));if(g.length>1)google+='&waypoints='+g.slice(0,-1).map(r=>enc(mapQuery(r))).join('%7C');
  const pts=list.filter(r=>points&&points[r.id]).slice(0,7).map(r=>({n:stopName(r),lat:points[r.id].lat,lng:points[r.id].lng}));
  let kakao='',naver='';
  if(pts.length){
   const start=here?{n:'내 위치',lat:here.lat,lng:here.lng}:null,chain=(start?[start]:[]).concat(pts).slice(0,7);
   if(chain.length>1)kakao='https://map.kakao.com/link/by/car/'+chain.map(p=>enc(p.n)+','+p.lat+','+p.lng).join('/');else kakao='https://map.kakao.com/link/to/'+enc(pts[0].n)+','+pts[0].lat+','+pts[0].lng;
   const d=pts[Math.min(pts.length,6)-1],v=pts.slice(0,Math.min(pts.length,6)-1);
   naver='nmap://route/car?'+(here?'slat='+here.lat+'&slng='+here.lng+'&sname='+enc('내 위치')+'&':'')+v.map((p,i)=>'v'+(i+1)+'lat='+p.lat+'&v'+(i+1)+'lng='+p.lng+'&v'+(i+1)+'name='+enc(p.n)).join('&')+(v.length?'&':'')+'dlat='+d.lat+'&dlng='+d.lng+'&dname='+enc(d.n)+'&appname=segyo.meal';
  }
  return {count:list.length,google,googleCount:g.length,kakao,naver,pointCount:pts.length};
 }
 function embedUrl(r,points){const p=points&&r&&points[r.id];const q=p?p.lat+','+p.lng:mapQuery(r);return q?'https://www.google.com/maps?q='+encodeURIComponent(q)+'&z=16&output=embed':'';}
 function statusText(r){if(!r.status||r.status==='PENDING')return r.assignment==='확정'?(r.receipt==='내방'?'수령 전':'배달 전'):'배정 확인 중';return (r.receipt==='내방'&&label(VISIT_RESULTS,r.status))||label(RESULTS,r.status)||'기록됨';}
 function start(){
  const $=id=>document.getElementById(id),cfg=window.MEAL_CONFIG||{},endpoint=String(cfg.pilotApi||''),configured=isEndpoint(endpoint);
  let token='',epoch=0,timer=0,warnTimer=0,busy=false,data=null,filter='pending',current=null,pending=null,wake=null,seen=null,lastNext='',draft=[],sel='',points=null,here=null,hereAt=0,page='home',pageScroll={},pointsLoading=false,orderUnverified=false,locating=false,locationHint='',locationAttempt=0,wellTouched=false;
  const nav=typeof navigator==='object'?navigator:{};
  const UNDO_MS=5000;let undoJob=null,outbox=[],flushing=false,undoTick=0,idleHold=0;
  const win=typeof window==='object'?window:{};
  const calm=()=>!!(win.matchMedia&&win.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const buzz=()=>{if(!calm()&&typeof nav.vibrate==='function')try{nav.vibrate(12);}catch{}};
  const pulse=(n,cls)=>{if(!n||!n.classList)return;n.classList.remove(cls);void n.offsetWidth;n.classList.add(cls);};
  const busyBtn=(id,on)=>{const b=$(id);if(b&&b.setAttribute)b.setAttribute('aria-busy',String(!!on));};
  const clock=()=>{const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
  function net(){const n=$('netNote');if(n)n.hidden=nav.onLine!==false;}
  async function keepAwake(){if(wake||!nav.wakeLock||!token||!data||data.master||data.mode!=='OPERATION'||document.visibilityState==='hidden')return;try{wake=await nav.wakeLock.request('screen');wake.addEventListener('release',()=>{wake=null;});}catch{wake=null;}}
  function letSleep(){if(wake){const w=wake;wake=null;w.release().catch(()=>{});}}
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;};
  const say=t=>{$('status').textContent=t;};
  const toast=t=>{if(window.MealUI&&window.MealUI.toast)window.MealUI.toast(t);else say(t);};
  const ask=o=>window.MealUI&&window.MealUI.confirm?window.MealUI.confirm(o.title,o.message,o.confirmText):Promise.resolve(window.confirm(o.title+'\n'+o.message));
  // 주소 끝에 ?speed=1을 붙이면 어디서 느린지 화면 아래에 보인다(서버 단계별 시간 + 네트워크). 개인정보는 없다.
  const SPEED=typeof location!=='undefined'&&/[?&]speed=1(?:&|$)/.test(String(location.search||''));
  function speedNote(d,t0){if(!SPEED||!d||!d.perf)return '';const sec=ms=>(ms/1000).toFixed(1),all=Date.now()-t0,sv=d.perf.total;return ' · 전체 '+sec(all)+'초 = 서버 '+sec(sv)+'초('+d.perf.steps.map(x=>x[0]+' '+sec(x[1])).join(', ')+') + 통신 '+sec(Math.max(all-sv,0))+'초';}
  async function api(action,extra={}){if(!configured)throw Error('NOT_CONFIGURED');let res;try{res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,token,...extra}),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(['auth.login','pilot.list'].includes(action)?60000:20000)});}catch(e){if(e&&(e.name==='TimeoutError'||e.name==='AbortError'))throw Error('SLOW');throw e;}const v=await res.json();if(!v.ok)throw Error(v.error||'SERVER_ERROR');return v.data;}
  function pill(state,text){const p=$('servicePill');p.dataset.state=state;p.textContent=text;}
  function showService(s){if(!s)return pill('unknown','상태 확인 불가');if(!s.enabled)return pill('pilot','조회 전용');if(!s.open)return pill('closed','미운영');if(!s.available)return pill('waiting',s.next?'다음 배달 '+dayText(s.next):'배달 시간 아님');pill('open','배달 중');}
  function hint(s){if(!s||!s.enabled)return '팀장님께 받은 팀 접속코드를 입력해 주세요.';if(!s.open)return '지금은 미운영이에요. 복지관이 운영을 시작하면 접속할 수 있어요.';if(s.anytime)return '팀 접속코드를 입력해 주세요.';if(!s.available)return '배달 화면은 배달일 '+(s.hours||'09:00~18:00')+'에 열려요.'+(s.next?' 다음 배달일은 '+dayText(s.next)+'이에요.':'');return '배달 시간이에요. 팀 접속코드를 입력해 주세요.';}
  const pages={home:'pageHome',delivery:'pageDelivery',map:'mapDialog',order:'routeDialog',records:'pageRecords'};
  function showPage(id,keep){if(orderUnverified&&id!=='order'){say('순서 저장 결과를 다시 확인한 뒤 이동해 주세요.');return;}if(!data||data.master||!pages[id]||(data.visit&&['map','order'].includes(id)))return; if(page==='order'&&page!==id&&!busy&&draft.join()!==pick(data.rows,'all').map(r=>r.id).join()){say('저장하지 않은 순서 변경은 취소되었어요.');draft=pick(data.rows,'all').map(r=>r.id);} if(page!==id){pageScroll[page]=win.scrollY||0;const PO=['home','delivery','map','order','records'];if($('teamView').dataset)$('teamView').dataset.dir=PO.indexOf(id)<PO.indexOf(page)?'back':'fwd'; if(page==='map')$('mapFrame').setAttribute('src','about:blank');page=id;}for(const [key,pid] of Object.entries(pages))$(pid).hidden=key!==id;const tab=id==='order'?'map':id;for(const b of document.querySelectorAll('.ops-page-dock [data-page-target]')){if(b.dataset.pageTarget===tab)b.setAttribute('aria-current','page');else if(b.removeAttribute)b.removeAttribute('aria-current');}if($('weather').parentNode!==$('homeWeather')&&$('homeWeather').appendChild)$('homeWeather').appendChild($('weather'));if($('teamView').dataset)$('teamView').dataset.page=id;if(!keep&&win.scrollTo)win.scrollTo(0,pageScroll[id]||0);if(win.requestAnimationFrame)win.requestAnimationFrame(alignStrips);}
  function clear(){letSleep();epoch++;if(undoJob)clearTimeout(undoJob.timer);stopTick();undoJob=null;outbox=[];flushing=false;idleHold=0;drawSendBar();token='';data=null;current=null;pending=null;seen=null;lastNext='';draft=[];sel='';points=null;here=null;page='home';pageScroll={};pointsLoading=false;orderUnverified=false;mapAt='';locating=false;locationHint='';locationAttempt++;$('routeHere').disabled=false;busyBtn('routeHere',false);$('routeHere').textContent='내 위치 확인하고 길안내';if($('absencePhoto'))$('absencePhoto').value='';$('mapFrame').setAttribute('src','about:blank');for(const id of ['mapTitle','mapCount','mapAddr','mapNote','routeGoNote','routeSequence','recordTitle','recordAddress','homeSummary','deliveryGate','doneText','leftText','deliveredText','teamName','teamDate'])$(id).textContent='';for(const id of ['homeSummary','mapStops','routeList','routeSegments','resultChoices','wellChoices'])$(id).replaceChildren();for(const id of ['mapKakao','mapNaver','mapGoogle']){$(id).setAttribute('href','');$(id).hidden=true;}for(const [key,pid] of Object.entries(pages))$(pid).hidden=key!=='home';if($('weather').parentNode===$('homeWeather')&&$('masterView').after)$('masterView').after($('weather'));clearTimeout(timer);clearTimeout(warnTimer);busy=false;const d=$('recordDialog');if(d.open)d.close();$('stops').replaceChildren();$('nextCard').replaceChildren();$('masterView').replaceChildren();$('masterView').hidden=true;$('teamView').hidden=true;$('loadingView').hidden=true;$('loginView').hidden=false;document.querySelector('main').classList.remove('admin');$('code').value='';$('code').type='password';$('codeToggle').setAttribute('aria-pressed','false');$('codeToggle').textContent='보기';$('route').replaceChildren();$('syncText').textContent='';if($('stopSearch'))$('stopSearch').value='';$('enter').disabled=!configured;}
    function idle(){clearTimeout(timer);clearTimeout(warnTimer);if(token){timer=setTimeout(async()=>{if(undoJob)commitUndo();if(outbox.length){await flushOutbox(true);if(outbox.length&&idleHold<2){idleHold++;toast('보내지 못한 기록이 있어 로그아웃을 미뤘어요. 연결되면 자동으로 보내요.');idle();return;}}logout(outbox.length?'15분 동안 조작이 없어 로그아웃했어요. 보내지 못한 기록 '+outbox.length+'건이 있어요. 복지관에 알려 주세요.':'15분 동안 조작이 없어 로그아웃했어요.');},900000);warnTimer=setTimeout(()=>toast('1분 뒤 자동으로 로그아웃돼요. 화면을 누르면 계속 쓸 수 있어요.'),840000);}}
  async function logout(note){const old=token;clear();say(note||'로그아웃했어요.');refreshStatus();if(old)try{await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'auth.logout',token:old}),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});}catch{}}
  async function safeLogout(note){if(undoJob)commitUndo();if(outbox.length){await flushOutbox(true);if(outbox.length&&!(await ask({title:'보내지 못한 기록이 있어요',message:'아직 보내지 못한 기록 '+outbox.length+'건이 있어요. 지금 로그아웃하면 이 기록은 사라져요. 그래도 로그아웃할까요?',confirmText:'로그아웃'})))return;}logout(note);}
  function fail(e){const code=e&&e.message;if(code==='AUTH_FAILED'||code==='LOCKED')pulse($('loginForm'),'is-error');if(['CLOSED','OFF_HOURS'].includes(code)&&token)return logout(message(code));if(['AUTH_REQUIRED','NOT_CONFIGURED','SCHEMA_ERROR','CLOSED','OFF_HOURS'].includes(code)){clear();refreshStatus();}say(message(code));if(data&&data.master)toast(message(code));}
  function stopCard(r,primary){
   const a=el('article','',primary?'ops-stop ops-next':'ops-stop');a.dataset.status=r.status||'PENDING';a.dataset.wellness=r.wellness||'';a.id='stop-'+r.id;
   const head=el('div','','ops-stop-head');head.append(el('span',r.sequence,'ops-seq'),el('h3',r.name),el('span',statusText(r),'ops-chip'));a.append(head);
   a.append(el('p',[r.address,r.detail].filter(Boolean).join(' '),'ops-addr'));
   // V3.9.0: 대상자관리 F열(배달 유의사항)의 현관 비밀번호·주의사항을 그 집을 맡은 팀에게만 보인다.
   if(r.caution){const c=el('p','','ops-caution');c.append(el('strong','출입·유의 '),document.createTextNode(r.caution));a.append(c);}
   const meta=el('p','','ops-meta ops-meta-row');for(const t of [r.area||'행정동 미기재','수령 '+(r.receipt||'확인 필요'),'수량 '+(r.quantity??'미정')])meta.append(el('span',t));a.append(meta);
   if(r.status&&r.status!=='PENDING'){const w=label(WELLNESS,r.wellness);a.append(el('p',(r.localOnly?'이 화면에 기록':'기록 '+(r.recordedAt||''))+(w?', 안부 '+w:''),r.wellness==='URGENT'||r.wellness==='FOLLOW_UP'?'ops-flag':'ops-meta'));if(r.localOnly){a.classList.add('is-local');a.append(el('span',undoJob&&undoJob.rowId===r.id?'5초 뒤 저장돼요':'아직 보내지 못했어요. 연결되면 보내요','ops-local'));}}
   const actions=el('div','','ops-actions');
   if(r.phone){const call=el('a','전화하기','button secondary ops-ic ops-ic-call');call.href='tel:'+String(r.phone).replace(/[^0-9+]/g,'');actions.append(call);}
   if(primary&&!(data&&data.visit)&&mapQuery(r)){const go=el('a','길안내','button secondary ops-ic ops-ic-go');go.href=navHref(r,($('routeProvider')&&$('routeProvider').value)||'naver',points&&points[r.id]);if(!/^tmap:/.test(go.href))go.target='_blank';go.rel='noopener noreferrer';go.referrerPolicy='no-referrer';go.setAttribute('aria-label',r.sequence+'번 배달지까지 길안내 열기');actions.append(go);}
   if(mapQuery(r)){const v=el('button','지도 보기','secondary ops-ic ops-ic-map ops-ic-view');v.type='button';v.setAttribute('aria-label',r.sequence+'번 배달지 위치 지도로 보기');v.addEventListener('click',()=>openMap(r.id));actions.append(v);}
   if(r.address){const copy=el('button','주소 복사','secondary ops-ic ops-ic-copy');copy.type='button';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText([r.address,r.detail].filter(Boolean).join(' '));toast('주소를 복사했어요.');pulse(copy,'is-done');}catch{say('주소를 복사하지 못했어요.');}});actions.append(copy);}
   if(canAdvance(data,r)){const rec=el('button','결과 기록',primary?'ops-record-main ops-ic ops-ic-rec':'ops-ic ops-ic-rec');rec.type='button';rec.addEventListener('click',()=>openRecord(r));actions.append(rec);}
   else if(data&&data.mode==='OPERATION'&&(!r.status||r.status==='PENDING'))actions.append(el('small',r.assignment!=='확정'?'확정 전이라 기록할 수 없어요':'앞 순서를 기록하면 이 집 차례가 와요','ops-meta ops-wait'));
   a.append(actions);return a;
  }
  // 배달 순서 띠: 집마다 점 하나, 기록하면 초록으로 채워지고 다음 배달지는 주황으로 표시한다. 누르면 그 카드로 간다.
  function drawRoute(rows,next){
   const box=$('route');box.replaceChildren();const prev=seen;seen={};
   for(const r of pick(rows,'all')){
    const st=!r.status||r.status==='PENDING'?(next&&r===next?'next':r.assignment==='확정'?'pending':'hold'):DELIVERED.includes(r.status)?'done':'other';
    const li=el('li'),b=el('button',r.sequence,'ops-dot');b.type='button';b.dataset.state=st;
    b.setAttribute('aria-label',r.sequence+'번 '+(r.name||'')+', '+statusText(r));
    if(prev&&prev[r.id]==='PENDING'&&r.status&&r.status!=='PENDING')b.classList.add('is-new');
    seen[r.id]=r.status||'PENDING';
    b.addEventListener('click',()=>jump(r));li.append(b);box.append(li);
   }
  }
  function jump(r){
   if(!data)return;showPage('records');
   const done=r.status&&r.status!=='PENDING';
   if((filter==='pending'&&done)||(filter==='done'&&!done)||($('stopSearch')&&$('stopSearch').value.trim())){filter='all';if($('stopSearch'))$('stopSearch').value='';drawTeam();}
   const card=document.getElementById('record-'+r.id)||document.getElementById('stop-'+r.id);if(card&&card.scrollIntoView){card.scrollIntoView({behavior:calm()?'auto':'smooth',block:'center'});pulse(card,'is-flash');}
  }
  function revisitList(rows){
   const list=(Array.isArray(rows)?rows:[]).filter(r=>['ABSENT','RESCHEDULED'].includes(r.status)).sort((a,b)=>(a.sequence||0)-(b.sequence||0));if(!list.length)return null;
   const wrap=el('div','','ops-revisit');wrap.append(el('h4','한 번 더 들러 볼 집 '+list.length+'곳','ops-revisit-title'));const ul=el('ul','','ops-revisit-list');
   const prov=($('routeProvider')&&$('routeProvider').value)||'naver';
   for(const r of list){const li=el('li');const t=el('span','','ops-revisit-name');t.append(el('strong',r.sequence+'. '+r.name),el('small',label(RESULTS,r.status)||'다시 방문'));li.append(t);const href=navHref(r,prov);if(href){const a=el('a','길안내','button secondary ops-revisit-go');a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('referrerpolicy','no-referrer');a.setAttribute('aria-label',r.sequence+'번 '+r.name+' 길안내 열기');li.append(a);}ul.append(li);}
   wrap.append(ul,el('p','다시 가서 전해 드렸다면 복지관에 알려 주세요. 기록 고치기는 담당자가 해요.','ops-meta'));return wrap;
  }
  function finished(p,visit,rows){
   const box=el('div','','ops-finish');box.append(el('h3',visit?'오늘 내방 수령을 모두 기록했어요':'오늘 배달을 모두 기록했어요'));
   const ul=el('ul','','ops-finish-stats');
   for(const [t,n] of [['전달',p.delivered],['다른 결과',p.other],['확인 필요',p.followUp+p.urgent]]){const li=el('li');li.append(el('strong',n),el('span',t));ul.append(li);}
   box.append(ul);if(!visit){const again=revisitList(rows);if(again)box.append(again);}box.append(el('p',p.urgent?'긴급상황으로 기록한 분이 있어요. 복지관에 연락했는지 한 번 더 확인해 주세요.':'수고 많으셨어요. 다 끝났으면 로그아웃해 주세요.','ops-meta'));if(!p.urgent){const out=el('button','로그아웃하고 마치기','secondary ops-finish-out');out.type='button';out.addEventListener('click',()=>safeLogout('수고 많으셨어요. 로그아웃했어요.'));box.append(out);}return box;
  }
  function homeAgain(){if(data&&!data.master&&page==='home')drawHomeNext(data.rows||[],progress(data.rows||[]),!!data.visit);}
  function farText(a,b){const ok=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&p.lat>=33&&p.lat<=39&&p.lng>=124&&p.lng<=132;if(!ok(a)||!ok(b))return '';const R=6371000,rad=x=>x*Math.PI/180,dLat=rad(b.lat-a.lat),dLng=rad(b.lng-a.lng),h=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLng/2)**2,m=2*R*Math.asin(Math.min(1,Math.sqrt(h)));if(m>50000)return '';return m<1000?'직선 약 '+Math.max(10,Math.round(m/10)*10)+'m':'직선 약 '+(Math.round(m/100)/10)+'km';}
  function drawHomeNext(rows,p,visit){
   const box=$('homeNext');if(!box)return;box.replaceChildren();const nx=visit?null:nextStop(rows);
   if(p.urgent){const u=el('p','긴급으로 기록한 분이 '+p.urgent+'명 있어요. 복지관(031-290-8501)에 알렸는지 한 번 더 확인해 주세요.','ops-home-urgent');u.setAttribute('role','alert');box.append(u);}
   if(nx){const b=el('button','','ops-home-next-card');b.type='button';b.dataset.pageTarget='delivery';b.setAttribute('aria-label','다음 집 '+nx.sequence+'번 '+nx.name+', 누르면 배달하기 화면으로');
    const head=el('span','','ops-home-next-head');head.append(el('small','다음 집'),el('b',nx.sequence+'번'));
    const body=el('span','','ops-home-next-body');body.append(el('strong',nx.name),el('span',[nx.address,nx.detail].filter(Boolean).join(' ')||'주소 없음','ops-home-next-addr'));
    const tags=el('span','','ops-home-next-tags');if(nx.assignment!=='확정')tags.append(el('em','배정 미확정','is-warn'));if(nx.caution)tags.append(el('em','출입·유의사항 있음','is-note'));{const fresh=here&&Date.now()-hereAt<600000,far=fresh&&points?farText(here,points[nx.id]):'';if(far)tags.append(el('em',far,'is-far'));}if(tags.children&&tags.children.length)body.append(tags);
    b.append(head,body);b.addEventListener('click',()=>showPage('delivery'));box.append(b);if(canPoints()&&!(here&&Date.now()-hereAt<600000&&points&&points[nx.id])){const f=el('button',locating||pointsLoading?'위치 확인 중…':'내 위치로 다음 집 거리 보기','secondary ops-home-far');f.type='button';f.disabled=!!(locating||pointsLoading);f.addEventListener('click',()=>{loadPoints();if(!(here&&Date.now()-hereAt<600000))locate();homeAgain();});box.append(f);}}
   else if(p.total&&!p.left&&data.mode==='OPERATION')box.append(finished(p,visit,rows));
   box.hidden=!(box.children&&box.children.length);
  }
  function centerStrip(strip,item){if(!strip||!item||!strip.getBoundingClientRect||!item.getBoundingClientRect)return;const a=strip.getBoundingClientRect(),b=item.getBoundingClientRect();if(!a.width)return;strip.scrollLeft+=b.left-a.left-(a.width-b.width)/2;}
  function alignStrips(){const w=$('weather');if(w&&w.querySelector){const now=w.querySelector('[data-now]');if(now)centerStrip(now.parentNode,now);}const r=$('route');if(r&&r.querySelector){const d=r.querySelector('.ops-dot[data-state=next]');if(d)centerStrip(r,d.closest?d.closest('li'):d);}}
  function drawTeam(){
   const rows=data.rows||[],p=progress(rows);
   const visit=!!data.visit;$('teamName').textContent=data.label||data.team;$('teamDate').textContent=data.service&&data.service.date?dayText(data.service.date)+(visit?' 내방 수령':' 배달'):'';
   const note=$('modeNote');note.hidden=data.mode==='OPERATION';if(data.mode!=='OPERATION')note.textContent='지금은 조회 전용이에요. 운영이 시작되면 결과를 기록할 수 있어요.';
   $('doneText').textContent='기록 '+p.done+' / '+p.total+'가정';$('leftText').textContent=p.left?(visit?'아직 안 오신 분 '+p.left+'명':'남은 배달 '+p.left+'곳'):(visit?'오늘 내방 수령을 모두 기록했어요':'오늘 배달을 모두 기록했어요');{const lt=$('leftText');if(lt.dataset){const v=String(p.left);if(lt.dataset.v!==undefined&&lt.dataset.v!==v&&lt.classList){lt.classList.remove('is-bump');void lt.offsetWidth;lt.classList.add('is-bump');}lt.dataset.v=v;}}
   $('progress').max=Math.max(p.total,1);$('progress').value=p.done;$('deliveredText').textContent='전달 완료 '+p.delivered+'건';const summary=$('homeSummary');summary.replaceChildren();for(const [title,n,kind] of [['전체 배정',p.total,'total'],['남은 가정',p.left,'left'],['기록 완료',p.done,'done'],['전달 완료',p.delivered,'delivered']]){const m=el('div','','ops-home-metric');m.dataset.kind=kind;m.append(el('small',title),el('strong',n));summary.append(m);}$('deliveryHeading').textContent=visit?'내방 수령':'배달 진행';$('deliveryGate').textContent=visit?'방문하신 분을 기록 현황에서 선택해 주세요.':nextStop(rows)?.assignment!=='확정'&&p.left?'다음 배정이 미확정입니다. 담당자에게 확인하거나 순서를 조정해 주세요.':'현재 가정의 배달 결과와 안부를 저장하면 다음 배달지로 이동합니다.';$('tabMap').hidden=visit;$('tabOrder').hidden=visit;$('teamView').dataset.visit=visit?'1':'';{const nx=nextStop(rows),hn=$('homeNav');if(hn){const href=!visit&&nx?navHref(nx,($('routeProvider')&&$('routeProvider').value)||'naver'):'';hn.hidden=!href;if(href){hn.href=href;hn.setAttribute('aria-label',nx.sequence+'번 배달지까지 길안내 열기');}else if(hn.removeAttribute)hn.removeAttribute('href');}for(const q of document.querySelectorAll('[data-visit-hide]'))q.hidden=visit;}drawHomeNext(rows,p,visit);if(win.MealWeather&&data.service&&data.service.hours)win.MealWeather.setHours(data.service.hours);$('homeStart').textContent=visit?'내방 기록하기':!p.left&&p.total?'오늘 마무리 보기':p.done?'이어서 배달하기':'배달 시작하기';
   const q=$('stopSearch')?$('stopSearch').value:'';const next=visit?null:nextStop(rows);$('nextCard').replaceChildren();
   drawRoute(rows,visit?null:pick(rows,'pending')[0]);$('routeOpen').hidden=visit||!rows.length;
   if(next){const box=el('div','','ops-next-wrap');const card=stopCard(next,true);if(lastNext&&lastNext!==next.id)card.classList.add('is-enter');box.append(el('h3','다음 배달지','ops-label'),card);$('nextCard').append(box);}
   else if(p.total&&!p.left&&data.mode==='OPERATION')$('nextCard').append(finished(p,visit,rows));
   lastNext=next?next.id:'';
   for(const b of document.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter===filter));
   if($('opsTabs').dataset)$('opsTabs').dataset.at=filter;
   for(const b of document.querySelectorAll('[data-filter]'))b.textContent={pending:visit?'수령 전':'남은 배달',done:'기록 완료',all:'전체'}[b.dataset.filter]||b.textContent;
   const list=search(pick(rows,filter),q);$('stops').replaceChildren();
   for(const r of list){const c=stopCard(r,false);if(next&&r===next)c.id='record-'+r.id;$('stops').append(c);}
   if(!list.length)$('stops').append(el('p',q.trim()?'\''+q.trim()+'\' 이름의 배달지가 없어요. 검색어를 지우면 전체가 보여요.':filter==='done'?'아직 기록한 배달지가 없어요.':'보여 줄 배달지가 없어요.','ops-empty'));
   if(page==='map'&&!visit){if(!byId(mapAt))mapAt=next?.id||rows[0]?.id||'';drawMap();}keepAwake();if(win.requestAnimationFrame)win.requestAnimationFrame(alignStrips);
  }
  function render(d){
   $('loadingView').hidden=true;data=d;if(d&&Array.isArray(d.rows))d.rows=overlay(d.rows);$('syncText').textContent=clock()+'에 불러온 명단이에요.';showService(d.service);$('loginView').hidden=true;
   const master=!!(d.master&&window.MasterView);document.querySelector('main').classList.toggle('admin',master);$('masterView').hidden=!master;$('teamView').hidden=master;
   if(master){$('teamView').hidden=true;window.MasterView.render($('masterView'),d,{onToggle:toggleService,onAnytime:toggleAnytime,onRefresh:refresh,onFollowup:saveFollowup,onCorrect:saveCorrect,onReassign:moveAssignment,onReorder:masterReorder,onMonthly:loadMonthly,loadedAt:clock()});autoMaster();}else {drawTeam();showPage(d.visit&&['map','order'].includes(page)?'records':page,true);}
   idle();
  }
  // V3.0: 저장 뒤 명단은 뒤에서 다시 받는다. 봉사자는 기다리지 않고, 그사이 다른 조작이 있으면 이번 새로고침은 건너뛴다.
  // V3.2: 관리자 화면은 1분마다 조용히 새로 불러온다. 화면이 안 보이거나, 다른 일을 하는 중이거나, 메모·검색 칸에 쓰는 중이면 건너뛴다.
  let masterTimer=0;
  function autoMaster(){if(masterTimer)return;masterTimer=setInterval(()=>{const f=document.activeElement,typing=!!f&&/^(INPUT|SELECT|TEXTAREA)$/.test(f.tagName||'');if(!token||!data||!data.master||busy||typing||document.visibilityState==='hidden'||document.querySelector('dialog[open]'))return;quietRefresh();},60000);}
  async function quietRefresh(){if(!token)return;const g=epoch;try{const d=await api('pilot.list');if(g!==epoch||busy||$('recordDialog').open||page==='order')return;render(d);}catch(_){}}
  async function refresh(){if(busy||!token)return;busy=true;busyBtn('refresh',true);for(const b of document.querySelectorAll('[data-go=refresh]'))b.setAttribute('aria-busy','true');const g=epoch;try{const d=await api('pilot.list');if(g===epoch){render(d);say('명단을 새로 불러왔어요.');}}catch(e){if(g===epoch)fail(e);}finally{busyBtn('refresh',false);for(const b of document.querySelectorAll('[data-go=refresh]'))b.setAttribute('aria-busy','false');if(g===epoch)busy=false;}}
  // V3.7 마스터 도구: 기록 정정(원래 줄은 두고 정정 줄을 더함), 배정 변경, 월별 실적. 같은 정정은 같은 요청번호로 다시 보내 두 번 쓰이지 않게 한다.
  let fixPending=null;
  async function saveCorrect(q){
   if(busy||!token)return false;
   const ok=await ask({title:'이 기록을 고칠까요?',message:'원래 기록은 지우지 않고, 고친 결과를 새 줄로 남겨요. 고친 사유는 시트 접근기록 탭에 남아요.',confirmText:'기록 고치기'});
   if(!ok)return false;
   const key=[q.report_id,q.result,q.wellness,q.reason].join('|');if(!fixPending||fixPending.key!==key)fixPending={key,id:(crypto.randomUUID?crypto.randomUUID():fallbackId())};
   busy=true;const g=epoch;
   try{await api('ops.correct',{report_id:q.report_id,request_id:fixPending.id,result:q.result,wellness:q.wellness,reason:String(q.reason||'').slice(0,100)});if(g!==epoch)return false;fixPending=null;busy=false;await refresh();toast('기록을 고쳤어요. 고친 기록에는 정정 표시가 붙어요.');return true;}
   catch(e){if(g===epoch){if(e&&e.message==='CONFLICT'){busy=false;await refresh();say('이 기록은 그사이 이미 고쳐졌어요. 새로 불러온 기록에서 다시 확인해 주세요.');}else fail(e);}return false;}finally{if(g===epoch)busy=false;}
  }
  // V3.8.6: 마스터가 미리 보기 창에서 한 팀의 방문 순서를 바꾼다. 시트 배달배정 E열(방문 순서)만 바뀌고, 그 팀 봉사자 화면도 같은 순서가 된다.
  async function masterReorder(q){
   if(busy||!token||!q||!q.team||!Array.isArray(q.order))return false;
   const ok=await ask({title:(q.teamName||'이 팀')+' 방문 순서를 바꿀까요?',message:'시트 배달배정 탭의 방문 순서 칸이 바뀌고, 그 팀 봉사자 화면에도 바로 이 순서로 보여요. 다음 배달일에도 이어져요. 오늘 배달 중이면 그 팀에 알려 주세요.',confirmText:'순서 저장'});
   if(!ok||busy)return false;busy=true;const g=epoch;
   try{const r=await api('ops.reorder',{team:q.team,order:q.order});if(g!==epoch)return false;if(!r||r.saved!==true)throw Error('SERVER_ERROR');busy=false;await refresh();toast((q.teamName?q.teamName+' ':'')+'방문 순서를 저장했어요.'+(r.changed?' '+r.changed+'곳이 바뀌었어요.':''));return true;}
   catch(e){if(g!==epoch)return false;const c=e&&e.message;if(['FORBIDDEN','CLOSED','OFF_HOURS'].includes(c))toast('마스터 순서 바꾸기는 기관 Apps Script를 V3.8.6 새 버전으로 올린 뒤에 쓸 수 있어요.');else fail(e);return false;}
   finally{if(g===epoch)busy=false;}
  }
  async function moveAssignment(q){
   if(busy||!token)return false;
   const ok=await ask({title:'배달팀을 옮길까요?',message:(q.who||'이 가정')+' → '+(q.toName||'다른 팀')+'. 지금 바로 그 팀 명단 맨 끝에 들어가요. 오늘 배달 중이면 두 팀에 알려 주세요. 시트 배달배정·대상자관리 탭의 팀 칸이 바뀌어요.',confirmText:'팀 옮기기'});
   if(!ok)return false;busy=true;const g=epoch;
   try{const r=await api('ops.reassign',{assignment_id:q.assignment_id,team:q.team});if(g!==epoch)return false;busy=false;await refresh();toast((r&&r.team?r.team+' ':'')+(r&&r.sequence?r.sequence+'번으로 ':'')+'옮겼어요.');return true;}
   catch(e){if(g===epoch)fail(e);return false;}finally{if(g===epoch)busy=false;}
  }
  async function loadMonthly(month){
   if(busy||!token)return null;busy=true;const g=epoch;
   try{const r=await api('ops.monthly',{month});return g===epoch?r:null;}catch(e){if(g===epoch)fail(e);return null;}finally{if(g===epoch)busy=false;}
  }
  async function toggleService(open){
   if(busy||!token)return;
   const ok=await ask(open?{title:'운영을 시작할까요?',message:'봉사팀이 접속해 오늘 명단을 보고 결과를 기록할 수 있게 돼요.',confirmText:'운영 시작'}:{title:'운영을 종료할까요?',message:'봉사팀 화면이 바로 닫혀요. 접속해 있던 봉사자도 다음 조작부터 명단을 볼 수 없어요.',confirmText:'운영 종료',danger:true});
   if(!ok)return;busy=true;const g=epoch;
   try{await api('ops.setOpen',{open});if(g!==epoch)return;busy=false;await refresh();toast(open?'운영을 시작했어요.':'운영을 종료했어요.');}catch(e){if(g===epoch)fail(e);}finally{if(g===epoch)busy=false;}
  }
  async function toggleAnytime(anytime){
   if(busy||!token)return;
   const ok=await ask(anytime?{title:'시간 제한 없이 열까요?',message:'운영 중이면 배달일·시간과 상관없이 봉사팀이 접속해 기록할 수 있어요.',confirmText:'시간 제한 없음'}:{title:'배달 시간에만 열까요?',message:'매월 둘째·넷째 월요일 9시~18시에만 봉사팀 화면이 열려요.',confirmText:'배달 시간에만'});
   if(!ok)return;busy=true;const g=epoch;
   try{await api('ops.setAnytime',{anytime});if(g!==epoch)return;busy=false;await refresh();toast(anytime?'시간 제한 없이 열었어요.':'배달 시간에만 열려요.');}catch(e){if(g===epoch)fail(e);}finally{if(g===epoch)busy=false;}
  }
  // V2.7 후속 조치: 마스터가 확인 중·처리 완료와 메모를 남긴다(시트 안부확인 탭).
  async function saveFollowup(report_id,status,note){
   if(busy||!token)return;
   const done=status==='처리 완료';
   const ok=await ask(done?{title:'처리 완료로 바꿀까요?',message:'후속 조치 목록에서 아래로 내려가고, 처리 상태와 메모가 시트 안부확인 탭에 남아요.',confirmText:'처리 완료'}:{title:'확인 중으로 남길까요?',message:'처리 상태와 메모가 시트 안부확인 탭에 남아요.',confirmText:'확인 중'});
   if(!ok)return;busy=true;const g=epoch;
   try{await api('ops.followup',{report_id,status,note:String(note||'').slice(0,200)});if(g!==epoch)return;busy=false;await refresh();toast(done?'처리 완료로 남겼어요.':'확인 중으로 남겼어요.');}catch(e){if(g===epoch)fail(e);}finally{if(g===epoch)busy=false;}
  }
  // V3.0: 배달 결과는 자주 쓰는 두 가지(만나서 전달·문앞에 두고 옴)를 크게 위에, 나머지는 '다른 결과'로 작게 아래에 둔다.
  function choices(box,name,list,onChange,split){box.replaceChildren();const main=split?el('div','','ops-choices-main'):box,more=split?el('div','','ops-choices-more'):box;if(split)box.append(main,el('p','다른 결과','ops-choices-label'),more);list.forEach(([code,title,hint],k)=>{const l=el('label','',split&&k<2?'ops-choice ops-choice-big':'ops-choice');l.dataset.code=code;const i=el('input');i.type='radio';i.name=name;i.value=code;i.required=true;i.addEventListener('change',onChange);const t=el('span','','ops-choice-text');t.append(el('strong',title),el('small',hint));l.append(i,t);(split&&k<2?main:more).append(l);});}
  function pickResult(){const f=$('recordForm'),result=f.elements.result.value;if(!wellTouched&&f.querySelectorAll){const d=defaultWellness(result);for(const i of f.querySelectorAll('input[name="wellness"]'))i.checked=i.value===d;}syncWell();const ph=$('absencePhoto'),pp=$('photoPanel');if(ph&&ph.required&&!(ph.files&&ph.files[0])&&pp&&pp.scrollIntoView)pp.scrollIntoView({behavior:calm()?'auto':'smooth',block:'nearest'});}
  function touchWell(){wellTouched=true;syncWell();}
  async function preparePhoto(file){
   let image;let objectUrl='';
   // V3.9.0: 갤럭시 고화소(5천만~2억 화소) 사진은 원본 크기로 풀면 메모리가 모자라 실패한다. 먼저 줄여서 푼다.
   try{image=await createImageBitmap(file,{resizeWidth:1600,resizeQuality:'high'});}catch(_){image=null;}
   if(!image)try{image=await createImageBitmap(file);}catch(_){objectUrl=URL.createObjectURL(file);try{image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('PHOTO_UNREADABLE'));img.src=objectUrl;});}catch(e){URL.revokeObjectURL(objectUrl);throw e;}}
   try {
    // V3.9.0: 앨범의 큰 사진도 올라가게, 크기를 줄여 가며 다시 만든다.
    for(const [side,q] of [[960,0.68],[720,0.6],[560,0.5]]){
     const scale = Math.min(1, side / Math.max(image.width,image.height));
     const canvas = document.createElement('canvas');
     canvas.width = Math.max(1,Math.round(image.width*scale));
     canvas.height = Math.max(1,Math.round(image.height*scale));
     canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
     const jpeg = canvas.toDataURL('image/jpeg',q).split(',')[1];
     if(jpeg && jpeg.length<=500000 && jpeg.startsWith('/9j/'))return jpeg;
    }
    throw Error('PHOTO_FAILED');
   } finally {if(typeof image.close==='function')image.close();if(objectUrl)URL.revokeObjectURL(objectUrl);}
  }
  function syncWell(){const f=$('recordForm'),result=f.elements.result.value;const panel=$('photoPanel');if(panel){const input=$('absencePhoto'),eligible=!data.visit&&['ABSENT','DELIVERED_CONTACTLESS'].includes(result);panel.hidden=!!data.visit;input.disabled=!eligible;input.required=eligible&&result==='DELIVERED_CONTACTLESS';photoNeed();if(!eligible)input.value='';if($('photoTitle'))$('photoTitle').textContent=input.required?'문앞 사진 찍기 (필수)':eligible?'부재 사진 첨부 (선택)':'배달 사진 첨부';if($('photoHelp'))$('photoHelp').textContent=input.required?'문앞에 둔 반찬이 보이게 찍어 주세요. 얼굴·호수·개인정보는 보이지 않게 해 주세요.':eligible?'사진을 찍거나 앨범에서 선택할 수 있어요. 얼굴·호수·개인정보가 보이지 않게 촬영해 주세요.':'문앞에 두고 왔으면 사진이 필요하고, 부재는 선택이에요.';}for(const i of f.querySelectorAll('input[name="wellness"]')){const ok=wellnessAllowed(result,i.value);i.disabled=!ok;if(!ok&&i.checked)i.checked=false;i.closest('label').classList.toggle('is-off',!ok);}$('urgentNote').hidden=f.elements.wellness.value!=='URGENT';pending=null;const w=f.elements.wellness.value,list=data&&data.visit?VISIT_RESULTS:RESULTS,save=$('recordSave');save.textContent=result&&w?label(list,result)+', '+label(WELLNESS,w)+' 저장':'기록 저장';if(save.classList)save.classList.toggle('is-ready',!!(result&&w));}
  let countTimer=0;const stopCount=()=>{if(countTimer&&typeof clearInterval==='function')clearInterval(countTimer);countTimer=0;};
  function countdown(s){
   stopCount();const box=$('countdown');const tick=()=>{const u=s&&s.enabled&&s.open&&!s.available&&!s.anytime?until(s.next,s.hours,Date.now()):null;box.hidden=!u;if(!u)return stopCount();
    const ol=$('countTiles');ol.replaceChildren();for(const [v,t] of [[u.d,'일'],[u.h,'시간'],[u.m,'분']]){const li=el('li');li.append(el('strong',v),el('small',t));ol.append(li);}
    ol.setAttribute('aria-label',u.d+'일 '+u.h+'시간 '+u.m+'분 남음');};
   tick();if(!box.hidden&&typeof setInterval==='function')countTimer=setInterval(tick,30000);
  }
  // ===== 순서 바꾸기·경로 지도 =====
  const byId=id=>(data&&data.rows||[]).find(r=>r.id===id);
  const canReorder=()=>!!(!orderUnverified&&data&&!data.master&&!data.visit&&configured&&data.mode==='OPERATION'&&data.service?.available);const canPoints=()=>!!(data&&!data.master&&!data.visit&&configured);
  function routeRows(){return draft.map(byId).filter(Boolean);}
  function drawRouteDialog(){
   const ol=$('routeList');ol.replaceChildren();const rows=routeRows();
   rows.forEach((r,i)=>{
    const done=r.status&&r.status!=='PENDING',li=el('li','','ops-rl'+(r.id===sel?' is-sel':'')+(done?' is-done':''));
    const pickB=el('button','','ops-rl-pick');pickB.type='button';pickB.setAttribute('aria-pressed',String(r.id===sel));
    pickB.append(el('span',i+1,'ops-rl-num'),el('span',r.name,'ops-rl-name'),el('span',done?statusText(r):(mapQuery(r)||'지도 주소 없음'),'ops-rl-addr'));
    pickB.addEventListener('click',()=>{sel=r.id;drawRouteDialog();});li.append(pickB);
    if(canReorder()){for(const [t,d] of [['▲',-1],['▼',1]]){const b=el('button',t,'secondary ops-rl-move');b.type='button';b.disabled=(busy||!!done||i+d<0||i+d>=rows.length||(rows[i+d]?.status&&rows[i+d].status!=='PENDING'));b.setAttribute('aria-label',(i+1)+'번째 '+(r.name||'')+' '+(d<0?'위로':'아래로'));b.addEventListener('click',()=>{if(b.disabled||busy)return;const k=draft.indexOf(r.id),x=draft[k+d];draft[k+d]=r.id;draft[k]=x;sel=r.id;drawRouteDialog();const m=$('routeList').children[k+d];if(m&&m.classList)pulse(m,'is-moved');});li.append(b);}}
    ol.append(li);
   });
   const changed=draft.join()!==pick(data&&data.rows,'all').map(r=>r.id).join();
   $('orderRefresh').hidden=!orderUnverified;$('routeSave').hidden=!canReorder();$('routeReset').hidden=!canReorder();$('routeSave').disabled=!changed;$('routeReset').disabled=!changed;
   $('routeSave').textContent=changed?'이 순서로 확인':'바뀐 순서가 없어요';
  }
  // V3.5 경로 카드: 지도 앱 고르기 → 방문 순서(이름) → 길안내 버튼 하나. 설명 문구는 문제가 있을 때만.
  const APPS=[['naver','네이버지도'],['kakao','카카오맵'],['google','구글 지도'],['tmap','티맵']];
  function setProvider(v){const s=$('routeProvider');if(!s||s.value===v)return;s.value=v;if(data&&!data.master)drawTeam();drawMapRoutes();}
  function drawApps(provider){const box=$('routeApps');if(!box)return;if(!box.children.length)for(const [v,t] of APPS){const b=el('button',t,'ops-app');b.type='button';b.dataset.provider=v;b.addEventListener('click',()=>setProvider(v));box.append(b);}for(const b of box.children)if(b.dataset)b.setAttribute('aria-pressed',String(b.dataset.provider===provider));}
  function goLink(text,href,cls){const a=el('a',text,'button '+(cls||'ops-route-cta'));a.href=href;if(!/^(nmap|tmap):/.test(String(href)))a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a;}
  function drawMapRoutes(){
   const rows=pick(data&&data.rows,'pending'),box=$('routeSegments');box.replaceChildren();
   const provider=$('routeProvider').value||'naver',plan=navigationPlan(rows,points||{},here,provider),app=(APPS.find(a=>a[0]===provider)||APPS[0])[1];
   drawApps(provider);if($('mapRouteAll').dataset)$('mapRouteAll').dataset.app=provider;
   $('routeTitle').textContent=rows.length?'남은 '+rows.length+'가정 길안내':'남은 집이 없어요';
   const chain=$('routeSequence');chain.replaceChildren();
   // 가로 길: 왼쪽 자동차(출발) → 집들이 선으로 이어지고, 첫 집은 '다음 집', 끝 집은 '도착'.
   if(rows.length){const st=el('li','','ops-chain-stop ops-chain-start');st.append(el('span','','ops-chain-no ops-car'),el('span','출발','ops-chain-seq'),el('span',here?'내 위치':'지금 여기','ops-chain-name'));chain.append(st);}
   rows.forEach((r,i)=>{const li=el('li','','ops-chain-stop'+(i===0?' is-next':'')+(i===rows.length-1?' is-last':''));const no=el('span','','ops-chain-no ops-house');no.dataset.n=String(r.sequence);li.append(no,el('span',r.sequence+'번','ops-chain-seq'),el('span',r.name||(r.sequence+'번'),'ops-chain-name'));if(i===0)li.append(el('span','다음 집','ops-chain-tag'));else if(i===rows.length-1&&rows.length>1)li.append(el('span','도착','ops-chain-tag'));chain.append(li);});
   chain.hidden=!rows.length;
   // 네이버지도 길안내(nmap://)는 휴대폰 앱에서만 열린다. PC에서는 같은 구간을 네이버지도 웹 길찾기로 연다.
   const desk=provider==='naver'&&!isPhone(),many=plan.segments.length>1;
   for(const [i,g] of plan.segments.entries()){
    const href=desk&&g.web?g.web:g.url,text=desk?'네이버지도 경로 보기':provider==='tmap'?'티맵으로 다음 집 길안내':app+(provider==='naver'?' 앱':'')+'으로 길안내';
    if(!many){box.append(goLink(text,href));continue;}
    const item=el('div','','ops-route-segment');item.append(el('strong',(i?'이어서 ':'')+g.sequences[0]+'~'+g.sequences.at(-1)+'번'));item.append(goLink(i?'길안내':text,href,'ops-route-cta ops-route-cta-sm'));box.append(item);
   }
   // 위치 확인 전이거나 실패했을 때: 위치 없이 갈 수 있는 길은 접어 둔 '다른 방법'에 넣는다.
   const first=rows[0],fallback=first&&mapLinks(first),p=first&&points&&points[first.id],L=plan.segments[0];
   if(!L&&fallback){
    const more=el('details','','ops-route-more');more.open=!!(locationHint&&!here&&!locating)||plan.missing.length>0;more.append(el('summary','위치 확인 없이 길안내'));
    const valid=p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&p.lat>=33&&p.lat<=39&&p.lng>=124&&p.lng<=132;
    const one=el('div','','ops-route-segment ops-route-fallback');one.append(el('strong','다음 집 · '+(first.name||first.sequence+'번')));
    const a=goLink(provider==='naver'&&valid&&isPhone()?'네이버지도 앱':provider==='kakao'&&valid?'카카오맵':provider==='google'?'구글 지도':provider==='tmap'?'네이버지도에서 찾기':app+'에서 찾기',
     provider==='tmap'?fallback.naver:provider==='naver'?(valid&&isPhone()?'nmap://route/car?dlat='+p.lat+'&dlng='+p.lng+'&dname='+encodeURIComponent(stopName(first))+'&appname='+encodeURIComponent('https://daily-jh.github.io/segyo-meal-connect/'):fallback.naver):provider==='kakao'?(valid?'https://map.kakao.com/link/to/'+encodeURIComponent(stopName(first))+','+p.lat+','+p.lng:fallback.kakao):'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+encodeURIComponent(fallback.query),'button secondary');
    one.append(a);
    if(provider==='naver'&&valid&&isPhone())one.append(goLink('웹에서 찾기',fallback.naver,'button secondary'));
    more.append(one);
    if(rows.length&&provider!=='google'){
     const alternate=navigationPlan(rows,{},here,'google');
     for(const g of alternate.segments){const item=el('div','','ops-route-segment ops-route-fallback');item.append(el('strong','구글 지도 · '+g.sequences[0]+'~'+g.sequences.at(-1)+'번'));item.append(goLink('전체 경로',g.url,'button secondary'));more.append(item);}
    }
    box.append(more);
   }
   // 위치가 필요하면 위치 버튼이 큰 버튼이 되고, 위치를 잡은 뒤에는 작은 '다시 잡기'로 바뀐다.
   const need=!L&&plan.needsOrigin&&rows.length>0;
   $('routeHere').hidden=!(need||locating);$('routeRelocate').hidden=!(L&&here&&provider!=='google'&&provider!=='tmap');
   $('routeStep3').textContent=need?'내 위치를 확인하면 길안내 버튼이 나와요':'버튼을 누르면 길안내가 시작돼요';
   $('routeGoNote').textContent=locationHint||(provider==='tmap'&&L&&!isPhone()?'티맵 길안내는 휴대폰에서 열려요. 컴퓨터에서는 네이버지도를 골라 주세요.':'')||(plan.missing.length?plan.missing.join(', ')+'번 집은 지도 위치를 못 찾아 한 번에 길안내를 만들 수 없어요. 아래 다른 방법을 써 주세요.':'');
   $('routeGoNote').hidden=!$('routeGoNote').textContent;
  }
  async function loadPoints(){if(points||pointsLoading||!token||!canPoints())return;pointsLoading=true;const g=epoch;try{const d=await api('route.points');if(g!==epoch)return;points=d&&d.points||{};}catch{if(g===epoch)points=null;}finally{if(g===epoch)pointsLoading=false;}if(g===epoch)homeAgain();if(g===epoch&&page==='map')drawMap();}
  function openRoute(){if(!data||data.master||data.visit)return;if(page==='order')return;draft=pick(data.rows,'all').map(r=>r.id);const nx=nextStop(data.rows);sel=nx?nx.id:draft[0]||'';showPage('order');drawRouteDialog();}
  function locate(){
   if(locating||!token)return;
   const btn=$('routeHere'),g=epoch,attempt=++locationAttempt;
   const show=t=>{locationHint=t;if(page==='map')drawMapRoutes();};
   if(!nav.geolocation||win.isSecureContext===false){here=null;show('이 브라우저에서 위치 확인을 지원하지 않아요. Safari에서 홈페이지를 직접 열거나 아래 지도 대안을 이용해 주세요.');return;}
   locating=true;btn.disabled=true;busyBtn('routeHere',true);btn.textContent='위치 확인 중…';show('');
   let timer=0;
   const finish=(p,e)=>{
    if(g!==epoch||attempt!==locationAttempt||!token||!locating)return;
    clearTimeout(timer);locating=false;btn.disabled=false;busyBtn('routeHere',false);
    if(p&&Number.isFinite(p.coords.latitude)&&Number.isFinite(p.coords.longitude)){here={lat:+p.coords.latitude.toFixed(5),lng:+p.coords.longitude.toFixed(5)};hereAt=Date.now();btn.textContent='내 위치 확인하고 길안내';show('');homeAgain();return;}
    here=null;btn.textContent='내 위치 확인하고 길안내';
    const msg=e&&e.code===1?'위치 권한이 차단되었습니다. iPhone Safari의 페이지 메뉴 → 웹 사이트 설정 → 위치 → 허용 또는 요청으로 바꿔 주세요. iPhone 설정 → 개인정보 보호 및 보안 → 위치 서비스 → Safari 웹 사이트도 확인해 주세요.':e&&e.code===3?'위치 확인 시간이 초과되었습니다. GPS가 수신되는 곳에서 다시 눌러 주세요.':'현재 위치를 확인하지 못했습니다. 위치 서비스와 네트워크를 확인해 주세요.';
    show(msg+' 아래 \'위치 확인 없이 길안내\'로도 갈 수 있어요.');if(page==='home')toast(msg);homeAgain();
   };
   timer=setTimeout(()=>finish(null,{code:3}),12000);
   try{nav.geolocation.getCurrentPosition(p=>finish(p),e=>finish(null,e),{enableHighAccuracy:false,timeout:10000,maximumAge:0});}catch(_){finish(null,{code:2});}
  }
  async function saveOrder(){
   if(busy||!token||!canReorder()||draft.join()===pick(data.rows,'all').map(r=>r.id).join())return;const desired=draft.slice(),oldEpoch=epoch;const ok=await ask({title:'이 순서로 바꿀까요?',message:'이후 회기에도 적용되는 우리 팀 기본 방문순서가 바뀌어요. 기록 완료 가정은 고정됩니다.',confirmText:'순서 바꾸기'});if(!ok||oldEpoch!==epoch||busy||page!=='order'||desired.join()!==draft.join())return;
   busy=true;busyBtn('routeSave',true);$('routeSave').disabled=true;const g=epoch;
   try{const d=await api('ops.reorder',{order:desired});if(g!==epoch)return;if(!d||d.saved!==true)throw Error('SERVER_ERROR');orderUnverified=true;
    const fresh=await api('pilot.list');if(g!==epoch)return;orderUnverified=false;render(fresh);
    if(pick(fresh.rows,'all').map(r=>r.id).join()!==desired.join()){draft=pick(fresh.rows,'all').map(r=>r.id);drawRouteDialog();return say('서버의 저장 순서가 요청과 다릅니다. 다시 확인해 주세요.');}
    draft=desired;mapAt=nextStop(fresh.rows)?.id||'';showPage('delivery');toast('방문 순서 저장 완료. 전체 명단과 경로에 반영했어요.');buzz();}
   catch(e){if(g!==epoch)return;if(e&&e.message==='FORBIDDEN')return say('순서 저장은 기관 Apps Script를 새 버전으로 올린 뒤에 쓸 수 있어요. 복지관에 알려 주세요.');fail(e);}finally{busyBtn('routeSave',false);if(g===epoch){busy=false;if(page==='order')drawRouteDialog();}}
  }
  // ===== 배달지 위치 지도(여행 플래너 장소 지도처럼): 고른 집의 핀, 이전·다음, 지도 앱 길찾기 =====
  let mapAt='';
  function drawMap(){
   const list=pick(data&&data.rows,'all'),k=list.findIndex(r=>r.id===mapAt),r=list[k];if(!r){$('mapFrame').setAttribute('src','about:blank');$('mapTitle').textContent='배달지 없음';$('mapStops').replaceChildren();$('mapRecord').hidden=true;drawMapRoutes();return;}
   const strip=$('mapStops');strip.replaceChildren();for(const x of list){const b=el('button',x.sequence,'ops-map-stop');b.type='button';b.dataset.state=x.status&&x.status!=='PENDING'?'done':nextStop(list)?.id===x.id?'next':'pending';b.setAttribute('aria-label',x.sequence+'번 위치 미리보기');b.setAttribute('aria-pressed',String(x.id===r.id));b.addEventListener('click',()=>{mapAt=x.id;drawMap();});strip.append(b);}
   $('mapTitle').textContent=r.sequence+'. '+(r.name||'');$('mapCount').textContent=(k+1)+' / '+list.length;$('mapAddr').textContent=[r.address,r.detail].filter(Boolean).join(' ');
   $('mapPrev').disabled=k<=0;$('mapNext').disabled=k>=list.length-1;
   const src=embedUrl(r,points),f=$('mapFrame');if(f.getAttribute&&f.getAttribute('src')!==(src||'about:blank'))f.setAttribute('src',src||'about:blank');$('mapEmpty').hidden=!!src;
   const m=mapLinks(r),p=points&&points[r.id],enc=encodeURIComponent,set=(id,href)=>{const a=$(id);a.hidden=!href;if(href)a.href=href;else a.setAttribute('href','');};
   set('mapKakao',p?'https://map.kakao.com/link/to/'+enc(stopName(r))+','+p.lat+','+p.lng:m&&m.kakao);
   set('mapNaver',m&&m.naver);set('mapGoogle',m?'https://www.google.com/maps/search/?api=1&query='+enc(p?p.lat+','+p.lng:m.query):'');
   $('mapKakao').textContent=p?'카카오맵 길찾기':'카카오맵';
   $('mapRecord').hidden=!canAdvance(data,r);drawMapRoutes();
   $('mapNote').textContent=p?'':'도로명주소로 찾은 위치예요. 동 입구는 현장에서 확인해 주세요.';$('mapNote').hidden=!!p;
  }
  function openMap(id){if(!data||data.master||data.visit)return;mapAt=id||nextStop(data.rows)?.id||data.rows?.[0]?.id||'';showPage('map');drawMap();loadPoints();}
  function stepMap(d){const list=pick(data&&data.rows,'all'),k=list.findIndex(r=>r.id===mapAt)+d;if(list[k]){mapAt=list[k].id;drawMap();}}
  function closeRecord(){const d=$('recordDialog');pending=null;if(!d.open)return;if(calm()||!d.dataset){d.close();return;}d.dataset.phase='closing';setTimeout(()=>{delete d.dataset.phase;if(d.open)d.close();},200);}
  function openRecord(r,keep){
   if(orderUnverified)return say('저장된 순서를 먼저 확인해 주세요.');if(!canAdvance(data,r))return say('현재 배달지의 결과를 먼저 기록해 주세요.');current=r;pending=null;if($('absencePhoto')&&!(keep&&keep.keepPhoto))$('absencePhoto').value='';$('recordTitle').textContent=r.sequence+'. '+r.name;$('recordAddress').textContent=[r.address,r.detail].filter(Boolean).join(' ');if($('recordCaution')){$('recordCaution').textContent=r.caution?'출입·유의 '+r.caution:'';$('recordCaution').hidden=!r.caution;}
   wellTouched=false;choices($('resultChoices'),'result',data&&data.visit?VISIT_RESULTS:RESULTS,pickResult,!(data&&data.visit));choices($('wellChoices'),'wellness',WELLNESS,touchWell);if(keep&&$('recordForm').querySelectorAll){for(const i of $('recordForm').querySelectorAll('input[name="result"]'))i.checked=i.value===keep.result;wellTouched=true;syncWell();for(const i of $('recordForm').querySelectorAll('input[name="wellness"]'))i.checked=!i.disabled&&i.value===keep.wellness;}syncWell();$('recordSave').disabled=false;$('recordDialog').showModal();
  }
  // V3.6 현장 안전장치
  // 1) 5초 되돌리기: 저장을 누르면 바로 보내지 않고 아래 띠에서 5초 동안 되돌릴 수 있다. 화면이 꺼지거나 다음 집을 저장하면 바로 보낸다.
  // 2) 연결 끊김 재전송: 연결 문제로 못 보낸 기록은 이 화면 메모리에만 잠시 두고(휴대폰 저장소에 쓰지 않음) 연결되면 같은 요청번호로 다시 보낸다.
  //    서버는 같은 요청번호를 한 번만 저장하므로 두 번 들어가지 않는다.
  const netError=e=>isNetError(e,nav.onLine);
  const every=(f,ms)=>typeof setInterval==='function'?setInterval(f,ms):0,stopTick=()=>{if(undoTick&&typeof clearInterval==='function')clearInterval(undoTick);undoTick=0;};
  const overlay=rows=>overlayRows(rows,[...outbox,...(undoJob?[undoJob]:[])]);
  function drawSendBar(){
   const bar=$('sendBar');if(!bar)return;bar.replaceChildren();
   if(undoJob){bar.dataset.kind='undo';const left=Math.max(0,Math.ceil((undoJob.at-Date.now())/1000));bar.append(el('span',undoJob.title+' 저장 '+left+'초 전','ops-send-text'));const u=el('button','되돌리기','ops-send-undo');u.type='button';u.addEventListener('click',undoSave);bar.append(u);bar.hidden=false;bar.style&&bar.style.setProperty&&bar.style.setProperty('--undo-left',String(Math.max(0,(undoJob.at-Date.now())/UNDO_MS)));return;}
   if(outbox.length){bar.dataset.kind='wait';bar.append(el('span','보내지 못한 기록 '+outbox.length+'건. 연결되면 자동으로 보내요.','ops-send-text'));const r=el('button',flushing?'보내는 중…':'다시 보내기','ops-send-retry');r.type='button';r.disabled=flushing;r.addEventListener('click',()=>flushOutbox(true));bar.append(r);bar.hidden=false;return;}
   bar.hidden=true;delete bar.dataset.kind;
  }
  // V3.8.2 지훈 팀장: '문앞에 두고 옴'이면 사진 칸을 붉게 깜빡이고, 사진 없이 저장하면 사진을 올려 달라는 창을 띄운다.
  function photoNeed(){const p=$('photoPanel'),i=$('absencePhoto');if(!p||!p.dataset)return;const need=!!(i&&i.required&&!(i.files&&i.files[0]));if(need)p.dataset.need='1';else delete p.dataset.need;}
  function askPhoto(){const d=$('photoAsk');if(d&&d.showModal&&!d.open){d.showModal();const t=$('photoAskTake');if(t&&t.focus)t.focus();}else{const p=$('photoPanel');if(p&&p.scrollIntoView)p.scrollIntoView({block:'nearest'});}}
  async function save(e){
   e.preventDefault();if(busy||orderUnverified||!current||!token||!canAdvance(data,current))return;const f=$('recordForm'),result=f.elements.result.value,wellness=f.elements.wellness.value;
   if(!result||!wellness)return say('배달 결과와 안부를 모두 골라 주세요.');if(!wellnessAllowed(result,wellness))return say(message('INVALID_RESULT'));
   if(result==='DELIVERED_CONTACTLESS'&&!$('absencePhoto')?.files?.[0]){if($('photoHelp'))$('photoHelp').textContent=message('PHOTO_REQUIRED');askPhoto();return say(message('PHOTO_REQUIRED'));}
   if(undoJob)commitUndo();
   const key=current.id+'|'+result+'|'+wellness;if(!pending||pending.key!==key)pending={key,id:(crypto.randomUUID?crypto.randomUUID():fallbackId())};
   busy=true;$('recordSave').disabled=true;busyBtn('recordSave',true);const g=epoch;
   try{
    const file=['ABSENT','DELIVERED_CONTACTLESS'].includes(result)&&!data.visit&&$('absencePhoto')?.files?.[0];let photo=null;if(file){try{photo=await preparePhoto(file);}catch(e){throw Error(e&&e.message==='PHOTO_UNREADABLE'?'PHOTO_UNREADABLE':'PHOTO_FAILED');}}if(g!==epoch)return;
    const row=current,list=data&&data.visit?VISIT_RESULTS:RESULTS;
    undoJob={rowId:row.id,row,title:row.sequence+'번 '+label(list,result),at:Date.now()+UNDO_MS,action:photo?'ops.recordPhoto':'ops.record',payload:{assignment_id:row.id,request_id:pending.id,result,wellness,...(photo?{photo}:{})},photoFile:file||null,epoch:g};
    pending=null;$('recordDialog').close();busy=false;data.rows=overlay(data.rows);if(!data.visit)showPage('delivery');drawTeam();drawSendBar();buzz();
    {const j=undoJob;j.timer=setTimeout(()=>{if(undoJob===j)commitUndo();},UNDO_MS);}stopTick();undoTick=every(()=>{if(!undoJob)return stopTick();drawSendBar();},250);
   }catch(e){if(g!==epoch)return;if(['PHOTO_REQUIRED','PHOTO_FAILED','PHOTO_UNREADABLE'].includes(e.message)){if($('photoHelp'))$('photoHelp').textContent=message(e.message);say(message(e.message));}else fail(e);}
   finally{busyBtn('recordSave',false);if(g===epoch){busy=false;$('recordSave').disabled=false;}}
  }
  function undoSave(){
   const j=undoJob;if(!j||j.epoch!==epoch)return;undoJob=null;clearTimeout(j.timer);stopTick();
   data.rows=data.rows.map(r=>r.id===j.rowId&&r.localOnly?{...j.row}:r);drawTeam();drawSendBar();
   const ph=$('absencePhoto'),lost=!!j.photoFile&&!!ph&&!(ph.files&&ph.files[0]);if(lost&&typeof DataTransfer==='function'){try{const dt=new DataTransfer();dt.items.add(j.photoFile);ph.files=dt.files;}catch(_){}}
   openRecord(j.row,{result:j.payload.result,wellness:j.payload.wellness,keepPhoto:!!j.photoFile});say(j.photoFile&&ph&&!(ph.files&&ph.files[0])?'저장을 되돌렸어요. 사진을 다시 골라 주세요.':'저장을 되돌렸어요. 고칠 곳을 다시 골라 주세요.');
  }
  function commitUndo(){const j=undoJob;if(!j)return;undoJob=null;clearTimeout(j.timer);stopTick();drawSendBar();sendRecord(j);}
  async function sendRecord(j){
   if(j.epoch!==epoch||!token)return;
   try{
    await api(j.action,j.payload);if(j.epoch!==epoch)return;
    outbox=outbox.filter(x=>x!==j);data.rows=data.rows.map(r=>r.id===j.rowId?{...r,status:j.payload.result,wellness:j.payload.wellness,localOnly:false}:r);drawTeam();drawSendBar();
    if(j.retried){toast('보내지 못했던 '+j.title+' 기록을 보냈어요.');}else{
     const nx=data&&!data.master&&!data.visit?pick(data.rows,'pending')[0]:null;
     toast(j.payload.wellness==='URGENT'?'저장했어요. 복지관에도 바로 연락해 주세요.':nx?'저장했어요. 다음은 '+nx.sequence+'번 배달지예요.':'저장했어요. 오늘 배달을 모두 기록했어요.');
     {const tn=typeof document==='object'&&document.getElementById?document.getElementById('mealToast'):null;const wellness=j.payload.wellness;if(tn&&tn.dataset)tn.dataset.kind=wellness==='URGENT'?'warn':'ok';}
     const n=$('nextCard');if(nx&&n&&n.scrollIntoView&&page==='delivery')n.scrollIntoView({behavior:calm()?'auto':'smooth',block:'start'});
    }
    if(!outbox.length)quietRefresh();
   }catch(e){
    if(j.epoch!==epoch)return;
    if(netError(e)){if(!outbox.includes(j))outbox.push(j);j.retried=true;drawSendBar();toast('연결이 약해 '+j.title+' 기록을 잠시 들고 있어요.');return;}
    outbox=outbox.filter(x=>x!==j);data.rows=data.rows.map(r=>r.id===j.rowId&&r.localOnly?{...j.row}:r);drawTeam();drawSendBar();
    if(e.message==='CONFLICT'){await refresh();say('이미 다른 기록이 있어요. 명단을 새로 불러왔어요.');return;}
    if(['PHOTO_REQUIRED','PHOTO_FAILED','PHOTO_UNREADABLE','PHOTO_NOT_CONFIGURED'].includes(e.message)){say(message(e.message)+' '+j.title+' 기록이 저장되지 않았어요.');return;}
    if(j.photoFile&&['NOT_CONFIGURED','INVALID_REQUEST','SERVER_ERROR','FORBIDDEN'].includes(e.message)){say('사진 저장이 완료되지 않아 '+j.title+' 기록이 저장되지 않았어요. 기관 서버 버전과 드라이브 권한을 담당자에게 확인해 주세요.');return;}
    fail(e);if(token)say(j.title+' 기록이 저장되지 않았어요. '+message(e&&e.message));
   }
  }
  async function flushOutbox(manual){if(flushing||!outbox.length||!token)return;if(nav.onLine===false&&!manual)return;flushing=true;drawSendBar();try{for(const j of [...outbox]){await sendRecord(j);if(outbox.includes(j))break;}}finally{flushing=false;drawSendBar();}}
  function fallbackId(){const b=new Uint8Array(16);crypto.getRandomValues(b);b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);}
  async function refreshStatus(){if(!configured){pill('unknown','서버 미연결');return;}try{const s=await api('ops.status');showService(s);$('loginHint').textContent=hint(s);countdown(s);}catch{pill('unknown','상태 확인 불가');}}
  $('loginForm').addEventListener('submit',async e=>{e.preventDefault();if(busy||!configured)return;busy=true;$('enter').disabled=true;const g=epoch,code=$('code').value.trim();$('code').value='';$('code').type='password';$('codeToggle').setAttribute('aria-pressed','false');$('codeToggle').textContent='보기';say('접속하고 오늘 명단을 불러오는 중이에요…');$('loginError').hidden=true;$('loginError').textContent='';$('loginView').hidden=true;$('loadingView').hidden=false;busyBtn('enter',true);const t0=Date.now();try{let d=await api('auth.login',{code});if(g!==epoch)return;token=d.token;if(!d.rows)d=await api('pilot.list');if(g!==epoch)return;render(d);say((d.master?'전체 배달 현황을 불러왔어요.':'오늘 배달 명단을 불러왔어요.')+speedNote(d,t0));}catch(err){if(g===epoch){if(!data){$('loadingView').hidden=true;$('loginView').hidden=false;}fail(err);if(!data){const le=$('loginError'),c=err&&err.message;le.textContent=message(c)+(ERRORS[c]?'':' ('+String(c||'알 수 없음').slice(0,40)+')');le.hidden=false;}}}finally{busyBtn('enter',false);if(g===epoch){busy=false;$('enter').disabled=!configured;}}});
  for(const b of document.querySelectorAll('[data-filter]'))b.addEventListener('click',()=>{filter=b.dataset.filter;if(data&&!data.master)drawTeam();});
  $('refresh').addEventListener('click',refresh);if($('stopSearch'))$('stopSearch').addEventListener('input',()=>{$('searchClear').hidden=!$('stopSearch').value;if(data&&!data.master)drawTeam();});$('searchClear').addEventListener('click',()=>{$('stopSearch').value='';$('searchClear').hidden=true;if(data&&!data.master)drawTeam();$('stopSearch').focus&&$('stopSearch').focus();});$('logout').addEventListener('click',()=>safeLogout());if($('textSize'))$('textSize').addEventListener('click',()=>{const order=['','l','xl'],names={'':'보통',l:'크게',xl:'아주 크게'},root=document.documentElement,cur=(root.dataset&&root.dataset.text)||'',next=order[(order.indexOf(cur)+1)%order.length];if(root.dataset){if(next)root.dataset.text=next;else delete root.dataset.text;}const b=$('textSize');b.setAttribute('aria-label','글씨 크기: '+names[next]+'. 누르면 '+names[order[(order.indexOf(next)+1)%order.length]]);b.setAttribute('aria-pressed',String(!!next));if(win.MealTextSize)win.MealTextSize.save(next);toast('글씨 크기: '+names[next]);});{const names={'':'보통',l:'크게',xl:'아주 크게'},order=['','l','xl'],de=document.documentElement,cur=(de&&de.dataset&&de.dataset.text)||'',b=$('textSize');if(b&&cur){b.setAttribute('aria-label','글씨 크기: '+names[cur]+'. 누르면 '+names[order[(order.indexOf(cur)+1)%3]]);b.setAttribute('aria-pressed','true');}}
  if($('absencePhoto'))$('absencePhoto').addEventListener('change',photoNeed);
  if($('photoAsk')){$('photoAskClose').addEventListener('click',()=>$('photoAsk').close());$('photoAskTake').addEventListener('click',()=>{$('photoAsk').close();const p=$('photoPanel'),i=$('absencePhoto');if(p&&p.scrollIntoView)p.scrollIntoView({behavior:calm()?'auto':'smooth',block:'center'});if(i&&!i.disabled&&i.click)i.click();});}
  $('recordForm').addEventListener('submit',save);$('recordClose').addEventListener('click',closeRecord);
  $('recordDialog').addEventListener('cancel',e=>{e.preventDefault();closeRecord();});
  $('recordDialog').addEventListener('click',e=>{const d=$('recordDialog');if(e.target!==d||!d.getBoundingClientRect)return;const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeRecord();});
  $('codeToggle').addEventListener('click',()=>{const c=$('code'),show=c.type==='password';c.type=show?'text':'password';$('codeToggle').setAttribute('aria-pressed',String(show));$('codeToggle').textContent=show?'숨기기':'보기';c.focus&&c.focus();});
  // V3.8.2 지훈 팀장 "세교 맛-잇다 누르면 홈으로": 맨 위 제목을 누르면 홈 화면 맨 위로 간다. 로그인 전·마스터 화면에서는 맨 위로만.
  if($('brandHome'))$('brandHome').addEventListener('click',()=>{if(data&&data.master&&$('masterView').go){$('masterView').go('home','top');return;}if(data&&!data.master&&!busy&&page!=='home'){pageScroll.home=0;showPage('home',true);}if(win.scrollTo)win.scrollTo(0,0);});
  for(const b of document.querySelectorAll('[data-page-target]'))b.addEventListener('click',()=>{if(!data||data.master)return;const id=b.dataset.pageTarget;if(busy)return;if(id==='map')return openMap();if(id==='order')return openRoute();showPage(id==='delivery'&&data.visit?'records':id);});
  $('mapClose').addEventListener('click',()=>showPage('delivery'));$('mapPrev').addEventListener('click',()=>stepMap(-1));$('mapNext').addEventListener('click',()=>stepMap(1));
  $('mapRecord').addEventListener('click',()=>{const r=byId(mapAt);if(r&&canAdvance(data,r)){showPage('delivery');openRecord(r);}});
  $('routeOpen').addEventListener('click',openRoute);$('routeClose').addEventListener('click',()=>showPage('delivery'));$('routeSave').addEventListener('click',saveOrder);
  $('orderRefresh').addEventListener('click',async()=>{if(busy||!token||!orderUnverified)return;busy=true;const g=epoch;try{const fresh=await api('pilot.list');if(g!==epoch)return;orderUnverified=false;draft=pick(fresh.rows,'all').map(r=>r.id);render(fresh);drawRouteDialog();say('서버에 저장된 순서를 다시 불러왔어요.');}catch(e){if(g===epoch)fail(e);}finally{if(g===epoch){busy=false;if(page==='order')drawRouteDialog();}}});$('routeProvider').addEventListener('change',()=>{if(data&&!data.master)drawTeam();drawMapRoutes();});$('routeReset').addEventListener('click',()=>{if(busy)return;draft=pick(data&&data.rows,'all').map(r=>r.id);drawRouteDialog();});$('routeHere').addEventListener('click',locate);$('routeRelocate').addEventListener('click',locate);
  // 시트 윗부분을 아래로 끌면 닫힌다(여행 플래너 시트와 같은 동작).
  for(const d of document.querySelectorAll('dialog.ops-dialog')){let y0=null,dy=0;const head=d.querySelector('.ops-dialog-head');const grab=d.querySelector('.ops-grab');for(const h of [head,grab].filter(Boolean)){
   h.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;y0=e.clientY;dy=0;d.style.transition='none';});
   h.addEventListener('pointermove',e=>{if(y0===null)return;dy=Math.max(0,e.clientY-y0);d.style.transform='translateY('+dy+'px)';});
   const end=()=>{if(y0===null)return;y0=null;d.style.transition='';d.style.transform='';if(dy>90){if(d.id==='recordDialog')closeRecord();else d.close();}};h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);}}
  if(win.addEventListener){{let st=0;win.addEventListener('scroll',()=>{if(st)return;st=1;(win.requestAnimationFrame||setTimeout)(()=>{st=0;const h=document.querySelector('.ops-sticky-head');if(h&&h.classList)h.classList.toggle('is-scrolled',(win.scrollY||0)>4);});},{passive:true});}win.addEventListener('online',()=>{net();toast(outbox.length?'인터넷에 다시 연결됐어요. 못 보낸 기록을 보내요.':'인터넷에 다시 연결됐어요.');flushOutbox();});win.addEventListener('offline',net);}
  document.addEventListener('pointerdown',idle);document.addEventListener('keydown',idle);
  window.addEventListener('pagehide',()=>{if(undoJob)commitUndo();clear();});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){keepAwake();flushOutbox();}else if(undoJob)commitUndo();});window.addEventListener('beforeunload',e=>{if(undoJob||outbox.length){e.preventDefault();e.returnValue='';}});every(()=>{if(outbox.length&&nav.onLine!==false)flushOutbox();},20000);window.addEventListener('pageshow',e=>{if(e.persisted)clear();});
  clear();net();if(!configured){$('enter').disabled=true;say('기관 서버가 연결되지 않아 지금은 접속할 수 없어요.');}refreshStatus();
 }
 return {isNetError,overlayRows,UNDO_MS:5000,defaultWellness,navHref,routeLinks,navigationPlan,nextRouteLinks,nextStop,canAdvance,embedUrl,until,RESULTS,VISIT_RESULTS,WELLNESS,search,progress,pick,canRecord,wellnessAllowed,message,statusText,dayText,isEndpoint,mapQuery,mapLinks,start};
})();
if(typeof window!=='undefined'){window.OpsApp=OpsApp;if(typeof document!=='undefined'&&document.getElementById&&document.getElementById('loginForm'))OpsApp.start();}
