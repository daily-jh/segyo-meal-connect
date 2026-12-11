const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const css=read('design-v20.css'),html=read('index.html'),ops=read('ops.js'),master=read('master.js');
function contrast(a,b){
 const lum=h=>{const v=h.match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2]};
 return (Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
}
const token=k=>css.match(new RegExp('--'+k+':#([0-9a-f]{6})(?![0-9a-f])','i'))?.[1];
test('V2.6 palette has one canonical root and accessible semantic text colors',()=>{
 assert.equal((css.match(/^:root\{/gm)||[]).length,1);
 for(const [fg,bg] of [['blue','card'],['ok','ok-soft'],['warn','warn-soft'],['meal-urgent','meal-urgent-soft'],['meal-accent-ink','meal-accent-soft'],['meal-accent','card']]){
  assert.ok(token(fg)&&token(bg),fg);assert.ok(contrast(token(fg),token(bg))>=4.5,fg+' / '+bg);
 }
 assert.match(css,/--meal-accent:#B85C24/i);
});
test('V2.6 internal native states, accessible dialog and safe mobile navigation',()=>{
 for(const state of ['DELIVERED_DIRECT','DELIVERED_CONTACTLESS','FOLLOW_UP','URGENT','VISITED'])assert.ok(css.includes('data-code='+state));
 assert.match(css,/input:checked/);assert.match(css,/input:focus-visible/);assert.match(css,/input:disabled/);
 assert.match(css,/data-wellness=URGENT/);assert.match(ops,/a\.dataset\.wellness=r\.wellness/);assert.match(master,/a\.dataset\.wellness=r\.wellness/);
 assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/safe-area-inset-bottom/);
 assert.match(css,/\.ops-page-dock button\[hidden\]\{display:none!important\}/);
 assert.match(css,/\.ops-page-dock:has\(#tabMap\[hidden\]\)/);
 assert.match(css,/\.ops-sheet-body\{flex:1 1 auto;min-height:0;overflow:auto/);
 assert.equal((css.match(/\{/g)||[]).length,(css.match(/\}/g)||[]).length);
});
test('V2.6 preserves key internal IDs, hourly forecast and external link security',()=>{
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
 for(const id of ['teamView','masterView','pageHome','pageDelivery','mapDialog','routeDialog','pageRecords','recordDialog','resultChoices','wellChoices','recordSave','photoPanel','absencePhoto','weather','homeWeather','opsTabs','tabMap','tabOrder'])assert.ok(ids.includes(id),id);
 assert.match(html,/design-v20\.css\?v=2\.6\.1/);
 assert.match(html,/오늘 24시간 날씨 예보/);
 const footer=html.match(/<nav class="meal-reference"[\s\S]*?<\/nav>/)?.[0]||'';
 assert.equal((footer.match(/rel="noopener noreferrer"/g)||[]).length,2);
 assert.match(ops,/function wellnessAllowed/);assert.match(ops,/function drawRouteDialog/);
});
