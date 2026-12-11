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

test('Korean sheet schema matches internal schema widths',()=>assert.equal(vm.runInContext('Object.keys(HEADERS).every(k=>SHEET_NAMES[k]&&SHEET_HEADERS[k].length===HEADERS[k].length)',ctx),true));
test('Korean result codes round trip',()=>assert.equal(vm.runInContext('RESULTS.every(k=>decode_(RESULT_KO,RESULT_KO[k])===k)&&WELL.every(k=>decode_(WELL_KO,WELL_KO[k])===k)',ctx),true));
test('Korean active status is fail closed',()=>{assert.equal(ctx.active_('이용 중'),true);assert.equal(ctx.active_('활동 중'),true);assert.equal(ctx.active_('운영 중'),true);assert.equal(ctx.active_('이용 중지'),false);});
test('PoC rejects real-looking recipient records',()=>{const r={recipient_id:'R-DEMO-01',name:'가상대상자 가',address:'가상로 100',detail:'가상아파트 1동 1호',phone:'시연번호 없음',contact_alternative:''};assert.equal(ctx.fakeRecipient_(r),true);assert.equal(ctx.fakeRecipient_({...r,phone:'010-1234-5678'}),false);assert.equal(ctx.fakeRecipient_({...r,name:'실제이름'}),false);});

test('session enforces idle and credential revocation',()=>{const s=fs.readFileSync('gas/Code.gs','utf8');assert.match(s,/now_\(\)-s.last>=15\*60\*1000/);assert.match(s,/v.code_hash===s.credential/);assert.match(s,/map_allowed:false/);});
test('pilotApi is empty or an Apps Script /exec URL accepted by pilot.js',()=>{const c=vm.createContext({window:{}});vm.runInContext(fs.readFileSync('config.js','utf8'),c);const u=c.window.MEAL_CONFIG.pilotApi;assert.ok(u===''||/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u));assert.equal(c.window.MEAL_CONFIG.teamUrl,'');});
