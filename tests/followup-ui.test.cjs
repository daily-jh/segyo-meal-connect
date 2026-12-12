// V2.7 후속 조치 판(마스터 화면): 합성 데이터만 사용.
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
class N{constructor(t){this.tagName=t;this.children=[];this.textContent='';this.dataset={};this.attrs={};this.listeners={};this.className='';this.value='';}append(...k){for(const x of k)this.children.push(typeof x==='string'?Object.assign(new N('#text'),{textContent:x}):x);}replaceChildren(...k){this.children=[];this.append(...k);}setAttribute(k,v){this.attrs[k]=v;}addEventListener(e,f){(this.listeners[e]=this.listeners[e]||[]).push(f);}scrollIntoView(){}get text(){return this.textContent+this.children.map(c=>c.text).join(' ');}}
const load=()=>{const c=vm.createContext({window:{},document:{createElement:t=>new N(t)},Option:function(t,v){const n=new N('option');n.textContent=t;n.value=v;return n;}});vm.runInContext(fs.readFileSync('master.js','utf8'),c);return c.window.MasterView;};
const find=(n,f)=>f(n)?n:n.children.map(k=>find(k,f)).find(Boolean);
const all=(n,f,out=[])=>{if(f(n))out.push(n);n.children.forEach(k=>all(k,f,out));return out;};
const data=(followups)=>({master:true,mode:'OPERATION',service:{enabled:true,open:true},teams:[{id:'TEAM-01',team:'A팀'}],rows:[{team:'A팀',sequence:1,name:'합성1',area:'세교1동',receipt:'배달',assignment:'확정',quantity:1,status:'PENDING',phone:'1'}],followups});
const items=[
 {id:'a',date:'2026-12-14',team:'A팀',teamId:'TEAM-01',name:'합성긴급',phone:'010-0000-0000',result:'DELIVERED_DIRECT',wellness:'URGENT',urgent:true,status:'미처리',note:''},
 {id:'b',date:'2026-12-14',team:'A팀',teamId:'TEAM-01',name:'합성부재',phone:'',result:'ABSENT',wellness:'UNCHECKED',urgent:false,status:'확인 중',note:'다음 배달 때 재방문'},
 {id:'c',date:'2026-12-14',team:'A팀',teamId:'TEAM-01',name:'합성완료',phone:'',result:'REFUSED',wellness:'UNCHECKED',urgent:false,status:'처리 완료',note:'통화함'}];

test('V2.7 후속 조치 판은 미처리 수와 긴급 수를 보이고, 목록 보기 전에는 이름을 그리지 않는다',()=>{
 const root=new N('div');load().render(root,data({open:2,items}),{onFollowup(){}});
 const box=find(root,n=>/m-follow-box/.test(n.className));assert.ok(box);assert.equal(box.dataset.state,'urgent');
 assert.ok(box.text.includes('후속 조치 2건'));assert.ok(box.text.includes('긴급 1건'));
 assert.ok(!root.text.includes('합성긴급'),'이름은 목록 보기 전에는 없다');
 const t=find(box,n=>n.tagName==='button'&&/m-follow-toggle/.test(n.className));t.listeners.click[0]();
 assert.ok(box.text.includes('합성긴급')&&box.text.includes('010-0000-0000'));assert.ok(box.text.includes('처리 상태: 확인 중 · 다음 배달 때 재방문'));
 assert.equal(all(box,n=>/m-follow\b/.test(n.className)&&n.tagName==='article').length,3);
 t.listeners.click[0]();assert.ok(!box.text.includes('합성긴급'),'목록 닫기');
});
test('V2.7 확인 중·처리 완료 버튼은 메모와 함께 onFollowup을 부르고, 바뀐 것이 없으면 꺼져 있다',()=>{
 const calls=[];const root=new N('div');load().render(root,data({open:2,items}),{onFollowup:(...a)=>calls.push(a)});
 const box=find(root,n=>/m-follow-box/.test(n.className));find(box,n=>/m-follow-toggle/.test(n.className)).listeners.click[0]();
 const cards=all(box,n=>n.tagName==='article');
 const btn=(card,st)=>find(card,n=>n.tagName==='button'&&n.dataset.status===st);
 assert.equal(btn(cards[0],'확인 중').disabled,false);
 assert.equal(btn(cards[1],'확인 중').disabled,true,'같은 상태·같은 메모는 다시 저장하지 않는다');
 const note=find(cards[1],n=>n.tagName==='input');note.value='  보호자와 통화함 ';note.listeners.input[0]();assert.equal(btn(cards[1],'확인 중').disabled,false);
 btn(cards[1],'처리 완료').listeners.click[0]();
 assert.deepEqual(calls,[['b','처리 완료','보호자와 통화함']]);
 assert.equal(note.maxLength,200);
});
test('V2.7 후속 조치가 없거나 읽지 못하면 안내만 보이고, 봉사팀 명단에는 판이 없다',()=>{
 let root=new N('div');load().render(root,data({open:0,items:[]}),{});
 let box=find(root,n=>/m-follow-box/.test(n.className));assert.equal(box.dataset.state,'clear');assert.ok(box.text.includes('남은 후속 조치가 없어요'));
 root=new N('div');load().render(root,data({error:true,open:0,items:[]}),{});box=find(root,n=>/m-follow-box/.test(n.className));assert.ok(box.text.includes('읽지 못했어요'));
 root=new N('div');load().render(root,data(undefined),{});assert.equal(find(root,n=>/m-follow-box/.test(n.className)),undefined);
});
test('V2.7 ops.js는 마스터 화면에 후속 조치 저장을 연결하고 ops.followup으로 보낸다',()=>{
 const src=fs.readFileSync('ops.js','utf8');
 assert.match(src,/onFollowup:saveFollowup/);assert.match(src,/api\('ops\.followup',\{report_id,status,note:/);
 assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(fs.readFileSync('master.js','utf8')));
 assert.match(fs.readFileSync('index.html','utf8'),/master\.js\?v=2\.7\.0/);
});
