import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(process.env.FIELD_VISITS_SCRIPT || new URL('../public/assets/workforce-field-visits.js',import.meta.url),'utf8');
const importExpression=source.match(/import\(["']\/assets\/workforce-authorization-extract\.js["']\)/)?.[0];
assert.ok(importExpression);
assert.equal(source.split(importExpression).length,2);
// Stub the extractor module boundary; exercise the remaining served controller unchanged.
const runtime=source.replace(importExpression,'importExtractor()');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const walk=e=>[e,...e.children.flatMap(walk)];
class Element {
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.hidden=false;this.checked=false;this.disabled=false;this._text='';}
 append(...items){for(const child of items){child.parent=this;this.children.push(child);}}
 prepend(...items){for(const child of items)child.parent=this;this.children.unshift(...items);}
 replaceChildren(...items){this.children=[];this._text='';this.append(...items);}
 set textContent(value){this._text=String(value);this.children=[];}
 get textContent(){return this._text+this.children.map(e=>e.textContent).join(' ');}
 set value(value){this._value=value;}
 get value(){return this._value??(this.tagName==='SELECT'?this.children[0]?.value:'')??'';}
 get firstChild(){return this.children[0];}
 get childElementCount(){return this.children.length;}
 setAttribute(k,v){this.attrs[k]=v;}
 querySelectorAll(selector){return walk(this).slice(1).filter(e=>selector.split(',').some(s=>s.startsWith('#')?e.id===s.slice(1):s==='input:checked'?e.tagName==='INPUT'&&e.checked:s.startsWith('[value=')?e.value===s.slice(7,-1):e.tagName===s.toUpperCase()));}
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
 reportValidity(){return true;}
 get elements(){return {namedItem:name=>walk(this).find(e=>e.name===name)};}
 scrollIntoView(){}
}
const templates={orientation:{title:'Synthetic orientation',description:'Synthetic test record',fields:{purpose:'Visit purpose'},requiredFields:['purpose']},upload:{title:'Synthetic upload',description:'Synthetic test attachment',fields:{}}};
const record=(id,client='Synthetic A',kind='orientation')=>({id,state:'draft',revision:1,contentSha256:'synthetic',data:{office:'office-a',clientName:client,memberId:'SYNTHETIC-'+id,caregiverName:'Synthetic caregiver',visitDate:'2026-11-13',kind,fields:{},pages:[],requiredSigners:['staff'],signatures:[]}});
function setup(handler=async()=>undefined,{formWorkflow=false}={}){
 const root=new Element(),events=new Map(),calls=[],previews=[],mappings=[],admissions=[],clientSelections=[];let workflowOptions=null;
 root.id='field-visits-root';
 const api=async(path,body,blob)=>{calls.push({path,body,blob});const result=await handler(path,body,blob);if(result!==undefined)return result;if(path.endsWith('/templates'))return {templates};if(path.includes('?office='))return {items:[{id:'record-a',state:'draft',clientName:'Synthetic A',kind:'orientation',visitDate:'2026-11-13'}],next:null};if(body)return record('saved',body.data.clientName,body.data.kind);return record('record-a');};
 const document={getElementById:id=>id===root.id?root:null,createElement:tag=>new Element(tag),addEventListener:(name,fn)=>events.set(name,fn)};
 const window={};if(formWorkflow)window.WorkforceFormWorkflow={mount:(_target,options)=>{workflowOptions=options;return {selectClient(client){clientSelections.push(client);options.onClientChange?.();},focus(){},setTemplates(){}};}};
 const context=vm.createContext({window,document,workforceApi:api,location:{hash:''},URL:{revokeObjectURL(){}},AbortController,Intl,Date,crypto:{randomUUID:()=> 'new-record'},FormData:class{constructor(form){this.form=form;}*[Symbol.iterator](){for(const e of walk(this.form))if(e.name&&!e.disabled&&e.type!=='checkbox')yield[e.name,e.value];}},WorkforceAdmissionLibrary:{mount:async(target,options)=>{admissions.push(options);}},WorkforceSignatureFields:{mount:(target,options)=>mappings.push(options)},WorkforceSignature:{mount:()=>({get:()=>({kind:'synthetic'})})},WorkforcePrivatePdf:{show:async(...args)=>{previews.push(args);return true;}},importExtractor:async()=>({extractAuthorization:async(file,progress,signal)=>{file.progress=progress;file.signal=signal;return file.pending;}})});
 vm.runInContext(runtime,context);
 const button=text=>{const b=walk(root).find(e=>e.tagName==='BUTTON'&&e.textContent===text);assert.ok(b,'Missing button: '+text);return b;};
 const field=name=>{const f=walk(root).find(e=>e.name===name);assert.ok(f,'Missing field: '+name);return f;};
 const form=()=>walk(root).find(e=>e.tagName==='FORM');
 const status=()=>walk(root).find(e=>e.attrs.role==='status')?.textContent||'';
 const office=()=>walk(root).find(e=>e.tagName==='SELECT'&&!e.name);
 const start=async()=>{events.get('workforce-session')({detail:{grant:{offices:['office-a','office-b'],permissions:['field_visits.manage']}}});await window.WorkforceFieldVisits.show('fieldvisits');await tick();await tick();};
 const newRecord=()=>button('Manual form').onclick();
 const submit=async()=>{form().onsubmit({preventDefault(){}});await tick();await tick();};
 return {root,calls,previews,mappings,admissions,clientSelections,changeWorkflowClient(client){clientSelections.push(client);workflowOptions.onClientChange?.();},prepareClient:window.WorkforceFieldVisits.prepareClient,start,newRecord,button,field,office,submit,status,events};
}

test('a single scheduled client seeds a new supervisory visit and a saved override survives a refreshed schedule',async()=>{
 const item={id:'3',name:'Scheduled member',memberId:'M3'},other={id:'4',name:'Alternative member',memberId:'M4'};
 let candidates=[item];const s=setup((path,body)=>{
  if(path.endsWith('/names'))return {items:[{id:'2',name:'Verified caregiver'}]};
  if(path.endsWith('/scheduled-clients'))return {items:candidates,from:'2026-11-22',through:'2026-11-28'};
  if(body?.data)return {...record('saved'),data:{...body.data,signatures:[]}};
 });
 await s.start();s.newRecord();s.field('lookup-caregiver').value='Verified';await s.button('Find caregiver').onclick();
 s.button('Verified caregiver · 2').onclick();await tick();
 assert.equal(s.field('memberId').value,'M3');assert.equal(s.field('scheduledClientChoice').value,'3');
 candidates=[item,other];await s.button('Refresh scheduled clients').onclick();
 const select=s.field('scheduledClientChoice');select.value='4';select.onchange();await s.submit();
 const saved=s.calls.find(x=>x.body?.data).body.data;assert.equal(saved.memberId,'M4');assert.equal(saved.hhaCaregiverId,'2');
 candidates=[item];await s.button('Refresh scheduled clients').onclick();assert.equal(s.field('memberId').value,'M4');
});
test('late scheduled client results cannot overwrite a manually edited client',async()=>{
 const pending=deferred(),s=setup(path=>path.endsWith('/names')?{items:[{id:'2',name:'Verified caregiver'}]}:path.endsWith('/scheduled-clients')?pending.promise:undefined);
 await s.start();s.newRecord();s.field('lookup-caregiver').value='Verified';await s.button('Find caregiver').onclick();
 s.button('Verified caregiver · 2').onclick();const client=s.field('clientName');client.value='Chosen member';client.oninput();
 pending.resolve({items:[{id:'3',name:'Stale member',memberId:'M3'}]});await tick();assert.equal(client.value,'Chosen member');assert.equal(s.field('memberId').value,'');
});

test('a rejected initial form read displays the sign-in message and can retry without reloading',async()=>{
 let rejected=true;const s=setup(path=>{if(path.endsWith('/templates')&&rejected)throw Error('Please sign in again before accessing sensitive records.');});await s.start();assert.match(s.root.textContent,/Forms are unavailable/);assert.match(s.status(),/Please sign in again/);rejected=false;await s.button('Retry').onclick();await tick();await tick();assert.ok(s.button('Manual form'));assert.doesNotMatch(s.root.textContent,/Forms are unavailable/);
});

test('choosing a client prepares their own office and identity, then a fixed admission copy preserves mapped answers',async()=>{
 const s=setup();await s.start();await s.prepareClient({office:'office-b',name:'Fictional chosen member',memberId:'TEST-MEMBER'});assert.equal(s.office().value,'office-b');assert.equal(s.field('clientName').value,'Fictional chosen member');assert.equal(s.field('memberId').value,'TEST-MEMBER');
 s.admissions.at(-1).prepare({id:'office-b-template',title:'Fictional agency form',pages:['page'],requiredSigners:['staff'],signatureFields:[],textFields:[{id:'text_answer',label:'Care answer',source:'manual',required:true,page:0,x:.1,y:.1,width:.5,height:.1}]});assert.equal(s.field('clientName').value,'Fictional chosen member');assert.equal(s.field('kind').disabled,true);s.field('text_answer').value='Fictional completed answer';await s.submit();const payload=s.calls.filter(call=>call.body?.data).at(-1).body.data;assert.equal(payload.templateId,'office-b-template');assert.equal(payload.fields.text_answer,'Fictional completed answer');assert.equal(payload.textFields[0].id,'text_answer');
});

test('required answers prevent a signing request while incomplete drafts remain saveable',async()=>{
 const s=setup();await s.start();await s.button('Open visit').onclick();await s.button('Sign and secure this document').onclick();
 assert.match(s.status(),/Complete the required visit answers.*Visit purpose/);assert.ok(!s.calls.some(c=>c.path.endsWith('/sign')));await s.submit();assert.ok(s.calls.some(c=>c.body?.data));
});

test('uploaded signature mappings are saved with their own draft',async()=>{
 const s=setup();await s.start();s.newRecord();s.field('kind').value='upload';s.field('kind').onchange();
 const file=walk(s.root).find(e=>e.type==='file');file.files=[{pending:Promise.resolve({pages:['mapped-page']})}];await file.onchange();
 assert.equal(s.mappings.length,1);s.mappings[0].onChange([{role:'staff',page:0,x:.1,y:.6,width:.5,height:.08}]);await s.submit();
 assert.equal(s.calls.filter(c=>c.body?.data).at(-1).body.data.signatureFields[0].role,'staff');
});

test('a delayed corrected-copy response cannot replace a different editor',async()=>{
 const pending=deferred(),original={...record('record-a'),state:'signed'};
 const s=setup(path=>path.endsWith('/amend')?pending.promise:path.endsWith('/record-a')?original:undefined);await s.start();await s.button('Open visit').onclick();
 s.field('correctionReason').value='Synthetic correction';const correction=s.button('Create corrected draft').onclick();s.newRecord();s.field('clientName').value='Synthetic B';pending.resolve(record('corrected'));await correction;
 assert.equal(s.field('clientName').value,'Synthetic B');assert.doesNotMatch(s.status(),/Corrected draft created/);
});
test('a delayed save cannot replace another editor or announce its success there',async()=>{
 const pending=deferred(),s=setup((path,body)=>body?.data?pending.promise:undefined);await s.start();s.newRecord();s.field('clientName').value='Synthetic A';await s.submit();
 s.newRecord();s.field('clientName').value='Synthetic B';pending.resolve(record('saved-a'));await tick();await tick();
 assert.equal(s.field('clientName').value,'Synthetic B');assert.doesNotMatch(s.status(),/Draft saved/);
});
test('a delayed save failure cannot overwrite a later editor status',async()=>{
 const pending=deferred(),s=setup((path,body)=>body?.data?pending.promise:undefined);await s.start();s.newRecord();await s.submit();s.newRecord();
 pending.reject(Error('Synthetic earlier failure'));await tick();await tick();assert.doesNotMatch(s.status(),/earlier failure/);
});
test('a late upload and its progress cannot supply pages to a newly opened draft',async()=>{
 const pending=deferred(),s=setup();await s.start();s.newRecord();s.field('kind').value='upload';s.field('kind').onchange();
 const file=walk(s.root).find(e=>e.type==='file'),input={pending:pending.promise};file.files=[input];const upload=file.onchange();await tick();
 s.newRecord();s.field('kind').value='upload';s.field('kind').onchange();input.progress('Synthetic old progress');pending.resolve({pages:['old-record-page']});await upload;await tick();
 assert.ok(input.signal.aborted);assert.doesNotMatch(s.status(),/old progress|pages prepared/);await s.submit();
 const saved=s.calls.filter(c=>c.body?.data).at(-1);assert.ok(saved);assert.deepEqual(Array.from(saved.body.data.pages),[]);
});
test('switching upload type away and back rejects its earlier extraction',async()=>{
 const pending=deferred(),s=setup();await s.start();s.newRecord();const kind=s.field('kind');kind.value='upload';kind.onchange();
 const file=walk(s.root).find(e=>e.type==='file'),input={pending:pending.promise};file.files=[input];const upload=file.onchange();await tick();
 kind.value='orientation';kind.onchange();kind.value='upload';kind.onchange();pending.resolve({pages:['old-kind-page']});await upload;await s.submit();
 assert.deepEqual(Array.from(s.calls.filter(c=>c.body?.data).at(-1).body.data.pages),[]);
});
test('closing a record rejects its pending PDF before a preview opens',async()=>{
 const pending=deferred(),s=setup(path=>path.endsWith('/preview')?pending.promise:undefined);await s.start();await s.button('Open visit').onclick();
 const preview=s.button('Review document').onclick();s.button('Close').onclick();pending.resolve(new Blob(['synthetic-pdf']));await preview;assert.equal(s.previews.length,0);
});
test('switching office starts its own read and discards the prior office failure',async()=>{
 const pending=deferred();let initial=true;const s=setup(path=>{if(path.includes('?office=office-a')&&initial){initial=false;return pending.promise;}});
 await s.start();s.office().value='office-b';s.office().onchange();await tick();await tick();
 assert.ok(s.calls.some(c=>c.path.includes('?office=office-b')));pending.reject(Error('Synthetic prior-office failure'));await tick();await tick();assert.doesNotMatch(s.status(),/prior-office failure/);
});
test('the selected draft still saves its own uploaded pages normally',async()=>{
 const s=setup();await s.start();s.newRecord();s.field('clientName').value='Synthetic current';s.field('kind').value='upload';s.field('kind').onchange();
 const file=walk(s.root).find(e=>e.type==='file');file.files=[{pending:Promise.resolve({pages:['current-page']})}];await file.onchange();await s.submit();
 const saved=s.calls.filter(c=>c.body?.data).at(-1);assert.equal(saved.body.data.clientName,'Synthetic current');assert.deepEqual(Array.from(saved.body.data.pages),['current-page']);
 assert.match(s.status(),/Draft saved/);
});

test('finishing an old save cannot unlock a newer pending save',async()=>{
 const pending=[],s=setup((path,body)=>{if(body?.data){const request=deferred();pending.push(request);return request.promise;}});
 await s.start();s.newRecord();await s.submit();s.newRecord();s.field('clientName').value='Synthetic B';await s.submit();assert.equal(pending.length,2);
 pending[0].resolve(record('saved-a'));await tick();await s.submit();assert.equal(pending.length,2);
 pending[1].resolve(record('saved-b','Synthetic B'));await tick();await tick();assert.equal(s.field('clientName').value,'Synthetic B');
});

test('a pending record open cannot replace a newly started draft',async()=>{
 const pending=deferred(),s=setup(path=>path.endsWith('/record-a')?pending.promise:undefined);
 await s.start();const opening=s.button('Open visit').onclick();s.newRecord();s.field('clientName').value='Synthetic B';pending.resolve(record('record-a'));await opening;
 assert.equal(s.field('clientName').value,'Synthetic B');
});

test('returning to an office rejects its older list even when the office name matches again',async()=>{
 const pending=deferred();let first=true;
 const s=setup(path=>{if(path.includes('?office=office-a')){if(first){first=false;return pending.promise;}return {items:[{id:'current-a',clientName:'Synthetic current list',state:'draft',kind:'orientation',visitDate:'2026-11-13'}],next:null};}});
 await s.start();s.office().value='office-b';s.office().onchange();await tick();s.office().value='office-a';s.office().onchange();await tick();
 pending.resolve({items:[{id:'old-a',clientName:'Synthetic old list',state:'draft',kind:'orientation',visitDate:'2026-11-13'}],next:null});await tick();await tick();
 assert.match(s.root.textContent,/Synthetic current list/);assert.doesNotMatch(s.root.textContent,/Synthetic old list/);
});


for(const which of ['client','caregiver'])test('changing the '+which+' query discards its pending name matches',async()=>{
 const pending=deferred(),s=setup(path=>path.endsWith('/names')?pending.promise:undefined);await s.start();s.newRecord();
 const query=s.field('lookup-'+which);query.value='Old query';const request=s.button('Find '+which).onclick();
 query.value='New query';query.oninput?.();pending.resolve({items:[{id:'synthetic-old',name:'Obsolete lookup',memberId:'SYNTHETIC-OLD'}]});await request;
 assert.doesNotMatch(s.root.textContent,/Obsolete lookup/);
});

test('typing clears returned name matches and prevents their old selection callbacks',async()=>{
 const s=setup(path=>path.endsWith('/names')?{items:[{id:'synthetic-old',name:'Obsolete lookup',memberId:'SYNTHETIC-OLD'}]}:undefined);await s.start();s.newRecord();
 const query=s.field('lookup-client');query.value='Old query';await s.button('Find client').onclick();const old=s.button('Obsolete lookup · SYNTHETIC-OLD');
 query.value='New query';query.oninput?.();assert.doesNotMatch(s.root.textContent,/Obsolete lookup/);old.onclick();
 assert.notEqual(s.field('clientName').value,'Obsolete lookup');assert.notEqual(s.field('memberId').value,'SYNTHETIC-OLD');
});

test('a replacement name lookup proceeds while an older result cannot unlock its pending action',async()=>{
 const first=deferred(),second=deferred(),s=setup((path,body)=>path.endsWith('/names')?(body.name==='Old query'?first.promise:second.promise):undefined);await s.start();s.newRecord();
 const query=s.field('lookup-client');query.value='Old query';const a=s.button('Find client').onclick();query.value='New query';query.oninput?.();const b=s.button('Find client').onclick();
 try{
  assert.equal(s.calls.filter(c=>c.path.endsWith('/names')).length,2);
  first.resolve({items:[{id:'synthetic-old',name:'Obsolete lookup',memberId:'SYNTHETIC-OLD'}]});await a;await s.submit();
  assert.ok(!s.calls.some(c=>c.body?.data));assert.doesNotMatch(s.root.textContent,/Obsolete lookup/);
  second.resolve({items:[{id:'synthetic-current',name:'Latest lookup',memberId:'SYNTHETIC-CURRENT'}]});await b;
  s.button('Latest lookup · SYNTHETIC-CURRENT').onclick();assert.equal(s.field('clientName').value,'Latest lookup');assert.equal(s.field('memberId').value,'SYNTHETIC-CURRENT');
 }finally{first.resolve({items:[]});second.resolve({items:[]});await Promise.all([a,b]);}
});

test('returning to the same name query still rejects its earlier result',async()=>{
 const pending=deferred(),s=setup(path=>path.endsWith('/names')?pending.promise:undefined);await s.start();s.newRecord();
 const query=s.field('lookup-client');query.value='Old query';const request=s.button('Find client').onclick();
 query.value='Different query';query.oninput?.();query.value='Old query';query.oninput?.();
 pending.resolve({items:[{id:'synthetic-old',name:'Obsolete lookup',memberId:'SYNTHETIC-OLD'}]});await request;assert.doesNotMatch(s.root.textContent,/Obsolete lookup/);
});

test('an obsolete name lookup failure cannot replace the current editor notice',async()=>{
 const pending=deferred(),s=setup(path=>path.endsWith('/names')?pending.promise:undefined);await s.start();s.newRecord();
 const query=s.field('lookup-client');query.value='Old query';const request=s.button('Find client').onclick();query.value='New query';query.oninput?.();
 pending.reject(Error('Obsolete name lookup failure'));await request;assert.doesNotMatch(s.status(),/Obsolete name lookup failure/);
});


test('typing a name query does not release an unrelated pending draft save',async()=>{
 const saving=deferred(),s=setup((path,body)=>body?.data?saving.promise:undefined);await s.start();s.newRecord();await s.submit();
 const query=s.field('lookup-client');query.value='Current query';query.oninput?.();await s.submit();
 assert.equal(s.calls.filter(c=>c.body?.data).length,1);saving.resolve(record('saved-current'));await tick();await tick();
});

const preparedMember=(name,memberId)=>({id:'synthetic-'+memberId,name,memberId,office:'office-b'});
async function delayedPreparation(formWorkflow){
 const pending=deferred();let first=true;
 const s=setup(path=>{if(first&&path.includes('?office=office-b')){first=false;return pending.promise;}},{formWorkflow});
 await s.start();const older=s.prepareClient(preparedMember('Synthetic earlier member','earlier'));await tick();
 assert.ok(s.calls.some(c=>c.path.includes('?office=office-b')));
 return {s,older,finish(){pending.resolve({items:[],next:null});return older;},fail(error){pending.reject(error);return older;}};
}
for(const formWorkflow of [false,true]){
 const branch=formWorkflow?'client workflow':'manual-form fallback';
 const selected=s=>formWorkflow?s.clientSelections.at(-1)?.memberId:s.field('memberId').value;
 test(branch+': a delayed profile handoff cannot replace a newer member',async()=>{
  const f=await delayedPreparation(formWorkflow);await f.s.prepareClient(preparedMember('Synthetic latest member','latest'));
  assert.equal(selected(f.s),'latest');await f.finish();assert.equal(selected(f.s),'latest');
  assert.equal(f.s.calls.some(c=>c.body),false);
 });
 test(branch+': a delayed profile handoff cannot replace a later direct selection or draft',async()=>{
  const f=await delayedPreparation(formWorkflow);
  if(formWorkflow)f.s.changeWorkflowClient(preparedMember('Synthetic direct selection','direct'));
  else{f.s.newRecord();f.s.field('clientName').value='Synthetic direct draft';f.s.field('memberId').value='direct';}
  await f.finish();assert.equal(selected(f.s),'direct');assert.equal(f.s.calls.some(c=>c.body),false);
 });
 test(branch+': the current profile handoff still selects its member after a delayed load',async()=>{
  const f=await delayedPreparation(formWorkflow);await f.finish();assert.equal(selected(f.s),'earlier');
  assert.equal(f.s.calls.some(c=>c.body),false);
 });
 test(branch+': an older handoff failure cannot replace a newer member or escape as an unhandled rejection',async()=>{
  const f=await delayedPreparation(formWorkflow);await f.s.prepareClient(preparedMember('Synthetic latest member','latest'));
  await assert.doesNotReject(f.fail(Error('Synthetic obsolete handoff failure')));
  assert.equal(selected(f.s),'latest');assert.doesNotMatch(f.s.root.textContent,/obsolete handoff failure/);
  assert.equal(f.s.calls.some(c=>c.body),false);
 });
 test(branch+': a current handoff failure is reported without opening or saving a member form',async()=>{
  const f=await delayedPreparation(formWorkflow);await assert.doesNotReject(f.fail(Error('Synthetic current handoff failure')));
  assert.match(f.s.root.textContent,/Synthetic current handoff failure/);
  assert.equal(f.s.clientSelections.length,0);assert.equal(walk(f.s.root).some(e=>e.name==='memberId'),false);
  assert.equal(f.s.calls.some(c=>c.body),false);
 });
}
