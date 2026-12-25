// V3.8 디자인 검수 수정 확인(합성 데이터 없음, 파일 검사만).
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('V3.8 디자인 검수: 전달 완료 초록, 진행 점 색 안내, 길안내 줄 정리, 날씨 버튼 한 줄',()=>{
 const css=fs.readFileSync('v38.css','utf8'),app=fs.readFileSync('app.css','utf8'),html=fs.readFileSync('index.html','utf8');
 assert.match(css,/ops-home-metric\[data-kind=delivered\] strong\{color:var\(--ok\)\}/);
 assert.ok(app.lastIndexOf('/* v38.css */')>app.lastIndexOf('/* v31.css */'),'v38이 v31 빨강 규칙보다 뒤');
 assert.match(html,/<ol id="route"[^>]*><\/ol><p class="ops-dot-legend" aria-hidden="true"><span data-state="done">전달<\/span><span data-state="other">부재 등<\/span><span data-state="next">지금 집<\/span><span data-state="pending">남은 집<\/span><\/p>/);
 assert.match(css,/\.ops-route-fallback strong\{flex:1 1 100%\}/);assert.match(css,/\.weather-head button\{white-space:nowrap/);
 assert.match(html,/app\.css\?v=3\.9\.3/);
});

test('V3.8.1 집 카드 버튼은 2칸 격자, 홀수면 마지막이 한 줄', () => {
 const css = fs.readFileSync('app.css', 'utf8');
 const at = css.lastIndexOf('#app .ops-actions{grid-template-columns:repeat(2,minmax(0,1fr))}');
 assert.ok(at > css.lastIndexOf('.ops-actions{grid-template-columns:repeat(3'), '2칸 규칙이 예전 3칸 규칙보다 뒤에 있어야 함');
 assert.match(css, /:nth-child\(odd\):not\(:has\(~ \.ops-ic:not\(\.ops-ic-rec\)\)\)\{grid-column:1\/-1\}/);
});

test('V3.8.2 제목 누르면 홈, 문앞 사진 강조와 안내 창', () => {
 const html = fs.readFileSync('index.html', 'utf8'), js = fs.readFileSync('ops.js', 'utf8'), css = fs.readFileSync('app.css', 'utf8');
 assert.match(html, /<h1><button type="button" id="brandHome"[^>]*>세교 맛-잇다<\/button><\/h1>/);
 assert.match(js, /\$\('brandHome'\)\.addEventListener\('click'/);
 assert.match(html, /id="recordForm" method="dialog" novalidate/);
 assert.match(html, /<dialog id="photoAsk"[^>]*>.*id="photoAskTake".*id="photoAskClose".*<\/dialog>/);
 assert.match(js, /function photoNeed\(\)/);
 assert.match(js, /PHOTO_REQUIRED'\);askPhoto\(\);/);
 assert.match(css, /#photoPanel\[data-need="1"\]:not\(\[hidden\]\)\{border:2px solid #c8372d/);
 assert.match(css, /prefers-reduced-motion:reduce\)\{#recordDialog #photoPanel\[data-need="1"\]/);
 assert.match(fs.readFileSync('sw.js', 'utf8'), /meal-v3\.(8\.[2-8]|9\.[0-3])/);
});

test('V3.8.3 마스터 화면 아래 탭: 홈·확인할 일·명단·월간·배정', () => {
 const m = fs.readFileSync('master.js', 'utf8');
 assert.match(m, /\['home','홈','ops-dock-home'\],\['check','확인할 일','ops-dock-records'\],\['list','명단','ops-dock-list'\],\['more','월간·배정','m-dock-more'\]/);
 assert.match(m, /ops-dock ops-page-dock m-dock/);
 assert.match(m, /draw\(\);go\('list','top'\);/);
 assert.match(m, /go\(MPAGES\.some\(\(\[k\]\)=>k===memo\.page\)\?memo\.page:'home','keep'\)/);
 assert.match(fs.readFileSync('ops.js', 'utf8'), /data\.master&&\$\('masterView'\)\.go\)\{\$\('masterView'\)\.go\('home','top'\)/);
 const css = fs.readFileSync('v38.css', 'utf8');
 assert.match(css, /#app \.master \.m-page\[hidden\]\{display:none!important\}/);
 assert.match(css, /#app \.m-dock-count\{/);
 assert.match(fs.readFileSync('sw.js', 'utf8'), /meal-v3\.(8\.[3-8]|9\.[0-3])/);
});

test('V3.8.4 접속·명단 불러오기는 60초까지 기다리고, 늦으면 다시 누르라고 알려 준다', () => {
 const js = fs.readFileSync('ops.js', 'utf8');
 assert.match(js, /AbortSignal\.timeout\(\['auth\.login','pilot\.list'\]\.includes\(action\)\?60000:20000\)/);
 assert.match(js, /e\.name==='TimeoutError'\|\|e\.name==='AbortError'\)\)throw Error\('SLOW'\)/);
 assert.match(js, /SLOW:'서버 응답이 늦어 접속을 멈췄어요\. 잠시 뒤 한 번 더 눌러 주세요\.'/);
 assert.match(fs.readFileSync('sw.js', 'utf8'), /meal-v3\.(8\.[4-8]|9\.[0-3])/);
});

test('V3.8.5 접속 실패 이유를 접속 버튼 바로 아래에 보여 준다', () => {
  const html = fs.readFileSync('index.html', 'utf8'), ops = fs.readFileSync('ops.js', 'utf8'), css = fs.readFileSync('v38.css', 'utf8');
  assert.match(html, /<button id="enter">접속하기<\/button><p id="loginError" class="ops-login-error" role="alert" hidden><\/p><\/form>/);
  assert.match(ops, /\$\('loginError'\)\.hidden=true;\$\('loginError'\)\.textContent='';/, '다시 누르면 지난 이유를 지운다');
  assert.match(ops, /le\.textContent=message\(c\)\+\(ERRORS\[c\]\?'':' \('/, '모르는 오류는 짧은 코드를 함께 보인다');
  assert.match(css, /\.ops-login-error/);
  assert.match(fs.readFileSync('sw.js', 'utf8'), /meal-v3\.(8\.[6-8]|9\.[0-3])/);
});
test('V3.8.5 마스터: 시트가 어긋난 팀은 명단을 비우고 바로 고칠 곳을 알린다', () => {
  const vm = require('node:vm');
  const c = vm.createContext({ window: {} }); vm.runInContext(fs.readFileSync('master.js', 'utf8'), c);
  const s = c.window.MasterView.summarize({ master: true, teams: [{ id: 'TEAM-01', team: 'A팀', kind: '배달', count: 1 }, { id: 'TEAM-02', team: 'B팀', kind: '배달', count: 0, problem: 'SCHEMA' }], rows: [{ team: 'A팀', sequence: 1, area: '합성동', receipt: '배달', assignment: '확정', quantity: 1, phone: '1' }] });
  const a = s.alerts.filter(x => x.team === 'B팀');
  assert.equal(a.length, 1); assert.equal(a[0].level, 'urgent'); assert.match(a[0].text, /B열.*I열.*M열/);
  assert.equal(s.alerts[0].team, 'B팀', '맨 위에 보인다');
});
