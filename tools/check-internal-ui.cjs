// Browser-only regression: real app/stylesheet, synthetic API, no production calls.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.json':'application/json'};
const server=http.createServer((req,res)=>{
 const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 const file=p===root?path.join(root,'index.html'):p;
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
const service={enabled:true,open:true,available:true,anytime:false,date:'2026-12-14',hours:'09:00~18:00'};
const rows=[
 {id:'synthetic-1',team:'가상 1팀',sequence:1,name:'가상 가정 1',address:'가상 도로명 주소',detail:'',phone:'',area:'가상 동',receipt:'배달',assignment:'확정',quantity:1,status:'DELIVERED_DIRECT',wellness:'URGENT'},
 {id:'synthetic-2',team:'가상 1팀',sequence:2,name:'가상 가정 2',address:'가상 도로명 주소',detail:'',phone:'',area:'가상 동',receipt:'배달',assignment:'확정',quantity:1,status:'PENDING'},
 {id:'synthetic-3',team:'가상 1팀',sequence:3,name:'가상 가정 3',address:'가상 도로명 주소',detail:'',phone:'',area:'가상 동',receipt:'배달',assignment:'확정',quantity:1,status:'PENDING'},
 {id:'synthetic-4',team:'가상 내방',sequence:1,name:'가상 가정 4',address:'가상 주소',detail:'',phone:'',area:'가상 동',receipt:'내방',assignment:'확정',quantity:1,status:'PENDING'}
];
const teams=[{id:'TEAM-01',team:'가상 1팀',kind:'배달'},{id:'TEAM-90',team:'가상 내방',kind:'내방'}];
const fixture=(master=false,visit=false)=>({token:'synthetic-token',team:master?'가상 관리자':visit?'가상 내방':'가상 1팀',master,visit,mode:'OPERATION',service,teams,rows:master?rows:rows.filter(r=>r.team===(visit?'가상 내방':'가상 1팀'))});
const weather={current:{time:'2026-12-14T13:15',temperature_2m:8,apparent_temperature:5,weather_code:2,wind_speed_10m:5,is_day:1},hourly:{time:Array.from({length:24},(_,i)=>'2026-12-14T'+String(i).padStart(2,'0')+':00'),temperature_2m:Array(24).fill(8),weather_code:Array(24).fill(2),precipitation_probability:Array(24).fill(20),wind_speed_10m:Array(24).fill(5),is_day:Array(24).fill(1)}};
const endpoint='https://fixture.invalid/meal-pilot/api';
async function setup(browser,origin,size){
 const context=await browser.newContext({viewport:size,reducedMotion:'reduce'});
 const page=await context.newPage(),errors=[];
 await page.addInitScript(()=>{Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(ok,fail){window.__geoAttempts=(window.__geoAttempts||0)+1;setTimeout(()=>fail({code:1}),20);}}});});
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=route.request(),url=req.url();
  if(url===origin+'/config.js')return route.fulfill({contentType:'application/javascript',body:'window.MEAL_CONFIG={pilotApi:'+JSON.stringify(endpoint)+'};'});
  if(url.startsWith(origin+'/'))return route.continue();
  if(url.startsWith('https://api.open-meteo.com/'))return route.fulfill({json:weather});
  if(url===endpoint){
   const p=req.postDataJSON();let data;
   if(p.action==='ops.status')data=service;
   else if(p.action==='auth.login')data=fixture(p.code==='synthetic-master',p.code==='synthetic-visit');
   else return route.fulfill({json:{ok:false,error:'FORBIDDEN'}});
   return route.fulfill({json:{ok:true,data}});
  }
  return route.abort();
 });
 await page.goto(origin+'/index.html');await page.locator('#enter').waitFor();
 return {page,context,errors};
}
async function login(page,code,selector){
 await page.locator('#code').fill(code);await page.locator('#enter').click();await page.locator(selector).waitFor({state:'visible'});
}
async function noOverflow(page,label){
 const v=await page.evaluate(()=>({doc:document.documentElement.scrollWidth,view:document.documentElement.clientWidth}));
 assert.ok(v.doc<=v.view+2,label+' horizontal overflow '+JSON.stringify(v));
}
async function run(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true});
 try{
  for(const size of [{width:320,height:568},{width:390,height:844},{width:768,height:1024},{width:1280,height:800},{width:844,height:390}]){
   const {page,context,errors}=await setup(browser,origin,size);
   const label=size.width+'x'+size.height;
   await login(page,'synthetic-team','#teamView');
   assert.equal(await page.locator('#homeSummary .ops-home-metric').count(),4);
   await page.locator('#weather .weather-day').first().waitFor();
   assert.equal(await page.locator('#weather .weather-day').count(),24);
   await noOverflow(page,label+' home');
   await page.locator('#homeStart').click();
   await page.locator('#nextCard .ops-ic-rec').click();
   const dialog=page.locator('#recordDialog');await dialog.waitFor();
   const direct=dialog.locator('[data-code=DELIVERED_DIRECT]'),contact=dialog.locator('[data-code=DELIVERED_CONTACTLESS]'),urgent=dialog.locator('[data-code=URGENT]');
   await direct.click();
   assert.equal(await direct.locator('input').isChecked(),true);
   assert.equal(await dialog.locator('#photoPanel').isVisible(),true);assert.equal(await dialog.locator('#absencePhoto').isDisabled(),true);
   assert.equal(await direct.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(234, 243, 238)');
   await contact.click();
   assert.equal(await dialog.locator('#absencePhoto').isEnabled(),true);
   assert.equal(await dialog.locator('#absencePhoto').evaluate(e=>e.required&&e.validity.valueMissing),true);
   assert.match(await dialog.locator('#photoTitle').textContent(),/필수/);
   await dialog.locator('[data-code=ABSENT]').click();assert.equal(await dialog.locator('#absencePhoto').isEnabled(),true);assert.equal(await dialog.locator('#absencePhoto').evaluate(e=>e.required),false);
   await contact.click();
   assert.equal(await dialog.locator('[data-code=NORMAL] input').isDisabled(),true);
   await urgent.click();assert.equal(await dialog.locator('#urgentNote').isVisible(),true);
   const save=await dialog.locator('#recordSave').boundingBox();assert.ok(save&&save.y+save.height<=size.height+2,label+' save clipped');
   await dialog.locator('#recordClose').click();await dialog.waitFor({state:'hidden'});
   await page.locator('#tabMap').click();await page.locator('#tabOrder').click();await noOverflow(page,label+' order');
   assert.equal(await page.locator('#tabMap').getAttribute('aria-current'),'page',label+' order keeps map tab');
   await page.locator('#tabMap').click();await noOverflow(page,label+' map');
   for(const provider of ['naver','kakao']){
    await page.locator('#routeApps [data-provider='+provider+']').click();
    const fallback=page.locator('#routeSegments .ops-route-fallback');
    assert.ok(await fallback.count()>=2,label+' GPS unavailable fallback');
    assert.match(await fallback.first().locator('a').first().getAttribute('href'),provider==='naver'?/map\.naver\.com\/p\/search\//:/map\.kakao\.com\/link\/search\//);
    assert.ok(await fallback.locator('a[href*="google.com/maps/dir"]').count()>=1);
   }
   await page.locator('#routeApps [data-provider=naver]').click();
   for(let attempt=1;attempt<=2;attempt++){
    await page.locator('#routeHere').click();
    await page.waitForFunction(n=>window.__geoAttempts===n&&document.getElementById('routeHere').getAttribute('aria-busy')==='false',attempt);
    assert.match(await page.locator('#routeGoNote').textContent(),/위치 권한이 차단/);
    assert.equal(await page.locator('#routeHere').isEnabled(),true);
    assert.ok(await page.locator('#routeSegments .ops-route-fallback').count()>=2);
   }
   await page.locator('#routeApps [data-provider=google]').click();
   const record=page.locator('#mapRecord');
   assert.equal(await record.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(36, 77, 112)');

   await page.locator('.ops-page-dock [data-page-target=records]').click();await noOverflow(page,label+' records');
   await page.locator('#opsTabs [data-filter=done]').click();
   assert.equal(await page.locator('#stops [data-wellness=URGENT] .ops-flag').count(),1);
   assert.deepEqual(errors,[],label+' errors');
   await context.close();
   const adm=await setup(browser,origin,size);await login(adm.page,'synthetic-master','#masterView');
   await noOverflow(adm.page,label+' admin');assert.equal(await adm.page.locator('.m-alert.m-urgent').count(),1);
   assert.equal(await adm.page.locator('.m-team[data-kind=visit]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(240, 243, 246)');
   assert.deepEqual(adm.errors,[],label+' admin errors');await adm.context.close();
   console.log('PASS team + admin '+label);
  }
  const v=await setup(browser,origin,{width:390,height:844});await login(v.page,'synthetic-visit','#teamView');
  assert.equal(await v.page.locator('#tabMap').isVisible(),false);assert.equal(await v.page.locator('#tabOrder').isVisible(),false);
  await noOverflow(v.page,'visit');await v.context.close();
 }finally{await browser.close();server.close();}
}
run().catch(e=>{console.error(e);server.close();process.exitCode=1});
