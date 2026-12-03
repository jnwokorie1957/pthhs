import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parse835} from '../functions/lib/remittances/parse.js';
import {importKey,reviewPage} from '../functions/lib/remittances/store.js';

const project=fileURLToPath(new URL('../',import.meta.url));
const root=path.join(project,'public');
const sample=await fs.readFile(path.join(project,'functions/test-fixtures/synthetic-hha-export.835'),'utf8');
const payments=parse835(sample),id=importKey(payments);
const html=await fs.readFile(path.join(root,'primetime/workforce.html'),'utf8');
const page=html.replace(/<script\b[\s\S]*?<\/script>/gi,'').replace('</body>',
  '<script defer src="/assets/workforce-contract.js"></script><script defer src="/assets/workforce-management.js"></script><script defer src="/demo.js"></script></body>');
const allowed=new Set([...page.matchAll(/(?:href|src|data-script|data-style)="(\/[^"?#]+)/g)].map(m=>m[1]));
const demo='('+function preview(fixture,receiptId){
  let imported=false,at='';
  const panel=document.getElementById('remittance-panel');
  const office='Houston (training)';
  window.workforceApi=async(path,data)=>{
    if(data.office!==office)throw Error('Unknown training office.');
    if(path.endsWith('/list'))return {items:imported?[{id:receiptId,at,payments:1,claims:3}]:[],next:null};
    if(path.endsWith('/import')){
      if(data.edi.replace(/\r\n/g,'\n').trim()!==fixture.replace(/\r\n/g,'\n').trim())throw Error('This local walkthrough accepts only the synthetic sample export.');
      const duplicate=imported;if(!imported)at=new Date().toISOString();imported=true;return {id:receiptId,duplicate};
    }
    if(path.endsWith('/review')&&imported&&data.id===receiptId){
      const response=await fetch('/sample-review?filter='+encodeURIComponent(data.filter));return response.json();
    }
    throw Error('Unavailable in this training view.');
  };
  new MutationObserver(()=>{
    const file=panel.querySelector('input[type=file]');
    if(!file||panel.querySelector('[data-sample]'))return;
    const pick=document.createElement('button');pick.type='button';pick.className='manager-secondary';pick.dataset.sample='true';
    pick.textContent='Choose training sample';pick.onclick=()=>{
      const transfer=new DataTransfer();transfer.items.add(new File([fixture],'synthetic-hha-export.835',{type:'text/plain'}));
      file.files=transfer.files;file.dispatchEvent(new Event('change',{bubbles:true}));
    };
    file.parentElement.after(pick);
  }).observe(panel,{subtree:true,childList:true});
  document.querySelector('.manager-eyebrow').textContent='Phase 2 training · Synthetic data';
  document.getElementById('staff-workspace').hidden=false;
  document.dispatchEvent(new CustomEvent('workforce-session',{detail:{uid:'training-office-staff',grant:{active:true,role:'office',offices:[office],permissions:['remittances.read','remittances.import']},release:{modules:['remittances']}}}));
  document.querySelector('[data-manager-go="remittances"]').click();
}.toString()+')('+JSON.stringify(sample)+','+JSON.stringify(id)+');';
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=http.createServer(async(req,res)=>{
  try{
    if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host||'')||req.method!=='GET'){res.writeHead(403).end();return;}
    const url=new URL(req.url,'http://localhost'),route=url.pathname;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'");
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    if(route==='/workforce'||route==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(page);return;}
    if(route==='/demo.js'){res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8'}).end(demo);return;}
    if(route==='/sample-review'){
      const filter=url.searchParams.get('filter');
      if(!['all','paid','adjusted','denied'].includes(filter)){res.writeHead(400).end();return;}
      res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(reviewPage(payments,filter,0,0)));return;
    }
    if(!allowed.has(route)||!types[path.extname(route)]){res.writeHead(404).end();return;}
    const bytes=await fs.readFile(path.join(root,route));
    res.writeHead(200,{'Content-Type':types[path.extname(route)]}).end(bytes);
  }catch{res.writeHead(500).end();}
});
server.listen(Number(process.env.REMITTANCE_PREVIEW_PORT||4196),'127.0.0.1');
