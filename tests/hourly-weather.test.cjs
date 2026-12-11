const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../weather.js'),'utf8');
function makeForecast(date,hour=13){
 return {current:{time:date+'T'+String(hour).padStart(2,'0')+':15',temperature_2m:9,apparent_temperature:7,weather_code:2,wind_speed_10m:6,is_day:1},hourly:{
 time:Array.from({length:24},(_,i)=>date+'T'+String(i).padStart(2,'0')+':00'),temperature_2m:Array(24).fill(8),weather_code:Array(24).fill(2),precipitation_probability:Array(24).fill(20),wind_speed_10m:Array(24).fill(5),is_day:Array.from({length:24},(_,i)=>i>=7&&i<=17?1:0)}};
}
function node(){return {children:[],dataset:{},attrs:{},scrollLeft:0,offsetLeft:0,append(...xs){for(const x of xs){x.offsetLeft=this.children.length*106;this.children.push(x);}},replaceChildren(...xs){this.children=[];this.append(...xs)},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){this[k]=fn}}}
function run(initial){
 const nodes=Object.fromEntries(['status','current','days','refresh'].map(k=>[k,node()]));
 const root={querySelector(s){return nodes[s.slice(14,-1)]}};
 let payload=initial,url;
 const doc={readyState:'complete',getElementById(id){return id==='weather'?root:null},createElement:node,addEventListener(){}};
 vm.runInNewContext(source,{document:doc,AbortController,Date,setTimeout,clearTimeout,setInterval(){},fetch:async u=>{url=u;return {ok:true,json:async()=>payload}}});
 return {nodes,request:()=>url,replace(x){payload=x;return nodes.refresh.click()}};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('hourly weather: 24 KST hours, current and delivery marks, date change',async()=>{
 const app=run(makeForecast('2026-12-11'));await tick();
 const q=new URL(app.request()).searchParams;
 assert.equal(q.get('timezone'),'Asia/Seoul');assert.equal(q.get('forecast_days'),'1');assert.match(q.get('hourly'),/precipitation_probability/);
 const {days,status,refresh}=app.nodes;
 assert.equal(days.children.length,24);
 assert.deepEqual(days.children.filter(n=>n.dataset.delivery).map(n=>n.dataset.hour),['12','13','14','15','16','17']);
 assert.equal(days.children[13].attrs['aria-current'],'time');
 assert.equal(days.scrollLeft,13*106);
 assert.match(status.textContent,/2026\.12\.11/);assert.equal(refresh.disabled,false);
 await app.replace(makeForecast('2026-12-12',0));
 assert.equal(days.children.length,24);assert.equal(days.children[0].dataset.now,'true');assert.equal(days.scrollLeft,0);assert.match(status.textContent,/2026\.12\.12/);
});
test('hourly weather: incomplete response clears stale cards and shows retry message',async()=>{
 const app=run(makeForecast('2026-12-11'));await tick();
 const bad=makeForecast('2026-12-12');bad.hourly.time.pop();
 await app.replace(bad);
 assert.equal(app.nodes.days.children.length,0);
 assert.match(app.nodes.status.textContent,/다시 조회/);assert.equal(app.nodes.refresh.disabled,false);
});
test('footer links: discreet external references and no referrer',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');const footer=html.match(/<nav class="footer-resources"[\s\S]*?<\/nav>/)?.[0]||'';
 assert.match(footer,/https:\/\/daily-jh\.github\.io\/osansegyo-welfare-resources\//);
 assert.match(footer,/https:\/\/daily-jh\.github\.io\/osansegyo-welfare-resources\/youth-risk\//);
 assert.equal((footer.match(/rel="noopener noreferrer"/g)||[]).length,2);
});
