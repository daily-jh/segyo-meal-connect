// V3.9.2 다음 집까지 직선거리: 합성 좌표만 쓴다. 위치는 화면 메모리에만 둔다.
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const ops=fs.readFileSync(__dirname+'/../ops.js','utf8');
test('V3.9.2 거리 계산은 직선거리로 표시하고 한국 밖·50km 넘는 값은 숨긴다',()=>{
 const src=ops.match(/function farText\(a,b\)\{[\s\S]*?\n/)[0];const farText=new Function(src+';return farText;')();
 assert.equal(farText({lat:37.15,lng:127.07},{lat:37.1528,lng:127.0721}),'직선 약 360m');
 assert.match(farText({lat:37.15,lng:127.07},{lat:37.20,lng:127.07}),/^직선 약 5\.6km$/);
 assert.equal(farText({lat:37.15,lng:127.07},{lat:35.1,lng:129.0}),'');
 assert.equal(farText({lat:0,lng:0},{lat:37.15,lng:127.07}),'');assert.equal(farText(null,{lat:37.15,lng:127.07}),'');
});
test('V3.9.2 위치는 누를 때만 확인하고 10분 지나면 다시 묻는다, 저장소에 쓰지 않는다',()=>{
 assert.match(ops,/내 위치로 다음 집 거리 보기/);
 assert.match(ops,/hereAt=Date\.now\(\)/);assert.match(ops,/Date\.now\(\)-hereAt<600000/);
 assert.ok(!/localStorage|sessionStorage|indexedDB/.test(ops));
});
