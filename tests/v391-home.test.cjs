// V3.9.1 배달 홈 검수·고도화: 합성 데이터만 쓴다.
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const ops=fs.readFileSync(__dirname+'/../ops.js','utf8'),html=fs.readFileSync(__dirname+'/../index.html','utf8'),css=fs.readFileSync(__dirname+'/../v39.css','utf8'),app=fs.readFileSync(__dirname+'/../app.css','utf8');
test('V3.9.1 홈에 다음 집 칸이 있고 배달하기 화면으로 간다',()=>{
 assert.match(html,/id="homeSummary"[^>]*>[^<]*<\/div><div id="homeNext" class="ops-home-next" hidden><\/div>/);
 assert.match(ops,/function drawHomeNext\(rows,p,visit\)/);
 assert.match(ops,/drawHomeNext\(rows,p,visit\);/);
 assert.match(ops,/showPage\('delivery'\)/);
});
test('V3.9.1 홈에는 유의사항 내용 대신 표시만, 미확정·긴급 안내',()=>{
 const fn=ops.slice(ops.indexOf('function drawHomeNext'),ops.indexOf('function centerStrip'));
 assert.doesNotMatch(fn,/nx\.caution\)\)|el\([^)]*nx\.caution/);
 assert.match(fn,/출입·유의사항 있음/);assert.match(fn,/배정 미확정/);assert.match(fn,/p\.urgent/);
 assert.match(fn,/visit\?null/);
});
test('V3.9.1 홈으로 옮긴 날씨·배달 점은 현재 칸을 가운데로',()=>{
 assert.match(ops,/function alignStrips\(\)/);
 assert.match(ops,/requestAnimationFrame\(alignStrips\)/);
});
test('V3.9.1 CSS: 홈 진행 카드 중복 숨김, 배달 점 한 줄, app.css 포함',()=>{
 assert.match(css,/\[data-page=home\] \.ops-progress\{display:none\}/);
 assert.match(css,/\.ops-route\{flex-wrap:nowrap;overflow-x:auto/);
 assert.match(app,/\/\* v39\.css \*\//);
 assert.match(html,/app\.css\?v=3\.9\.3/);assert.match(fs.readFileSync(__dirname+'/../sw.js','utf8'),/meal-v3\.9\.3/);
});
const weather=fs.readFileSync(__dirname+'/../weather.js','utf8');
test('V3.9.1 2차 배달 시간은 서버 운영 시간을 따르고 날씨 한 줄 주의를 띄운다',()=>{
 assert.doesNotMatch(weather,/hour>=12&&hour<=17/);
 assert.match(weather,/window\.MealWeather=\{setHours/);
 assert.match(ops,/MealWeather\.setHours\(data\.service\.hours\)/);
 assert.match(html,/id="weatherLine" class="ops-weather-line"/);
 for(const t of ['빙판길','비 올 확률','눈 소식','더워요','바람이 세요'])assert.ok(weather.includes(t),t);
});
test('V3.9.1 2차 다 마치면 홈에도 요약, 부재·재방문 예정 집은 다시 들를 목록과 길안내',()=>{
 assert.match(ops,/function revisitList\(rows\)/);
 assert.match(ops,/\['ABSENT','RESCHEDULED'\]\.includes\(r\.status\)/);
 assert.match(ops,/box\.append\(finished\(p,visit,rows\)\)/);
 assert.match(ops,/a\.rel='noopener noreferrer'/);
 assert.match(css,/\.ops-quick\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});
