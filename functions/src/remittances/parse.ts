import {createHash} from 'node:crypto';
import {WorkforceError} from '../workforce/policy.js';

export const MAX_BYTES = 4 * 1024 * 1024;
export type Adjustment = {group:string; reason:string; cents:number; quantity:string};
export interface ServiceLine { code:string; billed:number; paid:number; date:string; adjustments:Adjustment[]; remarks:string[] }
export interface Claim {reference:string; payerReference:string; status:string; billed:number; paid:number; responsibility:number|null; lines:ServiceLine[]; adjustments:Adjustment[]; remarks:string[]}
export interface Payment {payer:string; payee:string; trace:string; date:string; amount:number; direction:string; method:string; claims:Claim[]; providerAdjustments:{reason:string; reference:string; cents:number}[]; fingerprint:string}
export function invalid():never {throw new WorkforceError(422,'invalid_835');}
function required(value:string|undefined){if(!value?.trim())invalid();return value.trim();}
function money(value:string|undefined):number{
  if(!value || !/^-?(?:\d{1,12}(?:\.\d{0,2})?|\.\d{1,2})$/.test(value))invalid();
  const [whole='',fraction=''] = value.replace('-','').split('.');
  return (Number(whole)*100+Number(fraction.padEnd(2,'0')))*(value.startsWith('-')?-1:1);
}
function date(value:string|undefined){
  if(!value||!/^\d{8}$/.test(value))invalid();
  const d=value.slice(0,4)+'-'+value.slice(4,6)+'-'+value.slice(6);
  if(!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)invalid();
  return d;
}
function adjustments(fields:string[],target:Adjustment[]){
  const group=required(fields[1]);if(fields.length<4)invalid();
  for(let i=2;i<fields.length;i+=3){
    target.push({group,reason:required(fields[i]),cents:money(fields[i+1]),quantity:fields[i+2]||''});
  }
}
function payment(segments:string[][],component:string):Payment{
  const bpr=segments[1],trn=segments[2];
  if(bpr?.[0]!=='BPR'||trn?.[0]!=='TRN'||!['C','D'].includes(bpr[3]||''))invalid();
  const p:Payment={payer:'',payee:'',trace:required(trn[2]),date:date(bpr[16]),amount:money(bpr[2]),direction:bpr[3]!,method:required(bpr[4]),
    claims:[],providerAdjustments:[],fingerprint:createHash('sha256').update(JSON.stringify(segments.slice(1,-1))).digest('hex')};
  let claim:Claim|undefined,line:ServiceLine|undefined,closed=false;
  for(const fields of segments.slice(3,-1)){
    switch(fields[0]){
      case 'N1':
        if(fields[1]==='PR')p.payer=required(fields[2]||fields[4]);
        if(fields[1]==='PE')p.payee=required(fields[2]||fields[4]);
        break;
      case 'CUR': if(fields[2]!=='USD')throw new WorkforceError(422,'unsupported_835_currency');break;
      case 'CLP':
        if(closed)invalid();
        claim={reference:required(fields[1]),payerReference:fields[7]||'',status:required(fields[2]),billed:money(fields[3]),paid:money(fields[4]),responsibility:fields[5]?money(fields[5]):null,adjustments:[],lines:[],remarks:[]};
        line=undefined;p.claims.push(claim);break;
      case 'SVC':
        if(!claim)invalid();
        line={code:required(fields[1]).split(component).join(' · '),billed:money(fields[2]),paid:money(fields[3]),date:'',adjustments:[],remarks:[]};
        claim.lines.push(line);break;
      case 'CAS':
        if(!claim)invalid();adjustments(fields,(line||claim).adjustments);break;
      case 'DTM': if(line&&fields[1]==='472')line.date=date(fields[2]);break;
      case 'LQ': if(claim&&fields[2])(line||claim).remarks.push(required(fields[1])+' '+fields[2]);break;
      case 'MOA': if(claim)claim.remarks.push(...fields.slice(3,8).filter(Boolean));break;
      case 'MIA': if(claim)claim.remarks.push(...[fields[5],...fields.slice(20,24)].filter((v):v is string=>!!v));break;
      case 'PLB':
        closed=true;claim=undefined;line=undefined;
        if(fields.length<5||(fields.length-3)%2!==0)invalid();
        for(let i=3;i<fields.length;i+=2){
          const [reason,...ref]=required(fields[i]).split(component);
          p.providerAdjustments.push({reason:required(reason),reference:ref.join(component),cents:money(fields[i+1])});
        }
        break;
      case 'BPR': case 'TRN': case 'ISA': case 'GS': case 'GE': case 'IEA': case 'ST': invalid();
    }
  }
  if(!p.payer||!p.payee||(!p.claims.length&&!p.providerAdjustments.length))invalid();
  return p;
}
function count(value:string|undefined,expected:number){if(!value||!/^\d+$/.test(value)||Number(value)!==expected)invalid();}
export function parse835(input:string):Payment[]{
  if(typeof input!=='string'||Buffer.byteLength(input)>MAX_BYTES)throw new WorkforceError(413,'remittance_too_large');
  const source=input.replace(/^\uFEFF/,'').trimStart();
  if(!source.startsWith('ISA')||/[^\x20-\x7e\r\n]/.test(source))invalid();
  let pos=0,segmentCount=0;
  const payments:Payment[]=[];
  while(pos<source.length){
    const header=source.slice(pos,pos+106),sep=header[3],component=header[104],term=header[105];
    if(header.length!==106||!header.startsWith('ISA')||!sep||!term||!component||
       new Set([sep,term,component]).size!==3||/[A-Za-z0-9 ]/.test(sep+term+component))invalid();
    const next=()=>{
      if(++segmentCount>100000)throw new WorkforceError(413,'too_many_835_segments');
      const end=source.indexOf(term,pos);if(end<0)invalid();
      const raw=source.slice(pos,end);pos=end+1;while(pos<source.length&&/[\r\n]/.test(source[pos]!))pos++;
      if(!raw||raw.includes('\n')||raw.includes('\r'))invalid();
      return raw.split(sep);
    };
    const isa=next();if(isa.length!==17||isa[12]!=='00501')invalid();
    let groups=0,s=next();
    while(s[0]==='GS'){
      const gs=s;
      if(gs[1]!=='HP'||gs[8]!=='005010X221A1')throw new WorkforceError(422,'unsupported_835_version');
      let sets=0;s=next();
      while(s[0]==='ST'){
        const st=s;
        if(st[1]!=='835'||(st[3]&&st[3]!=='005010X221A1'))invalid();
        const segments=[st];do{s=next();segments.push(s);}while(s[0]!=='SE');
        count(s[1],segments.length);if(required(s[2])!==required(st[2]))invalid();
        payments.push(payment(segments,component));if(payments.length>100)throw new WorkforceError(413,'too_many_remittances');
        sets++;s=next();
      }
      if(!sets||s[0]!=='GE'||required(s[2])!==required(gs[6]))invalid();count(s[1],sets);groups++;s=next();
    }
    if(!groups||s[0]!=='IEA'||required(s[2])!==required(isa[13]))invalid();count(s[1],groups);
    while(pos<source.length&&/[ \r\n]/.test(source[pos]!))pos++;
  }
  if(!payments.length)invalid();
  return payments;
}
export type Filter='all'|'paid'|'adjusted'|'denied';
export function matches(claim:Claim,filter:Filter):boolean{
  if(filter==='denied')return claim.status==='4';
  if(filter==='paid')return claim.paid>0;
  if(filter==='adjusted')return !!claim.adjustments.length||claim.lines.some(l=>l.adjustments.length>0);
  return true;
}
