'use strict';
// V0.9.7 배달 마스터(TEAM-00) 관리자 화면: 팀별 배달현황 구조도·현황표·행정동 분포·점검 알림·상세 명단.
// V1.7(2026-12-11): 오늘 진행판(진행률·막대)·점검 알림 우선·알림 누르면 해당 팀으로 이동·보기 필터, 내방 팀 분리 집계.
// V2.7(2026-12-12): 후속 조치 판(미처리 부재·거부·재방문·확인 필요·긴급, 확인 중/처리 완료 + 메모, opts.onFollowup).
// V3.3(2026-12-12): 상세 명단을 진행 상태 카드로. 한 집의 상태를 하나(긴급·확인 필요·전달 못함·전달 완료·배달 전·배정 미확정)로 정해 색·표시·필터·정렬에 같이 쓴다.
// V3.2(2026-12-12): 배달 날 흐름 순서(긴급 띠 → 오늘 진행 → 팀별 진행판 → 후속 조치 → 점검 알림 → 운영 → 상세 명단), 팀 색 구별, 다시 그려도 보던 필터·펼친 팀 유지.
 // V1.0: 운영·미운영 버튼(opts.onToggle), 오늘 기록 진행 현황, 긴급·확인 필요 알림(이름 없이)을 더했다.
// V3.7(2026-12-13): 마스터 도구. 기록 고치기(opts.onCorrect, 원래 줄은 두고 정정 줄을 더함), 다른 팀으로 옮기기(opts.onReassign), 봉사자 화면 미리 보기, 연속 부재 알림, 월별 실적 인쇄(opts.onMonthly, 결재란).
// 기록은 하지 않는다. 모든 값은 textContent로만 넣는다(HTML 문자열 삽입 금지). 개인정보(이름·주소·연락처)는 상세 명단을 펼칠 때만 보인다.
const MasterView=(()=>{
 const clean=v=>String(v??'').trim();
 // V1.7: 내방(TEAM-90)은 배달팀과 따로 센다. 남은 배달은 기록할 수 있는 확정 배정만, 진행률은 확정 배정 대비 기록 수.
 const OK=['DELIVERED_DIRECT','DELIVERED_CONTACTLESS','DELIVERED_PROXY','VISITED'];
 const isVisit=info=>clean(info&&info.id)==='TEAM-90'||/내방/.test(clean(info&&info.kind));
 const qty=r=>Number.isFinite(r.quantity)&&r.quantity>0?r.quantity:0;
 const pct=(a,b)=>b?Math.round(a*100/b):0;
 const hm=v=>{const m=/(\d{1,2}):(\d{2})/.exec(clean(v));return m?m[1].padStart(2,'0')+':'+m[2]:'';};
 // V3.2: 다시 그려도(새로고침·자동 새로고침) 보던 필터와 펼친 팀, 후속 조치 목록 열림을 그대로 둔다. 화면 메모리에만 있고 저장하지 않는다.
 const memo={team:'',area:'',q:'',show:'',sort:'',only:'',open:new Set(),follow:false,setup:false,month:'',monthly:null,page:'home',scroll:{}};
 const MPAGES=[['home','홈','ops-dock-home'],['check','확인할 일','ops-dock-records'],['list','명단','ops-dock-list'],['more','월간·배정','m-dock-more']];
 const win=()=>typeof window!=='undefined'?window:{};
 function summarize(data){
  const rows=Array.isArray(data&&data.rows)?data.rows:[];
  const listed=Array.isArray(data&&data.teams)?data.teams:[];
  const order=listed.map(t=>clean(t.team));
  for(const r of rows){const t=clean(r.team);if(t&&!order.includes(t))order.push(t);}
  const live=!!(data&&data.mode==='OPERATION');
  const teams=order.map(name=>{
   const info=listed.find(t=>clean(t.team)===name)||{};const visit=isVisit(info);
   const list=rows.filter(r=>clean(r.team)===name).sort((a,b)=>a.sequence-b.sequence);
   const areas={};for(const r of list){const a=clean(r.area)||'행정동 미기재';areas[a]=(areas[a]||0)+1;}
   const done=list.filter(r=>r.status&&r.status!=='PENDING'),delivered=done.filter(r=>OK.includes(r.status));
   const confirmed=list.filter(r=>r.assignment==='확정');
   return {id:clean(info.id),team:name,name:clean(info.label)||name,problem:info.problem==='SCHEMA',kind:clean(info.kind)||(visit?'내방':''),visit,count:list.length,
    done:done.length,delivered:delivered.length,deliveredQty:delivered.reduce((n,r)=>n+qty(r),0),other:done.length-delivered.length,
    left:confirmed.filter(r=>!r.status||r.status==='PENDING').length,
    followUp:done.filter(r=>r.wellness==='FOLLOW_UP').length,urgent:done.filter(r=>r.wellness==='URGENT').length,
    confirmed:confirmed.length,pending:list.length-confirmed.length,quantity:list.reduce((n,r)=>n+qty(r),0),noQuantity:list.filter(r=>!qty(r)).length,
    receiptCheck:list.filter(r=>r.receipt!==(visit?'내방':'배달')).length,noPhone:list.filter(r=>!clean(r.phone)).length,areas,rows:list,
    lastAt:done.map(r=>hm(r.recordedAt)).filter(Boolean).sort().pop()||''};
  });
  let tn=0;for(const t of teams)t.tone=t.visit?'visit':String(tn++%6+1);
  const areaNames=[...new Set(rows.map(r=>clean(r.area)||'행정동 미기재'))].sort((a,b)=>a.localeCompare(b,'ko'));
  const total=(k,f)=>teams.filter(f||(()=>true)).reduce((n,t)=>n+t[k],0);
  const alerts=[];const sv=data&&data.service||{};
  if(live)for(const t of teams){if(t.urgent)alerts.push({level:'urgent',team:t.team,show:'flag',text:t.name+': 긴급상황 '+t.urgent+'건, 바로 확인해 주세요'});if(t.followUp)alerts.push({level:'warn',team:t.team,show:'flag',text:t.name+': 담당자 확인 필요 '+t.followUp+'건'});}
  if(sv.enabled&&sv.open&&sv.anytime)alerts.push({level:'warn',text:'봉사팀 화면이 시간 제한 없이 열려 있습니다. 시범 운영이 끝나면 ‘배달 시간에만’을 눌러 주세요.'});
  for(const t of teams){
   // V3.8.5: 서버가 이 팀 명단을 시트 불일치로 비워 보냈다. 원인과 고칠 곳을 바로 알려 준다.
   if(t.problem){alerts.push({level:'urgent',team:t.team,text:t.name+': 팀 이름이 시트끼리 달라 명단을 못 불러왔어요. 봉사자관리 B열, 배달배정 I열, 대상자관리 M열의 팀 이름을 똑같이 맞춰 주세요.'});continue;}
   if(!t.count)alerts.push({level:'warn',team:t.team,text:t.name+': 배정된 가정이 없습니다.'});
   if(t.pending)alerts.push({level:'warn',team:t.team,show:'pending',text:t.name+': 미확정 배정 '+t.pending+'건'+(live?'(기록할 수 없음)':'')});
   if(t.noQuantity)alerts.push({level:'info',team:t.team,text:t.name+': 제공 수량 미입력 '+t.noQuantity+'건'});
   if(t.receiptCheck)alerts.push({level:'info',team:t.team,text:t.name+': 수령 방식 확인 필요 '+t.receiptCheck+'건'});
   if(t.noPhone)alerts.push({level:'info',team:t.team,text:t.name+': 연락처 미등록 '+t.noPhone+'건'});
  }
  const rank={urgent:0,warn:1,info:2};alerts.sort((a,b)=>rank[a.level]-rank[b.level]);
  const today={live,done:total('done'),delivered:total('delivered'),deliveredQty:total('deliveredQty'),other:total('other'),left:total('left'),pending:total('pending'),confirmed:total('confirmed'),followUp:total('followUp'),urgent:total('urgent')};
  today.rate=pct(today.done,today.done+today.left);
  const notVisit=t=>!t.visit,isV=t=>t.visit;
  return {today,teams,areaNames,totals:{teams:teams.filter(notVisit).length,households:total('count',notVisit),visits:total('count',isV),confirmed:total('confirmed'),pending:total('pending'),quantity:total('quantity'),noQuantity:total('noQuantity'),areas:areaNames.length},alerts};
 }
 function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;}
 function kpis(s){const box=el('div','','m-kpis');for(const [label,value] of [['배달팀',s.totals.teams+'팀'],['배달 가정',s.totals.households+'가정'],...(s.totals.visits?[['내방 수령',s.totals.visits+'명']]:[]),['확정 배정',s.totals.confirmed+'건'],['미확정 배정',s.totals.pending+'건'],['제공 수량 합계',s.totals.quantity+'개'],['행정동',s.totals.areas+'곳']]){const k=el('div','','m-kpi');k.append(el('small',label),el('strong',value));box.append(k);}return box;}
 function tree(s,onPick){
  const wrap=el('div','','m-tree');const root=el('div','','m-root');root.append(el('strong','오산세교종합사회복지관'),el('small','배달 '+s.totals.households+'가정 · '+s.totals.teams+'팀'+(s.totals.visits?' · 내방 '+s.totals.visits+'명':'')));wrap.append(root);
  const branches=el('ul','','m-branches');
  for(const t of s.teams){
   const li=el('li','','m-branch');const b=el('button','','m-team');b.type='button';b.dataset.team=t.team;b.dataset.tone=t.tone;if(t.visit)b.dataset.kind='visit';if(t.urgent)b.dataset.alert='urgent';else if(t.followUp)b.dataset.alert='warn';
   b.append(el('strong',t.name),el('span',t.count+'가정'+(t.kind?' · '+t.kind:'')));
   const bar=el('progress');
   if(s.today.live){const base=t.done+t.left;bar.max=Math.max(base,1);bar.value=t.done;bar.setAttribute('aria-label',t.name+' 오늘 기록 '+t.done+'/'+base);b.append(bar,el('small','오늘 '+t.done+'/'+base+' · '+pct(t.done,base)+'%'+(t.urgent+t.followUp?' · 확인 필요 '+(t.urgent+t.followUp):'')));}
   else{bar.max=Math.max(t.count,1);bar.value=t.confirmed;bar.setAttribute('aria-label',t.name+' 확정 '+t.confirmed+'/'+t.count);b.append(bar,el('small','확정 '+t.confirmed+' · 미확정 '+t.pending));}
   b.addEventListener('click',()=>onPick(t.team));li.append(b);
   const leaves=el('ul','','m-leaves');for(const [area,n] of Object.entries(t.areas).sort((x,y)=>x[0].localeCompare(y[0],'ko')))leaves.append(el('li',area+' '+n,'m-leaf'));
   if(!t.count)leaves.append(el('li','배정 없음','m-leaf m-empty'));
   li.append(leaves);branches.append(li);
  }
  wrap.append(branches);return wrap;
 }
 function table(head,body){const scroll=el('div','','table-scroll');const tb=el('table','','admin-table');const tr=el('tr');for(const h of head)tr.append(el('th',h));const th=el('thead');th.append(tr);const tbody=el('tbody');for(const r of body){const row=el('tr');for(const c of r)row.append(el('td',c));tbody.append(row);}tb.append(th,tbody);scroll.append(tb);return scroll;}
 function section(title,...kids){const s=el('section','','m-section');s.append(el('h3',title),...kids);return s;}
 const RESULT={DELIVERED_DIRECT:'만나서 전달',DELIVERED_CONTACTLESS:'문앞에 두고 옴',DELIVERED_PROXY:'대리 수령',VISITED:'내방 수령',ABSENT:'부재·미전달',REFUSED:'수령 거부',RESCHEDULED:'재방문 예정',CANCELLED:'배달 취소',RECORDED:'기록됨'};
 const WELL={NORMAL:'특이사항 없음',UNCHECKED:'확인하지 못함',FOLLOW_UP:'담당자 확인 필요',URGENT:'긴급상황'};
 // V2.7 후속 조치: 날짜와 상관없이 남은 부재·수령 거부·재방문·안부 확인 필요·긴급 기록. 이름·연락처는 '목록 보기'를 눌러야 그린다.
 const FOLLOW_STATUS=['확인 중','처리 완료'];
 function followCard(x,opts){
  const a=el('article','','stop m-follow');a.dataset.status=x.status;if(opts&&opts.toneOf)a.dataset.tone=opts.toneOf(x.team);if(x.urgent)a.dataset.wellness='URGENT';
  const who=opts&&opts.nameOf?opts.nameOf(x.team):x.team;
  a.append(el('h4',dayText(x.date)+' · '+who+' · '+(x.name||'이름 미등록')),
   el('p',(RESULT[x.result]||'기록됨')+(WELL[x.wellness]?' · 안부 '+WELL[x.wellness]:''),x.urgent||x.wellness==='FOLLOW_UP'?'m-flag':'access-note'),
   el('p','연락처: '+(x.phone||'미등록')),el('p','처리 상태: '+x.status+(x.note?' · '+x.note:''),'m-follow-state'));
  if(opts&&opts.onFollowup){
   const note=el('input','','m-follow-note');note.type='text';note.maxLength=200;note.placeholder='처리 메모(선택, 200자까지)';note.value=x.note||'';note.setAttribute('aria-label',who+' '+(x.name||'')+' 처리 메모');
   const row=el('div','','m-follow-actions'),btns=[];
   const sync=()=>{for(const b of btns)b.disabled=b.dataset.status===x.status&&clean(note.value)===clean(x.note);};
   for(const st of FOLLOW_STATUS){const b=el('button',st,st==='처리 완료'?'m-follow-done':'secondary');b.type='button';b.dataset.status=st;b.addEventListener('click',()=>opts.onFollowup(x.id,st,clean(note.value)));btns.push(b);row.append(b);}
   note.addEventListener('input',sync);sync();a.append(note,row);
  }
  if(opts&&opts.onCorrect&&x.id&&/^[a-f0-9-]{36}$/.test(String(x.id)))a.append(...toolRow(a,[['기록 고치기',close=>fixEditor({id:x.id,result:x.result,wellness:x.wellness},x.teamId==='TEAM-90',opts,close)]]));
  return a;
 }
 function followPanel(f,opts){
  const items=Array.isArray(f&&f.items)?f.items:[],open=items.filter(x=>x.status!=='처리 완료'),urgent=open.filter(x=>x.urgent).length;
  const box=el('section','','m-section m-follow-box');box.dataset.state=f&&f.error?'error':urgent?'urgent':open.length?'open':'clear';
  box.append(el('h3','후속 조치'+(open.length?' '+open.length+'건':'')));
  if(f&&f.error){box.append(el('p','후속 조치 목록을 읽지 못했어요. 새로고침해 주세요.','access-note'));return box;}
  box.append(el('p',open.length?'부재·수령 거부·재방문·안부 확인 필요 기록 중 아직 끝나지 않은 건이에요'+(urgent?'(긴급 '+urgent+'건)':'')+'. 처리 상태와 메모는 시트 안부확인 탭에 남아요.':'남은 후속 조치가 없어요. 처리 완료한 건은 14일 동안 아래에 보여요.','access-note'));
  if(!items.length)return box;
  const list=el('div','','m-follow-list');let shown=false;
  const b=el('button','목록 보기 ('+items.length+'건)','secondary m-follow-toggle');b.type='button';b.setAttribute('aria-expanded','false');
  const flip=()=>{shown=!shown;memo.follow=shown;b.setAttribute('aria-expanded',String(shown));b.textContent=shown?'목록 닫기':'목록 보기 ('+items.length+'건)';list.replaceChildren();if(shown)for(const x of items)list.append(followCard(x,opts));};
  b.addEventListener('click',flip);box.append(b,list);if(memo.follow)flip();return box;
 }
 function dayText(iso){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||''));if(!m)return '';const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return (+m[2])+'월 '+(+m[3])+'일('+'일월화수목금토'[d.getUTCDay()]+')';}
 function opsPanel(data,s,opts){
  const sv=data.service||{},box=el('section','','m-section m-ops');box.dataset.state=!sv.enabled?'pilot':!sv.open?'closed':sv.available?'open':'waiting';
  const head=el('div','','m-ops-head');const txt=el('div');txt.append(el('small','봉사팀 화면'),el('h3',!sv.enabled?'조회 전용(운영 기능 꺼짐)':!sv.open?'미운영 · 닫힘':sv.anytime?'운영 중 · 시간 제한 없이 열림':sv.available?'운영 중 · 지금 열림':'운영 중 · 배달 시간에 열림'));head.append(txt);
  const seg=el('div','','m-ops-switch');seg.setAttribute('role','group');seg.setAttribute('aria-label','봉사팀 화면 운영 상태');
  for(const [open,text] of [[true,'운영'],[false,'미운영']]){const b=el('button',text);b.type='button';b.dataset.open=String(open);b.setAttribute('aria-pressed',String(!!sv.open===open));b.disabled=!sv.enabled||!(opts&&opts.onToggle)||!!sv.open===open;b.addEventListener('click',()=>opts.onToggle(open));seg.append(b);}
  head.append(seg);box.append(head);
  const tseg=el('div','','m-ops-switch m-ops-time');tseg.setAttribute('role','group');tseg.setAttribute('aria-label','봉사팀 화면 여는 시간');
  for(const [any,text] of [[false,'배달 시간에만'],[true,'시간 제한 없음']]){const b=el('button',text);b.type='button';b.dataset.anytime=String(any);b.setAttribute('aria-pressed',String(!!sv.anytime===any));b.disabled=!sv.enabled||!(opts&&opts.onAnytime)||!!sv.anytime===any;b.addEventListener('click',()=>opts.onAnytime(any));tseg.append(b);}
  box.append(tseg);
  const lines=[(sv.anytime?'시간 제한 없음 · 원래 배달일: ':'배달일: ')+'매월 둘째·넷째 월요일 '+(sv.hours||'09:00~18:00')+(sv.next?' · 다음 배달일 '+dayText(sv.next):'')];
  if(!sv.enabled)lines.push('기관 편집기에서 enableOperation을 한 번 실행하면 버튼이 켜져요.');else if(!sv.open)lines.push('운영을 누르면 배달 시간 동안 봉사팀이 접속해 결과를 기록할 수 있어요.');else lines.push('미운영을 누르면 배달 시간이어도 봉사팀 화면이 바로 닫혀요.');
  if(sv.changedAt)lines.push('마지막 변경 '+String(sv.changedAt).replace('T',' ').slice(0,16));
  for(const l of lines)box.append(el('p',l,'access-note'));
  if(opts&&opts.onRefresh){const r=el('button','새로고침','secondary');r.type='button';r.addEventListener('click',()=>opts.onRefresh());box.append(r);}
  return box;
 }
 // 오늘 진행판: 진행률 + 전달·부재·남음 막대 + 확인 필요. 이름은 넣지 않는다.
 function todayKpis(s,loaded){
  const t=s.today,box=el('section','','m-section m-board');const base=t.done+t.left;
  const head=el('div','','m-board-head');const big=el('div','','m-board-rate');big.append(el('strong',t.rate+'%'),el('small','오늘 기록 '+t.done+' / '+base+'가정'));head.append(el('h3','오늘 배달 진행'),big);box.append(head);
  const stack=el('div','','m-stack');stack.setAttribute('role','img');stack.setAttribute('aria-label','전달 '+t.delivered+', 부재·기타 '+t.other+', 남음 '+t.left);
  for(const [cls,n] of [['m-s-ok',t.delivered],['m-s-other',t.other],['m-s-left',t.left]]){const seg=el('span','','m-seg '+cls);if(seg.style)seg.style.flexGrow=String(n);if(!n)seg.hidden=true;stack.append(seg);}
  box.append(stack);
  const k=el('div','','m-kpis m-today');for(const [label,value,cls] of [['오늘 기록 완료',t.done+'건','m-k-ok'],['남은 배달',t.left+'건',''],['부재·기타',t.other+'건','m-k-other'],['확인 필요',(t.followUp+t.urgent)+'건',t.urgent?'m-hot':t.followUp?'m-warm':'']]){const d=el('div','','m-kpi '+cls);d.append(el('small',label),el('strong',value));k.append(d);}
  box.append(k);
  box.append(el('p','전달 '+t.delivered+'가정 · 전달 수량 '+t.deliveredQty+'개'+(t.pending?' · 미확정 '+t.pending+'건은 기록할 수 없어 남은 배달에서 뺐어요.':''),'access-note'));
  if(loaded)box.append(el('p',loaded+' 기준이에요. 1분마다 저절로 새로 불러와요.','m-loaded'));
  return box;
 }
 // V3.2: 긴급 기록이 있으면 맨 위에 붉은 띠. 이름 없이 팀과 건수만, 누르면 그 팀의 확인 필요 명단으로 간다.
 function urgentBand(s,pick){
  const hot=s.teams.filter(t=>t.urgent);if(!s.today.live||!hot.length)return [];
  const box=el('section','','m-section m-urgent-band');box.setAttribute('role','alert');
  box.append(el('h3','긴급상황 '+s.today.urgent+'건이 기록됐어요'),el('p','바로 전화로 확인해 주세요. 팀을 누르면 그 집만 명단 탭에 보여요.'));
  const row=el('div','','m-urgent-teams');for(const t of hot){const b=el('button',t.name+' 긴급 '+t.urgent+'건 보기','m-urgent-go');b.type='button';b.dataset.tone=t.tone;b.addEventListener('click',()=>pick(t.team,'flag'));row.append(b);}
  box.append(row);return [box];
 }
 // V3.2: 팀별 진행판. 팀마다 한 줄: 색 표시, 시작 전·진행 중·끝남, 전달·부재·남음 막대, 마지막 기록 시각, 확인할 것.
 function teamBoard(s,pick){
  const box=el('section','','m-section m-teamboard');box.append(el('h3','팀별 진행'),el('p','팀을 누르면 아래 상세 명단이 그 팀으로 바뀌어요.','access-note'));
  const list=el('div','','m-tb-list');
  for(const t of s.teams){
   const base=t.done+t.left,state=!t.done?'wait':t.left?'run':'done';
   const b=el('button','','m-tb');b.type='button';b.dataset.team=t.team;b.dataset.tone=t.tone;b.dataset.state=state;if(t.urgent)b.dataset.alert='urgent';else if(t.followUp)b.dataset.alert='warn';
   const head=el('span','','m-tb-head');head.append(el('strong',t.name),el('span',{wait:'시작 전',run:'진행 중',done:'끝남'}[state],'m-tb-state'));
   const bar=el('span','','m-stack m-tb-bar');bar.setAttribute('aria-hidden','true');
   for(const [cls,n] of [['m-s-ok',t.delivered],['m-s-other',t.other],['m-s-left',t.left]]){const seg=el('span','','m-seg '+cls);if(seg.style)seg.style.flexGrow=String(n);if(!n)seg.hidden=true;bar.append(seg);}
   const nums=el('span','','m-tb-nums');nums.append(el('span',t.done+' / '+base+(t.visit?'명':'가정')),el('span',t.lastAt?'마지막 기록 '+t.lastAt:'아직 기록 없음','m-tb-last'));
   const chips=el('span','','m-tb-chips');for(const [n,label,cls] of [[t.urgent,'긴급','m-chip-hot'],[t.followUp,'확인 필요','m-chip-warm'],[t.pending,'미확정','m-chip-mute']])if(n)chips.append(el('span',label+' '+n,'m-chip '+cls));
   b.append(head,bar,nums);if(chips.children.length)b.append(chips);b.addEventListener('click',()=>pick(t.team,t.urgent?'flag':''));list.append(b);
  }
  box.append(list);return box;
 }

 // V3.3: 한 집의 진행 상태. 우선순위 = 긴급 > 확인 필요 > 전달 못함 > 배달 전 > 배정 미확정 > 전달 완료.
 const MISS=['ABSENT','REFUSED','RESCHEDULED','CANCELLED'];
 const STATES=[['urgent','긴급'],['flag','확인 필요'],['miss','전달 못함'],['wait','배달 전'],['unset','배정 미확정'],['done','전달 완료']];
 const RANK=Object.fromEntries(STATES.map(([k],i)=>[k,i]));
 function rowState(r){const done=r.status&&r.status!=='PENDING';if(r.wellness==='URGENT')return 'urgent';if(r.wellness==='FOLLOW_UP')return 'flag';if(done)return MISS.includes(r.status)?'miss':OK.includes(r.status)?'done':'miss';return r.assignment==='확정'?'wait':'unset';}
 function badgeText(r,st){if(st==='wait')return r.receipt==='내방'?'수령 전':'배달 전';if(st==='unset')return '배정 미확정';if(st==='urgent'||st==='flag')return st==='urgent'?'긴급':'확인 필요';return RESULT[r.status]||'기록됨';}
 function stopCard(r,ctx){
  const st=rowState(r),done=r.status&&r.status!=='PENDING';
  const a=el('article','','stop m-card');a.dataset.state=st;if(done)a.dataset.status=r.status;a.dataset.wellness=r.wellness||'';
  const head=el('div','','m-card-head');head.append(el('span',r.sequence+'번','m-card-no'),el('h4',clean(r.name)||'이름 미기재'),el('span',badgeText(r,st),'m-card-badge'));
  const addr=el('p',(clean(r.address)+' '+clean(r.detail)).trim()||'주소 미기재','m-card-addr');
  const digits=clean(r.phone).replace(/[^\d+]/g,'');let tel;
  if(digits.length>=7){tel=el('a',clean(r.phone),'m-card-tel');tel.href='tel:'+digits;}else tel=el('span',r.phone?clean(r.phone):'연락처 미등록','m-card-tel'+(r.phone?'':' m-card-none'));
  const meta=el('div','','m-card-meta');
  meta.append(el('span',clean(r.area)||'행정동 미기재','m-tag'),el('span',(r.receipt==='내방'?'내방 수령':'수령 '+(clean(r.receipt)||'미기재')),'m-tag'),el('span','수량 '+(r.quantity??'미확정'),'m-tag'+(qty(r)?'':' m-tag-warn')));
  if(r.assignment!=='확정')meta.append(el('span','배정 '+(clean(r.assignment)||'미기재'),'m-tag m-tag-warn'));
  const foot=el('p',done?'기록 '+(hm(r.recordedAt)||'시각 없음')+(WELL[r.wellness]?' · 안부 '+WELL[r.wellness]:''):'오늘 기록 전','m-card-foot');
  if(r.corrected)meta.append(el('span','정정됨','m-tag m-tag-fix'));
  a.append(head,addr,tel,meta,foot);
  // V3.7: 마스터만 쓰는 버튼. 기록이 있으면 고치기, 오늘 기록 전이면 다른 팀으로 옮기기.
  const o=ctx&&ctx.opts,items=[];
  if(o&&o.onCorrect&&done&&r.reportId)items.push(['기록 고치기',close=>fixEditor({id:r.reportId,result:r.status,wellness:r.wellness},ctx.visit,o,close)]);
  if(o&&o.onReassign&&!done&&!ctx.visit&&ctx.teams&&ctx.teams.length&&['확정','미확정'].includes(r.assignment))items.push(['다른 팀으로',close=>moveEditor(r,ctx.teams,o,close)]);
  if(items.length)a.append(...toolRow(a,items));
  return a;
 }
 function tally(list){const c=Object.fromEntries(STATES.map(([k])=>[k,0]));for(const r of list)c[rowState(r)]++;return c;}
 function groupHead(team,list){
  const c=tally(list),rec=list.filter(r=>r.status&&r.status!=='PENDING').length,base=list.filter(r=>r.assignment==='확정').length;
  const sum=el('summary','','m-gh');sum.append(el('strong',team,'m-gh-name'),el('span',list.length+'가정 · 기록 '+rec+'/'+base,'m-gh-count'));
  const chips=el('span','','m-gh-chips');for(const [k,t] of STATES)if(c[k]){const x=el('span',t+' '+c[k],'m-dot');x.dataset.state=k;chips.append(x);}
  const bar=el('progress','','m-gh-bar');bar.max=Math.max(1,base);bar.value=Math.min(rec,Math.max(1,base));bar.setAttribute('aria-label',team+' 기록 '+rec+'/'+base);
  sum.append(chips,bar);return sum;
 }

 // ===== V3.7 마스터 도구 =====
 const FIX_RESULTS=['DELIVERED_DIRECT','DELIVERED_CONTACTLESS','DELIVERED_PROXY','ABSENT','REFUSED','RESCHEDULED','CANCELLED'],FIX_VISIT=['VISITED','DELIVERED_PROXY','ABSENT','CANCELLED'],FIX_WELL=['NORMAL','UNCHECKED','FOLLOW_UP','URGENT'];
 let uid=0;
 function field(label,ctl){const f=el('div','','m-fix-field');ctl.id='mfix'+(++uid);const l=el('label',label);l.htmlFor=ctl.id;f.append(l,ctl);return f;}
 // 기록 고치기: 결과·안부·사유를 고르고 저장. 원래 기록과 같거나, 사유가 없거나, 만나지 못했는데 특이사항 없음이면 저장 버튼이 꺼진다.
 function fixEditor(cur,visit,opts,close){
  const f=el('form','','m-fix');f.noValidate=true;const list=visit?FIX_VISIT:FIX_RESULTS;
  const res=el('select');for(const k of list)res.append(new Option(RESULT[k],k));res.value=list.includes(cur.result)?cur.result:list[0];
  const well=el('select');for(const k of FIX_WELL)well.append(new Option(WELL[k],k));well.value=FIX_WELL.includes(cur.wellness)?cur.wellness:'UNCHECKED';
  const why=el('input');why.type='text';why.maxLength=100;why.autocomplete='off';why.placeholder='예: 전화로 다시 확인해 보니 직접 받으셨음';
  const note=el('p','','m-fix-note');note.setAttribute('aria-live','polite');
  const go=el('button','저장','m-fix-save');go.type='submit';const no=el('button','닫기','secondary');no.type='button';
  const sync=()=>{const r=res.value,w=well.value,bad=!['DELIVERED_DIRECT','VISITED'].includes(r)&&w==='NORMAL',same=r===cur.result&&w===cur.wellness,short=why.value.trim().length<2;
   note.dataset.state=bad||same?'warn':'';note.textContent=bad?'만나지 못했다면 특이사항 없음은 고를 수 없어요.':same?'지금 기록과 같아요. 결과나 안부를 바꿔 주세요.':short?'고친 사유를 두 글자 이상 적어 주세요.':'바뀌는 내용: '+(RESULT[cur.result]||'기록됨')+' → '+RESULT[r]+(w!==cur.wellness?' · 안부 '+WELL[w]:'');
   go.disabled=bad||same||short;};
  for(const c of [res,well])c.addEventListener('change',sync);why.addEventListener('input',sync);no.addEventListener('click',close);
  f.addEventListener('submit',async e=>{e.preventDefault();if(go.disabled)return;go.disabled=true;go.setAttribute('aria-busy','true');const ok=await opts.onCorrect({report_id:cur.id,result:res.value,wellness:well.value,reason:why.value.trim()});go.setAttribute('aria-busy','false');if(ok)close();else sync();});
  const row=el('div','','m-fix-row');row.append(field('결과',res),field('안부',well));
  const act=el('div','','m-fix-actions');act.append(no,go);
  f.append(row,field('고친 사유(시트 접근기록에 남아요)',why),note,act);sync();return f;
 }
 // 다른 팀으로 옮기기: 오늘 기록 전인 가정만. 옮긴 팀 명단 맨 끝에 붙는다.
 function moveEditor(r,teams,opts,close){
  const f=el('form','','m-fix m-move');f.noValidate=true;
  const sel=el('select');sel.append(new Option('옮길 팀 고르기',''));for(const t of teams)sel.append(new Option(t.name+' ('+t.count+'가정)',t.id));
  const go=el('button','이 팀으로 옮기기','m-fix-save');go.type='submit';go.disabled=true;const no=el('button','닫기','secondary');no.type='button';
  sel.addEventListener('change',()=>{go.disabled=!sel.value;});no.addEventListener('click',close);
  f.addEventListener('submit',async e=>{e.preventDefault();if(!sel.value)return;const t=teams.find(x=>x.id===sel.value);go.disabled=true;const ok=await opts.onReassign({assignment_id:r.id,team:sel.value,toName:t&&t.name,who:clean(r.name)});if(ok)close();else go.disabled=!sel.value;});
  const act=el('div','','m-fix-actions');act.append(no,go);
  f.append(field('옮길 팀',sel),el('p','지금 바로 그 팀 명단 맨 끝에 들어가요. 순서는 그 팀 화면에서 바꿀 수 있어요.','m-fix-note'),act);return f;
 }
 // 버튼 하나로 편집기를 펼치고 접는다. 같은 카드에서는 한 번에 하나만 펼친다.
 function toolRow(card,items){
  const row=el('div','','m-tools'),slot=el('div','','m-tool-slot');let openBtn=null;
  const close=()=>{slot.replaceChildren();if(openBtn){openBtn.setAttribute('aria-expanded','false');openBtn.focus&&openBtn.focus();}openBtn=null;delete card.dataset.editing;};
  for(const [label,make] of items){const b=el('button',label,'m-tool');b.type='button';b.setAttribute('aria-expanded','false');
   b.addEventListener('click',()=>{const same=openBtn===b;close();if(same)return;openBtn=b;b.setAttribute('aria-expanded','true');card.dataset.editing='1';const ed=make(close);slot.append(ed);const first=ed.querySelector&&ed.querySelector('select,input');first&&first.focus&&first.focus();});row.append(b);}
  return [row,slot];
 }
 // 봉사자 화면 미리 보기: 그 팀이 휴대폰에서 보는 순서와 상태를 그대로 보여 준다(기록은 할 수 없다).
 // V3.8.6: '방문 순서 바꾸기'를 누르면 같은 창에서 ▲▼로 순서를 바꾸고 저장한다(opts.onReorder). 미확정 배정도 순서에 들어간다.
 function preview(t,o){
  const dlg=el('dialog','','m-preview');dlg.setAttribute('aria-label',t.name+' 화면 미리 보기');
  const all=t.rows.slice().sort((a,b)=>a.sequence-b.sequence),byId=id=>all.find(r=>r.id===id),start=all.map(r=>r.id);
  const canEdit=!!(o&&o.onReorder&&!t.visit&&t.id&&!t.problem&&all.length>1);
  let editing=false,saving=false,draft=start.slice(),moved='';
  const rows=all.filter(r=>r.assignment==='확정'),left=rows.filter(r=>!r.status||r.status==='PENDING'),next=left[0];
  const phone=el('div','','m-pv-phone');const top=el('div','','m-pv-top');const small=el('small','봉사자 화면 미리 보기'),count=el('span','','m-pv-count');top.append(small,el('strong',t.name),count);
  const bar=el('progress','','m-pv-bar');bar.max=Math.max(1,rows.length);bar.value=rows.length-left.length;bar.setAttribute('aria-hidden','true');
  const list=el('ol','','m-pv-list');const note=el('p','','m-pv-note');
  const acts=el('div','','m-pv-acts');const edit=el('button','방문 순서 바꾸기','secondary m-pv-edit');edit.type='button';
  const save=el('button','','m-pv-save');save.type='button';const undo=el('button','취소','secondary m-pv-undo');undo.type='button';
  const shut=el('button','미리 보기 닫기','m-pv-close');shut.type='button';
  const changed=()=>draft.join()!==start.join();
  function draw(){
   list.replaceChildren();dlg.dataset.mode=editing?'edit':'view';
   if(!editing){
    small.textContent='봉사자 화면 미리 보기';count.textContent=(rows.length-left.length)+' / '+rows.length+(t.visit?'명':'가정')+' 기록';bar.hidden=false;
    for(const r of rows){const done=r.status&&r.status!=='PENDING',li=el('li','','m-pv-stop');li.dataset.state=rowState(r);if(r===next)li.dataset.next='1';
     li.append(el('span',String(r.sequence),'m-pv-no'));const body=el('span','','m-pv-body');body.append(el('strong',clean(r.name)||'이름 미기재'),el('span',(clean(r.address)+' '+clean(r.detail)).trim()||'주소 미기재','m-pv-addr'));if(clean(r.caution))body.append(el('span','출입·유의 '+clean(r.caution),'m-pv-caution'));li.append(body,el('span',r===next?'다음 배달지':done?(RESULT[r.status]||'기록됨'):'배달 전','m-pv-state'));list.append(li);}
    if(!rows.length)list.append(el('li','확정된 배달지가 없어요. 봉사자 화면에도 빈 명단으로 보여요.','m-pv-empty'));
    note.textContent='기록은 할 수 없어요. 미확정 배정은 봉사자 화면에 보이지 않아요.';
   }else{
    small.textContent='방문 순서 바꾸기';count.textContent=draft.length+'곳, ▲▼로 옮겨요';bar.hidden=true;
    draft.forEach((id,i)=>{const r=byId(id);if(!r)return;const li=el('li','','m-pv-stop m-pv-ord');li.dataset.state=rowState(r);if(id===moved)li.dataset.moved='1';
     li.append(el('span',String(i+1),'m-pv-no'));const body=el('span','','m-pv-body');body.append(el('strong',clean(r.name)||'이름 미기재'),el('span',r.assignment==='확정'?((clean(r.address)+' '+clean(r.detail)).trim()||'주소 미기재'):'미확정, 봉사자 화면엔 아직 안 보여요','m-pv-addr'));li.append(body);
     const mv=el('span','','m-pv-mv');for(const [tx,d] of [['▲',-1],['▼',1]]){const b=el('button',tx,'secondary m-pv-move');b.type='button';b.disabled=saving||i+d<0||i+d>=draft.length;b.setAttribute('aria-label',(i+1)+'번째 '+(clean(r.name)||'')+' '+(d<0?'위로':'아래로'));
      b.addEventListener('click',()=>{if(b.disabled||saving)return;const k=draft.indexOf(id),x=draft[k+d];draft[k+d]=id;draft[k]=x;moved=id;draw();const f=list.querySelectorAll&&list.querySelectorAll('.m-pv-move');const want=(k+d)*2+(d<0?0:1);const tgt=f&&f[want];if(tgt&&!tgt.disabled&&tgt.focus)tgt.focus();});mv.append(b);}
     li.append(mv);list.append(li);});
    note.textContent='저장하면 시트 배달배정 탭의 방문 순서 칸과 봉사자 화면에 바로 반영되고, 다음 배달일에도 이 순서로 나가요.';
   }
   edit.hidden=editing||!canEdit;save.hidden=!editing;undo.hidden=!editing;shut.hidden=editing;
   save.disabled=saving||!changed();save.textContent=saving?'저장하는 중…':changed()?'이 순서로 저장':'바뀐 순서가 없어요';undo.disabled=saving;
  }
  edit.addEventListener('click',()=>{editing=true;draft=start.slice();moved='';draw();});
  undo.addEventListener('click',()=>{if(saving)return;editing=false;draft=start.slice();moved='';draw();edit.focus&&edit.focus();});
  save.addEventListener('click',async()=>{if(saving||!changed())return;saving=true;draw();let ok=false;try{ok=await o.onReorder({team:t.id,teamName:t.name,order:draft.slice()});}catch(_){ok=false;}saving=false;if(ok){if(dlg.close)dlg.close();dlg.remove();return;}draw();});
  acts.append(edit,save,undo);phone.append(top,bar,list);dlg.append(phone,note,acts,shut);draw();
  const done=()=>{dlg.remove();};shut.addEventListener('click',()=>{if(dlg.close)dlg.close();done();});dlg.addEventListener('close',done);dlg.addEventListener('cancel',e=>{if(saving){e.preventDefault&&e.preventDefault();return;}done();});
  dlg.addEventListener('click',e=>{if(e.target===dlg&&dlg.close&&!saving&&!editing){dlg.close();}});
  document.body.append(dlg);if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');shut.focus&&shut.focus();return dlg;
 }
 // 연속 부재: 최근 배달일마다 만나지 못한 분(부재·문앞). 서버가 최종 기록으로 센다.
 function streakPanel(list){
  const items=Array.isArray(list)?list:[];const box=el('section','','m-section m-streak');box.dataset.state=items.length?'open':'clear';
  box.append(el('h3','연속 부재'+(items.length?' '+items.length+'명':'')));
  if(!items.length){box.append(el('p','최근 배달에서 두 번 이상 이어서 만나지 못한 분은 없어요.','access-note'));return box;}
  box.append(el('p','최근 배달일마다 직접 만나지 못한 분이에요(부재·문앞에 두고 옴). 안부 전화를 권해요.','access-note'));
  const ul=el('ul','','m-streak-list');
  for(const x of items){const li=el('li','','m-streak-item');li.dataset.level=x.count>=3?'hot':'warm';
   const n=el('span','','m-streak-n');n.append(el('strong',String(x.count)),el('small','번 연속'));
   const body=el('span','','m-streak-body');body.append(el('strong',clean(x.name)||'이름 미등록'),el('span',clean(x.team)+' · 마지막 '+dayText(x.lastDate)+(x.absent?' · 부재 '+x.absent+'번':'')+(x.count-x.absent?' · 문앞 '+(x.count-x.absent)+'번':''),'m-streak-meta'));
   li.append(n,body);ul.append(li);}
  box.append(ul);return box;
 }
 // 월별 실적: 팀·날짜별 숫자만. 인쇄하면 세로 A4 한 장짜리 보고서가 된다(결재란 없음).
 const MONTH_COLS=[['records','기록'],['delivered','전달'],['quantity','수량'],['absent','부재'],['refused','거부'],['rescheduled','재방문'],['cancelled','취소'],['followUp','확인 필요'],['urgent','긴급'],['corrected','정정']];
 function monthText(m){const x=/^(\d{4})-(\d{2})$/.exec(String(m||''));return x?x[1]+'년 '+(+x[2])+'월':'';}
 function thisMonth(){const d=new Date(Date.now()+9*3600000);return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0');}
 function monthTables(m){
  const t=m.total||{},kp=el('div','','m-kpis m-month-kpis');
  for(const [label,v] of [['전달한 가정',(t.people||0)+'가정'],['전달 기록',(t.delivered||0)+'건'],['전달 수량',(t.quantity||0)+'개'],['부재',(t.absent||0)+'건'],['확인 필요·긴급',((t.followUp||0)+(t.urgent||0))+'건']]){const k=el('div','','m-kpi');k.append(el('strong',v),el('small',label));kp.append(k);}
  const rowOf=(name,o)=>[name,...MONTH_COLS.map(([k])=>o[k]||0)];
  return [kp,el('h4','팀별'),table(['팀',...MONTH_COLS.map(c=>c[1])],[...(m.teams||[]).map(x=>rowOf(x.team,x)),rowOf('합계',t)]),el('h4','배달일별'),table(['배달일',...MONTH_COLS.map(c=>c[1])],(m.dates||[]).map(x=>rowOf(dayText(x.date),x)))];
 }
 function printMonthly(m){
  const old=document.querySelector('.m-print-sheet');if(old)old.remove();
  const sheet=el('div','','m-print-sheet');const head=el('div','','m-print-head');
  const title=el('div');title.append(el('h1','맛-잇다 반찬 배달 월별 실적'),el('p',monthText(m.month)+' · 고친 기록은 고친 결과로 셌어요. 이름·주소는 넣지 않았어요.'));
head.append(title);const d=new Date(Date.now()+9*3600000);
  sheet.append(head,...monthTables(m),el('p','출력 '+d.getUTCFullYear()+'. '+(d.getUTCMonth()+1)+'. '+d.getUTCDate()+'.','m-print-foot'));
  document.body.append(sheet);document.documentElement.classList.add('m-printing');
  const done=()=>{document.documentElement.classList.remove('m-printing');sheet.remove();window.removeEventListener('afterprint',done);};
  window.addEventListener('afterprint',done);
  try{window.print();}catch(_){done();}
  return sheet;
 }
 function monthPanel(opts){
  const box=el('section','','m-section m-month');box.append(el('h3','월별 실적 보고'),el('p','한 달 배달 기록을 팀·배달일별 숫자로 모아요. 이름·주소는 들어가지 않고, 인쇄하면 세로 A4로 나와요.','access-note'));
  const inp=el('input');inp.type='month';inp.value=memo.month||thisMonth();inp.max=thisMonth();
  const go=el('button','불러오기','m-month-go');go.type='button';const pr=el('button','인쇄하기','secondary m-month-print');pr.type='button';
  const out=el('div','','m-month-out');out.setAttribute('aria-live','polite');
  const show=m=>{out.replaceChildren();pr.hidden=!m;if(!m)return;if(!(m.total&&m.total.records)){out.append(el('p',monthText(m.month)+'에는 배달 기록이 없어요.','access-note'));pr.hidden=true;return;}out.append(el('p',monthText(m.month)+' 실적이에요.','m-month-title'),...monthTables(m));};
  go.addEventListener('click',async()=>{if(!/^\d{4}-\d{2}$/.test(inp.value))return;memo.month=inp.value;go.disabled=true;go.setAttribute('aria-busy','true');const m=await opts.onMonthly(inp.value);go.disabled=false;go.setAttribute('aria-busy','false');if(m){memo.monthly=m;show(m);}});
  pr.addEventListener('click',()=>{if(memo.monthly)printMonthly(memo.monthly);});
  const ctl=el('div','','m-month-ctl');ctl.append(field('보고할 달',inp),go,pr);box.append(ctl,out);
  show(memo.monthly&&memo.monthly.month===inp.value?memo.monthly:null);return box;
 }

 // V3.9.0: 배달 완료 문자(지훈 팀장 요청 2026-12-14). 배달팀(내방 제외) 확정 배정이 모두 기록되면 열린다.
 // 이 화면은 문자를 보내지 않는다. 문구를 확인했다고 체크해야 명단이 열리고, 한 분씩 휴대폰 문자 앱을 연 뒤 보내기는 사람이 누른다.
 // 단체 문자(번호 여러 개)는 받는 분끼리 번호가 보일 수 있어 만들지 않는다. 컴퓨터에서는 번호 목록을 복사해 기관 문자 프로그램에 붙여 넣는다.
 const SMS_TEXT='[오산세교종합사회복지관] 안녕하세요. 오늘 밑반찬 배달을 마쳤습니다. 문 앞에 두고 온 반찬이 있으면 꼭 들여놓아 주세요. 감사합니다.';
 const smsPhone=v=>{const m=/01[016-9][-\s.]?\d{3,4}[-\s.]?\d{4}/.exec(clean(v));return m?m[0].replace(/\D/g,''):'';};
 function smsTargets(data){
  const rows=Array.isArray(data&&data.rows)?data.rows:[],listed=Array.isArray(data&&data.teams)?data.teams:[];
  const visitTeam=name=>isVisit(listed.find(t=>clean(t.team)===clean(name))||{})||/내방/.test(clean(name));
  const due=rows.filter(r=>!visitTeam(r.team)&&r.assignment==='확정');
  const left=due.filter(r=>!r.status||r.status==='PENDING').length;
  const seen=new Set(),targets=[];
  for(const r of due.filter(r=>['DELIVERED_DIRECT','DELIVERED_CONTACTLESS','DELIVERED_PROXY'].includes(r.status)).sort((a,b)=>clean(a.team).localeCompare(clean(b.team))||a.sequence-b.sequence)){
   const phone=smsPhone(r.phone);if(phone&&seen.has(phone))continue;if(phone)seen.add(phone);
   targets.push({id:clean(r.id),name:clean(r.name)||'이름 미기재',team:clean(r.team),phone});
  }
  return {total:due.length,left,targets};
 }
 const smsHref=(phone,text)=>{const ios=typeof navigator!=='undefined'&&/iPhone|iPad|iPod/.test(navigator.userAgent||'');return 'sms:'+phone+(ios?'&':'?')+'body='+encodeURIComponent(text);};
 const smsSent=new Set();
 function smsPanel(data){
  const t=smsTargets(data),box=section('배달 완료 문자');box.className='m-section m-sms';
  if(!t.total){box.append(el('p','오늘 확정된 배달이 없어요.','access-note'));return box;}
  if(t.left){box.append(el('p','아직 '+t.left+'가정이 기록 전이에요. 모두 기록되면 문자 보내기가 열려요.','access-note'));return box;}
  box.append(el('p','전달 완료 '+t.targets.length+'가정에 보낼 수 있어요. 부재·거부 등 전달하지 못한 집과 내방은 빠져요. 이 화면은 문자를 보내지 않고, 휴대폰 문자 앱에서 한 분씩 보내기를 눌러야 나가요.','access-note'));
  const lab=el('label','보낼 문구','m-sms-label'),text=el('textarea','','m-sms-text');text.id='masterSmsText';text.rows=4;text.maxLength=500;text.value=SMS_TEXT;lab.htmlFor='masterSmsText';
  const ok=el('label','','m-sms-ok'),check=el('input');check.type='checkbox';check.id='masterSmsOk';ok.append(check,el('span',' 문구를 확인했어요'));
  const tools=el('div','','m-sms-tools'),copyNums=el('button','번호 목록 복사','secondary m-sms-copy'),copyText=el('button','문구 복사','secondary m-sms-copy');copyNums.type=copyText.type='button';
  const note=el('p','컴퓨터에서는 번호 목록과 문구를 복사해 기관 문자 프로그램(KT 스마트메시지 플러스)에 붙여 넣어 주세요.','access-note m-sms-note');
  const say=el('p','','m-sms-status');say.setAttribute('role','status');
  const list=el('ol','','m-sms-list');
  const copy=async(v,done)=>{try{await navigator.clipboard.writeText(v);say.textContent=done;}catch(_){say.textContent='복사하지 못했어요. 길게 눌러 직접 복사해 주세요.';}};
  copyNums.addEventListener('click',()=>copy(t.targets.filter(x=>x.phone).map(x=>x.phone).join('\n'),'번호 '+t.targets.filter(x=>x.phone).length+'개를 복사했어요.'));
  copyText.addEventListener('click',()=>copy(text.value,'문구를 복사했어요.'));
  function draw(){
   list.replaceChildren();const on=check.checked&&clean(text.value);
   for(const b of [copyNums,copyText])b.disabled=!on;
   if(!on){list.hidden=true;return;}list.hidden=false;
   for(const x of t.targets){const li=el('li','','m-sms-item');if(smsSent.has(x.id))li.dataset.sent='1';
    const who=el('span','','m-sms-who');who.append(el('strong',x.name),el('small',x.team));li.append(who);
    if(!x.phone){li.append(el('span','번호 없음','m-sms-none'));list.append(li);continue;}
    const a=el('a',smsSent.has(x.id)?'다시 열기':'문자 열기','m-sms-open');a.href=smsHref(x.phone,clean(text.value));
    a.addEventListener('click',()=>{smsSent.add(x.id);li.dataset.sent='1';a.textContent='다시 열기';});
    li.append(a);list.append(li);}
  }
  check.addEventListener('change',draw);text.addEventListener('input',()=>{if(check.checked){check.checked=false;}draw();});
  tools.append(copyNums,copyText);box.append(lab,text,ok,tools,say,list,note);draw();return box;
 }
 function render(root,data,opts){
  const s=summarize(data);root.replaceChildren();
  // V3.8.3: 마스터 화면도 배달 화면처럼 아래 탭으로 페이지를 나눈다(지훈 팀장 요청 2026-12-14). 홈·확인할 일·명단·월간·배정.
  const pages={},tabs=[],dock=el('nav','','ops-dock ops-page-dock m-dock');dock.setAttribute('aria-label','마스터 페이지');
  const openCount=(Array.isArray(data&&data.followups&&data.followups.items)?data.followups.items.filter(x=>x.status!=='처리 완료').length:0)+(Array.isArray(data&&data.streaks)?data.streaks.length:0);
  for(const [k,t,c] of MPAGES){const p=el('div','','m-page');p.dataset.page=k;p.hidden=true;pages[k]=p;const b=el('button',t,c);b.type='button';b.dataset.mpage=k;if(k==='check'&&openCount){const n=el('span',openCount>99?'99+':openCount,'m-dock-count');n.setAttribute('aria-label',openCount+'건');b.append(n);}b.addEventListener('click',()=>go(k));tabs.push(b);dock.append(b);}
  function go(id,how){if(!pages[id])return;const same=memo.page===id;if(!same)memo.scroll[memo.page]=win().scrollY||0;memo.page=id;for(const [k,p] of Object.entries(pages))p.hidden=k!==id;for(const b of tabs){if(b.dataset.mpage===id)b.setAttribute('aria-current','page');else if(b.removeAttribute)b.removeAttribute('aria-current');}if(root.dataset)root.dataset.page=id;const w=win();if(how!=='keep'&&w.scrollTo)w.scrollTo(0,how==='top'||same?0:(memo.scroll[id]||0));}
  root.go=go;
  const fillPages=(...groups)=>{MPAGES.forEach(([k],i)=>pages[k].append(...groups[i]));root.append(...Object.values(pages),dock);};
  const has=(v,list)=>list.includes(v)?v:'';
  const state={team:has(memo.team,s.teams.map(t=>t.team)),area:has(memo.area,s.areaNames),q:memo.q,show:memo.show,sort:memo.sort,only:STATES.some(([k])=>k===memo.only)?memo.only:''};
  const remember=()=>Object.assign(memo,{team:state.team,area:state.area,q:state.q,show:state.show,sort:state.sort,only:state.only});remember();
  const detail=el('div','','m-detail');
  const teamSel=el('select');teamSel.id='masterTeam';teamSel.append(new Option('전체 팀',''));for(const t of s.teams)teamSel.append(new Option(t.name,t.team));
  const areaSel=el('select');areaSel.id='masterArea';areaSel.append(new Option('전체 행정동',''));for(const a of s.areaNames)areaSel.append(new Option(a,a));
  const showSel=el('select');showSel.id='masterShow';for(const [v,t] of [['','모든 가정'],['left','남은 배달'],['done','기록 완료'],['flag','확인 필요'],['miss','전달 못함'],['pending','미확정 배정']])showSel.append(new Option(t,v));
  const sortSel=el('select');sortSel.id='masterSort';for(const [v,t] of [['','방문 순서'],['state','급한 집 먼저']])sortSel.append(new Option(t,v));
  const search=el('input');search.id='masterSearch';search.type='search';search.placeholder='이름·주소 검색';search.autocomplete='off';
  teamSel.value=state.team;areaSel.value=state.area;showSel.value=state.show;sortSel.value=state.sort;search.value=state.q;
  const filters=el('div','','m-filters');for(const [id,label,ctl] of [['masterTeam','팀',teamSel],['masterArea','행정동',areaSel],['masterShow','보기',showSel],['masterSort','정렬',sortSel],['masterSearch','검색',search]]){const f=el('div');const l=el('label',label);l.htmlFor=id;f.append(l,ctl);filters.append(f);}
  const keep=r=>{if(state.only&&rowState(r)!==state.only)return false;const done=r.status&&r.status!=='PENDING';switch(state.show){case 'left':return r.assignment==='확정'&&!done;case 'done':return !!done;case 'flag':return r.wellness==='URGENT'||r.wellness==='FOLLOW_UP';case 'miss':return rowState(r)==='miss';case 'pending':return r.assignment!=='확정';default:return true;}};
  // V3.3: 상태 요약 버튼. 누르면 보기 필터가 그 상태로 바뀐다(다시 누르면 모든 가정).
  const legend=el('div','','m-legend');legend.setAttribute('role','group');legend.setAttribute('aria-label','진행 상태로 거르기');
  // 상태 버튼은 그 상태(카드 띠 색과 같은 값)만 보여 준다. 보기 목록과 따로 움직이고, 보기를 바꾸면 풀린다.
  const moveTo=t=>s.teams.filter(x=>!x.visit&&x.id&&x.team!==t.team);
  const fill=(d,list,t)=>{const bar=el('div','','m-gtools');const pv=el('button','봉사자 화면 미리 보기','m-tool m-pv-open');pv.type='button';pv.addEventListener('click',()=>preview(t,opts));bar.append(pv);d.append(bar);
   const ctx={opts,visit:t.visit,teams:moveTo(t)};const box=el('div','','m-cards');for(const r of list)box.append(stopCard(r,ctx));d.append(list.length?box:el('p','배정된 배달지가 없습니다.','access-note'));};
  function drawLegend(){
   legend.replaceChildren();const q=state.q.toLowerCase();
   const base=s.teams.filter(t=>!state.team||t.team===state.team).flatMap(t=>t.rows).filter(r=>(!state.area||(clean(r.area)||'행정동 미기재')===state.area)&&(!q||(clean(r.name)+' '+clean(r.address)+' '+clean(r.detail)).toLowerCase().includes(q)));
   const c=tally(base);const all=el('button','모든 상태 '+base.length,'m-leg');all.type='button';all.dataset.state='all';all.setAttribute('aria-pressed',String(!state.only&&!state.show));all.addEventListener('click',()=>{state.only='';state.show='';showSel.value='';remember();draw();});legend.append(all);
   for(const [k,t] of STATES){if(!c[k]&&k!=='wait'&&k!=='done'&&state.only!==k)continue;const b=el('button',t+' '+c[k],'m-leg');b.type='button';b.dataset.state=k;b.setAttribute('aria-pressed',String(state.only===k));b.addEventListener('click',()=>{state.only=state.only===k?'':k;state.show='';showSel.value='';remember();draw();});legend.append(b);}
  }
  function draw(){
   detail.replaceChildren();drawLegend();const q=state.q.toLowerCase();let shown=0;
   for(const t of s.teams){
    if(state.team&&t.team!==state.team)continue;
    let list=t.rows.filter(r=>(!state.area||(clean(r.area)||'행정동 미기재')===state.area)&&keep(r)&&(!q||(clean(r.name)+' '+clean(r.address)+' '+clean(r.detail)).toLowerCase().includes(q)));
    if(state.sort==='state')list=list.slice().sort((a,b)=>RANK[rowState(a)]-RANK[rowState(b)]||a.sequence-b.sequence);
    if((state.area||q||state.show||state.only)&&!list.length)continue;
    const d=el('details','','m-group');d.dataset.tone=t.tone;if(t.visit)d.dataset.kind='visit';if(state.team||q||state.show||state.only||memo.open.has(t.team))d.open=true;d.append(groupHead(t.name,list));
    d.addEventListener('toggle',()=>{if(d.open)memo.open.add(t.team);else memo.open.delete(t.team);if(d.open&&!d.dataset.filled){d.dataset.filled='1';fill(d,list,t);}});
    if(d.open){d.dataset.filled='1';fill(d,list,t);}
    detail.append(d);shown+=list.length;
   }
   if(!detail.children.length)detail.append(el('p','조건에 맞는 가정이 없습니다. 위의 상태 버튼에서 모든 가정을 눌러 보세요.','access-note'));
   return shown;
  }
  teamSel.addEventListener('change',()=>{state.team=teamSel.value;remember();draw();});
  areaSel.addEventListener('change',()=>{state.area=areaSel.value;remember();draw();});
  showSel.addEventListener('change',()=>{state.show=showSel.value;state.only='';remember();draw();});
  sortSel.addEventListener('change',()=>{state.sort=sortSel.value;remember();draw();});
  search.addEventListener('input',()=>{state.q=search.value.trim();remember();draw();});
  const list=section('상세 명단',el('p','이름·주소·연락처가 보이는 영역입니다. 색 띠와 오른쪽 위 표시로 집마다 진행 상태를 구분해요.','access-note'),filters,legend,detail);
  const pick=(name,show)=>{teamSel.value=name||'';state.team=name||'';showSel.value=show||'';state.show=show||'';state.only='';remember();draw();go('list','top');};
  const alertList=el('ul','','m-alerts');const more=el('ul','','m-alerts');
  for(const a of s.alerts){const li=el('li','','m-alert m-'+a.level);if(a.team){const b=el('button',a.text,'m-alert-go');b.type='button';b.addEventListener('click',()=>pick(a.team,a.show||''));li.append(b);}else li.textContent=a.text;(a.level==='info'?more:alertList).append(li);}
  if(!alertList.children.length)alertList.append(el('li',more.children.length?'바로 볼 항목은 없습니다.':'점검할 항목이 없습니다.','m-alert m-ok'));
  const alertKids=[alertList];if(more.children.length){const d=el('details','','m-more');d.append(el('summary','시트 점검 '+more.children.length+'건(수량·수령 방식·연락처)'),more);alertKids.push(d);}
  const count=s.alerts.filter(a=>a.level!=='info').length;
  const areaBox=el('details','','m-more');areaBox.append(el('summary','팀별 행정동 표 보기'),table(['행정동',...s.teams.map(t=>t.name),'합계'],s.areaNames.map(a=>[a,...s.teams.map(t=>t.areas[a]||0),s.teams.reduce((n,t)=>n+(t.areas[a]||0),0)])));
  const toneOf=name=>(s.teams.find(t=>t.team===clean(name))||{}).tone||'';const nameOf=name=>(s.teams.find(t=>t.team===clean(name))||{}).name||clean(name);
  const ops=data&&data.service?[opsPanel(data,s,opts)]:[];
  const follow=data&&data.followups?[followPanel(data.followups,Object.assign({},opts,{toneOf,nameOf}))]:[];
  const streak=data&&Array.isArray(data.streaks)?[streakPanel(data.streaks)]:[];
  const month=opts&&opts.onMonthly?[monthPanel(opts)]:[];
  const alerts=section('점검 알림'+(count?' '+count+'건':''),el('p','알림을 누르면 명단 탭이 그 팀으로 열려요.','access-note'),...alertKids);
  const setup=[
   section('배정 현황',kpis(s)),
   section('배달현황 구조도',el('p','팀을 누르면 명단 탭이 그 팀으로 열려요.','access-note'),tree(s,n=>pick(n,''))),
   section('팀별 현황',s.today.live?table(['팀','가정','오늘 기록','전달','부재·기타','남음','확인 필요','미확정','수량 합계'],s.teams.map(t=>[t.name,t.count,t.done,t.delivered,t.other,t.left,t.followUp+t.urgent,t.pending,t.quantity])):table(['팀','구분','가정','확정','미확정','수량 합계','수량 미입력','수령 확인','행정동'],s.teams.map(t=>[t.team,t.kind||'-',t.count,t.confirmed,t.pending,t.quantity,t.noQuantity,t.receiptCheck,Object.keys(t.areas).length]))),
   section('행정동별 분포',el('p','행정동 '+s.areaNames.length+'곳: '+s.areaNames.map(a=>a+' '+s.teams.reduce((n,t)=>n+(t.areas[a]||0),0)).join(', '),'access-note'),areaBox)];
  if(s.today.live){
   // V3.2: 배달 날 순서. 봉사팀 화면이 닫혀 있으면 운영 버튼을 맨 위에, 열려 있으면 점검 알림 다음에 둔다. 배정·구조는 접어 둔다.
   const sv=data.service||{},opsFirst=!!ops.length&&!sv.open;
   const more=el('details','','m-setup');more.open=memo.setup;more.addEventListener('toggle',()=>{memo.setup=more.open;});
   more.append(el('summary','배정 현황과 구조도 보기'),...setup);
   fillPages([...urgentBand(s,pick),...(opsFirst?ops:[]),todayKpis(s,opts&&opts.loadedAt),teamBoard(s,pick),...(opsFirst?[]:ops),smsPanel(data)],[...follow,...streak,alerts],[list],[...month,more]);
  }else fillPages([...ops,...setup.slice(0,2)],[...follow,...streak,alerts],[list],[...setup.slice(2),...month]);
  draw();go(MPAGES.some(([k])=>k===memo.page)?memo.page:'home','keep');
  return s;
 }
 return {summarize,render,printMonthly,smsTargets,smsPhone};
})();
if(typeof window!=='undefined')window.MasterView=MasterView;
