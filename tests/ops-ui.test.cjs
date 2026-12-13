// V1.0 운영 화면(index.html·ops.js)과 마스터 운영 패널 검사. 합성 데이터만 사용.
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
class N{constructor(t){this.tagName=t;this.children=[];this.textContent='';this.dataset={};this.attrs={};this.listeners={};this.className='';this.hidden=false;this.disabled=false;this.value='';this.open=false;this.classList={toggle:()=>{},remove:()=>{},add:()=>{}};}
 append(...k){for(const x of k)this.children.push(typeof x==='string'?Object.assign(new N('#text'),{textContent:x}):x);}replaceChildren(...k){this.children=[];this.append(...k);}
 setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k];}addEventListener(e,f){(this.listeners[e]=this.listeners[e]||[]).push(f);}
 fire(e,ev={}){for(const f of this.listeners[e]||[])f({preventDefault(){},...ev});}
 showModal(){this.open=true;}close(){this.open=false;}scrollIntoView(){}closest(){return this;}querySelectorAll(){return [];}
 get text(){return this.textContent+' '+this.children.map(c=>c.text).join(' ');}}
const find=(n,f)=>f(n)?n:n.children.map(k=>find(k,f)).find(Boolean);
const findAll=(n,f,out=[])=>{if(f(n))out.push(n);for(const k of n.children)findAll(k,f,out);return out;};
const flush=()=>new Promise(r=>setTimeout(r,0));
const rows=[{id:'D-1',team:'A팀',sequence:1,name:'합성1',address:'합성 주소 1',detail:'',phone:'010-0000-0000',area:'합성동A',receipt:'배달',assignment:'확정',quantity:2,status:'PENDING',wellness:'',recordedAt:''},
 {id:'D-2',team:'A팀',sequence:2,name:'합성2',address:'합성 주소 2',detail:'',phone:'',area:'합성동A',receipt:'배달',assignment:'미확정',quantity:null,status:'PENDING',wellness:'',recordedAt:''},
 {id:'D-3',team:'A팀',sequence:3,name:'합성3',address:'합성 주소 3',detail:'',phone:'',area:'합성동B',receipt:'배달',assignment:'확정',quantity:1,status:'ABSENT',wellness:'UNCHECKED',recordedAt:'12:40'}];
const service=(o={})=>({enabled:true,open:true,available:true,deliveryDay:true,inWindow:true,next:'2026-12-14',hours:'12:00~17:00',changedAt:'',date:'2026-12-14',...o});
const loadOps=()=>{const c=vm.createContext({window:{}});vm.runInContext(fs.readFileSync('ops.js','utf8'),c);return c.window.OpsApp;};

test('ops.js and master.js write text only, and index.html is the live page',()=>{
 for(const f of ['ops.js','master.js'])assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML|eval\(|localStorage|sessionStorage/.test(fs.readFileSync(f,'utf8')),f);
 const html=fs.readFileSync('index.html','utf8');
 const order=['config.js','ui.js','master.js','ops.js'].map(s=>html.indexOf('src="'+s));assert.ok(order.every((v,i)=>v>0&&(i===0||v>order[i-1])),'script order');
 for(const id of ['servicePill','loginForm','teamView','masterView','recordDialog','resultChoices','wellChoices','weather'])assert.match(html,new RegExp('id="'+id+'"'),id);
 assert.ok(!html.includes('app.js')&&!html.includes('admin.html')&&!html.includes('demo.html'),'no demo links on the live page');
 assert.match(fs.readFileSync('pilot.html','utf8'),/url=\.\//);
 for(const f of ['demo.html','admin.html'])assert.match(fs.readFileSync(f,'utf8'),/url=\.\//,f+' redirects to the live site');assert.ok(!fs.existsSync('app.js')&&!fs.existsSync('admin.js'),'demo-only scripts removed');
});

test('progress, filters and record rules',()=>{
 const o=loadOps();
 assert.deepEqual(JSON.parse(JSON.stringify(o.progress(rows))),{total:3,done:1,left:2,delivered:0,other:1,followUp:0,urgent:0});
 assert.deepEqual(o.pick(rows,'pending').map(r=>r.id),['D-1','D-2']);assert.deepEqual(o.pick(rows,'done').map(r=>r.id),['D-3']);assert.equal(o.pick(rows,'all').length,3);
 const d={mode:'OPERATION',master:false,service:service()};
 assert.equal(o.canRecord(d,rows[0]),true);assert.equal(o.canRecord(d,rows[1]),false,'not confirmed');assert.equal(o.canRecord(d,rows[2]),false,'already recorded');
 assert.equal(o.canRecord({...d,service:service({available:false})},rows[0]),false,'off hours');
 assert.equal(o.canRecord({...d,service:service({open:false,available:false})},rows[0]),false,'closed');
 assert.equal(o.canRecord({...d,master:true},rows[0]),false,'master never records');assert.equal(o.canRecord({...d,mode:'READ_ONLY_PILOT'},rows[0]),false);
 assert.equal(o.wellnessAllowed('DELIVERED_DIRECT','NORMAL'),true);assert.equal(o.wellnessAllowed('ABSENT','NORMAL'),false);assert.equal(o.wellnessAllowed('ABSENT','URGENT'),true);
 assert.equal(o.dayText('2026-12-14'),'12월 14일(월)');assert.equal(o.dayText('bad'),'');
 for(const k of ['CLOSED','OFF_HOURS','NOT_CONFIRMED','CONFLICT','BUSY_RETRY'])assert.ok(o.message(k)&&!o.message(k).startsWith('잠시 문제'),k);
 assert.equal(o.RESULTS.length,7);assert.equal(o.WELLNESS.length,4);
});

function page(responses){
 const ids={},doc={getElementById:id=>ids[id]||(ids[id]=new N(id)),createElement:t=>new N(t),addEventListener(){},querySelector:()=>new N('main'),querySelectorAll:s=>s==='[data-filter]'?filters:[]};
 const filters=['pending','done','all'].map(f=>{const b=new N('button');b.dataset.filter=f;return b;});
 const form=doc.getElementById('recordForm');form.elements={result:{value:''},wellness:{value:''}};
 const calls=[];
 const fetch=async(url,o)=>{const body=JSON.parse(o.body);calls.push(body);const r=responses[body.action];const v=typeof r==='function'?r(body):r;return {json:async()=>v||{ok:true,data:{}}};};
 const win={MEAL_CONFIG:{pilotApi:'https://script.google.com/macros/s/AAA_bbb-1/exec'},MealUI:{confirm:async()=>true,toast(){}},addEventListener(){}};
 const c=vm.createContext({window:win,document:doc,fetch,AbortSignal:{timeout:()=>undefined},crypto:{randomUUID:()=>'0f8fad5b-d9cb-469f-a165-70867728950e'},navigator:{},setTimeout:(f,ms)=>ms===5000?setTimeout(f,1):ms>1000?0:setTimeout(f,ms),clearTimeout:t=>t&&clearTimeout(t),Option:function(t,v){const n=new N('option');n.textContent=t;n.value=v;return n;}});
 vm.runInContext(fs.readFileSync('master.js','utf8'),c);vm.runInContext(fs.readFileSync('ops.js','utf8'),c);
 return {ids,doc,calls,form,filters,start:()=>c.window.OpsApp.start()};
}

test('volunteer flow: status pill, login, next stop, record with a stable request id',async()=>{
 let list={team:'A팀',rows:JSON.parse(JSON.stringify(rows)),mode:'OPERATION',service:service()};
 const p=page({'ops.status':{ok:true,data:{enabled:true,open:true,available:true,next:'2026-12-14',hours:'12:00~17:00'}},'auth.login':{ok:true,data:{token:'t'}},'pilot.list':()=>({ok:true,data:list}),'ops.record':{ok:true,data:{saved:true}}});
 p.start();await flush();await flush();
 assert.equal(p.ids.servicePill.textContent,'배달 중');
 p.ids.code.value='synthetic-code';p.ids.loginForm.fire('submit');for(let i=0;i<5;i++)await flush();
 assert.equal(p.ids.code.value,'','code field cleared');assert.equal(p.ids.teamView.hidden,false);assert.equal(p.ids.teamName.textContent,'A팀');
 assert.equal(p.ids.doneText.textContent,'기록 1 / 3가정');assert.match(p.ids.nextCard.text,/다음 배달지/);assert.match(p.ids.nextCard.text,/합성1/);
 assert.match(p.ids.stops.text,/확정 전이라 기록할 수 없어요/);
 const rec=find(p.ids.nextCard,n=>n.tagName==='button'&&n.textContent==='결과 기록');assert.ok(rec);rec.fire('click');
 assert.equal(p.ids.recordDialog.open,true);assert.equal(p.ids.recordTitle.textContent,'1. 합성1');assert.equal(findAll(p.ids.resultChoices,n=>n.tagName==='input').length,7);
 p.form.elements.result.value='DELIVERED_DIRECT';p.form.elements.wellness.value='NORMAL';
 list={...list,rows:list.rows.map(r=>r.id==='D-1'?{...r,status:'DELIVERED_DIRECT',wellness:'NORMAL',recordedAt:'12:10'}:r)};
 p.form.fire('submit');for(let i=0;i<6;i++)await flush();
 const sent=p.calls.find(c=>c.action==='ops.record');assert.deepEqual(sent,{action:'ops.record',token:'t',assignment_id:'D-1',request_id:'0f8fad5b-d9cb-469f-a165-70867728950e',result:'DELIVERED_DIRECT',wellness:'NORMAL'});
 assert.equal(p.ids.recordDialog.open,false);assert.equal(p.ids.doneText.textContent,'기록 2 / 3가정');
 const view=find(p.ids.nextCard,n=>n.tagName==='button'&&n.textContent==='지도 보기');assert.ok(view,'next stop has a map view button');view.listeners.click[0]();await flush();
 assert.equal(p.ids.mapDialog.hidden,false);assert.match(p.ids.mapFrame.getAttribute('src'),/output=embed/);
 for(const a of [p.ids.mapKakao,p.ids.mapNaver,p.ids.mapGoogle]){assert.equal(a.hidden,false);assert.ok(!/합성[0-9]/.test(decodeURIComponent(a.href)),'no name in map link');}
 assert.ok(!p.calls.some(c=>JSON.stringify(c).includes('synthetic-code')&&c.action!=='auth.login'),'code only sent to login');
});

test('volunteer is sent back to login when the service is closed or off hours',async()=>{
 for(const code of ['CLOSED','OFF_HOURS']){
  const p=page({'ops.status':{ok:true,data:{enabled:true,open:code!=='CLOSED',available:false,next:'2026-12-14',hours:'12:00~17:00'}},'auth.login':{ok:true,data:{token:'t'}},'pilot.list':{ok:false,error:code}});
  p.start();await flush();await flush();
  assert.equal(p.ids.servicePill.textContent,code==='CLOSED'?'미운영':'다음 배달 12월 14일(월)');
  if(code==='OFF_HOURS')assert.match(p.ids.loginHint.textContent,/12월 14일\(월\)/);
  p.ids.code.value='x';p.ids.loginForm.fire('submit');for(let i=0;i<6;i++)await flush();
  assert.equal(p.ids.teamView.hidden,true);assert.equal(p.ids.loginView.hidden,false);assert.ok(p.calls.some(c=>c.action==='auth.logout'),'session closed');
 }
});

test('master panel shows the 운영/미운영 switch and today progress without names',async()=>{
 const c=vm.createContext({window:{},document:{createElement:t=>new N(t)},Option:function(t,v){const n=new N('option');n.textContent=t;n.value=v;return n;}});vm.runInContext(fs.readFileSync('master.js','utf8'),c);
 const data={master:true,team:'배달 마스터',mode:'OPERATION',service:service({open:false,available:false}),teams:[{id:'TEAM-01',team:'A팀',count:3}],rows:rows.map(r=>r.id==='D-3'?{...r,wellness:'URGENT'}:r)};
 const toggles=[];const root=new N('div');c.window.MasterView.render(root,data,{onToggle:v=>toggles.push(v),onRefresh(){}});
 const all=root.text;for(const w of ['미운영 · 닫힘','오늘 기록 완료','남은 배달','A팀: 긴급상황 1건','다음 배달일 12월 14일(월)','매월 둘째·넷째 월요일'])assert.ok(all.includes(w),w);
 assert.ok(!all.includes('합성3'),'names stay hidden until a group is opened');
 const on=find(root,n=>n.tagName==='button'&&n.dataset.open==='true'),off=find(root,n=>n.tagName==='button'&&n.dataset.open==='false');
 assert.equal(on.disabled,false);assert.equal(off.disabled,true);assert.equal(off.attrs['aria-pressed'],'true');on.fire('click');assert.deepEqual(toggles,[true]);
 const anys=[];const root3=new N('div');c.window.MasterView.render(root3,{...data,service:service({anytime:true})},{onToggle(){},onAnytime:v=>anys.push(v)});
 assert.match(root3.text,/시간 제한 없이 열림/);const sched=find(root3,n=>n.tagName==='button'&&n.dataset.anytime==='false');assert.equal(sched.disabled,false);sched.fire('click');assert.deepEqual(anys,[false]);
 const root2=new N('div');c.window.MasterView.render(root2,{...data,service:service({enabled:false,open:false,available:false})},{onToggle(){}});
 assert.ok(findAll(root2,n=>n.tagName==='button'&&n.dataset.open).every(b=>b.disabled),'switch off until enableOperation');assert.match(root2.text,/enableOperation/);
});

test('map links carry only the road address and building, never name, unit or phone',()=>{
 const O=loadOps();
 assert.equal(O.mapQuery({name:'합성1',address:'경기도 오산시 합성로 12',detail:'101동 203호',building:'101동',phone:'010-0000-0000'}),'경기도 오산시 합성로 12 101동');
 assert.equal(O.mapQuery({address:'경기도 오산시 합성로 12',building:''}),'경기도 오산시 합성로 12');
 assert.equal(O.mapQuery({address:'경기도 오산시 합성로 12',building:'101호'}),'경기도 오산시 합성로 12');
 assert.equal(O.mapQuery({address:'합성로 12 203호'}),'합성로 12');assert.equal(O.mapQuery({address:'합성로 12 010-1234-5678'}),'');assert.equal(O.mapQuery({address:''}),'');
 const l=O.mapLinks({address:'경기도 오산시 합성로 12',building:'101동'});
 assert.equal(l.kakao,'https://map.kakao.com/link/search/'+encodeURIComponent('경기도 오산시 합성로 12 101동'));
 assert.equal(l.naver,'https://map.naver.com/p/search/'+encodeURIComponent('경기도 오산시 합성로 12 101동'));
 assert.equal(O.mapLinks({address:''}),null);
});

test('내방 결과 목록과 이름 찾기',()=>{
 const O=loadOps();
 assert.deepEqual(JSON.parse(JSON.stringify(O.VISIT_RESULTS.map(x=>x[0]))),['VISITED','DELIVERED_PROXY','ABSENT','CANCELLED']);
 assert.equal(O.wellnessAllowed('VISITED','NORMAL'),true);assert.equal(O.wellnessAllowed('ABSENT','NORMAL'),false);
 assert.equal(O.statusText({assignment:'확정',receipt:'내방',status:'PENDING'}),'수령 전');assert.equal(O.statusText({receipt:'내방',status:'VISITED'}),'내방 수령');
 assert.equal(O.progress([{status:'VISITED'},{status:'PENDING'}]).delivered,1);
 assert.deepEqual(JSON.parse(JSON.stringify(O.search([{name:'합성 일'},{name:'합성이'}],'합성일').map(r=>r.name))),['합성 일']);assert.equal(O.search([{name:'a'}],'').length,1);
});

test('V1.3: route strip, save label, finish card and code toggle',async()=>{
 let list={team:'A팀',rows:JSON.parse(JSON.stringify(rows)),mode:'OPERATION',service:service()};
 const p=page({'ops.status':{ok:true,data:{enabled:true,open:true,available:true}},'auth.login':{ok:true,data:{token:'t'}},'pilot.list':()=>({ok:true,data:list}),'ops.record':{ok:true,data:{saved:true}}});
 p.start();await flush();
 p.ids.codeToggle.listeners.click[0]();assert.equal(p.ids.code.type,'text');assert.equal(p.ids.codeToggle.getAttribute('aria-pressed'),'true');
 p.ids.code.value='synthetic-code';p.ids.loginForm.fire('submit');for(let i=0;i<5;i++)await flush();
 assert.equal(p.ids.code.type,'password','code hidden again after login');
 const dots=findAll(p.ids.route,n=>n.className==='ops-dot');assert.equal(dots.length,3);
 assert.deepEqual(dots.map(d=>d.dataset.state),['next','hold','other']);
 assert.ok(dots.every(d=>/번 /.test(d.getAttribute('aria-label'))),'dots are labelled');
 assert.equal(p.ids.opsTabs.dataset.at,'pending');assert.match(p.ids.syncText.textContent,/불러온 명단/);
 find(p.ids.nextCard,n=>n.tagName==='button'&&n.textContent==='결과 기록').fire('click');
 p.form.elements.result.value='ABSENT';p.form.elements.wellness.value='UNCHECKED';
 const radio=findAll(p.ids.resultChoices,n=>n.tagName==='input')[0];radio.fire('change');
 assert.equal(p.ids.recordSave.textContent,'부재·미전달, 확인하지 못함 저장');
 list={...list,rows:list.rows.map(r=>({...r,assignment:'확정',status:r.status==='PENDING'?'DELIVERED_DIRECT':r.status,wellness:r.wellness||'NORMAL'}))};
 p.form.fire('submit');for(let i=0;i<6;i++)await flush();
 assert.match(p.ids.nextCard.text,/오늘 배달을 모두 기록했어요/);
 assert.ok(findAll(p.ids.route,n=>n.className==='ops-dot').filter(d=>d.dataset.state==='done').length===2);
});

test('V1.3: countdown to the next delivery start (KST) and the bottom dock',async()=>{
 const o=loadOps();
 assert.deepEqual(JSON.parse(JSON.stringify(o.until('2026-12-14','12:00~17:00',Date.UTC(2026,11,11,3,0)))),{d:3,h:0,m:0});
 assert.equal(o.until('2026-12-14','12:00',Date.UTC(2026,11,14,3,0)),null,'start time reached');assert.equal(o.until('',null,0),null);
 const p=page({'ops.status':{ok:true,data:{enabled:true,open:true,available:false,next:'2999-01-01',hours:'12:00~17:00'}}});
 p.start();await flush();await flush();
 assert.equal(p.ids.countdown.hidden,false);assert.equal(findAll(p.ids.countTiles,n=>n.tagName==='li').length,3);
 const html=fs.readFileSync('index.html','utf8');for(const g of ['home','delivery','map','order','records'])assert.match(html,new RegExp('data-page-target="'+g+'"'));
 assert.match(fs.readFileSync('app.css','utf8'),/\/\* ops-v2\.css \*\//);assert.match(html,/ops\.js\?v=3\.6\.0/);assert.match(html,/assets\/institution-ci\.webp/);assert.ok(fs.existsSync('assets/institution-ci.webp'));assert.ok(fs.existsSync('assets/fonts/SUIT-Variable.woff2')&&fs.existsSync('assets/fonts/OFL.txt'));
});

test('V1.4: map query keeps the street address when 동·호 is typed into it, route links carry only numbers',()=>{
 const o=loadOps();
 assert.equal(o.mapQuery({address:'경기도 오산시 합성로 166(합성마을 8단지), 805동 1005호'}),'경기도 오산시 합성로 166(합성마을 8단지), 805동');
 const rs=[{id:'A',sequence:1,name:'합성1',address:'합성로 1',status:'DELIVERED_DIRECT'},{id:'B',sequence:2,name:'합성2',address:'합성로 2 201호',status:'PENDING'},{id:'C',sequence:3,name:'합성3',address:'합성로 3',status:'PENDING'}];
 const L=o.routeLinks(rs,{B:{lat:37.1,lng:127.05},C:{lat:37.2,lng:127.06}},{lat:37.15,lng:127.07});
 assert.equal(L.count,2);assert.match(L.google,/destination=.*%EB%A1%9C%203/);assert.ok(!decodeURIComponent(L.google).includes('201호'));
 assert.match(L.kakao,/^https:\/\/map\.kakao\.com\/link\/by\/car\//);assert.match(L.naver,/^nmap:\/\/route\/car\?slat=37\.15/);
 assert.ok(!decodeURIComponent(L.google).includes('합성2'));for(const u of [L.kakao,L.naver])assert.ok(decodeURIComponent(u).includes('합성2(2번)'),'V3.5: 지도 앱에는 대상자명(n번)');
 assert.equal(o.routeLinks([rs[0]],{},null),null);
 assert.match(o.embedUrl(rs[1],{}),/output=embed/);
});

test('V1.4: volunteer reorders stops and confirms, the new order is sent once',async()=>{
 const two=[{...rows[0]},{...rows[2],status:'PENDING',wellness:'',recordedAt:''}];
 const p=page({'ops.status':{ok:true,data:{enabled:true,open:true,available:true}},'auth.login':{ok:true,data:{token:'t'}},'pilot.list':()=>({ok:true,data:{team:'A팀',rows:two,mode:'OPERATION',service:service()}}),'route.points':{ok:true,data:{points:{}}},'ops.reorder':q=>{q.order.forEach((id,i)=>{two.find(r=>r.id===id).sequence=i+1});return {ok:true,data:{saved:true,changed:2}}}});
 p.start();await flush();p.ids.code.value='x';p.ids.loginForm.fire('submit');for(let i=0;i<5;i++)await flush();
 assert.equal(p.ids.routeOpen.hidden,false);p.ids.routeOpen.listeners.click[0]();await flush();
 assert.equal(p.ids.routeDialog.hidden,false);assert.equal(p.ids.routeSave.disabled,true,'nothing changed yet');
 const down=find(p.ids.routeList,n=>n.tagName==='button'&&n.textContent==='▼'&&!n.disabled);down.listeners.click[0]();
 assert.equal(p.ids.routeSave.disabled,false);assert.match(p.ids.routeList.text,/합성3/);
 p.ids.routeSave.listeners.click[0]();for(let i=0;i<6;i++)await flush();
 const sent=p.calls.filter(c=>c.action==='ops.reorder');assert.equal(sent.length,1);assert.deepEqual(sent[0].order,['D-3','D-1']);
 assert.equal(p.ids.routeDialog.hidden,true);assert.match(p.ids.nextCard.text,/합성3/);assert.match(p.ids.stops.text,/합성3/);
});

test('V1.6: current pending stop gates recording, visit accounts stay independent',()=>{
 const o=loadOps(),d={mode:'OPERATION',master:false,service:service(),rows:[{...rows[0]},{...rows[1],assignment:'확정'}]};
 assert.equal(o.canAdvance(d,d.rows[0]),true);assert.equal(o.canAdvance(d,d.rows[1]),false);
 assert.equal(o.canAdvance({...d,visit:true},d.rows[1]),true);
 assert.equal(o.canAdvance({...d,mode:'READ_ONLY_PILOT'},d.rows[0]),false);
 assert.equal(o.canAdvance({...d,rows:[{...d.rows[0],status:'ABSENT'},d.rows[1]]},d.rows[1]),true);
 const links=o.nextRouteLinks(d.rows,{},null);assert.match(links.google,/destination=/);assert.ok(!links.google.includes('waypoints'));
});
test('V1.6: map preview is separate from recording, logout clears location and names',async()=>{
 const r=rows.slice(0,2).map(x=>({...x,assignment:'확정'}));
 const p=page({'ops.status':{ok:true,data:service()},'auth.login':{ok:true,data:{token:'t',team:'A팀',rows:r,mode:'OPERATION',service:service()}},'route.points':{ok:true,data:{points:{}}}});
 p.start();await flush();p.ids.code.value='x';p.ids.loginForm.fire('submit');for(let i=0;i<5;i++)await flush();
 assert.ok(find(p.ids.nextCard,n=>n.tagName==='button'&&n.textContent==='결과 기록'));
 const second=find(p.ids.stops,n=>n.id==='stop-D-2');assert.ok(second);assert.ok(!find(second,n=>n.tagName==='button'&&n.textContent==='결과 기록'));
 find(p.ids.nextCard,n=>n.tagName==='button'&&n.textContent==='지도 보기').fire('click');await flush();
 assert.equal(p.ids.mapDialog.hidden,false);p.ids.mapNext.fire('click');assert.equal(p.ids.mapRecord.hidden,true);
 p.ids.logout.fire('click');await flush();assert.equal(p.ids.mapFrame.getAttribute('src'),'about:blank');assert.equal(p.ids.mapTitle.textContent,'');assert.equal(p.ids.routeList.children.length,0);
});
test('V1.6: order cannot be saved in read-only mode',async()=>{
 const p=page({'ops.status':{ok:true,data:service()},'auth.login':{ok:true,data:{token:'t',team:'A팀',rows,mode:'READ_ONLY_PILOT',service:service({enabled:false})}}});
 p.start();await flush();p.ids.code.value='x';p.ids.loginForm.fire('submit');for(let i=0;i<5;i++)await flush();
 p.ids.routeOpen.fire('click');assert.equal(p.ids.routeSave.hidden,true);p.ids.routeSave.fire('click');await flush();assert.ok(!p.calls.some(x=>x.action==='ops.reorder'));
});

test('V1.6.2: all seven pending stops appear once in persisted order in Google segments',()=>{
 const o=loadOps(),rs=Array.from({length:7},(_,i)=>({id:'D-'+i,sequence:i+1,address:'합성로 '+(i+1),status:'PENDING'})).reverse();
 const p=o.navigationPlan(rs,{},null,'google');
 assert.deepEqual(JSON.parse(JSON.stringify(p.segments.map(g=>g.sequences))),[[1,2,3,4],[5,6,7]]);
 assert.match(decodeURIComponent(p.segments[0].url),/waypoints=합성로 1\|합성로 2\|합성로 3/);
 assert.match(decodeURIComponent(p.segments[1].url),/origin=합성로 4/);
 assert.match(decodeURIComponent(p.segments[1].url),/destination=합성로 7/);
 const missing=o.navigationPlan(rs.map(r=>r.sequence===3?{...r,address:''}:r),{},null,'google');assert.equal(missing.segments.length,0);assert.equal(missing.missing[0],3);
 const pts=Object.fromEntries(rs.map(r=>[r.id,{lat:37.1+r.sequence/1000,lng:127.1}]));
 for(const provider of ['kakao','naver']){
  const plan=o.navigationPlan(rs,pts,{lat:37.1,lng:127.1},provider);
  assert.deepEqual(JSON.parse(JSON.stringify(plan.segments.flatMap(g=>g.sequences))),[1,2,3,4,5,6,7]);
  assert.ok(o.navigationPlan(rs,pts,null,provider).needsOrigin);
  assert.equal(o.navigationPlan(rs,{}, {lat:37.1,lng:127.1},provider).segments.length,0);
 }
 assert.match(o.navigationPlan(rs,pts,{lat:37.1,lng:127.1},'naver').segments[0].url,/^nmap:\/\/route\/car\?/);
});
test('V1.6.2: home shows four metrics; failed reorder cannot change committed route',async()=>{
 const two=[{...rows[0]},{...rows[2],status:'PENDING',wellness:'',recordedAt:''}];
 const p=page({'ops.status':{ok:true,data:service()},'auth.login':{ok:true,data:{token:'t',team:'A팀',rows:two,mode:'OPERATION',service:service()}},'ops.reorder':{ok:false,error:'BUSY_RETRY'},'route.points':{ok:true,data:{points:{}}}});
 p.start();await flush();p.ids.code.value='x';p.ids.loginForm.fire('submit');for(let i=0;i<5;i++)await flush();
 assert.equal(p.ids.homeSummary.children.length,4);assert.match(p.ids.homeSummary.text,/남은 가정/);
 p.ids.routeOpen.fire('click');find(p.ids.routeList,n=>n.tagName==='button'&&n.textContent==='▼'&&!n.disabled).fire('click');
 p.ids.routeSave.fire('click');for(let i=0;i<5;i++)await flush();assert.equal(p.ids.routeDialog.hidden,false);assert.match(p.ids.nextCard.text,/합성1/);
 p.ids.routeClose.fire('click');assert.equal(p.ids.routeDialog.hidden,true);assert.match(p.ids.nextCard.text,/합성1/);
});
