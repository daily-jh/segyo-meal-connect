// V3.8 디자인 검수 수정 확인(합성 데이터 없음, 파일 검사만).
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('V3.8 디자인 검수: 전달 완료 초록, 진행 점 색 안내, 길안내 줄 정리, 날씨 버튼 한 줄',()=>{
 const css=fs.readFileSync('v38.css','utf8'),app=fs.readFileSync('app.css','utf8'),html=fs.readFileSync('index.html','utf8');
 assert.match(css,/ops-home-metric\[data-kind=delivered\] strong\{color:var\(--ok\)\}/);
 assert.ok(app.lastIndexOf('/* v38.css */')>app.lastIndexOf('/* v31.css */'),'v38이 v31 빨강 규칙보다 뒤');
 assert.match(html,/<ol id="route"[^>]*><\/ol><p class="ops-dot-legend" aria-hidden="true"><span data-state="done">전달<\/span><span data-state="other">부재 등<\/span><span data-state="next">지금 집<\/span><span data-state="pending">남은 집<\/span><\/p>/);
 assert.match(css,/\.ops-route-fallback strong\{flex:1 1 100%\}/);assert.match(css,/\.weather-head button\{white-space:nowrap/);
 assert.match(html,/app\.css\?v=3\.8\.1/);
});

test('V3.8.1 집 카드 버튼은 2칸 격자, 홀수면 마지막이 한 줄', () => {
 const css = fs.readFileSync('app.css', 'utf8');
 const at = css.lastIndexOf('#app .ops-actions{grid-template-columns:repeat(2,minmax(0,1fr))}');
 assert.ok(at > css.lastIndexOf('.ops-actions{grid-template-columns:repeat(3'), '2칸 규칙이 예전 3칸 규칙보다 뒤에 있어야 함');
 assert.match(css, /:nth-child\(odd\):not\(:has\(~ \.ops-ic:not\(\.ops-ic-rec\)\)\)\{grid-column:1\/-1\}/);
});
