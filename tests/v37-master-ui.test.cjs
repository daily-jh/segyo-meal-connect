// V3.7 마스터 도구 화면: 기록 고치기·다른 팀으로·미리 보기·연속 부재·월별 실적. 합성 데이터만 사용.
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
class N{constructor(t){this.tagName=t;this.children=[];this.textContent='';this.dataset={};this.attrs={};this.listeners={};this.className='';this.value='';this.hidden=false;this.disabled=false;}append(...k){for(const x of k){const n=typeof x==='string'?Object.assign(new N('#text'),{textContent:x}):x;n.parent=this;this.children.push(n);}}replaceChildren(...k){this.children=[];this.append(...k);}remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);}setAttribute(k,v){this.attrs[k]=v;}getAttribute(k){return this.attrs[k];}addEventListener(e,f){(this.listeners[e]=this.listeners[e]||[]).push(f);}scrollIntoView(){}fire(e,ev){for(const f of this.listeners[e]||[])f(ev||{preventDefault(){}});}get text(){return this.textContent+this.children.map(c=>c.text).join(' ');}}
const body=new N('body');
const load=(extra={})=>{const win={addEventListener(){},removeEventListener(){},print(){win.printed=(win.printed||0)+1;},...extra};const c=vm.createContext({window:win,document:{createElement:t=>new N(t),body,documentElement:{classList:{add(){},remove(){}}},querySelector:()=>null},Option:function(t,v){const n=new N('option');n.textContent=t;n.value=v;return n;},Date});vm.runInContext(fs.readFileSync('master.js','utf8'),c);return {M:c.window.MasterView,win};};
const find=(n,f)=>f(n)?n:n.children.map(k=>find(k,f)).find(Boolean);
const all=(n,f,out=[])=>{if(f(n))out.push(n);n.children.forEach(k=>all(k,f,out));return out;};
const cls=re=>n=>re.test(n.className||'');
const btn=(n,t)=>find(n,x=>x.tagName==='button'&&x.textContent===t);
const rid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const row=(team,i,status,wellness,o={})=>({id:'D-'+team+i,team,sequence:i,name:'합성'+team+i,address:'합성로',area:'세교1동',receipt:team==='합성 내방'?'내방':'배달',assignment:'확정',quantity:1,status,wellness:wellness||'',recordedAt:status==='PENDING'?'':'12:00',phone:'1',...o});
const data=()=>({master:true,mode:'OPERATION',service:{enabled:true,open:true},teams:[{id:'TEAM-01',team:'합성1팀'},{id:'TEAM-02',team:'합성2팀'},{id:'TEAM-90',team:'합성 내방',kind:'내방'}],
 rows:[row('합성1팀',1,'ABSENT','UNCHECKED',{reportId:rid}),row('합성1팀',2,'PENDING'),row('합성2팀',1,'DELIVERED_DIRECT','NORMAL',{reportId:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',corrected:true}),row('합성 내방',1,'PENDING')],
 followups:{open:1,items:[{id:rid,date:'2026-12-14',teamId:'TEAM-01',team:'합성1팀',name:'합성1',result:'ABSENT',wellness:'UNCHECKED',status:'미처리',note:''}]},
 streaks:[{name:'합성A',team:'합성1팀',count:3,absent:2,lastDate:'2026-12-14'},{name:'합성B',team:'합성2팀',count:2,absent:0,lastDate:'2026-12-14'}]});
const open=(root,team)=>{const g=all(root,cls(/^m-group$/)).find(d=>d.text.includes(team));g.open=true;g.fire('toggle');return g;};

test('V3.7 기록 고치기: 기록이 있는 카드에만, 같은 내용·사유 없음·만나지 못했는데 특이사항 없음이면 저장이 꺼진다',async()=>{
 const {M}=load();const root=new N('div');const sent=[];
 M.render(root,data(),{onCorrect:async q=>{sent.push(q);return true;},onReassign:async()=>true});
 const g=open(root,'합성1팀');const cards=all(g,cls(/m-card/)).filter(n=>n.tagName==='article');
 assert.ok(btn(cards[0],'기록 고치기'),'기록 있는 카드');assert.ok(!btn(cards[1],'기록 고치기'),'기록 전 카드에는 없다');
 btn(cards[0],'기록 고치기').fire('click');assert.equal(cards[0].dataset.editing,'1');
 const form=find(cards[0],cls(/^m-fix$/)),sels=all(form,n=>n.tagName==='select'),why=find(form,n=>n.tagName==='input'),save=btn(form,'저장');
 assert.equal(sels[0].value,'ABSENT');assert.ok(save.disabled,'처음엔 같은 내용');
 sels[0].value='DELIVERED_DIRECT';sels[0].fire('change');assert.ok(save.disabled,'사유 없음');
 why.value='전화로 다시 확인';why.fire('input');assert.ok(!save.disabled);
 sels[0].value='REFUSED';sels[1].value='NORMAL';sels[0].fire('change');assert.ok(save.disabled);assert.ok(form.text.includes('특이사항 없음은 고를 수 없어요'));
 sels[0].value='DELIVERED_DIRECT';sels[0].fire('change');
 await form.listeners.submit[0]({preventDefault(){}});
 assert.deepEqual(JSON.parse(JSON.stringify(sent)),[{report_id:rid,result:'DELIVERED_DIRECT',wellness:'NORMAL',reason:'전화로 다시 확인'}]);
 assert.equal(cards[0].dataset.editing,undefined,'저장하면 접힌다');
 const g2=open(root,'합성2팀');assert.ok(g2.text.includes('정정됨'));
});
test('V3.7 다른 팀으로: 기록 전 카드에만, 내방 팀과 지금 팀은 목록에 없다',async()=>{
 const {M}=load();const root=new N('div');const sent=[];
 M.render(root,data(),{onCorrect:async()=>true,onReassign:async q=>{sent.push(q);return true;}});
 const g=open(root,'합성1팀');const cards=all(g,n=>n.tagName==='article');
 assert.ok(!btn(cards[0],'다른 팀으로'));btn(cards[1],'다른 팀으로').fire('click');
 const sel=find(cards[1],n=>n.tagName==='select');assert.deepEqual(sel.children.map(o=>o.value),['','TEAM-02']);
 sel.value='TEAM-02';sel.fire('change');await find(cards[1],cls(/m-move/)).listeners.submit[0]({preventDefault(){}});
 assert.deepEqual(JSON.parse(JSON.stringify(sent)),[{assignment_id:'D-합성1팀2',team:'TEAM-02',toName:'합성2팀',who:'합성합성1팀2'}]);
 const v=open(root,'합성 내방');assert.ok(!btn(v,'다른 팀으로'),'내방 수령은 옮기지 않는다');
 const plain=new N('div');load().M.render(plain,data(),{});const p=open(plain,'합성1팀');assert.ok(!btn(p,'기록 고치기')&&!btn(p,'다른 팀으로'),'처리 함수가 없으면 버튼도 없다');
});
test('V3.7 후속 조치 카드에서도 기록을 고칠 수 있다',()=>{
 const {M}=load();const root=new N('div');M.render(root,data(),{onFollowup(){},onCorrect:async()=>true});
 const box=find(root,cls(/m-follow-box/));btn(box,'목록 보기 (1건)').fire('click');const card=find(box,cls(/m-follow\b/));
 btn(card,'기록 고치기').fire('click');assert.ok(find(card,cls(/^m-fix$/)));
});
test('V3.7 봉사자 화면 미리 보기: 확정 배정만 순서대로, 다음 배달지를 표시하고 닫으면 사라진다',()=>{
 const {M}=load();const root=new N('div');M.render(root,data(),{});body.replaceChildren();
 const g=open(root,'합성1팀');btn(g,'봉사자 화면 미리 보기').fire('click');
 const dlg=body.children[0];assert.equal(dlg.tagName,'dialog');assert.equal(dlg.attrs.open,'');
 const stops=all(dlg,cls(/m-pv-stop/));assert.deepEqual(stops.map(s=>s.dataset.next||''),['','1']);assert.ok(dlg.text.includes('1 / 2가정 기록'));
 btn(dlg,'미리 보기 닫기').fire('click');assert.equal(body.children.length,0);
});
test('V3.7 연속 부재 판과 월별 실적: 이름 없는 숫자 보고서, 결재란 없이 세로 인쇄',async()=>{
 const {M,win}=load();const root=new N('div');const asked=[];
 const m={month:'2026-12',total:{records:3,delivered:2,quantity:5,absent:1,people:2,followUp:0,urgent:0,corrected:1},teams:[{id:'TEAM-01',team:'합성1팀',records:2,delivered:1}],dates:[{date:'2026-12-14',records:3,delivered:2}]};
 M.render(root,data(),{onMonthly:async x=>{asked.push(x);return m;}});
 const st=find(root,cls(/m-streak\b/));assert.ok(st.text.includes('연속 부재 2명'));assert.deepEqual(all(st,cls(/m-streak-item/)).map(x=>x.dataset.level),['hot','warm']);
 const mp=find(root,cls(/m-month\b/));const inp=find(mp,n=>n.tagName==='input');inp.value='2026-12';
 await btn(mp,'불러오기').listeners.click[0]();assert.deepEqual(asked,['2026-12']);assert.ok(mp.text.includes('2026년 12월 실적'));
 const pr=btn(mp,'인쇄하기');assert.equal(pr.hidden,false);body.replaceChildren();pr.fire('click');
 assert.equal(win.printed,1);const sheet=find(body,cls(/m-print-sheet/));assert.ok(sheet.text.includes('2026년 12월'));assert.ok(!sheet.text.includes('관장')&&!sheet.text.includes('결재'),'결재란이 없다');assert.equal(find(sheet,cls(/m-sign/)),undefined);
 assert.ok(!sheet.text.includes('합성A'),'보고서에 이름이 없다');
 const r2=new N('div');M.render(r2,data(),{onMonthly:async()=>m});assert.ok(find(r2,cls(/m-month\b/)).text.includes('2026년 12월 실적'),'다시 그려도 불러온 실적이 남는다');
});
test('V3.7 화면 코드는 HTML 문자열을 쓰지 않고 저장소를 쓰지 않으며, 인쇄 CSS는 보고서만 남긴다',()=>{
 for(const f of ['master.js','ops.js']){const s=fs.readFileSync(f,'utf8');for(const bad of ['innerHTML','insertAdjacentHTML','outerHTML','eval(','localStorage','sessionStorage','indexedDB'])assert.ok(!s.includes(bad),f+' '+bad);}
 const css=fs.readFileSync('v37.css','utf8');assert.match(css,/html\.m-printing body>\*:not\(\.m-print-sheet\)\{display:none!important\}/);
 const ops=fs.readFileSync('ops.js','utf8');assert.match(ops,/onCorrect:saveCorrect,onReassign:moveAssignment,onReorder:masterReorder,onMonthly:loadMonthly/);
 assert.match(ops,/api\('ops\.correct',\{report_id:q\.report_id,request_id:fixPending\.id/);
});
test('V3.7.1 월별 실적 인쇄는 세로 A4, 결재란 없음',()=>{
 const css=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','v37.css'),'utf8');
 assert.match(css,/@page\{size:A4 portrait;margin:14mm\}/);assert.doesNotMatch(css,/m-sign/);
 assert.doesNotMatch(require('node:fs').readFileSync(require('node:path').join(__dirname,'..','master.js'),'utf8'),/결재란이 붙/);
});

test('V3.8.6 마스터 미리 보기에서 방문 순서 바꾸기: ▲▼로 옮기고 저장하면 팀번호와 새 순서를 한 번 보낸다',async()=>{
 const {M}=load();const root=new N('div');const sent=[];body.children=[];
 const d=data();d.rows.push(row('합성1팀',3,'PENDING',null,{assignment:'미확정'}));
 M.render(root,d,{onReassign:async()=>true,onReorder:async q=>{sent.push(q);return true;}});
 const g=open(root,'합성1팀');btn(g,'봉사자 화면 미리 보기').fire('click');
 const dlg=body.children[body.children.length-1];const edit=btn(dlg,'방문 순서 바꾸기');assert.ok(edit&&!edit.hidden);
 edit.fire('click');assert.equal(dlg.dataset.mode,'edit');
 const stops=()=>all(dlg,cls(/m-pv-ord/));assert.equal(stops().length,3,'미확정 배정도 순서에 들어간다');assert.match(stops()[2].text,/미확정/);
 const save=btn(dlg,'바뀐 순서가 없어요');assert.ok(save.disabled,'처음엔 저장 꺼짐');
 const ups=()=>all(dlg,n=>n.tagName==='button'&&n.textContent==='▲');assert.ok(ups()[0].disabled,'맨 위는 위로 못 간다');
 ups()[2].fire('click');assert.match(stops()[1].text,/합성합성1팀3/);
 const go=btn(dlg,'이 순서로 저장');assert.ok(go&&!go.disabled);go.fire('click');await new Promise(r=>setImmediate(r));
 assert.equal(sent.length,1);assert.deepEqual(JSON.parse(JSON.stringify(sent[0])),{team:'TEAM-01',teamName:'합성1팀',order:['D-합성1팀1','D-합성1팀3','D-합성1팀2']});
 assert.ok(!body.children.includes(dlg),'저장되면 창이 닫힌다');
});
test('V3.8.6 순서 바꾸기는 내방 팀·onReorder 없음에는 보이지 않고, 취소하면 원래 순서로 돌아간다',()=>{
 const {M}=load();const root=new N('div');body.children=[];
 M.render(root,data(),{onReassign:async()=>true});
 btn(open(root,'합성1팀'),'봉사자 화면 미리 보기').fire('click');let dlg=body.children[0];assert.ok(btn(dlg,'방문 순서 바꾸기').hidden,'onReorder가 없으면 숨김');
 body.children=[];const r2=new N('div');M.render(r2,data(),{onReorder:async()=>true});
 btn(open(r2,'합성 내방'),'봉사자 화면 미리 보기').fire('click');dlg=body.children[0];assert.ok(btn(dlg,'방문 순서 바꾸기').hidden,'내방 팀은 숨김');
 body.children=[];const r3=new N('div');M.render(r3,data(),{onReorder:async()=>true});
 btn(open(r3,'합성1팀'),'봉사자 화면 미리 보기').fire('click');dlg=body.children[0];btn(dlg,'방문 순서 바꾸기').fire('click');
 all(dlg,n=>n.tagName==='button'&&n.textContent==='▼')[0].fire('click');btn(dlg,'취소').fire('click');assert.equal(dlg.dataset.mode,'view');
 btn(dlg,'방문 순서 바꾸기').fire('click');assert.match(all(dlg,cls(/m-pv-ord/))[0].text,/합성합성1팀1/,'취소 뒤 다시 열면 원래 순서');
});
test('V3.8.6 ops.js는 마스터 순서 저장을 ops.reorder에 팀번호와 함께 보내고, 옛 서버면 새 버전 안내를 띄운다',()=>{
 const s=fs.readFileSync('ops.js','utf8');
 assert.match(s,/api\('ops\.reorder',\{team:q\.team,order:q\.order\}\)/);
 assert.match(s,/V3\.8\.6 새 버전으로 올린 뒤에/);
});
