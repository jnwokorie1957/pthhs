/** Agent-friendly caller. Firebase tokens stay in environment memory, never arguments. */
import {readFile} from 'node:fs/promises';
const args=process.argv.slice(2),option=name=>{const index=args.indexOf(name);return index<0?undefined:args[index+1]},demo=args.includes('--demo'),route=option('--path')||'/readiness',method=option('--method')||'GET';
if(!route.startsWith('/')||route.includes('://')||route.includes('#')||!['GET','POST'].includes(method))throw Error('Use a relative communications path and GET or POST');
const token=process.env.PTHHS_ID_TOKEN||'';
if(!demo&&!token){console.log(JSON.stringify({ok:false,state:'authentication_required',action:'Sign in with the agency-approved Firebase identity. Supply a short-lived Firebase ID token in PTHHS_ID_TOKEN; do not put tokens in files, Git, command arguments or chat.'},null,2));process.exitCode=2;}
else{
 const bodyPath=option('--body-file');const body=bodyPath?await readFile(bodyPath,'utf8'):method==='POST'?'{}':undefined;
 if(body&&Buffer.byteLength(body)>24000)throw Error('Body exceeds communications request limit');if(body)JSON.parse(body);
 const origin=demo?'http://127.0.0.1:4188/api/communications':'https://pthhs.net/primetime/api/communications';
 const response=await fetch(origin+route,{method,redirect:'error',signal:AbortSignal.timeout(120000),headers:{...(demo?{}:{Authorization:'Bearer '+token,'X-Primetime-Data-Mode':'live'}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body}:{})});
 const result=await response.json();console.log(JSON.stringify(result,null,2));if(!response.ok)process.exitCode=1;
}
