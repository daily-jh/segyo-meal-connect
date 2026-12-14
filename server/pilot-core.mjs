import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
export const digest=code=>createHash('sha256').update(String(code),'utf8').digest('hex');
export const issueCode=()=>randomBytes(32).toString('base64url');
const clean=x=>String(x??'').trim();
const positive=x=>Number.isSafeInteger(Number(x))&&Number(x)>0;
const teamId=x=>/^TEAM-\d{2,}$/.test(x);
const recipientId=x=>/^R-\d{4}-\d{3,}$/.test(x);
const headers={
 recipients:['대상자번호','대상자명','도로명주소','상세주소(동·호수)','연락처','배달 유의사항','이용 상태','수령 방식','담당 사회복지사','대체 연락처','지도용 동 번호','행정동','배달팀'],
 teams:['봉사자번호','봉사자명','배달조','활동 상태','접속코드 검증값','연락처','소속','구분','접속코드 발급 상태'],
 assignments:['배정번호','일정번호','대상자번호','봉사자번호','방문 순서','제공 수량','수정 버전','확정 상태','배달팀(원본)']
};
function records(grid,key){if(!Array.isArray(grid)||!headers[key].every((h,i)=>grid[0]?.[i]===h))throw Error('SCHEMA_ERROR');const rows=grid.slice(1).filter(r=>clean(r[0]));if(new Set(rows.map(r=>clean(r[0]))).size!==rows.length||rows.some(r=>/^(R|V|D|S)-DEMO-/.test(clean(r[0]))))throw Error('SCHEMA_ERROR');return rows;}
export const MASTER_ID='TEAM-00';
export const VISIT_ID='TEAM-90';
function visitRoute(data){
 const recipients=records(data.recipients,'recipients'),teams=records(data.teams,'teams'),t=teams.find(r=>clean(r[0])===VISIT_ID);
 if(!t||!['활동 중','활동 확인 필요'].includes(clean(t[3])))throw Error('FORBIDDEN');
 const rows=recipients.filter(r=>clean(r[6])==='이용 중'&&clean(r[7])==='내방').map(r=>{const rid=clean(r[0]);if(!recipientId(rid)||!clean(r[1]))throw Error('SCHEMA_ERROR');return {id:'V-'+rid,recipient:rid,name:clean(r[1]),phone:clean(r[4]),caution:clean(r[5]).slice(0,300),area:clean(r[11]),receipt:'내방',assignment:'확정',quantity:1};})
  .sort((a,b)=>a.recipient.localeCompare(b.recipient)).map((r,i)=>Object.assign(r,{sequence:i+1}));
 return labelled({team:clean(t[1])||'내방 수령',mode:'READ_ONLY_PILOT',visit:true,rows},data.teams,t);
}
// V3.3: 봉사자관리 J열 머리글이 '표시 이름'이면 화면에 '000 님'으로 보여 준다(gas/Pilot.gs pilotLabel_와 같은 규칙).
function label(grid,t){if(!Array.isArray(grid)||clean(grid[0]?.[9])!=='표시 이름')return '';const v=clean(t?.[9]).replace(/\s+/g,' ');if(!v||v.length>30)return '';return /님$/.test(v)?v:v+' 님';}
const labelled=(out,grid,t)=>{const l=label(grid,t);if(l)out.label=l;return out;};
const live=t=>['활동 중','활동 확인 필요'].includes(clean(t[3]));
function masterRoute(data){
 const teams=records(data.teams,'teams'),m=teams.find(r=>clean(r[0])===MASTER_ID);if(!m||!live(m))throw Error('FORBIDDEN');
 const rows=[],teamsOut=[];
 for(const t of teams.filter(t=>clean(t[0])!==MASTER_ID&&teamId(clean(t[0]))&&live(t)).sort((a,b)=>clean(a[0]).localeCompare(clean(b[0])))){let out;try{out=pilotRoute(data,clean(t[0]));}catch(e){if(!e||e.message!=='SCHEMA_ERROR')throw e;teamsOut.push({id:clean(t[0]),team:clean(t[1])||clean(t[0]),kind:clean(t[7]),count:0,problem:'SCHEMA'});continue;}const one={id:clean(t[0]),team:out.team,kind:clean(t[7]),count:out.rows.length};if(out.label)one.label=out.label;teamsOut.push(one);for(const r of out.rows){r.team=out.team;rows.push(r);}}
 return {team:clean(m[1])||'배달 마스터',mode:'READ_ONLY_PILOT',master:true,teams:teamsOut,rows};
}
export function pilotRoute(data,id){
 if(!teamId(id))throw Error('FORBIDDEN');
 if(id===MASTER_ID)return masterRoute(data);
 if(id===VISIT_ID)return visitRoute(data);
 const recipients=records(data.recipients,'recipients'),teams=records(data.teams,'teams'),assignments=records(data.assignments,'assignments');
 const t=teams.find(r=>clean(r[0])===id);if(!t||!['활동 중','활동 확인 필요'].includes(clean(t[3])))throw Error('FORBIDDEN');
 const selected=assignments.filter(a=>clean(a[3])===id&&['미확정','확정'].includes(clean(a[7])));
 const seen=new Set(),positions=new Set();
 const rows=selected.map(a=>{const rid=clean(a[2]),r=recipients.find(x=>clean(x[0])===rid),seq=Number(a[4]);
 if(!r||!recipientId(rid)||!positive(seq)||seen.has(rid)||positions.has(seq)||assignments.filter(x=>clean(x[2])===rid&&['미확정','확정'].includes(clean(x[7]))).length!==1||clean(r[12])!==clean(t[1])||clean(a[8])!==clean(t[1]))throw Error('SCHEMA_ERROR');
 seen.add(rid);positions.add(seq);if(clean(r[6])!=='이용 중'||clean(r[7])==='내방')return null;
 if(!clean(r[1])||!clean(r[2]))throw Error('SCHEMA_ERROR');
 return {id:clean(a[0]),sequence:seq,name:clean(r[1]),address:clean(r[2]),detail:clean(r[3]),phone:clean(r[4]),caution:clean(r[5]).slice(0,300),area:clean(r[11]),receipt:clean(r[7])||'확인 필요',assignment:clean(a[7]),quantity:positive(a[5])?Number(a[5]):null,building:/^\d{1,4}[A-Za-z]?\s*동$/.test(clean(r[10]))?clean(r[10]).replace(/\s/g,''):''};
 }).filter(Boolean).sort((a,b)=>a.sequence-b.sequence);
 return labelled({team:clean(t[1]),mode:'READ_ONLY_PILOT',rows},data.teams,t);
}
export function matchCode(code,hashes){
 if(typeof code!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(code)||!hashes||typeof hashes!=='object')return null;
 const supplied=Buffer.from(digest(code),'hex');let id=null;for(const [k,h] of Object.entries(hashes)){if(teamId(k)&&typeof h==='string'&&/^[a-f0-9]{64}$/.test(h)&&timingSafeEqual(supplied,Buffer.from(h,'hex'))){if(id)return null;id=k;}}
 return id;
}
export function sessionStore(now=Date.now){
 const sessions=new Map();const sweep=()=>{for(const [k,s] of sessions)if(s.expires<=now()||s.last+900000<=now())sessions.delete(k);};
 return {issue(id,hash){sweep();for(const [k,s] of sessions)if(s.id===id)sessions.delete(k);const token=issueCode();sessions.set(digest(token),{id,hash,last:now(),expires:now()+21600000});return token;},get(token,hashes){sweep();if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))return null;const key=digest(token),s=sessions.get(key);if(!s||hashes?.[s.id]!==s.hash){sessions.delete(key);return null;}s.last=now();return s.id;},revoke(token){if(typeof token==='string')sessions.delete(digest(token));}};
}
