import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const officeToolsScript=()=>fs.readFileSync(process.env.OFFICE_TOOLS_SCRIPT||new URL('../public/assets/workforce-office-tools.js',import.meta.url),'utf8');

test('recruiting print checks one submitted application and prints only its hiring fields',async()=>{
 const elements=new Map(),events=new Map(),paths=[],printed=[];let delayed=false,resolveRequest;
 const node=()=>({value:'',textContent:'',children:[],style:{},elements:{},append(...v){this.children.push(...v);},prepend(){},replaceChildren(...v){this.children=v;if(v[0]?.value)this.value=v[0].value;},addEventListener(){},setAttribute(){},reset(){},focus(){},remove(){}});
 const el=id=>{if(!elements.has(id))elements.set(id,node());return elements.get(id);};
 const make=tag=>{const n=node();if(tag==='iframe'){n.contentDocument={createElement:node,body:node()};n.contentWindow={focus(){},print(){printed.push(n.contentDocument.body.children.map(x=>x.textContent));}};}return n;};
 const item={uid:'demo',office:'100',state:'submitted',employmentStatus:'applicant',answers:{firstName:'Fictional',lastName:'Candidate',city:'Houston',ssn:'private-value'}};
 const api=async path=>{paths.push(path);if(path.includes('/print?'))return delayed?new Promise(r=>{resolveRequest=r;}):item;return {items:[item]};};
 const window={workforceApi:api},document={body:node(),createElement:make,getElementById:el,querySelectorAll:()=>[],addEventListener:(k,f)=>events.set(k,f)};
 vm.runInNewContext(officeToolsScript(),{window,document,setInterval(){},URL:{revokeObjectURL(){}},AbortController});
 el('applicant-filter').value='all';events.get('workforce-session')({detail:{grant:{offices:['100'],permissions:['applicants.review']}}});
 window.WorkforceOfficeTools.show('applicants');await new Promise(r=>setImmediate(r));
 const all=n=>[n,...n.children.flatMap(all)],button=all(el('applicant-list')).find(n=>n.textContent==='Print submitted application');
 await button.onclick();assert.ok(paths.includes('/staff/applicants/demo/print?office=100'));assert.ok(printed[0].includes('Fictional Candidate'));assert.ok(printed[0].includes('Houston'));assert.ok(!printed[0].includes('private-value'));
 delayed=true;const pending=button.onclick();window.WorkforceOfficeTools.show('overview');resolveRequest(item);await pending;assert.equal(printed.length,1);
});

test('expiry cards use full server totals and refreshing preserves previously loaded pages',async()=>{
 const elements=new Map(),events=new Map(),requests=[];
 const node=()=>({value:'',textContent:'',children:[],hidden:false,elements:{},append(...children){this.children.push(...children);},prepend(){},replaceChildren(...children){this.children=children;if(children[0]?.value)this.value=children[0].value;},addEventListener(){},setAttribute(){},reset(){},focus(){}});
 const el=id=>{if(!elements.has(id))elements.set(id,node());return elements.get(id);};
 el('authorization-filter').value='all';
 const row=(i,bucket)=>({id:String(i),clientName:'Synthetic '+i,memberId:'TEST',payer:'Test payer',authorizationNumber:'TEST-'+i,services:'Personal assistance',endDate:bucket==='current'?'2099-12-01':'2026-11-13',startDate:'2026-01-01',renewalStatus:'not_started',bucket,days:bucket==='current'?100:1});
 const first=Array.from({length:100},(_,i)=>row(i,'current')),last=row(100,'within15');
 let unavailable=false;const api=async path=>{requests.push(path);if(unavailable)throw Error('Please sign in again.');if(path.includes('/summary'))return {counts:{expired:0,within15:1,within30:0,current:100},total:101};return path.includes('&after=')?{items:[last],next:null}:{items:[...first],next:'99'};};
 const window={workforceApi:api},document={getElementById:el,createElement:node,querySelectorAll:()=>[],addEventListener:(k,fn)=>events.set(k,fn),visibilityState:'visible'};
 const ctx=vm.createContext({window,document,URL:{revokeObjectURL(){}},setInterval(){},AbortController,console});
 vm.runInContext(officeToolsScript(),ctx);
 events.get('workforce-session')({detail:{grant:{offices:['100'],permissions:['authorizations.manage']}}});await new Promise(resolve=>setImmediate(resolve));
 assert.equal(el('authorization-count-within15').textContent,1);assert.equal(el('office-home-alert').hidden,false);assert.equal(el('authorization-list').children.length,100);assert.match(el('authorization-coverage').textContent,/cover all 101/);
 await el('authorization-more').onclick();assert.equal(el('authorization-list').children.length,101);
 await el('authorization-refresh').onclick();assert.equal(el('authorization-list').children.length,101);assert.equal(el('authorization-count-within15').textContent,1);
 unavailable=true;await el('authorization-refresh').onclick();assert.equal(el('authorization-count-within15').textContent,'—');assert.equal(el('office-home-alert').hidden,false);assert.match(el('office-home-alert-text').textContent,/unavailable.*sign in again/);
 assert.ok(requests.includes('/staff/authorizations/summary'));assert.ok(requests.includes('/staff/authorizations/summary?office=100'));
});

test('applicant search matches only first and last names, never other answers',async()=>{
 const elements=new Map(),events=new Map();const node=()=>({value:'',textContent:'',children:[],hidden:false,elements:{},append(...children){this.children.push(...children);},prepend(){},replaceChildren(...children){this.children=children;if(children[0]?.value)this.value=children[0].value;},addEventListener(){},setAttribute(){},reset(){},focus(){}}),el=id=>{if(!elements.has(id))elements.set(id,node());return elements.get(id);};el('applicant-filter').value='all';
 const window={workforceApi:async()=>({items:[{employmentStatus:'applicant',answers:{firstName:'Jane',lastName:'Smith',city:'Test city',zip:'77000',phone:'5550123'}},{employmentStatus:'applicant',answers:{firstName:'Other',lastName:'Person',email:'jane@example.invalid',job1_employer:'Jane Clinic',city:'Test city'}}],next:null})};
 const document={getElementById:el,createElement:node,querySelectorAll:()=>[],addEventListener:(key,fn)=>events.set(key,fn),visibilityState:'visible'},context=vm.createContext({window,document,URL:{revokeObjectURL(){}},setInterval(){},AbortController});vm.runInContext(officeToolsScript(),context);events.get('workforce-session')({detail:{grant:{offices:['100'],permissions:['applicants.review']}}});window.WorkforceOfficeTools.show('applicants');await new Promise(resolve=>setImmediate(resolve));
 for(const query of ['77000','5550123','example.invalid','Test city','Clinic']){el('applicant-search').value=query;el('applicant-search').oninput();assert.match(el('applicant-coverage').textContent,/Showing 0 of 2/);}
 for(const query of ['JANE','Smith','Jane Smith']){el('applicant-search').value=query;el('applicant-search').oninput();assert.match(el('applicant-coverage').textContent,/Showing 1 of 2/);}
});

const authTick=()=>new Promise(resolve=>setImmediate(resolve));
const authDeferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
const authRow=(label,office='office-a')=>({id:label,office,clientId:'client-'+office,clientName:label,memberId:'SYNTHETIC',payer:'Synthetic payer',authorizationNumber:'SYNTHETIC',services:'Synthetic service',startDate:'2026-01-01',endDate:'2099-12-01',renewalStatus:'not_started',bucket:'current',days:100,revision:1});
const authPage=(label,office='office-a')=>({items:[authRow(label,office)],next:null});
const authCounts=(count=1)=>({counts:{expired:0,within15:0,within30:0,current:count},total:count});
function authContext(handler=()=>undefined){
 const elements=new Map(),events=new Map(),calls=[];
 const make=()=>({value:'',_text:'',children:[],hidden:false,elements:{},get textContent(){return this._text+this.children.map(c=>c.textContent).join(' ');},set textContent(v){this._text=String(v);this.children=[];},append(...v){this.children.push(...v);},prepend(...v){this.children.unshift(...v);},replaceChildren(...v){this.children=v;this._text='';if(v[0]?.value)this.value=v[0].value;},before(){},addEventListener(){},setAttribute(){},reset(){},focus(){},remove(){}});
 const el=id=>{if(!elements.has(id))elements.set(id,make());return elements.get(id);};
 el('authorization-filter').value='all';
 const api=async(path,body)=>{calls.push({path,body});const result=await handler(path,body);if(result!==undefined)return result;if(path.includes('/summary'))return authCounts();if(path.endsWith('/coverage'))return {notice:'Synthetic coverage read',complete:false,currentUploadedAuthorizations:0,expired:[],future:[]};return authPage('Synthetic '+(new URL(path,'https://fixture.invalid').searchParams.get('office')||'office-a'),new URL(path,'https://fixture.invalid').searchParams.get('office')||'office-a');};
 const window={workforceApi:api},document={getElementById:el,createElement:make,querySelectorAll:()=>[],addEventListener:(type,fn)=>events.set(type,fn),visibilityState:'visible'};
 vm.runInNewContext(officeToolsScript(),{window,document,setInterval(){},URL:{revokeObjectURL(){}},AbortController});
 const session=offices=>events.get('workforce-session')({detail:{grant:{offices,permissions:['authorizations.manage']}}});
 return {el,calls,session,async start(){session(['office-a','office-b']);await authTick();await authTick();},async office(value){el('authorization-office').value=value;el('authorization-office').onchange();await authTick();await authTick();},selectClient:window.WorkforceOfficeTools.selectClient,refresh:()=>el('authorization-refresh').onclick(),more:()=>el('authorization-more').onclick(),text:id=>el(id).textContent,reads:office=>calls.filter(c=>c.path.startsWith('/staff/authorizations?office='+office)).length,noWrites:()=>assert.equal(calls.some(c=>c.body!==undefined),false)};
}
test('authorization office changes start their read without waiting for an obsolete office',async()=>{
 const old=authDeferred();let first=true;const s=authContext(path=>path==='/staff/authorizations?office=office-a'&&first?(first=false,old.promise):undefined);
 await s.start();await s.office('office-b');assert.equal(s.reads('office-b'),1);
 old.resolve(authPage('Synthetic obsolete A'));await authTick();await authTick();
 assert.match(s.text('authorization-list'),/Synthetic office-b/);assert.doesNotMatch(s.text('authorization-list'),/obsolete/);s.noWrites();
});
test('returning to the same authorization office does not accept its older request',async()=>{
 const old=authDeferred(),latest=authDeferred();let reads=0;
 const s=authContext(path=>path==='/staff/authorizations?office=office-a'?(++reads===1?old.promise:latest.promise):undefined);
 await s.start();await s.office('office-b');await s.office('office-a');
 old.resolve(authPage('Synthetic obsolete A'));await authTick();await authTick();assert.doesNotMatch(s.text('authorization-list'),/obsolete/);
 latest.resolve(authPage('Synthetic latest A'));await authTick();await authTick();assert.match(s.text('authorization-list'),/latest A/);s.noWrites();
});
test('an obsolete authorization failure cannot clear newer office rows or counts',async()=>{
 const old=authDeferred();let first=true;const s=authContext(path=>path==='/staff/authorizations?office=office-a'&&first?(first=false,old.promise):undefined);
 await s.start();await s.office('office-b');assert.match(s.text('authorization-list'),/Synthetic office-b/);
 old.reject(Error('Synthetic obsolete authorization failure'));await authTick();await authTick();
 assert.match(s.text('authorization-list'),/Synthetic office-b/);assert.equal(s.text('authorization-count-current'),'1');
 assert.doesNotMatch(s.text('authorization-status')+' '+s.text('office-home-alert-text'),/obsolete/);s.noWrites();
});
test('finishing an obsolete authorization read cannot unlock a newer pending read',async()=>{
 const old=authDeferred(),latest=authDeferred();let first=true;
 const s=authContext(path=>path==='/staff/authorizations?office=office-a'&&first?(first=false,old.promise):path==='/staff/authorizations?office=office-b'?latest.promise:undefined);
 await s.start();await s.office('office-b');assert.equal(s.reads('office-b'),1);
 old.resolve(authPage('Synthetic obsolete A'));await authTick();await s.refresh();assert.equal(s.reads('office-b'),1);
 latest.resolve(authPage('Synthetic latest B','office-b'));await authTick();await authTick();assert.match(s.text('authorization-list'),/latest B/);s.noWrites();
});
test('a superseded authorization refresh stops before its next page and summaries',async()=>{
 const pending=authDeferred();let refresh=false;const first=Array.from({length:100},(_,i)=>authRow('Synthetic A '+i));
 const s=authContext(path=>{
  if(path==='/staff/authorizations?office=office-a')return refresh?pending.promise:{items:[...first],next:'next-a'};
  if(path==='/staff/authorizations?office=office-a&after=next-a')return {items:[authRow('Synthetic final A')],next:null};
  if(path==='/staff/authorizations/summary?office=office-a')return authCounts(101);
 });
 await s.start();await s.more();const pages=s.calls.filter(c=>c.path.includes('after=next-a')).length,summaries=s.calls.filter(c=>c.path==='/staff/authorizations/summary?office=office-a').length;
 refresh=true;const stale=s.refresh();await authTick();await s.office('office-b');
 pending.resolve({items:[...first],next:'next-a'});await stale;await authTick();await authTick();
 assert.equal(s.calls.filter(c=>c.path.includes('after=next-a')).length,pages);assert.equal(s.calls.filter(c=>c.path==='/staff/authorizations/summary?office=office-a').length,summaries);s.noWrites();
});
test('a current authorization failure still marks complete counts unavailable',async()=>{
 let fail=false;const s=authContext(()=>fail?Promise.reject(Error('Synthetic current authorization failure')):undefined);
 await s.start();fail=true;await s.refresh();assert.equal(s.text('authorization-count-current'),'—');
 assert.match(s.text('authorization-status'),/current authorization failure/);assert.equal(s.el('office-home-alert').hidden,false);
 assert.doesNotMatch(s.text('authorization-list'),/Synthetic office-a/);assert.doesNotMatch(s.text('authorization-coverage'),/All uploaded records loaded/);s.noWrites();
});
test('a replacement workforce session starts its own authorization read',async()=>{
 const old=authDeferred();let first=true;const s=authContext(path=>path==='/staff/authorizations?office=office-a'&&first?(first=false,old.promise):undefined);
 await s.start();s.session(['office-b']);await authTick();await authTick();assert.equal(s.reads('office-b'),1);
 old.resolve(authPage('Synthetic obsolete session A'));await authTick();await authTick();assert.match(s.text('authorization-list'),/Synthetic office-b/);s.noWrites();
});
test('a replacement session clears prior authorization rows and counts while loading',async()=>{
 const pending=authDeferred(),s=authContext(path=>path==='/staff/authorizations?office=office-b'?pending.promise:undefined);
 await s.start();assert.match(s.text('authorization-list'),/Synthetic office-a/);
 s.session(['office-b']);assert.doesNotMatch(s.text('authorization-list'),/Synthetic office-a/);assert.equal(s.text('authorization-count-current'),'—');
 assert.doesNotMatch(s.text('authorization-coverage'),/All uploaded records loaded/);
 pending.resolve(authPage('Synthetic fresh session B','office-b'));await authTick();await authTick();assert.match(s.text('authorization-list'),/fresh session B/);s.noWrites();
});
test('member-profile authorization handoff clears the preceding office count before loading',async()=>{
 const pending=authDeferred(),s=authContext(path=>path==='/staff/authorizations?office=office-b'?pending.promise:undefined);
 await s.start();s.selectClient({id:'client-office-b',office:'office-b',name:'Synthetic selected B'});await authTick();
 assert.equal(s.text('authorization-count-current'),'—');assert.equal(s.reads('office-b'),1);
 assert.doesNotMatch(s.text('authorization-coverage'),/All uploaded records loaded/);
 pending.resolve(authPage('Synthetic selected B','office-b'));await authTick();await authTick();assert.equal(s.text('authorization-count-current'),'1');s.noWrites();
});

test('a successful empty authorization read remains distinct from an unavailable read',async()=>{
 const s=authContext(path=>path.includes('/summary')?authCounts(0):{items:[],next:null});await s.start();
 assert.equal(s.text('authorization-count-current'),'0');assert.match(s.text('authorization-list'),/No authorizations uploaded yet/);
 assert.match(s.text('authorization-coverage'),/All uploaded records loaded/);assert.match(s.text('authorization-coverage'),/all 0 uploaded/);s.noWrites();
});
