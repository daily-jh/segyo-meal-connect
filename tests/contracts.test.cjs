const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('gas/Code.gs','utf8'),ctx);
test('8 core tabs',()=>assert.equal(vm.runInContext('Object.keys(HEADERS).length',ctx),8));
test('delivery and wellness separate',()=>assert.equal(vm.runInContext('RESULTS.includes("URGENT") || WELL.includes("DELIVERED_DIRECT")',ctx),false));
test('non-POST and invalid request rejected',()=>{const out={setMimeType(){return this}};ctx.ContentService={createTextOutput(s){out.value=JSON.parse(s);return out},MimeType:{JSON:'JSON'}};ctx.doGet();assert.equal(out.value.error,'POST_REQUIRED');ctx.doPost({});assert.equal(out.value.error,'INVALID_REQUEST');});
test('demo default',()=>{const c=vm.createContext({window:{}});vm.runInContext(fs.readFileSync('config.js','utf8'),c);assert.equal(c.window.MEAL_CONFIG.mode,'demo');assert.equal(c.window.MEAL_CONFIG.endpoint,'');});
test('monthly snapshots included',()=>assert.equal(vm.runInContext('HEADERS.DELIVERY_LOG.slice(-4).join(",")',ctx),'recipient_id,service_date,quantity,schedule_id'));
test('institution sheet is bound manually',()=>assert.match(fs.readFileSync('gas/Code.gs','utf8'),/function connectExistingDemo/));

test('admin denies missing and mismatched identity',()=>{ctx.Session={getActiveUser:()=>({getEmail:()=>''}),getEffectiveUser:()=>({getEmail:()=> 'admin@osgwc.or.kr'})};ctx.PropertiesService={getScriptProperties:()=>({getProperty:()=> 'admin@osgwc.or.kr'})};assert.throws(()=>ctx.adminIdentity_(),/FORBIDDEN/);ctx.Session.getActiveUser=()=>({getEmail:()=> 'other@osgwc.or.kr'});assert.throws(()=>ctx.adminSnapshot(2026,11),/FORBIDDEN/);});
test('admin requires explicit allowlist',()=>{ctx.Session={getActiveUser:()=>({getEmail:()=> 'admin@osgwc.or.kr'}),getEffectiveUser:()=>({getEmail:()=> 'admin@osgwc.or.kr'})};ctx.PropertiesService={getScriptProperties:()=>({getProperty:()=> 'other@osgwc.or.kr'})};assert.throws(()=>ctx.adminIdentity_(),/FORBIDDEN/);ctx.PropertiesService={getScriptProperties:()=>({getProperty:()=> 'admin@osgwc.or.kr'})};assert.equal(ctx.adminIdentity_(),'admin@osgwc.or.kr');});
