const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('V3.1 반응 규칙: 누름·화면 전환·탭 표시·완료 체크가 한 파일에 정리되어 있다',()=>{
 const css=read('v31.css');
 assert.match(css,/--m-press:100ms/);
 assert.match(css,/button:active:not\(:disabled\)[^{]*\{transform:scale\(\.96\)/);
 assert.match(css,/\.ops-page:not\(\[hidden\]\)\{animation:v31-in-fwd/);
 assert.match(css,/\[data-dir=back\] \.ops-page:not\(\[hidden\]\)\{animation-name:v31-in-back\}/);
 assert.match(css,/\.ops-page-dock button\[aria-current=page\]::after\{opacity:1;transform:none\}/);
 assert.match(css,/\.meal-toast\[data-kind\]:not\(\[hidden\]\)/,'숨긴 알림은 다시 보이지 않아야 한다');
 assert.match(css,/prefers-reduced-motion:reduce/);
});

test('V3.1 화면 이동 방향과 숫자 변화, 저장 완료 표시를 화면에 알려 준다',()=>{
 const ops=read('ops.js'),ui=read('ui.js');
 assert.match(ops,/dataset\.dir=PO\.indexOf\(id\)<PO\.indexOf\(page\)\?'back':'fwd'/);
 assert.match(ops,/classList\.add\('is-bump'\)/);
 assert.match(ops,/tn\.dataset\.kind=wellness==='URGENT'\?'warn':'ok'/);
 assert.match(ops,/addEventListener\('scroll',[^;]*;[^]*?\{passive:true\}/);
 assert.match(ui,/delete n\.dataset\.kind/);
});
