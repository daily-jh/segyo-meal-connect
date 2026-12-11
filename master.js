'use strict';
// V0.9.7 배달 마스터(TEAM-00) 관리자 화면: 팀별 배달현황 구조도·현황표·행정동 분포·점검 알림·상세 명단.
// 조회 전용. 모든 값은 textContent로만 넣는다(HTML 문자열 삽입 금지). 개인정보(이름·주소·연락처)는 상세 명단을 펼칠 때만 보인다.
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
   return {id:clean(info.id),team:name,kind:clean(info.kind),count:list.length,confirmed:list.filter(r=>r.assignment==='확정').length,pending:list.filter(r=>r.assignment!=='확정').length,quantity:list.reduce((n,r)=>n+(Number.isFinite(r.quantity)&&r.quantity>0?r.quantity:0),0),noQuantity:list.filter(r=>!(Number.isFinite(r.quantity)&&r.quantity>0)).length,receiptCheck:list.filter(r=>r.receipt!=='배달').length,noPhone:list.filter(r=>!clean(r.phone)).length,areas,rows:list};
  });
  const areaNames=[...new Set(rows.map(r=>clean(r.area)||'행정동 미기재'))].sort((a,b)=>a.localeCompare(b,'ko'));
  const total=k=>teams.reduce((n,t)=>n+t[k],0);
  const alerts=[];
  for(const t of teams){
   if(!t.count)alerts.push({level:'warn',text:t.team+': 배정된 가정이 없습니다.'});
   if(t.pending)alerts.push({level:'warn',text:t.team+': 미확정 배정 '+t.pending+'건'});
   if(t.noQuantity)alerts.push({level:'info',text:t.team+': 제공 수량 미입력 '+t.noQuantity+'건'});
   if(t.receiptCheck)alerts.push({level:'info',text:t.team+': 수령 방식 확인 필요 '+t.receiptCheck+'건'});
   if(t.noPhone)alerts.push({level:'info',text:t.team+': 연락처 미등록 '+t.noPhone+'건'});
  }
  return {teams,areaNames,totals:{teams:teams.length,households:rows.length,confirmed:total('confirmed'),pending:total('pending'),quantity:total('quantity'),noQuantity:total('noQuantity'),areas:areaNames.length},alerts};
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
 function stopCard(r){const a=el('article','','stop');a.append(el('h4',r.sequence+'. '+r.name),el('p',r.address+' '+(r.detail||'')),el('p','연락처: '+(r.phone||'미등록')),el('p',(r.area||'행정동 미기재')+' · '+r.assignment+' · 수령 '+r.receipt+' · 수량 '+(r.quantity??'미확정')));return a;}
 function render(root,data){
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
   kpis(s),
   section('배달현황 구조도',el('p','팀을 누르면 아래 상세 명단이 그 팀으로 바뀝니다.','access-note'),tree(s,pick)),
   section('팀별 현황',table(['팀','구분','가정','확정','미확정','수량 합계','수량 미입력','수령 확인','행정동'],s.teams.map(t=>[t.team,t.kind||'-',t.count,t.confirmed,t.pending,t.quantity,t.noQuantity,t.receiptCheck,Object.keys(t.areas).length]))),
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
