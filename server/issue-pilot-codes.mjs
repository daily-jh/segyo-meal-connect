import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {issueCode,digest} from './pilot-core.mjs';
const dir=process.argv[2];if(!dir)throw Error('Specify private directory outside repo');
await mkdir(resolve(dir),{recursive:true,mode:0o700});
const codes=Object.fromEntries(Array.from({length:5},(_,i)=>['TEAM-0'+(i+1),issueCode()]));
await writeFile(resolve(dir,'team-codes.json'),JSON.stringify(codes,null,2),{mode:0o600,flag:'wx'});
await writeFile(resolve(dir,'team-hashes.json'),JSON.stringify(Object.fromEntries(Object.entries(codes).map(([k,v])=>[k,digest(v)])),null,2),{mode:0o600,flag:'wx'});
console.log('Five codes issued into private files; no values printed.');
