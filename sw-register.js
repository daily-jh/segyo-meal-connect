// 서비스 워커는 https에서만 켠다. 브라우저 저장 공간에는 아무것도 적지 않는다.
(function(){if(!('serviceWorker' in navigator)||location.protocol!=='https:')return;window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js',{scope:'./'}).catch(function(){});});})();
