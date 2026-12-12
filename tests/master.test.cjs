const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const load=()=>{const c=vm.createContext({window:{}});vm.runInContext(fs.readFileSync('master.js','utf8'),c);return c.window.MasterView;};
const data={master:true,team:'배달 마스터',teams:[{id:'TEAM-01',team:'A팀',kind:'',count:2},{id:'TEAM-06',team:'직원 배달 A',kind:'직원',count:0}],rows:[{team:'A팀',sequence:2,name:'합성2',address:'주소2',detail:'',phone:'',area:'세교1동',receipt:'배달',assignment:'확정',quantity:3},{team:'A팀',sequence:1,name:'합성1',address:'주소1',detail:'',phone:'010',area:'세교2동',receipt:'확인 필요',assignment:'미확정',quantity:null}]};
test('master summary counts teams, areas and checks without names',()=>{const s=load().summarize(data);
 assert.deepEqual(JSON.parse(JSON.stringify(s.totals)),{teams:2,households:2,visits:0,confirmed:1,pending:1,quantity:3,noQuantity:1,areas:2});
 assert.deepEqual(JSON.parse(JSON.stringify(s.teams.map(t=>[t.team,t.count]))),[['A팀',2],['직원 배달 A',0]]);assert.deepEqual([...s.teams[0].rows.map(r=>r.sequence)],[1,2]);
 assert.deepEqual([...s.areaNames],['세교1동','세교2동']);
 const alerts=s.alerts.map(a=>a.text).join('|');assert.match(alerts,/직원 배달 A: 배정된 가정이 없습니다/);assert.match(alerts,/A팀: 미확정 배정 1건/);assert.ok(!alerts.includes('합성'));});
test('master view uses textContent only and is loaded before ops.js',()=>{const src=fs.readFileSync('master.js','utf8');assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML|eval\(/.test(src));const html=fs.readFileSync('index.html','utf8');assert.ok(html.indexOf('master.js')>0&&html.indexOf('master.js')<html.indexOf('ops.js'));assert.match(html,/id="masterView"/);assert.match(html,/href="app\.css/);assert.ok(fs.readFileSync('app.css','utf8').includes('/* master.css */'));});
test('master view renders KPIs, tree, tables and keeps names out until a group is opened',()=>{
 class N{constructor(t){this.tagName=t;this.children=[];this.textContent='';this.dataset={};this.attrs={};this.listeners={};this.className='';}append(...k){for(const x of k)this.children.push(typeof x==='string'?Object.assign(new N('#text'),{textContent:x}):x);}replaceChildren(...k){this.children=[];this.append(...k);}setAttribute(k,v){this.attrs[k]=v;}addEventListener(e,f){(this.listeners[e]=this.listeners[e]||[]).push(f);}scrollIntoView(){}get text(){return this.textContent+this.children.map(c=>c.text).join(' ');}}
 const doc={createElement:t=>new N(t)};const c=vm.createContext({window:{},document:doc,Option:function(t,v){const n=new N('option');n.textContent=t;n.value=v;return n;}});vm.runInContext(fs.readFileSync('master.js','utf8'),c);
 const root=new N('div');c.window.MasterView.render(root,data);const all=root.text;
 for(const w of ['배달팀','배달현황 구조도','팀별 현황','행정동별 분포','점검 알림','상세 명단','2가정 · 기록','직원 배달 A','세교1동 1'])assert.ok(all.includes(w),w);
 assert.ok(!all.includes('합성1'),'names hidden until opened');
 const find=(n,f)=>f(n)?n:n.children.map(k=>find(k,f)).find(Boolean);const team=find(root,n=>n.tagName==='button'&&n.dataset.team==='A팀');team.listeners.click[0]();assert.ok(root.text.includes('1번')&&root.text.includes('합성1'));
});
test('V1.7 master keeps 내방 apart, counts only recordable rows as left, and flags anytime opening',()=>{
 const d={master:true,mode:'OPERATION',service:{enabled:true,open:true,anytime:true},teams:[{id:'TEAM-01',team:'A팀',kind:'배달'},{id:'TEAM-90',team:'내방',kind:''}],rows:[
  {team:'A팀',sequence:1,area:'세교1동',receipt:'배달',assignment:'확정',quantity:2,status:'DELIVERED_DIRECT',wellness:'NORMAL',phone:'1'},
  {team:'A팀',sequence:2,area:'세교1동',receipt:'배달',assignment:'확정',quantity:2,status:'ABSENT',wellness:'URGENT',phone:'1'},
  {team:'A팀',sequence:3,area:'세교1동',receipt:'배달',assignment:'확정',quantity:2,status:'PENDING',phone:'1'},
  {team:'A팀',sequence:4,area:'세교1동',receipt:'배달',assignment:'미확정',quantity:2,status:'PENDING',phone:'1'},
  {team:'내방',sequence:1,area:'세교2동',receipt:'내방',assignment:'확정',quantity:1,status:'PENDING',phone:'1'}]};
 const s=load().summarize(d);
 assert.equal(s.totals.teams,1);assert.equal(s.totals.households,4);assert.equal(s.totals.visits,1);
 assert.equal(s.today.done,2);assert.equal(s.today.delivered,1);assert.equal(s.today.other,1);assert.equal(s.today.left,2,'미확정 is not left');assert.equal(s.today.pending,1);assert.equal(s.today.rate,50);assert.equal(s.today.deliveredQty,2);
 const txt=s.alerts.map(a=>a.text);assert.ok(!txt.some(t=>t.startsWith('내방: 수령 방식')),'내방 receipt is expected');assert.equal(s.alerts[0].level,'urgent');assert.ok(txt.some(t=>t.includes('시간 제한 없이')));
});
