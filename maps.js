/* Map preview uses a fixed public landmark. No actual addresses are accepted in PoC. */
(function(root){
'use strict';
const LANDMARK='경기도 오산시 수청로 192 오산세교종합사회복지관';
function previewLinks(){const q=encodeURIComponent(LANDMARK);return {naver:'https://map.naver.com/p/search/'+q,kakao:'https://map.kakao.com/link/search/'+q,tmap:'tmap://',keyword:LANDMARK};}
function buildingOnly(address){const v=String(address||'').trim();if(!v||v.length>120||/[\r\n,;@]|(?:\d{1,4}\s*동\s*\d)|(?:\d{1,4}\s*호(?:\s|$))|(?:\d+\s*층)|(?:01[016789][ -]?\d{3,4}[ -]?\d{4})/.test(v))return '';return v;}
function buildingNumber(value){const v=String(value||'').trim();return /^\d{1,4}[A-Za-z]?\s*동$/.test(v)?v.replace(/\s/g,''):'';}
function approvedLinks(row,approved){if(approved!==true||!row||row.map_allowed!==true)return null;const address=buildingOnly(row.address),raw=String(row.map_building||'').trim(),dong=buildingNumber(raw);if(!address||(raw&&!dong))return null;const keyword=[address,dong].filter(Boolean).join(' '),q=encodeURIComponent(keyword);return {naver:'https://map.naver.com/p/search/'+q,kakao:'https://map.kakao.com/link/search/'+q,tmap:'tmap://',keyword};}
const api=Object.freeze({previewLinks,buildingOnly,buildingNumber,approvedLinks});
if(typeof module==='object'&&module.exports)module.exports=api;else root.MealMaps=api;
})(typeof window==='object'?window:globalThis);