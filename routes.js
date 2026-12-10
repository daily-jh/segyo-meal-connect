/* Route planner: synthetic demonstration; no external requests or personal information. */
(function(root){
'use strict';
const stops=[
{id:'D-A1',name:'가상대상자 가',address:'가상로 100',detail:'가상아파트 101동 101호',map_building:'101동',phone:'연락처 시연',note:'방문 전 연락',qty:1,version:1,status:'PENDING',publicPlace:'오산시청',x:2,y:1,zone:'가상 A단지'},
{id:'D-A2',name:'가상대상자 나',address:'가상로 200',detail:'가상아파트 102동 202호',map_building:'102동',phone:'연락처 시연',note:'부재 시 담당자 확인',qty:1,version:1,status:'PENDING',publicPlace:'오산역',x:4,y:2,zone:'가상 B단지'},
{id:'D-A3',name:'가상대상자 다',address:'가상로 300',detail:'가상아파트 103동 303호',map_building:'103동',phone:'연락처 시연',note:'벨을 눌러 주세요',qty:2,version:1,status:'PENDING',publicPlace:'물향기수목원',x:1,y:3,zone:'가상 C단지'},
{id:'D-A4',name:'가상대상자 라',address:'가상로 400',detail:'가상아파트 101동 404호',map_building:'101동',phone:'연락처 시연',note:'대면 전달 우선',qty:1,version:1,status:'PENDING',publicPlace:'오산시청',x:2,y:1.1,zone:'가상 A단지'},
{id:'D-A5',name:'가상대상자 마',address:'가상로 500',detail:'가상아파트 104동 505호',map_building:'104동',phone:'연락처 시연',note:'방문 전 연락',qty:1,version:1,status:'PENDING',publicPlace:'오산문화예술회관',x:5,y:4,zone:'가상 D단지'}];
const origin={id:'CENTER',name:'복지관 출발',x:0,y:0};
const modes=['distance','time','traffic'];
function copyStops(){return stops.map(x=>({...x}));}
function demoLeg(a,b){if(a.id===b.id)return {km:0,min:0,trafficMin:0};const km=Math.max(.1,Math.hypot(a.x-b.x,a.y-b.y)*.72),min=km*2.8+1,trafficMin=min+((a.x+b.y)%3)*1.6;return {km,min,trafficMin};}
function value(leg,mode){const k=mode==='distance'?'km':mode==='time'?'min':'trafficMin';const n=leg&&leg[k];if(!Number.isFinite(n)||n<0)throw Error('MISSING_ROUTE_DATA');return n;}
function total(order,leg=demoLeg,start=origin,returnToCenter=false){let prev=start;const sum={km:0,min:0,trafficMin:0};for(const p of [...order,...(returnToCenter?[origin]:[])]){const l=leg(prev,p);for(const k of Object.keys(sum)){if(!Number.isFinite(l[k])||l[k]<0)throw Error('MISSING_ROUTE_DATA');sum[k]+=l[k];}prev=p;}return sum;}
function optimize(input,mode='distance',leg=demoLeg,start=origin,returnToCenter=false){if(!modes.includes(mode))throw Error('INVALID_MODE');if(new Set(input.map(p=>p.id)).size!==input.length)throw Error('DUPLICATE_STOP');let remaining=input.slice(),order=[],prev=start;while(remaining.length){remaining.sort((a,b)=>value(leg(prev,a),mode)-value(leg(prev,b),mode)||a.id.localeCompare(b.id));prev=remaining.shift();order.push(prev);}const score=a=>value(total(a,leg,start,returnToCenter),mode);let best=score(order);for(let pass=0;pass<4;pass++){let improved=false;for(let i=0;i<order.length;i++)for(let j=i+1;j<order.length;j++){const candidate=[...order.slice(0,i),...order.slice(i,j+1).reverse(),...order.slice(j+1)],s=score(candidate);if(s+1e-8<best){order=candidate;best=s;improved=true;}}if(!improved)break;}if(score(input)<best)order=input.slice();return order;}
function move(order,id,delta){const a=order.slice(),i=a.findIndex(x=>x.id===id),j=i+delta;if(i>=0&&j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]];return a;}
function pendingOnly(rows){return rows.filter(x=>x.status==='PENDING');}
function publicLinks(id){const stop=stops.find(x=>x.id===id);if(!stop)return null;const q=encodeURIComponent(stop.publicPlace);return {naver:'https://map.naver.com/p/search/'+q,kakao:'https://map.kakao.com/link/search/'+q,tmap:'tmap://',keyword:stop.publicPlace};}
const api={copyStops,origin,modes,demoLeg,total,optimize,move,pendingOnly,publicLinks};if(typeof module==='object'&&module.exports)module.exports=api;else root.MealRoutes=Object.freeze(api);
})(typeof window==='object'?window:globalThis);