// 기관 Apps Script에 한 번에 붙여넣을 단일 파일을 만든다: node tools/build-gas-bundle.mjs
import fs from 'node:fs';
const parts=['gas/Code.gs','gas/Pilot.gs','gas/Master.gs','gas/Setup.gs','gas/Link.gs'];
const out='// 자동 생성 파일 — 직접 수정하지 말고 gas/*.gs를 고친 뒤 node tools/build-gas-bundle.mjs 실행\n'+parts.map(f=>`// ===== ${f} =====\n`+fs.readFileSync(f,'utf8').replace(/\s+$/,'')).join('\n\n')+'\n';
if(process.argv[2]==='--check'){process.exit(fs.existsSync('gas/dist/Bundle.gs')&&fs.readFileSync('gas/dist/Bundle.gs','utf8')===out?0:1);}
fs.writeFileSync('gas/dist/Bundle.gs',out);console.log('gas/dist/Bundle.gs',out.length);
