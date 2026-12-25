// 배달팀 화면(index.html)이 쓰는 CSS 여러 개를 app.css 하나로 합친다. 요청 수를 줄여 첫 화면을 빨리 띄우기 위해서다.
// 순서가 곧 우선순위이므로 바꾸지 말 것. 원본을 고친 뒤 `node tools/build-css.mjs`, CI는 `--check`로 최신인지 본다.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
export const ORDER=['style.css','bright.css','weather.css','admin.css','master.css','ops.css','ops-v2.css','ops-v16.css','master-v17.css','ops-v18.css','design-v20.css','v30.css','v31.css','v32.css','v33.css','v34.css','v35.css','v36.css','v37.css','v38.css','v39.css'];
export function build(){
 const parts=ORDER.map(f=>{const css=readFileSync(join(root,f),'utf8').replace(/\/\*[\s\S]*?\*\//g,'').split('\n').map(l=>l.trim()).filter(Boolean).join('\n');return '/* '+f+' */\n'+css;});
 return '/* 자동 생성 파일: tools/build-css.mjs로 만든다. 직접 고치지 말 것. */\n'+parts.join('\n')+'\n';
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const out=build(),file=join(root,'app.css');
 if(process.argv.includes('--check')){let cur='';try{cur=readFileSync(file,'utf8');}catch{}if(cur!==out){console.error('app.css가 원본 CSS와 다릅니다. node tools/build-css.mjs 를 실행해 주세요.');process.exit(1);}console.log('app.css 최신');}
 else{writeFileSync(file,out);console.log('app.css '+Buffer.byteLength(out)+' bytes');}
}
