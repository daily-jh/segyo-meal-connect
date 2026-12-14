// V3.9.0 배달 완료 문자: 합성 데이터만 쓴다.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('master.js','utf8');
const ctx=vm.createContext({console});vm.runInContext(src+';globalThis.MV=MasterView;',ctx);const MV=ctx.MV;
const teams=[{id:'TEAM-01',team:'가상 1팀',kind:'배달'},{id:'TEAM-90',team:'가상 내방',kind:'내방'}];
const row=(id,team,status,phone,assignment='확정')=>({id,team,name:'합성 '+id,phone,status,assignment,sequence:Number(id.slice(-1))});
test('V3.9.0 확정 배달이 남아 있으면 문자 대상이 열리지 않는다',()=>{
 const t=MV.smsTargets({teams,rows:[row('D-1','가상 1팀','DELIVERED_DIRECT','010-0000-0001'),row('D-2','가상 1팀','PENDING','010-0000-0002')]});
 assert.equal(t.total,2);assert.equal(t.left,1);
});
test('V3.9.0 전달 완료만, 내방·미확정·부재는 빼고 같은 번호는 한 번만',()=>{
 const t=MV.smsTargets({teams,rows:[
  row('D-1','가상 1팀','DELIVERED_DIRECT','010-0000-0001'),row('D-2','가상 1팀','DELIVERED_CONTACTLESS','010 0000 0002 (보호자: 010-0000-0009)'),
  row('D-3','가상 1팀','ABSENT','010-0000-0003'),row('D-4','가상 1팀','DELIVERED_PROXY','010-0000-0001'),row('D-5','가상 1팀','DELIVERED_DIRECT','없음'),
  row('V-1','가상 내방','VISITED','010-0000-0007'),row('D-6','가상 1팀','','010-0000-0008','미확정')]});
 assert.equal(t.left,0);assert.deepEqual(JSON.parse(JSON.stringify(t.targets.map(x=>[x.id,x.phone]))),[['D-1','01000000001'],['D-2','01000000002'],['D-5','']]);
});
test('V3.9.0 문자는 사람이 보낸다: 확인 체크 뒤 한 분씩 sms 링크, 단체 번호·자동 발송 없음',()=>{
 assert.match(src,/masterSmsOk/);assert.match(src,/'sms:'\+phone\+/);
 assert.ok(!/sms:[^'"]*,/.test(src));assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(src));
 assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML|localStorage|sessionStorage|indexedDB/.test(src));
 assert.equal(MV.smsPhone('010-1234-5678(본인)'),'01012345678');assert.equal(MV.smsPhone('031-000-0000'),'');
});
