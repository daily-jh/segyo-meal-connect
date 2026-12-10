// V0.9.3: read-only provisional route for real-data review (no sheet writes, not counted as official results).
// Same rules as server/pilot-core.mjs pilotRoute; keep both in sync (tests/pilot-gas.test.mjs compares them).
const PILOT_HEADERS={
 recipients:['대상자번호','대상자명','도로명주소','상세주소(동·호수)','연락처','배달 유의사항','이용 상태','수령 방식','담당 사회복지사','대체 연락처','지도용 동 번호','행정동','배달팀'],
 teams:['봉사자번호','봉사자명','배달조','활동 상태','접속코드 검증값','연락처','소속','구분','접속코드 발급 상태'],
 assignments:['배정번호','일정번호','대상자번호','봉사자번호','방문 순서','제공 수량','수정 버전','확정 상태','배달팀(원본)']
};
function pilotClean_(x){return String(x==null?'':x).trim();}
function pilotPositive_(x){const n=Number(x);return Number.isSafeInteger(n)&&n>0;}
function pilotRecords_(grid,key){
 if(!Array.isArray(grid)||!PILOT_HEADERS[key].every((h,i)=>grid[0]&&grid[0][i]===h))throw Error('SCHEMA_ERROR');
 const rows=grid.slice(1).filter(r=>pilotClean_(r[0]));
 const ids=rows.map(r=>pilotClean_(r[0]));
 if(new Set(ids).size!==rows.length||ids.some(id=>/^(R|V|D|S)-DEMO-/.test(id)))throw Error('SCHEMA_ERROR');
 return rows;
}
function pilotRoute_(data,id){
 if(!/^TEAM-\d{2,}$/.test(id))throw Error('FORBIDDEN');
 const recipients=pilotRecords_(data.recipients,'recipients'),teams=pilotRecords_(data.teams,'teams'),assignments=pilotRecords_(data.assignments,'assignments');
 const t=teams.find(r=>pilotClean_(r[0])===id);
 if(!t||!['활동 중','활동 확인 필요'].includes(pilotClean_(t[3])))throw Error('FORBIDDEN');
 const live=a=>['미확정','확정'].includes(pilotClean_(a[7]));
 const selected=assignments.filter(a=>pilotClean_(a[3])===id&&live(a));
 const seen={},positions={};
 const rows=selected.map(a=>{
  const rid=pilotClean_(a[2]),r=recipients.find(x=>pilotClean_(x[0])===rid),seq=Number(a[4]);
  if(!r||!/^R-\d{4}-\d{3,}$/.test(rid)||!pilotPositive_(seq)||seen[rid]||positions[seq]||assignments.filter(x=>pilotClean_(x[2])===rid&&live(x)).length!==1||pilotClean_(r[12])!==pilotClean_(t[1])||pilotClean_(a[8])!==pilotClean_(t[1]))throw Error('SCHEMA_ERROR');
  seen[rid]=true;positions[seq]=true;
  if(pilotClean_(r[6])!=='이용 중'||pilotClean_(r[7])==='내방')return null;
  if(!pilotClean_(r[1])||!pilotClean_(r[2]))throw Error('SCHEMA_ERROR');
  return {id:pilotClean_(a[0]),sequence:seq,name:pilotClean_(r[1]),address:pilotClean_(r[2]),detail:pilotClean_(r[3]),phone:pilotClean_(r[4]),area:pilotClean_(r[11]),receipt:pilotClean_(r[7])||'확인 필요',assignment:pilotClean_(a[7]),quantity:pilotPositive_(a[5])?Number(a[5]):null};
 }).filter(Boolean).sort((a,b)=>a.sequence-b.sequence);
 return {team:pilotClean_(t[1]),mode:'READ_ONLY_PILOT',rows:rows};
}
function pilotGrid_(ss,key,cols){
 const s=sheet_(ss,key),n=Math.min(Math.max(s.getLastRow(),1),1000);
 return s.getRange(1,1,n,cols).getDisplayValues();
}
// Called only after a valid team session. PILOT_ENABLED must be YES (set by the institution after approval).
function pilotList_(id){
 if(P().getProperty('PILOT_ENABLED')!=='YES')throw Error('NOT_CONFIGURED');
 const ss=db_();
 return pilotRoute_({recipients:pilotGrid_(ss,'RECIPIENTS',13),teams:pilotGrid_(ss,'VOLUNTEERS',9),assignments:pilotGrid_(ss,'ASSIGNMENTS',9)},id);
}

/** Institution editor only. Read-only readiness check; never output names, addresses, or codes. */
function auditPilotReadiness_(){
 adminIdentity_();const p=P(),id=p.getProperty('SPREADSHEET_ID');if(!id)throw Error('NOT_CONFIGURED');
 const ss=SpreadsheetApp.openById(id),d={recipients:pilotGrid_(ss,'RECIPIENTS',13),teams:pilotGrid_(ss,'VOLUNTEERS',9),assignments:pilotGrid_(ss,'ASSIGNMENTS',9)};
 const errors=[],counts=[];let r,t,a;
 try{r=pilotRecords_(d.recipients,'recipients');t=pilotRecords_(d.teams,'teams');a=pilotRecords_(d.assignments,'assignments');}catch(_){Logger.log('SCHEMA_ERROR: header, duplicate ID or demo row');return 'SCHEMA_ERROR';}
 if(r.length!==35)errors.push('RECIPIENT_COUNT_CHANGED');if(t.length!==5)errors.push('TEAM_COUNT_CHANGED');if(a.length!==35)errors.push('ASSIGNMENT_COUNT_CHANGED');
 for(let i=1;i<=5;i++){const team='TEAM-'+String(i).padStart(2,'0');try{const out=pilotRoute_(d,team);counts.push({team:team,count:out.rows.length});if(out.rows.length!==7)errors.push(team+': COUNT_CHANGED');}catch(_){errors.push(team+': SCHEMA_OR_ACCESS_ERROR');}}
 const assigned=new Set(a.map(x=>pilotClean_(x[2])));if(assigned.size!==r.length||r.some(x=>!assigned.has(pilotClean_(x[0]))))errors.push('RECIPIENT_COVERAGE');
 const result={recipients:r.length,teams:t.length,assignments:a.length,counts:counts,errors:errors,ready:errors.length===0};Logger.log(JSON.stringify(result));return JSON.stringify(result);
}
