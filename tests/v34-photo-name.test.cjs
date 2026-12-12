// V3.4 드라이브 사진 이름: '날짜 대상자명(부재)'. 합성 데이터만 사용.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('gas/Code.gs','utf8')+'\n'+fs.readFileSync('gas/Pilot.gs','utf8');
const load=extra=>{const c=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},Utilities:{},Logger:{log(){}},...extra});vm.runInContext(src,c);return c;};
test('V3.4 사진 이름은 날짜 대상자명(부재/문앞), 못 쓰는 글자는 뺀다',()=>{
 const c=load();
 assert.equal(c.opsPhotoName_('2026-12-14','합성 대상',  'ABSENT',1),'2026-12-14 합성 대상(부재).jpg');
 assert.equal(c.opsPhotoName_('2026-12-14','합성/대상*', 'DELIVERED_CONTACTLESS',1),'2026-12-14 합성대상(문앞).jpg');
 assert.equal(c.opsPhotoName_('2026-12-14','','ABSENT',2),'2026-12-14 이름 미기재(부재) 2.jpg');
});
function drive(){
 const mk=(name,desc)=>({name,desc,getName(){return this.name;},getDescription(){return this.desc;},setDescription(d){this.desc=d;},setName(n){this.name=n;},getUrl(){return 'https://drive.google.com/file/d/'+'x'.repeat(24)+'/view';}});
 const folder=()=>({files:[],folders:{},getFoldersByName(n){const f=this.folders[n];return {hasNext:()=>!!f,next:()=>f};},createFolder(n){return this.folders[n]=folder();},
  getFilesByName(n){const l=this.files.filter(f=>f.name===n);let i=0;return {hasNext:()=>i<l.length,next:()=>l[i++]};},createFile(b){const f=mk(b.name,'');this.files.push(f);return f;}});
 return {root:folder(),mk};
}
test('V3.4 부재 사진은 대상자 이름으로 저장되고, 같은 요청을 다시 보내면 새 파일을 만들지 않으며, 동명이인은 2를 붙인다',()=>{
 const d=drive(),rows=[];let plan={row:['r1'],name:'합성 대상'};
 const pilot=fs.readFileSync('gas/Pilot.gs','utf8'),cut=(a,b)=>pilot.slice(pilot.indexOf(a),pilot.indexOf(b));
 const code=pilot.match(/function pilotClean_[^\n]*/)[0]+'\n'+cut('const OPS_PHOTO_TAG','// V3.4: 이미 올라간')+cut('function opsRecord_(','function opsSetOpen_(');
 const c=vm.createContext({DriveApp:{getFolderById:()=>d.root},Utilities:{base64Decode:x=>x,newBlob:(b,t,name)=>({name}),formatDate:()=>''},SpreadsheetApp:{flush(){}},
  opsState_:()=>({enabled:true,date:'2026-12-14'}),opsGate_:()=>{},P:()=>({getProperty:k=>k==='ABSENCE_PHOTO_FOLDER_ID'?'root':'YES'}),db_:()=>({}),opsLogGrid_:()=>[],opsPlanRecord_:()=>plan,pilotData_:()=>({}),sheet_:()=>({appendRow:r=>rows.push(r)}),PILOT_VISIT_ID:'TEAM-90'});
 vm.runInContext(code,c);
 const q=(id,extra)=>({action:'ops.recordPhoto',result:'ABSENT',photo:'/9j/abc',request_id:id,assignment_id:'D-1',...extra});
 c.opsRecord_('TEAM-01',q('req-1'));
 const week=d.root.folders['2026-12'].folders['2주차'];
 assert.deepEqual(week.files.map(f=>[f.name,f.desc]),[['2026-12-14 합성 대상(부재).jpg','req-1']]);
 c.opsRecord_('TEAM-01',q('req-1'));assert.equal(week.files.length,1,'같은 요청 재전송은 같은 파일');
 plan={row:['r2'],name:'합성 대상'};c.opsRecord_('TEAM-02',q('req-2'));
 assert.deepEqual(week.files.map(f=>f.name),['2026-12-14 합성 대상(부재).jpg','2026-12-14 합성 대상(부재) 2.jpg']);
 assert.equal(rows.length,3);assert.match(rows[0].at(-1),/^https:\/\/drive\.google\.com\//);
});
test('V3.4 이미 올라간 사진 이름 바꾸기는 편집기에서 renamePhotos로 실행한다',()=>{
 const b=fs.readFileSync('gas/dist/Bundle.gs','utf8');assert.match(b,/function renamePhotos\(\)\{return renameAbsencePhotos_\(\);\}/);assert.match(b,/function renameAbsencePhotos_\(\)\{\n adminIdentity_\(\);/);
});
