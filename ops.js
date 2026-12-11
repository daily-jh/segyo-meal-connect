'use strict';
// V1.0 세교 맛-잇다 운영 화면: 팀 접속코드로 오늘 배달 명단을 보고 배달 결과·안부를 기록한다.
// 마스터(TEAM-00)는 전체 현황과 운영·미운영 버튼을 본다. 미운영이면 봉사팀 화면은 닫힌다.
// 모든 값은 textContent로만 넣는다(HTML 문자열 삽입 금지). 접속코드·토큰은 저장하지 않는다.
const OpsApp=(()=>{
 const RESULTS=[
  ['DELIVERED_DIRECT','대면 전달','직접 만나 전해 드렸어요'],
  ['DELIVERED_CONTACTLESS','비대면 전달','문 앞 등에 두고 왔어요'],
  ['DELIVERED_PROXY','대리 수령','가족·이웃이 대신 받았어요'],
  ['ABSENT','부재','만나지 못했고 전달하지 못했어요'],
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
 const ERRORS={AUTH_REQUIRED:'다시 접속해 주세요.',AUTH_FAILED:'접속코드가 맞지 않아요. 다시 확인해 주세요.',LOCKED:'접속 시도가 너무 많아 잠시 막혔어요. 조금 뒤에 다시 해 주세요.',NOT_CONFIGURED:'기관 서버 준비가 끝나지 않았어요. 복지관에 알려 주세요.',SCHEMA_ERROR:'배정 명단 점검이 필요해요. 복지관에 알려 주세요.',SOURCE_UNAVAILABLE:'기관 자료에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.',FORBIDDEN:'이 배달지는 우리 팀 배정이 아니에요.',BUSY_RETRY:'다른 기록을 저장하는 중이에요. 잠시 뒤 다시 눌러 주세요.',CLOSED:'지금은 미운영이라 배달 화면이 닫혀 있어요.',OFF_HOURS:'배달 화면은 배달일(매월 둘째·넷째 월요일) 12시~17시에만 열려요.',NOT_CONFIRMED:'아직 확정되지 않은 배정이라 기록할 수 없어요. 복지관에 확인해 주세요.',NOT_ENABLED:'운영 기능이 아직 켜지지 않았어요.',CONFLICT:'이 배달지는 오늘 이미 기록되어 있어요.',REQUEST_CONFLICT:'같은 요청이 다른 내용으로 저장되어 있어요. 복지관에 알려 주세요.',INVALID_RESULT:'대면 전달이 아니면 \'특이사항 없음\'을 고를 수 없어요.',INVALID_REQUEST:'요청을 다시 보내 주세요.'};
 const isEndpoint=v=>/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(v)||/^https:\/\/[A-Za-z0-9.-]+\/meal-pilot\/api$/.test(v);
 // 순수 함수: 테스트에서 바로 부른다.
 function progress(rows){const list=Array.isArray(rows)?rows:[];const done=list.filter(r=>r.status&&r.status!=='PENDING');return {total:list.length,done:done.length,left:list.length-done.length,delivered:done.filter(r=>DELIVERED.includes(r.status)).length,other:done.filter(r=>!DELIVERED.includes(r.status)).length,followUp:done.filter(r=>r.wellness==='FOLLOW_UP').length,urgent:done.filter(r=>r.wellness==='URGENT').length};}
 function pick(rows,filter){const list=(Array.isArray(rows)?rows:[]).slice().sort((a,b)=>a.sequence-b.sequence);if(filter==='pending')return list.filter(r=>!r.status||r.status==='PENDING');if(filter==='done')return list.filter(r=>r.status&&r.status!=='PENDING');return list;}
 function canRecord(data,r){return !!(data&&data.mode==='OPERATION'&&data.service&&data.service.available&&!data.master&&r&&r.assignment==='확정'&&(!r.status||r.status==='PENDING'));}
 function wellnessAllowed(result,well){return !(well==='NORMAL'&&!['DELIVERED_DIRECT','VISITED'].includes(result));}
 function search(rows,q){const k=String(q||'').trim().replace(/\s/g,'');return k?(rows||[]).filter(r=>String(r.name||'').replace(/\s/g,'').includes(k)):(rows||[]);}
 function message(code){return ERRORS[code]||'잠시 문제가 생겼어요. 다시 해 보고, 계속되면 복지관에 알려 주세요.';}
 function dayText(iso){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||''));if(!m)return '';const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return (+m[2])+'월 '+(+m[3])+'일('+'일월화수목금토'[d.getUTCDay()]+')';}
 // 지도: 도로명주소와 지도용 동 번호만 지도 앱에 넘긴다(이름·호수·연락처는 넘기지 않는다).
 function mapQuery(r){const addr=String(r&&r.address||'').trim().replace(/\s+/g,' ');if(!addr||addr.length>120||/[\r\n;@]|\d+\s*호(?:\s|$)|\d+\s*층|01[016789][ -]?\d{3,4}[ -]?\d{4}/.test(addr))return '';const b=String(r&&r.building||'').trim();return /^\d{1,4}[A-Za-z]?동$/.test(b)&&!addr.includes(b)?addr+' '+b:addr;}
 function mapLinks(r){const q=mapQuery(r);if(!q)return null;const e=encodeURIComponent(q);return {query:q,kakao:'https://map.kakao.com/link/search/'+e,naver:'https://map.naver.com/p/search/'+e};}
 function statusText(r){if(!r.status||r.status==='PENDING')return r.assignment==='확정'?(r.receipt==='내방'?'수령 전':'배달 전'):'배정 확인 중';return (r.receipt==='내방'&&label(VISIT_RESULTS,r.status))||label(RESULTS,r.status)||'기록됨';}
 function start(){
  const $=id=>document.getElementById(id),cfg=window.MEAL_CONFIG||{},endpoint=String(cfg.pilotApi||''),configured=isEndpoint(endpoint);
  let token='',epoch=0,timer=0,busy=false,data=null,filter='pending',current=null,pending=null,wake=null;
  const nav=typeof navigator==='object'?navigator:{};
  async function keepAwake(){if(wake||!nav.wakeLock||!token||!data||data.master||data.mode!=='OPERATION'||document.visibilityState==='hidden')return;try{wake=await nav.wakeLock.request('screen');wake.addEventListener('release',()=>{wake=null;});}catch{wake=null;}}
  function letSleep(){if(wake){const w=wake;wake=null;w.release().catch(()=>{});}}
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;};
  const say=t=>{$('status').textContent=t;};
  const toast=t=>{if(window.MealUI&&window.MealUI.toast)window.MealUI.toast(t);else say(t);};
  const ask=o=>window.MealUI&&window.MealUI.confirm?window.MealUI.confirm(o.title,o.message,o.confirmText):Promise.resolve(window.confirm(o.title+'\n'+o.message));
  async function api(action,extra={}){if(!configured)throw Error('NOT_CONFIGURED');const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,token,...extra}),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});const v=await res.json();if(!v.ok)throw Error(v.error||'SERVER_ERROR');return v.data;}
  function pill(state,text){const p=$('servicePill');p.dataset.state=state;p.textContent=text;}
  function showService(s){if(!s)return pill('unknown','상태 확인 불가');if(!s.enabled)return pill('pilot','조회 전용');if(!s.open)return pill('closed','미운영');if(!s.available)return pill('waiting',s.next?'다음 배달 '+dayText(s.next):'배달 시간 아님');pill('open','배달 중');}
  function hint(s){if(!s||!s.enabled)return '팀장님께 받은 팀 접속코드를 입력해 주세요.';if(!s.open)return '지금은 미운영이에요. 복지관이 운영을 시작하면 접속할 수 있어요.';if(s.anytime)return '팀 접속코드를 입력해 주세요.';if(!s.available)return '배달 화면은 배달일 '+(s.hours||'12:00~17:00')+'에 열려요.'+(s.next?' 다음 배달일은 '+dayText(s.next)+'이에요.':'');return '배달 시간이에요. 팀 접속코드를 입력해 주세요.';}
  function clear(){letSleep();epoch++;token='';data=null;current=null;pending=null;clearTimeout(timer);busy=false;const d=$('recordDialog');if(d.open)d.close();$('stops').replaceChildren();$('nextCard').replaceChildren();$('masterView').replaceChildren();$('masterView').hidden=true;$('teamView').hidden=true;$('loginView').hidden=false;document.querySelector('main').classList.remove('admin');$('code').value='';if($('stopSearch'))$('stopSearch').value='';$('enter').disabled=!configured;}
  function idle(){clearTimeout(timer);if(token)timer=setTimeout(()=>logout('15분 동안 조작이 없어 로그아웃했어요.'),900000);}
  async function logout(note){const old=token;clear();say(note||'로그아웃했어요.');refreshStatus();if(old)try{await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'auth.logout',token:old}),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});}catch{}}
  function fail(e){const code=e&&e.message;if(['CLOSED','OFF_HOURS'].includes(code)&&token)return logout(message(code));if(['AUTH_REQUIRED','NOT_CONFIGURED','SCHEMA_ERROR','CLOSED','OFF_HOURS'].includes(code)){clear();refreshStatus();}say(message(code));}
  function stopCard(r,primary){
   const a=el('article','',primary?'ops-stop ops-next':'ops-stop');a.dataset.status=r.status||'PENDING';
   const head=el('div','','ops-stop-head');head.append(el('span',r.sequence,'ops-seq'),el('h3',r.name),el('span',statusText(r),'ops-chip'));a.append(head);
   a.append(el('p',[r.address,r.detail].filter(Boolean).join(' '),'ops-addr'));
   const meta=el('p','','ops-meta');meta.textContent=[r.area||'행정동 미기재','수령 '+(r.receipt||'확인 필요'),'수량 '+(r.quantity??'미정')].join(' · ');a.append(meta);
   if(r.status&&r.status!=='PENDING'){const w=label(WELLNESS,r.wellness);a.append(el('p','기록 '+(r.recordedAt||'')+(w?' · 안부: '+w:''),r.wellness==='URGENT'||r.wellness==='FOLLOW_UP'?'ops-flag':'ops-meta'));}
   const actions=el('div','','ops-actions');
   if(r.phone){const call=el('a','전화하기','button secondary');call.href='tel:'+String(r.phone).replace(/[^0-9+]/g,'');actions.append(call);}
   const m=mapLinks(r);if(m){for(const [t,href] of [['카카오맵',m.kakao],['네이버지도',m.naver]]){const l=el('a',t,'button secondary ops-map');l.href=href;l.target='_blank';l.rel='noopener noreferrer';l.referrerPolicy='no-referrer';l.setAttribute('aria-label',r.sequence+'번 배달지를 '+t+'에서 열기');actions.append(l);}}
   if(r.address){const copy=el('button','주소 복사','secondary');copy.type='button';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText([r.address,r.detail].filter(Boolean).join(' '));toast('주소를 복사했어요.');}catch{say('주소를 복사하지 못했어요.');}});actions.append(copy);}
   if(canRecord(data,r)){const rec=el('button','결과 기록',primary?'ops-record-main':'');rec.type='button';rec.addEventListener('click',()=>openRecord(r));actions.append(rec);}
   else if(data&&data.mode==='OPERATION'&&r.assignment!=='확정'&&(!r.status||r.status==='PENDING'))actions.append(el('small','확정 전이라 기록할 수 없어요','ops-meta'));
   a.append(actions);return a;
  }
  function drawTeam(){
   const rows=data.rows||[],p=progress(rows);
   const visit=!!data.visit;$('teamName').textContent=data.team;$('teamDate').textContent=data.service&&data.service.date?dayText(data.service.date)+(visit?' 내방 수령':' 배달'):'';
   const note=$('modeNote');note.hidden=data.mode==='OPERATION';if(data.mode!=='OPERATION')note.textContent='지금은 조회 전용이에요. 운영이 시작되면 결과를 기록할 수 있어요.';
   $('doneText').textContent='기록 '+p.done+' / '+p.total+'가정';$('leftText').textContent=p.left?(visit?'아직 안 오신 분 '+p.left+'명':'남은 배달 '+p.left+'곳'):(visit?'오늘 내방 수령을 모두 기록했어요':'오늘 배달을 모두 기록했어요');
   $('progress').max=Math.max(p.total,1);$('progress').value=p.done;
   const q=$('stopSearch')?$('stopSearch').value:'';const next=visit||q.trim()?null:pick(rows,'pending')[0];$('nextCard').replaceChildren();
   if(next&&data.mode==='OPERATION'){const box=el('div','','ops-next-wrap');box.append(el('h3','다음 배달지','ops-label'),stopCard(next,true));$('nextCard').append(box);}
   for(const b of document.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter===filter));
   for(const b of document.querySelectorAll('[data-filter]'))b.textContent={pending:visit?'수령 전':'남은 배달',done:'기록 완료',all:'전체'}[b.dataset.filter]||b.textContent;
   const list=search(pick(rows,filter),q).filter(r=>!(next&&data.mode==='OPERATION'&&filter==='pending'&&r===next));$('stops').replaceChildren();
   for(const r of list)$('stops').append(stopCard(r,false));
   if(!list.length&&!(next&&filter==='pending'))$('stops').append(el('p',filter==='done'?'아직 기록한 배달지가 없어요.':'보여 줄 배달지가 없어요.','ops-empty'));
   keepAwake();
  }
  function render(d){
   data=d;showService(d.service);$('loginView').hidden=true;
   const master=!!(d.master&&window.MasterView);document.querySelector('main').classList.toggle('admin',master);$('masterView').hidden=!master;$('teamView').hidden=master;
   if(master){$('teamView').hidden=true;window.MasterView.render($('masterView'),d,{onToggle:toggleService,onAnytime:toggleAnytime,onRefresh:refresh});}else drawTeam();
   idle();
  }
  async function refresh(){if(busy||!token)return;busy=true;const g=epoch;try{const d=await api('pilot.list');if(g===epoch){render(d);say('명단을 새로 불러왔어요.');}}catch(e){if(g===epoch)fail(e);}finally{if(g===epoch)busy=false;}}
  async function toggleService(open){
   if(busy||!token)return;
   const ok=await ask(open?{title:'운영을 시작할까요?',message:'봉사팀이 접속해 오늘 명단을 보고 결과를 기록할 수 있게 돼요.',confirmText:'운영 시작'}:{title:'운영을 종료할까요?',message:'봉사팀 화면이 바로 닫혀요. 접속해 있던 봉사자도 다음 조작부터 명단을 볼 수 없어요.',confirmText:'운영 종료',danger:true});
   if(!ok)return;busy=true;const g=epoch;
   try{await api('ops.setOpen',{open});if(g!==epoch)return;busy=false;await refresh();toast(open?'운영을 시작했어요.':'운영을 종료했어요.');}catch(e){if(g===epoch)fail(e);}finally{if(g===epoch)busy=false;}
  }
  async function toggleAnytime(anytime){
   if(busy||!token)return;
   const ok=await ask(anytime?{title:'시간 제한 없이 열까요?',message:'운영 중이면 배달일·시간과 상관없이 봉사팀이 접속해 기록할 수 있어요.',confirmText:'시간 제한 없음'}:{title:'배달 시간에만 열까요?',message:'매월 둘째·넷째 월요일 12시~17시에만 봉사팀 화면이 열려요.',confirmText:'배달 시간에만'});
   if(!ok)return;busy=true;const g=epoch;
   try{await api('ops.setAnytime',{anytime});if(g!==epoch)return;busy=false;await refresh();toast(anytime?'시간 제한 없이 열었어요.':'배달 시간에만 열려요.');}catch(e){if(g===epoch)fail(e);}finally{if(g===epoch)busy=false;}
  }
  function choices(box,name,list,onChange){box.replaceChildren();for(const [code,title,hint] of list){const l=el('label','','ops-choice');l.dataset.code=code;const i=el('input');i.type='radio';i.name=name;i.value=code;i.required=true;i.addEventListener('change',onChange);const t=el('span','','ops-choice-text');t.append(el('strong',title),el('small',hint));l.append(i,t);box.append(l);}}
  function syncWell(){const f=$('recordForm'),result=f.elements.result.value;for(const i of f.querySelectorAll('input[name="wellness"]')){const ok=wellnessAllowed(result,i.value);i.disabled=!ok;if(!ok&&i.checked)i.checked=false;i.closest('label').classList.toggle('is-off',!ok);}$('urgentNote').hidden=f.elements.wellness.value!=='URGENT';pending=null;}
  function openRecord(r){
   current=r;pending=null;$('recordTitle').textContent=r.sequence+'. '+r.name;$('recordAddress').textContent=[r.address,r.detail].filter(Boolean).join(' ');
   choices($('resultChoices'),'result',data&&data.visit?VISIT_RESULTS:RESULTS,syncWell);choices($('wellChoices'),'wellness',WELLNESS,syncWell);syncWell();$('recordSave').disabled=false;$('recordDialog').showModal();
  }
  async function save(e){
   e.preventDefault();if(busy||!current||!token)return;const f=$('recordForm'),result=f.elements.result.value,wellness=f.elements.wellness.value;
   if(!result||!wellness)return say('배달 결과와 안부를 모두 골라 주세요.');if(!wellnessAllowed(result,wellness))return say(message('INVALID_RESULT'));
   const ok=await ask({title:'이대로 저장할까요?',message:current.name+' · '+label(data&&data.visit?VISIT_RESULTS:RESULTS,result)+' · 안부: '+label(WELLNESS,wellness)+'\n저장한 뒤에는 고칠 수 없어요.',confirmText:'저장'});if(!ok)return;
   const key=current.id+'|'+result+'|'+wellness;if(!pending||pending.key!==key)pending={key,id:(crypto.randomUUID?crypto.randomUUID():fallbackId())};
   busy=true;$('recordSave').disabled=true;const g=epoch;
   try{await api('ops.record',{assignment_id:current.id,request_id:pending.id,result,wellness});if(g!==epoch)return;pending=null;$('recordDialog').close();busy=false;await refresh();if(g!==epoch)return;const nx=data&&!data.master&&!data.visit?pick(data.rows,'pending')[0]:null;toast(wellness==='URGENT'?'저장했어요. 복지관에도 바로 연락해 주세요.':nx?'저장했어요. 다음은 '+nx.sequence+'번 배달지예요.':'저장했어요. 오늘 배달을 모두 기록했어요.');const n=$('nextCard');if(nx&&n.scrollIntoView)n.scrollIntoView({behavior:'smooth',block:'start'});}
   catch(e){if(g!==epoch)return;if(e.message==='CONFLICT'){$('recordDialog').close();busy=false;await refresh();}fail(e);}
   finally{if(g===epoch){busy=false;$('recordSave').disabled=false;}}
  }
  function fallbackId(){const b=new Uint8Array(16);crypto.getRandomValues(b);b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);}
  async function refreshStatus(){if(!configured){pill('unknown','서버 미연결');return;}try{const s=await api('ops.status');showService(s);$('loginHint').textContent=hint(s);}catch{pill('unknown','상태 확인 불가');}}
  $('loginForm').addEventListener('submit',async e=>{e.preventDefault();if(busy||!configured)return;busy=true;$('enter').disabled=true;const g=epoch,code=$('code').value.trim();$('code').value='';say('접속하는 중이에요…');try{let d=await api('auth.login',{code});if(g!==epoch)return;token=d.token;if(!d.rows)d=await api('pilot.list');if(g!==epoch)return;render(d);say(d.master?'전체 배달 현황을 불러왔어요.':'오늘 배달 명단을 불러왔어요.');}catch(err){if(g===epoch)fail(err);}finally{if(g===epoch){busy=false;$('enter').disabled=!configured;}}});
  for(const b of document.querySelectorAll('[data-filter]'))b.addEventListener('click',()=>{filter=b.dataset.filter;if(data&&!data.master)drawTeam();});
  $('refresh').addEventListener('click',refresh);if($('stopSearch'))$('stopSearch').addEventListener('input',()=>{if(data&&!data.master)drawTeam();});$('logout').addEventListener('click',()=>logout());
  $('recordForm').addEventListener('submit',save);$('recordClose').addEventListener('click',()=>{pending=null;$('recordDialog').close();});
  document.addEventListener('pointerdown',idle);document.addEventListener('keydown',idle);
  window.addEventListener('pagehide',clear);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')keepAwake();});window.addEventListener('pageshow',e=>{if(e.persisted)clear();});
  clear();if(!configured){$('enter').disabled=true;say('기관 서버가 연결되지 않아 지금은 접속할 수 없어요.');}refreshStatus();
 }
 return {RESULTS,VISIT_RESULTS,WELLNESS,search,progress,pick,canRecord,wellnessAllowed,message,statusText,dayText,isEndpoint,mapQuery,mapLinks,start};
})();
if(typeof window!=='undefined'){window.OpsApp=OpsApp;if(typeof document!=='undefined'&&document.getElementById&&document.getElementById('loginForm'))OpsApp.start();}
