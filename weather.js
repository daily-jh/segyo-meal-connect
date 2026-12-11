(function(){
'use strict';
const API='https://api.open-meteo.com/v1/forecast?latitude=37.1498&longitude=127.0772&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,weather_code,precipitation_probability,wind_speed_10m,is_day&timezone=Asia%2FSeoul&forecast_days=1';
function condition(c,day){if(c==null||!Number.isFinite(c))return ['—','정보 없음'];if(c===0)return [day===0?'☾':'☀','맑음'];if(c<=2)return [day===0?'☁':'⛅','구름 조금'];if(c===3)return ['☁','흐림'];if(c<=48)return ['🌫','안개'];if(c===71||c===73||c===75||c===77||c===85||c===86)return ['❄','눈'];if(c>=95)return ['⛈','뇌우'];return ['☔','비·강수'];}
const fmt=(v,s='°')=>typeof v==='number'&&Number.isFinite(v)?Math.round(v)+s:'—';
function el(tag,t,cls){const x=document.createElement(tag);x.textContent=t;if(cls)x.className=cls;return x;}
let busy=false,last=0,lastDate='';
async function load(){
 const root=document.getElementById('weather');if(!root||busy)return;busy=true;
 const status=root.querySelector('[data-weather-status]'),current=root.querySelector('[data-weather-current]'),hours=root.querySelector('[data-weather-days]'),refresh=root.querySelector('[data-weather-refresh]');
 refresh.disabled=true;status.textContent='날씨 조회 중…';
 try{
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);let data;
  try{const res=await fetch(API,{signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok)throw Error('HTTP');data=await res.json();}finally{clearTimeout(timeout)}
  const c=data.current,h=data.hourly;
  if(!c||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(c.time)||!Number.isFinite(c.temperature_2m)||!Array.isArray(h?.time)||!['weather_code','temperature_2m','precipitation_probability','wind_speed_10m','is_day'].every(k=>Array.isArray(h[k])&&h[k].length===h.time.length))throw Error('invalid forecast');
  const date=c.time.slice(0,10),nowHour=Number(c.time.slice(11,13));
  const rows=h.time.map((t,i)=>({t,i})).filter(({t})=>typeof t==='string'&&t.startsWith(date+'T')&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):00$/.test(t)).sort((a,b)=>a.t.localeCompare(b.t));
  if(rows.length!==24||new Set(rows.map(r=>r.t)).size!==24)throw Error('incomplete day');
  const [ico,name]=condition(c.weather_code,c.is_day);
  current.replaceChildren(el('strong',ico+' '+fmt(c.temperature_2m,'°C')+' · '+name),el('p','체감 '+fmt(c.apparent_temperature,'°C')+' · 바람 '+fmt(c.wind_speed_10m,' km/h')));
  const oldScroll=hours.scrollLeft;
  hours.replaceChildren();
  let active=null;
  rows.forEach(({t,i})=>{
   const hour=Number(t.slice(11,13)),[icon,label]=condition(h.weather_code[i],h.is_day[i]);
   const item=el('div','','weather-day');item.dataset.hour=String(hour);if(hour>=12&&hour<=17)item.dataset.delivery='true';
   if(hour===nowHour){item.dataset.now='true';item.setAttribute('aria-current','time');active=item;}
   item.append(el('small',hour===nowHour?'현재 · '+hour+'시':hour+'시','weather-hour'),el('span',icon+' '+label,'weather-condition'),el('b',fmt(h.temperature_2m[i],'°C')),el('small','강수 '+fmt(h.precipitation_probability[i],'%')),el('small','바람 '+fmt(h.wind_speed_10m[i],' km/h')));
   hours.append(item);
  });
  if(lastDate!==date&&active){hours.scrollLeft=active.offsetLeft-hours.offsetLeft;}else{hours.scrollLeft=oldScroll;}
  lastDate=date;last=Date.now();status.textContent=date.replaceAll('-','.')+' · '+c.time.slice(11,16)+' KST · 모델 기반 예보';
 }catch(_){current.replaceChildren();hours.replaceChildren();lastDate='';status.textContent='날씨 정보를 불러오지 못했습니다. 다시 조회해 주세요.';}
 finally{busy=false;refresh.disabled=false;}
}
function start(){const root=document.getElementById('weather');if(!root)return;root.querySelector('[data-weather-refresh]').addEventListener('click',load);load();setInterval(()=>{if(!document.hidden)load()},900000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-last>900000)load()});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
