// V3.2 관리자 화면: 배달 날 순서, 팀 색, 다시 그려도 보던 자리 유지. 합성 데이터만 사용.
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
class N{constructor(t){this.tagName=t;this.children=[];this.textContent='';this.dataset={};this.attrs={};this.listeners={};this.className='';this.value='';}append(...k){for(const x of k)this.children.push(typeof x==='string'?Object.assign(new N('#text'),{textContent:x}):x);}replaceChildren(...k){this.children=[];this.append(...k);}setAttribute(k,v){this.attrs[k]=v;}addEventListener(e,f){(this.listeners[e]=this.listeners[e]||[]).push(f);}scrollIntoView(){}get text(){return this.textContent+this.children.map(c=>c.text).join(' ');}}
const load=()=>{const c=vm.createContext({window:{},document:{createElement:t=>new N(t)},Option:function(t,v){const n=new N('option');n.textContent=t;n.value=v;return n;}});vm.runInContext(fs.readFileSync('master.js','utf8'),c);return c.window.MasterView;};
const find=(n,f)=>f(n)?n:n.children.map(k=>find(k,f)).find(Boolean);
const all=(n,f,out=[])=>{if(f(n))out.push(n);n.children.forEach(k=>all(k,f,out));return out;};
const row=(team,i,status,wellness,at)=>({team,sequence:i,name:'합성'+team+i,address:'합성로',area:'세교1동',receipt:team==='합성 내방'?'내방':'배달',assignment:'확정',quantity:1,status,wellness:wellness||'',recordedAt:at||'',phone:'1'});
const data=(mode='OPERATION',open=true)=>({master:true,mode,service:{enabled:true,open},teams:[{id:'TEAM-01',team:'합성1팀'},{id:'TEAM-02',team:'합성2팀'},{id:'TEAM-90',team:'합성 내방',kind:'내방'}],
 rows:[row('합성1팀',1,'DELIVERED_DIRECT','URGENT','12:20'),row('합성1팀',2,'PENDING'),row('합성2팀',1,'PENDING'),row('합성2팀',2,'PENDING'),row('합성 내방',1,'VISITED','NORMAL','12:05')],followups:{open:0,items:[]}});
const cls=re=>n=>re.test(n.className||'');
// V3.8.3: 마스터 화면은 아래 탭 페이지(홈·확인할 일·명단·월간·배정)로 나뉜다. 페이지 순서대로 펼쳐 보면 예전 순서와 같다.
const flat=root=>root.children.filter(n=>/m-page/.test(n.className||'')).flatMap(p=>p.children);

test('V3.2 배달 중에는 긴급 띠가 맨 위에 오고, 팀별 진행판이 팀마다 상태·마지막 기록·색을 보인다',()=>{
 const root=new N('div');load().render(root,data(),{loadedAt:'13:40'});
 assert.match(flat(root)[0].className,/m-urgent-band/);assert.ok(flat(root)[0].text.includes('긴급상황 1건'));
 assert.equal(all(root,cls(/m-urgent\b/)).filter(n=>/m-alert/.test(n.className)).length,1,'점검 알림의 긴급 줄은 하나 그대로');
 const tb=all(root,cls(/^m-tb$/));assert.deepEqual(tb.map(b=>[b.dataset.team,b.dataset.state,b.dataset.tone]),[['합성1팀','run','1'],['합성2팀','wait','2'],['합성 내방','done','visit']]);
 assert.ok(tb[0].text.includes('마지막 기록 12:20')&&tb[0].text.includes('긴급 1'));assert.ok(tb[1].text.includes('아직 기록 없음'));
 assert.ok(root.text.includes('13:40 기준'));
 const order=flat(root).map(n=>n.className);
 assert.ok(order.findIndex(c=>/m-teamboard/.test(c))<order.findIndex(c=>/m-follow-box/.test(c)));
 assert.match(order.at(-1),/m-setup/,'배정·구조는 맨 아래에 접어 둔다');
 const setup=flat(root).at(-1);for(const t of ['배정 현황','배달현황 구조도','팀별 현황','행정동별 분포'])assert.ok(setup.text.includes(t),t);
 assert.equal(find(setup,n=>n.tagName==='button'&&n.dataset.team==='합성1팀').dataset.tone,'1','구조도도 같은 팀 색');
});
test('V3.2 팀별 진행판이나 긴급 띠를 누르면 상세 명단이 그 팀으로 바뀌고, 다시 그려도 필터가 남는다',()=>{
 const M=load();let root=new N('div');M.render(root,data(),{});
 find(root,n=>/m-urgent-go/.test(n.className)).listeners.click[0]();
 const sel=id=>find(root,n=>n.id===id);assert.equal(sel('masterTeam').value,'합성1팀');assert.equal(sel('masterShow').value,'flag');
 root=new N('div');M.render(root,data(),{});assert.equal(sel('masterTeam').value,'합성1팀','새로고침 뒤에도 보던 팀');assert.equal(sel('masterShow').value,'flag');
 const g=all(root,cls(/m-group/));assert.equal(g.length,1);assert.equal(g[0].dataset.tone,'1');
});
test('V3.2 봉사팀 화면이 닫혀 있으면 운영 버튼이 위로, 배달 전에는 원래 순서 그대로',()=>{
 let root=new N('div');load().render(root,data('OPERATION',false),{});
 assert.ok(flat(root).findIndex(cls(/m-ops/))<flat(root).findIndex(cls(/m-board/)));
 root=new N('div');load().render(root,data('PILOT'),{});
 assert.equal(all(root,cls(/m-setup|m-teamboard|m-urgent-band/)).length,0);assert.ok(root.text.includes('배달현황 구조도'));
});
test('V3.2 1분 자동 새로고침은 쓰는 중이거나 창이 열려 있으면 건너뛰고, 팀 색과 도장 글자는 CSS에 있다',()=>{
 const ops=fs.readFileSync('ops.js','utf8'),css=fs.readFileSync('v32.css','utf8');
 assert.match(ops,/setInterval\([^]*?INPUT\|SELECT\|TEXTAREA[^]*?dialog\[open\][^]*?quietRefresh\(\);\},60000\)/);
 assert.match(ops,/loadedAt:clock\(\)/);
 for(let i=1;i<=6;i++)assert.match(css,new RegExp('\\[data-tone="'+i+'"\\]\\{--tone:var\\(--t'+i+'\\)\\}'));
 assert.match(css,/::after\{content:none\}/);assert.match(css,/\.ops-chip\{\n background:none;color:var\(--seal\)/);
 assert.match(css,/\.ops-tabs button\{white-space:nowrap/);
 assert.match(fs.readFileSync('v31.css','utf8'),/html,body\{overflow-x:clip\}/);
});
