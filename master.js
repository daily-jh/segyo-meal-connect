'use strict';
// V0.9.7 배달 마스터(TEAM-00) 관리자 화면: 팀별 배달현황 구조도·현황표·행정동 분포·점검 알림·상세 명단.
// V1.0: 운영·미운영 버튼(opts.onToggle), 오늘 기록 진행 현황, 긴급·확인 필요 알림(이름 없이)을 더했다.
// 기록은 하지 않는다. 모든 값은 textContent로만 넣는다(HTML 문자열 삽입 금지). 개인정보(이름·주소·연락처)는 상세 명단을 펼칠 때만 보인다.
const MasterView=(()=>{
 const clean=v=>String(v??'').trim();
 function summarize(data){
  const rows=Array.isArray(data&&data.rows)?data.rows:[];
  const listed=Array.isArray(data&&data.teams)?data.teams:[];
  const order=listed.map(t=>clean(t.team));
  for(const r of rows){const t=clean(r.team);if(t&&!order.includes(t))order.push(t);}
  const teams=order.map(name=>{
   const info=listed.find(t=>clean(t.team)===name)||{};
   const list=rows.filter(r=>clean(r.team)===name).sort((a,b)=>a.sequence-b.sequence);
   const areas={};for(const r of list){const a=clean(r.area)||'행정동 미기재';areas[a]=(areas[a]||0)+1;}
   const done=list.filter(r=>r.status&&r.status!=='PENDING'),ok=['DELIVERED_DIRECT','DELIVERED_CONTACTLESS','DELIVERED_PROXY','VISITED'];
   return {done:done.length,left:list.length-done.length,other:done.filter(r=>!ok.includes(r.status)).length,followUp:done.filter(r=>r.wellness==='FOLLOW_UP').length,urgent:done.filter(r=>r.wellness==='URGENT').length,id:clean(info.id),team:name,kind:clean(info.kind),count:list.length,confirmed:list.filter(r=>r.assignment==='확정').length,pending:list.filter(r=>r.assignment!=='확정').length,quantity:list.reduce((n,r)=>n+(Number.isFinite(r.quantity)&&r.quantity>0?r.quantity:0),0),noQuantity:list.filter(r=>!(Number.isFinite(r.quantity)&&r.quantity>0)).length,receiptCheck:list.filter(r=>r.receipt!=='배달').length,noPhone:list.filter(r=>!clean(r.phone)).length,areas,rows:list};
  });
  const areaNames=[...new Set(rows.map(r=>clean(r.area)||'행정동 미기재'))].sort((a,b)=>a.localeCompare(b,'ko'));
  const total=k=>teams.reduce((n,t)=>n+t[k],0);
  const alerts=[];
  const live=data&&data.mode==='OPERATION';
  if(live)for(const t of teams){if(t.urgent)alerts.push({level:'urgent',text:t.team+': 긴급상황 '+t.urgent+'건, 바로 확인해 주세요'});if(t.followUp)alerts.push({level:'warn',text:t.team+': 담당자 확인 필요 '+t.followUp+'건'});}
  for(const t of teams){
   if(!t.count)alerts.push({level:'warn',text:t.team+': 배정된 가정이 없습니다.'});
   if(t.pending)alerts.push({level:'warn',text:t.team+': 미확정 배정 '+t.pending+'건'});
   if(t.noQuantity)alerts.push({level:'info',text:t.team+': 제공 수량 미입력 '+t.noQuantity+'건'});
   if(t.receiptCheck)alerts.push({level:'info',text:t.team+': 수령 방식 확인 필요 '+t.receiptCheck+'건'});
   if(t.noPhone)alerts.push({level:'info',text:t.team+': 연락처 미등록 '+t.noPhone+'건'});
  }
  const today={live,done:total('done'),left:total('left'),other:total('other'),followUp:total('followUp'),urgent:total('urgent')};
  return {today,teams,areaNames,totals:{teams:teams.length,households:rows.length,confirmed:total('confirmed'),pending:total('pending'),quantity:total('quantity'),noQuantity:total('noQuantity'),areas:areaNames.length},alerts};
 }
 function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;}
 function kpis(s){const box=el('div','','m-kpis');for(const [label,value] of [['배달팀',s.totals.teams+'팀'],['배달 가정',s.totals.households+'가정'],['확정 배정',s.totals.confirmed+'건'],['미확정 배정',s.totals.pending+'건'],['제공 수량 합계',s.totals.quantity+'개'],['행정동',s.totals.areas+'곳']]){const k=el('div','','m-kpi');k.append(el('small',label),el('strong',value));box.append(k);}return box;}
 function tree(s,onPick){
  const wrap=el('div','','m-tree');const root=el('div','','m-root');root.append(el('strong','오산세교종합사회복지관'),el('small','전체 '+s.totals.households+'가정 · '+s.totals.teams+'팀'));wrap.append(root);
  const branches=el('ul','','m-branches');
  for(const t of s.teams){
   const li=el('li','','m-branch');const b=el('button','','m-team');b.type='button';b.dataset.team=t.team;
   b.append(el('strong',t.team),el('span',t.count+'가정'+(t.kind?' · '+t.kind:'')));
   const bar=el('progress');bar.max=Math.max(t.count,1);bar.value=t.confirmed;bar.setAttribute('aria-label',t.team+' 확정 '+t.confirmed+'/'+t.count);b.append(bar,el('small','확정 '+t.confirmed+' · 미확정 '+t.pending));
   b.addEventListener('click',()=>onPick(t.team));li.append(b);
   const leaves=el('ul','','m-leaves');for(const [area,n] of Object.entries(t.areas).sort((a,b)=>a[0].localeCompare(b[0],'ko')))leaves.append(el('li',area+' '+n,'m-leaf'));
   if(!t.count)leaves.append(el('li','배정 없음','m-leaf m-empty'));
   li.append(leaves);branches.append(li);
  }
  wrap.append(branches);return wrap;
 }
 function table(head,body){const scroll=el('div','','table-scroll');const tb=el('table','','admin-table');const tr=el('tr');for(const h of head)tr.append(el('th',h));const th=el('thead');th.append(tr);const tbody=el('tbody');for(const r of body){const row=el('tr');for(const c of r)row.append(el('td',c));tbody.append(row);}tb.append(th,tbody);scroll.append(tb);return scroll;}
 function section(title,...kids){const s=el('section','','m-section');s.append(el('h3',title),...kids);return s;}
 const RESULT={DELIVERED_DIRECT:'대면 전달',DELIVERED_CONTACTLESS:'비대면 전달',DELIVERED_PROXY:'대리 수령',VISITED:'내방 수령',ABSENT:'부재',REFUSED:'수령 거부',RESCHEDULED:'재방문 예정',CANCELLED:'배달 취소',RECORDED:'기록됨'};
 const WELL={NORMAL:'특이사항 없음',UNCHECKED:'확인하지 못함',FOLLOW_UP:'담당자 확인 필요',URGENT:'긴급상황'};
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
 function todayKpis(s){const box=el('div','','m-kpis m-today');for(const [label,value,cls] of [['오늘 기록 완료',s.today.done+'건',''],['남은 배달',s.today.left+'건',''],['부재·기타',s.today.other+'건',''],['확인 필요',(s.today.followUp+s.today.urgent)+'건',s.today.urgent?'m-hot':'']]){const k=el('div','','m-kpi '+cls);k.append(el('small',label),el('strong',value));box.append(k);}return box;}
 function stopCard(r){const a=el('article','','stop');if(r.status&&r.status!=='PENDING')a.dataset.status=r.status;a.append(el('h4',r.sequence+'. '+r.name),el('p',r.address+' '+(r.detail||'')),el('p','연락처: '+(r.phone||'미등록')),el('p',(r.area||'행정동 미기재')+' · '+r.assignment+' · 수령 '+r.receipt+' · 수량 '+(r.quantity??'미확정')));if(r.status)a.append(el('p',r.status==='PENDING'?'오늘 기록 전':'오늘 '+(RESULT[r.status]||'기록됨')+(r.recordedAt?' '+r.recordedAt:'')+(WELL[r.wellness]?' · 안부 '+WELL[r.wellness]:''),r.wellness==='URGENT'||r.wellness==='FOLLOW_UP'?'m-flag':'access-note'));return a;}
 function render(root,data,opts){
  const s=summarize(data);root.replaceChildren();
  const state={team:'',area:'',q:''};
  const detail=el('div','','m-detail');
  const teamSel=el('select');teamSel.id='masterTeam';teamSel.append(new Option('전체 팀',''));for(const t of s.teams)teamSel.append(new Option(t.team,t.team));
  const areaSel=el('select');areaSel.id='masterArea';areaSel.append(new Option('전체 행정동',''));for(const a of s.areaNames)areaSel.append(new Option(a,a));
  const search=el('input');search.id='masterSearch';search.type='search';search.placeholder='이름·주소 검색';search.autocomplete='off';
  const filters=el('div','','m-filters');for(const [id,label,ctl] of [['masterTeam','팀',teamSel],['masterArea','행정동',areaSel],['masterSearch','검색',search]]){const f=el('div');const l=el('label',label);l.htmlFor=id;f.append(l,ctl);filters.append(f);}
  function draw(){
   detail.replaceChildren();const q=state.q.toLowerCase();let shown=0;
   for(const t of s.teams){
    if(state.team&&t.team!==state.team)continue;
    const list=t.rows.filter(r=>(!state.area||(clean(r.area)||'행정동 미기재')===state.area)&&(!q||(clean(r.name)+' '+clean(r.address)+' '+clean(r.detail)).toLowerCase().includes(q)));
    if((state.area||q)&&!list.length)continue;
    const d=el('details','','m-group');if(state.team||q)d.open=true;const sum=el('summary',t.team+' · '+list.length+'가정');d.append(sum);
    d.addEventListener('toggle',()=>{if(d.open&&!d.dataset.filled){d.dataset.filled='1';for(const r of list)d.append(stopCard(r));if(!list.length)d.append(el('p','배정된 배달지가 없습니다.'));}});
    if(d.open){d.dataset.filled='1';for(const r of list)d.append(stopCard(r));if(!list.length)d.append(el('p','배정된 배달지가 없습니다.'));}
    detail.append(d);shown+=list.length;
   }
   if(!detail.children.length)detail.append(el('p','조건에 맞는 가정이 없습니다.'));
   return shown;
  }
  teamSel.addEventListener('change',()=>{state.team=teamSel.value;draw();});
  areaSel.addEventListener('change',()=>{state.area=areaSel.value;draw();});
  search.addEventListener('input',()=>{state.q=search.value.trim();draw();});
  const pick=name=>{teamSel.value=name;state.team=name;draw();detail.scrollIntoView({behavior:'smooth',block:'start'});};
  const alertList=el('ul','','m-alerts');for(const a of s.alerts){const li=el('li',a.text);li.className='m-alert m-'+a.level;alertList.append(li);}if(!s.alerts.length)alertList.append(el('li','점검할 항목이 없습니다.','m-alert m-ok'));
  root.append(
   ...(data&&data.service?[opsPanel(data,s,opts)]:[]),
   ...(s.today.live?[todayKpis(s)]:[]),
   kpis(s),
   section('배달현황 구조도',el('p','팀을 누르면 아래 상세 명단이 그 팀으로 바뀝니다.','access-note'),tree(s,pick)),
   section('팀별 현황',s.today.live?table(['팀','가정','오늘 기록','남음','부재·기타','확인 필요','확정','미확정','수량 합계'],s.teams.map(t=>[t.team,t.count,t.done,t.left,t.other,t.followUp+t.urgent,t.confirmed,t.pending,t.quantity])):table(['팀','구분','가정','확정','미확정','수량 합계','수량 미입력','수령 확인','행정동'],s.teams.map(t=>[t.team,t.kind||'-',t.count,t.confirmed,t.pending,t.quantity,t.noQuantity,t.receiptCheck,Object.keys(t.areas).length]))),
   section('행정동별 분포',table(['행정동',...s.teams.map(t=>t.team),'합계'],s.areaNames.map(a=>[a,...s.teams.map(t=>t.areas[a]||0),s.teams.reduce((n,t)=>n+(t.areas[a]||0),0)]))),
   section('점검 알림',alertList),
   section('상세 명단',el('p','이름·주소·연락처가 보이는 영역입니다. 필요한 팀만 펼쳐 보세요.','access-note'),filters,detail)
  );
  draw();
  return s;
 }
 return {summarize,render};
})();
if(typeof window!=='undefined')window.MasterView=MasterView;
