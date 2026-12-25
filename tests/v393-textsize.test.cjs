// V3.9.3 글씨 크기만 이 휴대폰에 기억(지훈 팀장 허용). 그 밖의 저장은 계속 금지.
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const src=fs.readFileSync(__dirname+'/../textsize.js','utf8'),html=fs.readFileSync(__dirname+'/../index.html','utf8'),ops=fs.readFileSync(__dirname+'/../ops.js','utf8');
function run(stored,throws){const store=new Map(stored?[['meal-text-size',stored]]:[]);const ls={getItem:k=>{if(throws)throw Error('blocked');return store.has(k)?store.get(k):null;},setItem:(k,v)=>{if(throws)throw Error('blocked');store.set(k,v);},removeItem:k=>store.delete(k)};const root={dataset:{}};const window={localStorage:ls};vm.runInNewContext(src,{window,document:{documentElement:root}});return {root,store,api:window.MealTextSize};}
test('V3.9.3 저장된 크기를 첫 화면 전에 적용하고, 이상한 값은 무시한다',()=>{
 assert.equal(run('xl').root.dataset.text,'xl');assert.equal(run('l').root.dataset.text,'l');
 assert.equal(run('<script>').root.dataset.text,undefined);assert.equal(run(null).root.dataset.text,undefined);
 assert.ok(html.indexOf('<script src="textsize.js"></script>')<html.indexOf('rel="stylesheet"'));
});
test('V3.9.3 크기 저장·보통으로 돌리면 지움, 막힌 브라우저는 조용히 넘김',()=>{
 const a=run(null);a.api.save('l');assert.equal(a.store.get('meal-text-size'),'l');a.api.save('');assert.equal(a.store.has('meal-text-size'),false);a.api.save('evil');assert.equal(a.store.size,0);
 const b=run(null,true);assert.doesNotThrow(()=>b.api.save('xl'));assert.equal(b.root.dataset.text,undefined);
});
test('V3.9.3 저장 키는 글씨 크기 하나뿐이고 ops.js는 여전히 저장소를 쓰지 않는다',()=>{
 assert.deepEqual([...new Set(src.match(/'meal-[a-z-]+'/g))],["'meal-text-size'"]);
 assert.ok(!/sessionStorage|indexedDB|cookie/.test(src));
 assert.ok(!/localStorage|sessionStorage|indexedDB/.test(ops));
 assert.match(ops,/MealTextSize\.save\(next\)/);
});
