const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('contactless evidence is required before new GAS log entry',()=>{
 const src=fs.readFileSync('gas/Pilot.gs','utf8');
 const fn=src.slice(src.indexOf('function opsRecord_('),src.indexOf('function opsSetOpen_('));
 const ctx=vm.createContext({opsState_:()=>({enabled:true,date:'2026-12-14'}),opsGate_:()=>{},P:()=>({getProperty:()=> 'YES'}),db_:()=>({}),opsLogGrid_:()=>[],opsPlanRecord_:()=>({row:[]}),pilotData_:()=>({}),Utilities:{formatDate:()=>''},sheet_:()=>{throw Error('unexpected log access')}});
 vm.runInContext(fn,ctx);
 assert.throws(()=>ctx.opsRecord_('TEAM-01',{action:'ops.record',result:'DELIVERED_CONTACTLESS'}),/PHOTO_REQUIRED/);
 assert.throws(()=>ctx.opsRecord_('TEAM-01',{action:'ops.recordPhoto',result:'DELIVERED_CONTACTLESS'}),/PHOTO_REQUIRED/);
 assert.throws(()=>ctx.opsRecord_('TEAM-01',{action:'ops.record',result:'ABSENT'}),/unexpected log access/);
});
