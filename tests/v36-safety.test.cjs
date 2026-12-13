// V3.6 현장 안전장치: 5초 되돌리기, 연결 끊김 재전송, 큰 글씨. 합성 데이터만 사용.
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
class N{constructor(t){this.tagName=t;this.children=[];this.textContent='';this.dataset={};this.attrs={};this.listeners={};this.className='';this.hidden=false;this.disabled=false;this.value='';this.open=false;this.classList={toggle:()=>{},remove:()=>{},add:c=>{this.className+=' '+c;}};}
 append(...k){for(const x of k)this.children.push(typeof x==='string'?Object.assign(new N('#text'),{textContent:x}):x);}replaceChildren(...k){this.children=[];this.append(...k);}
 setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k];}addEventListener(e,f){(this.listeners[e]=this.listeners[e]||[]).push(f);}
 fire(e,ev={}){for(const f of this.listeners[e]||[])f({preventDefault(){},...ev});}
 showModal(){this.open=true;}close(){this.open=false;}scrollIntoView(){}closest(){return this;}querySelectorAll(){return [];}
 get text(){return this.textContent+' '+this.children.map(c=>c.text).join(' ');}}
const find=(n,f)=>f(n)?n:n.children.map(k=>find(k,f)).find(Boolean);
const flush=async(n=6)=>{for(let i=0;i<n;i++)await new Promise(r=>setTimeout(r,0));};
const rows=[{id:'D-1',team:'A팀',sequence:1,name:'합성1',address:'합성 주소 1',detail:'',phone:'',area:'합성동A',receipt:'배달',assignment:'확정',quantity:1,status:'PENDING',wellness:'',recordedAt:''},
 {id:'D-2',team:'A팀',sequence:2,name:'합성2',address:'합성 주소 2',detail:'',phone:'',area:'합성동A',receipt:'배달',assignment:'확정',quantity:1,status:'PENDING',wellness:'',recordedAt:''}];
const service={enabled:true,open:true,available:true,deliveryDay:true,inWindow:true,next:'2026-12-14',hours:'12:00~17:00',changedAt:'',date:'2026-12-14'};
function page(record){
 const ids={},doc={getElementById:id=>ids[id]||(ids[id]=new N(id)),createElement:t=>new N(t),addEventListener(){},querySelector:()=>new N('main'),querySelectorAll:()=>[],documentElement:new N('html')};
 const form=doc.getElementById('recordForm');form.elements={result:{value:''},wellness:{value:''}};
 const calls=[],timers=[];const list={team:'A팀',rows:JSON.parse(JSON.stringify(rows)),mode:'OPERATION',service};
 const res={'ops.status':{ok:true,data:service},'auth.login':{ok:true,data:{token:'t'}},'pilot.list':()=>({ok:true,data:list})};
 const fetch=async(url,o)=>{const body=JSON.parse(o.body);calls.push(body);if(body.action==='ops.record')return record(body);const r=res[body.action];const v=typeof r==='function'?r(body):r;return {json:async()=>v||{ok:true,data:{}}};};
 const navigator={onLine:true};
 const win={MEAL_CONFIG:{pilotApi:'https://script.google.com/macros/s/AAA_bbb-1/exec'},MealUI:{confirm:async()=>true,toast(){}},addEventListener(){}};
 const c=vm.createContext({window:win,document:doc,fetch,AbortSignal:{timeout:()=>undefined},crypto:{randomUUID:()=>'0f8fad5b-d9cb-469f-a165-70867728950e'},navigator,
  setTimeout:(f,ms)=>{if(ms===5000){timers.push(f);return timers.length;}return ms>1000?0:setTimeout(f,ms);},clearTimeout:()=>{},Option:function(){return new N('option');}});
 vm.runInContext(fs.readFileSync('ops.js','utf8'),c);
 return {ids,calls,form,timers,navigator,start:()=>c.window.OpsApp.start()};
}
async function loginAndOpen(p){
 p.start();await flush();p.ids.code.value='synthetic-code';p.ids.loginForm.fire('submit');await flush();
 const rec=find(p.ids.nextCard,n=>n.tagName==='button'&&n.textContent==='결과 기록');assert.ok(rec);rec.fire('click');assert.equal(p.ids.recordDialog.open,true);
 p.form.elements.result.value='DELIVERED_DIRECT';p.form.elements.wellness.value='NORMAL';
}
const ok=()=>({json:async()=>({ok:true,data:{saved:true}})});

test('V3.6 순수 함수: 연결 문제만 다시 보내고, 못 보낸 기록은 명단 위에 겹친다',()=>{
 const c=vm.createContext({window:{}});vm.runInContext(fs.readFileSync('ops.js','utf8'),c);const o=c.window.OpsApp;
 assert.equal(o.UNDO_MS,5000);
 assert.equal(o.isNetError(Object.assign(Error('Failed to fetch'),{name:'TypeError'}),true),true);
 assert.equal(o.isNetError(Object.assign(Error('x'),{name:'TimeoutError'}),true),true);
 assert.equal(o.isNetError(Error('INVALID_REQUEST'),false),true,'offline counts as network');
 assert.equal(o.isNetError(Error('INVALID_REQUEST'),true),false,'server refusal is not retried');
 assert.equal(o.isNetError(Error('CONFLICT'),undefined),false);
 const job={rowId:'D-1',payload:{result:'ABSENT',wellness:'UNCHECKED'}};
 const out=o.overlayRows(rows,[job]);assert.equal(out[0].status,'ABSENT');assert.equal(out[0].localOnly,true);assert.equal(out[1].status,'PENDING');
 const server=o.overlayRows([{...rows[0],status:'DELIVERED_DIRECT'}],[job]);assert.equal(server[0].status,'DELIVERED_DIRECT','server record wins');assert.ok(!server[0].localOnly);
});

test('V3.6 저장은 5초 동안 보내지 않고, 되돌리면 같은 선택으로 다시 열린다',async()=>{
 const p=page(async()=>ok());await loginAndOpen(p);
 p.form.fire('submit');await flush();
 assert.equal(p.calls.filter(c=>c.action==='ops.record').length,0,'nothing sent during the undo window');
 assert.equal(p.ids.recordDialog.open,false);assert.equal(p.ids.sendBar.hidden,false);assert.equal(p.ids.sendBar.dataset.kind,'undo');
 assert.match(p.ids.sendBar.text,/1번 만나서 전달 저장 5초 전/);assert.equal(p.ids.doneText.textContent,'기록 1 / 2가정','shown as recorded right away');
 const undo=find(p.ids.sendBar,n=>n.tagName==='button'&&n.textContent==='되돌리기');assert.ok(undo);undo.fire('click');await flush();
 assert.equal(p.ids.recordDialog.open,true,'record sheet reopens');assert.equal(p.ids.sendBar.hidden,true);assert.equal(p.ids.doneText.textContent,'기록 0 / 2가정');
 p.timers.forEach(f=>f());await flush();
 assert.equal(p.calls.filter(c=>c.action==='ops.record').length,0,'an undone save never goes out');
 p.form.elements.result.value='DELIVERED_DIRECT';p.form.elements.wellness.value='NORMAL';p.form.fire('submit');await flush();
 p.timers.at(-1)();await flush();
 const sent=p.calls.filter(c=>c.action==='ops.record');assert.equal(sent.length,1);
 assert.deepEqual(sent[0],{action:'ops.record',token:'t',assignment_id:'D-1',request_id:'0f8fad5b-d9cb-469f-a165-70867728950e',result:'DELIVERED_DIRECT',wellness:'NORMAL'});
 assert.equal(p.ids.sendBar.hidden,true);
});

test('V3.6 연결이 끊겨 못 보낸 기록은 들고 있다가 같은 요청번호로 다시 보낸다',async()=>{
 let n=0;const p=page(async()=>{n++;if(n===1)throw Object.assign(new TypeError('Failed to fetch'),{name:'TypeError'});return ok();});await loginAndOpen(p);
 p.form.fire('submit');await flush();p.timers.at(-1)();await flush();
 assert.equal(p.ids.sendBar.hidden,false);assert.equal(p.ids.sendBar.dataset.kind,'wait');assert.match(p.ids.sendBar.text,/보내지 못한 기록 1건/);
 assert.equal(p.ids.doneText.textContent,'기록 1 / 2가정','the next house can go on');
 assert.match(p.ids.nextCard.text,/합성2/);assert.match(p.ids.stops.text+p.ids.nextCard.text,/합성2/);
 const retry=find(p.ids.sendBar,n=>n.tagName==='button'&&n.textContent==='다시 보내기');assert.ok(retry);retry.fire('click');await flush();
 const sent=p.calls.filter(c=>c.action==='ops.record');assert.equal(sent.length,2);assert.equal(sent[0].request_id,sent[1].request_id,'same request id so the server keeps one');
 assert.equal(p.ids.sendBar.hidden,true);
});

test('V3.6 서버가 거절한 기록은 다시 보내지 않고 되돌린다',async()=>{
 const p=page(async()=>({json:async()=>({ok:false,error:'INVALID_REQUEST'})}));await loginAndOpen(p);
 p.form.fire('submit');await flush();p.timers.at(-1)();await flush();
 assert.equal(p.ids.sendBar.hidden,true);assert.equal(p.ids.doneText.textContent,'기록 0 / 2가정');
 assert.match(p.ids.status.textContent,/1번 만나서 전달 기록이 저장되지 않았어요/);
});

test('V3.6 화면 요소와 규칙: 띠, 큰 글씨 버튼, 저장소를 쓰지 않음',()=>{
 const html=fs.readFileSync('index.html','utf8'),css=fs.readFileSync('v36.css','utf8'),ops=fs.readFileSync('ops.js','utf8');
 assert.match(html,/<div id="sendBar" class="ops-send" role="status" aria-live="polite" hidden><\/div>/);
 assert.match(html,/id="textSize"[^>]*aria-label="글씨 크기: 보통/);
 assert.match(html,/5초 동안은 아래 띠에서 되돌릴 수 있어요/);assert.ok(!html.includes('기록은 연결된 뒤에만 저장돼요'));
 assert.match(css,/html\[data-text=l\] main\{zoom:1\.15\}/);assert.match(css,/html\[data-text=xl\] main\{zoom:1\.3\}/);
 assert.match(css,/prefers-reduced-motion:no-preference/);
 assert.ok(!/localStorage|sessionStorage|indexedDB/.test(ops),'unsent records stay in memory only');
 assert.match(ops,/addEventListener\('beforeunload'/);assert.match(ops,/addEventListener\('online',[^]*?flushOutbox\(\)/);
});
