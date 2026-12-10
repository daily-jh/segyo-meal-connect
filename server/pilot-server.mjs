import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {createSign} from 'node:crypto';
import {pilotRoute,matchCode,sessionStore} from './pilot-core.mjs';
const env=process.env,origin='https://daily-jh.github.io',sessions=sessionStore(),limits=new Map();
const enabled=env.PILOT_ENABLED==='YES';
let access=null;
const b64=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
async function token(){
 if(access&&access.exp>Date.now()+60000)return access.value;
 const sa=JSON.parse(await readFile(env.GOOGLE_APPLICATION_CREDENTIALS,'utf8')),now=Math.floor(Date.now()/1000);
 const unsigned=b64({alg:'RS256',typ:'JWT'})+'.'+b64({iss:sa.client_email,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
 const signature=createSign('RSA-SHA256').update(unsigned).sign(sa.private_key,'base64url');
 const res=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:unsigned+'.'+signature}),signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error('SOURCE_UNAVAILABLE');const v=await res.json();if(!v.access_token)throw Error('SOURCE_UNAVAILABLE');access={value:v.access_token,exp:Date.now()+Number(v.expires_in)*1000};return access.value;
}
async function source(){
 if(!/^[A-Za-z0-9_-]{20,}$/.test(env.SHEET_ID||''))throw Error('SOURCE_UNAVAILABLE');
 const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/'+env.SHEET_ID+'/values:batchGet');
 for(const range of ["'대상자관리'!A1:M1000","'봉사자관리'!A1:I1000","'배달배정'!A1:I1000"])url.searchParams.append('ranges',range);url.searchParams.set('valueRenderOption','FORMATTED_VALUE');
 const res=await fetch(url,{headers:{Authorization:'Bearer '+await token()},signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error('SOURCE_UNAVAILABLE');const a=(await res.json()).valueRanges;if(a?.length!==3)throw Error('SOURCE_UNAVAILABLE');return {recipients:a[0].values,teams:a[1].values,assignments:a[2].values};
}
async function hashes(){return JSON.parse(await readFile(env.TEAM_CODE_HASH_FILE,'utf8'));}
function throttle(ip){const now=Date.now();for(const [k,v] of limits)if(v.until<now)limits.delete(k);if(limits.size>10000)return false;const r=limits.get(ip)||{n:0,until:now+300000};r.n++;limits.set(ip,r);return r.n<=12;}
async function body(req){let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>4096)throw Error('INVALID_REQUEST');}try{return JSON.parse(raw);}catch{throw Error('INVALID_REQUEST');}}
function reply(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private','Pragma':'no-cache','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));}
const server=http.createServer(async(req,res)=>{
 const site=req.headers.origin;if(site&&site!==origin)return reply(res,403,{ok:false,error:'FORBIDDEN'});
 if(site===origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');}
 if(req.url!=='/meal-pilot/api')return reply(res,404,{ok:false,error:'NOT_FOUND'});
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
 if(req.method!=='POST')return reply(res,405,{ok:false,error:'INVALID_REQUEST'});
 if(!enabled)return reply(res,503,{ok:false,error:'NOT_CONFIGURED'});
 try{const q=await body(req);if(!q||typeof q.action!=='string')throw Error('INVALID_REQUEST');
 if(q.action==='auth.login'){const ip=String(req.socket.remoteAddress||'unknown')+'|'+String(req.headers['x-forwarded-for']||'').split(',').at(-1).trim().slice(0,80);if(!throttle(ip))return reply(res,429,{ok:false,error:'LOCKED'});const h=await hashes(),id=matchCode(q.code,h);if(!id)return reply(res,401,{ok:false,error:'AUTH_FAILED'});const data=pilotRoute(await source(),id);return reply(res,200,{ok:true,data:{token:sessions.issue(id,h[id]),...data}});}
 if(q.action==='auth.logout'){sessions.revoke(q.token);return reply(res,200,{ok:true,data:{done:true}});}
 if(!['delivery.list','pilot.list'].includes(q.action))throw Error('FORBIDDEN');const id=sessions.get(q.token,await hashes());if(!id)return reply(res,401,{ok:false,error:'AUTH_REQUIRED'});return reply(res,200,{ok:true,data:pilotRoute(await source(),id)});
 }catch(e){const code=['FORBIDDEN','SCHEMA_ERROR','SOURCE_UNAVAILABLE','INVALID_REQUEST'].includes(e.message)?e.message:'SERVER_ERROR';return reply(res,code==='FORBIDDEN'?403:code==='INVALID_REQUEST'?400:503,{ok:false,error:code});}
});
server.requestTimeout=20000;server.headersTimeout=10000;server.listen(Number(env.PORT||8792),'127.0.0.1');
