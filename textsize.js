// 글씨 크기만 이 휴대폰에 기억한다(지훈 팀장 허용, 2026-12-25). 개인정보가 아니며 값은 '', 'l', 'xl' 셋뿐이다.
// 명단·기록·접속코드·위치는 여기에도, 다른 어디에도 저장하지 않는다. 저장이 막힌 브라우저(사생활 보호 모드 등)는 조용히 넘긴다.
(function(){
 'use strict';
 var KEY='meal-text-size',OK=['','l','xl'],root=document.documentElement;
 function read(){try{var v=window.localStorage.getItem(KEY)||'';return OK.indexOf(v)>=0?v:'';}catch(_){return '';}}
 var v=read();if(v)root.dataset.text=v;
 window.MealTextSize={
  current:function(){return (root.dataset&&root.dataset.text)||'';},
  save:function(next){if(OK.indexOf(next)<0)return;try{if(next)window.localStorage.setItem(KEY,next);else window.localStorage.removeItem(KEY);}catch(_){}}
 };
})();
