import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const walk=e=>[e,...e.children.flatMap(walk)];
class Element{constructor(tag){this.tagName=tag;this.children=[];this._text='';this.hidden=false;this.checked=false;this.style={};this.attrs={};const set=new Set();this.classList={add:x=>set.add(x),remove:x=>set.delete(x)};}append(...items){this.children.push(...items);}prepend(...items){this.children.unshift(...items);}replaceChildren(...items){this.children=[];this._text='';this.append(...items);}set textContent(v){this._text=String(v);this.children=[];}get textContent(){return this._text+this.children.map(c=>c.textContent).join(' ');}set value(v){this._value=v;}get value(){return this._value??(this.tagName==='select'?this.children[0]?.value:'')??'';}setAttribute(k,v){this.attrs[k]=v;}focus(){}click(){this.onclick?.();}scrollIntoView(){}querySelectorAll(s){return walk(this).slice(1).filter(e=>s==='input:checked'?e.tagName==='input'&&e.checked:e.tagName===s);}getContext(){return {clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}};}}
const deferred=()=>{let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j;});return {promise,resolve,reject};};const tick=()=>new Promise(r=>setImmediate(r));
function workflow(handler,{editorContext,onClientChange}={}){const root=new Element('div'),events=new Map(),calls=[],opened=[],window={};let active=true;vm.runInNewContext(fs.readFileSync(process.env.FORM_WORKFLOW_SCRIPT || new URL('../public/assets/workforce-form-workflow.js',import.meta.url),'utf8'),{window,document:{createElement:t=>new Element(t),addEventListener:(k,f)=>events.set(k,f)},workforceApi:async(path,body)=>{calls.push({path,body});return handler(path,body);},crypto:{randomUUID:()=> 'new-draft'},Intl,Date});const api=window.WorkforceFormWorkflow.mount(root,{office:'office-a',current:()=>active,open:(record,seed)=>opened.push({record,seed}),editorContext,onClientChange}),button=text=>{const e=walk(root).find(e=>e.tagName==='button'&&e.textContent.includes(text));assert.ok(e,'Missing '+text);return e;};return {root,api,calls,opened,button,close(){active=false;events.get('workforce-session-cleared')();}};}

const savedPacket=id=>({id,createdAt:'2026-11-24T12:00:00Z',completed:false,items:[{id:id+'-document',title:'Fictional '+id+' form',state:'draft'}]});
async function packetWorkflow(handler,options){const s=workflow((path,body)=>path==='/staff/admission-packets/search'?{items:[savedPacket('first'),savedPacket('second')]}:handler(path,body),options);s.api.selectClient({office:'office-a',name:'Fictional Member',memberId:'TEST'});await tick();s.resume=walk(s.root).filter(e=>e.tagName==='button'&&e.textContent==='Resume packet');assert.equal(s.resume.length,2);return s;}

test('a slower earlier packet resume cannot replace the latest requested packet',async()=>{
 const first=deferred(),second=deferred(),s=await packetWorkflow(path=>path==='/staff/admission-packets/first'?first.promise:path==='/staff/admission-packets/second'?second.promise:{id:path.split('/').at(-1),state:'draft'});
 const old=s.resume[0].onclick(),latest=s.resume[1].onclick();second.resolve(savedPacket('second'));await latest;await tick();first.resolve(savedPacket('first'));await old;await tick();
 assert.deepEqual(s.opened.map(o=>o.record.id),['second-document']);assert.match(walk(s.root).find(e=>e.className==='form-packet-progress').textContent,/Fictional second form/);
});

test('switching form type cancels a pending packet resume before opening a document',async()=>{
 const pending=deferred(),s=await packetWorkflow(()=>pending.promise),action=s.resume[0].onclick();s.button('Client assessment').click();pending.resolve(savedPacket('first'));await action;await tick();
 assert.equal(s.opened.length,0);assert.ok(!s.calls.some(c=>c.path.startsWith('/staff/field-visits/')));assert.equal(walk(s.root).find(e=>e.className==='form-packet-progress').hidden,true);
});

test('a changed editor context cancels a pending packet resume before replacing its queue',async()=>{
 let context=1;const pending=deferred(),s=await packetWorkflow(()=>pending.promise,{editorContext:()=>context}),action=s.resume[0].onclick();context++;pending.resolve(savedPacket('first'));await action;await tick();
 assert.equal(s.opened.length,0);assert.ok(!s.calls.some(c=>c.path.startsWith('/staff/field-visits/')));assert.equal(walk(s.root).find(e=>e.className==='form-packet-progress').hidden,true);
});

test('a superseded document error cannot replace current packet status while current errors remain visible',async()=>{
 const pending=deferred();let failCurrent=false;const s=await packetWorkflow(path=>path==='/staff/admission-packets/first'?savedPacket('first'):path==='/staff/admission-packets/second'?savedPacket('second'):path.endsWith('/first-document')?pending.promise:failCurrent?Promise.reject(Error('Synthetic current read failed')):{id:'second-document',state:'draft'});
 await s.resume[0].onclick();await tick();await s.resume[1].onclick();await tick();pending.reject(Error('Synthetic superseded read failed'));await tick();
 assert.doesNotMatch(s.root.textContent,/Synthetic superseded read failed/);assert.equal(s.opened.at(-1).record.id,'second-document');failCurrent=true;await s.button('Open current document').onclick();assert.match(s.root.textContent,/Synthetic current read failed/);
});
async function selectedCaregiver(s){
 s.api.setTemplates([{id:'blank',title:'Fictional blank form',pageCount:1}]);s.api.selectClient({office:'office-a',name:'Fictional Member',memberId:'TEST'});
 const input=walk(s.root).find(e=>e.placeholder==='First or last name');input.value='First';await s.button('Find caregiver').onclick();s.button('First fictional caregiver').click();walk(s.root).find(e=>e.type==='checkbox').checked=true;return input;
}
const blank=()=>({id:'blank',office:'office-a',title:'Fictional blank form',pages:['page'],textFields:[],signatureFields:[],requiredSigners:['member','caregiver','staff']});

test('editing caregiver context cancels pending template preparation before any draft write',async()=>{
 const pending=deferred(),s=workflow(path=>path.includes('/names')?{items:[{name:'First fictional caregiver'}]}:pending.promise),input=await selectedCaregiver(s);
 const action=s.button('Prepare selected documents').onclick();input.value='Second';input.oninput();pending.resolve(blank());await action;
 assert.ok(!s.calls.some(c=>c.body?.data));assert.equal(s.opened.length,0);assert.equal(walk(s.root).find(e=>e.className==='form-packet-progress').hidden,true);
});

test('a late draft save after caregiver context changes cannot reopen the old packet',async()=>{
 const pending=deferred(),s=workflow((path,body)=>path.includes('/names')?{items:[{name:'First fictional caregiver'}]}:body?pending.promise:blank()),input=await selectedCaregiver(s);
 const action=s.button('Prepare selected documents').onclick();await tick();assert.equal(s.calls.filter(c=>c.body?.data).length,1);
 input.value='Second';input.oninput();pending.resolve({id:'new-draft',state:'draft',data:s.calls.find(c=>c.body?.data).body.data});await action;
 assert.equal(s.opened.length,0);assert.equal(walk(s.root).find(e=>e.className==='form-packet-progress').hidden,true);
});

test('a detached caregiver choice cannot replace a selection or revive its packet',async()=>{
 const s=workflow(path=>path.includes('/names')?{items:[{name:'First fictional caregiver'},{name:'Other fictional caregiver'}]}:blank());
 s.api.selectClient({office:'office-a',name:'Fictional Member',memberId:'TEST'});const input=walk(s.root).find(e=>e.placeholder==='First or last name');input.value='Fictional';await s.button('Find caregiver').onclick();
 const stale=s.button('Other fictional caregiver');s.button('First fictional caregiver').click();stale.click();
 assert.match(s.root.textContent,/Selected caregiver: First fictional caregiver/);assert.doesNotMatch(s.root.textContent,/Selected caregiver: Other fictional caregiver/);
});

test('a caregiver change hides a prepared packet and the next explicit preparation uses the new selection',async()=>{
 let name='First fictional caregiver';const s=workflow((path,body)=>path.includes('/names')?{items:[{name}]}:body?{id:'new-draft',state:'draft',data:body.data}:blank()),input=await selectedCaregiver(s);
 await s.button('Prepare selected documents').onclick();assert.equal(walk(s.root).find(e=>e.className==='form-packet-progress').hidden,false);
 input.value='Second';input.oninput();assert.equal(walk(s.root).find(e=>e.className==='form-packet-progress').hidden,true);assert.equal(s.calls.filter(c=>c.body?.data).length,1);
 name='Second fictional caregiver';await s.button('Find caregiver').onclick();s.button(name).click();await s.button('Prepare selected documents').onclick();
 const saves=s.calls.filter(c=>c.body?.data);assert.equal(saves.length,2);assert.equal(saves[0].body.data.caregiverName,'First fictional caregiver');assert.equal(saves[1].body.data.caregiverName,name);assert.equal(s.opened.at(-1).record.data.caregiverName,name);
});
test('client names are searched only on request and foreign-office results cannot be selected',async()=>{const s=workflow(async()=>({items:[{id:'1',office:'office-a',name:'Fictional Member',memberId:'TEST'},{id:'2',office:'office-b',name:'Outside Member',memberId:'OUT'}]}));assert.equal(s.calls.length,0);const input=walk(s.root).find(e=>e.placeholder==='Type the first or last name');input.value='Fictional';await s.button('Find client').onclick();assert.equal(s.calls[0].path,'/staff/clients/search');assert.ok(!s.root.textContent.includes('Outside Member'));s.button('Fictional Member · TEST').click();s.button('Client assessment').click();s.button('Prepare assessment').click();assert.equal(s.opened[0].seed.clientName,'Fictional Member');assert.equal(s.opened[0].seed.caregiverName,'');assert.deepEqual(Array.from(s.opened[0].seed.requiredSigners),['member','staff']);});
test('changing the chosen client cancels a pending admission preparation before any draft write',async()=>{const pending=deferred(),s=workflow(path=>path.startsWith('/staff/admission-templates/')?pending.promise:undefined);s.api.setTemplates([{id:'blank',title:'Fictional blank form',pageCount:1}]);s.api.selectClient({office:'office-a',name:'First fictional member',memberId:'TEST-A'});walk(s.root).find(e=>e.type==='checkbox').checked=true;const action=s.button('Prepare selected documents').onclick();s.button('Change client').click();pending.resolve({office:'office-a',requiredSigners:['member','staff']});await action;assert.ok(!s.calls.some(c=>c.path.startsWith('/staff/field-visits/')));assert.equal(s.opened.length,0);});
test('editing a client query discards delayed results and detached result selections',async()=>{let response=deferred();const s=workflow(()=>response.promise),input=walk(s.root).find(e=>e.placeholder==='Type the first or last name');input.value='First';const loading=s.button('Find client').onclick();input.value='Second';input.oninput();response.resolve({items:[{office:'office-a',name:'First Member',memberId:'OLD'}]});await loading;assert.ok(!s.root.textContent.includes('First Member'));response=deferred();const next=s.button('Find client').onclick();response.resolve({items:[{office:'office-a',name:'Second Member',memberId:'NEW'}]});await next;const detached=s.button('Second Member · NEW');input.value='Third';input.oninput();detached.click();assert.ok(!s.root.textContent.includes('Agency member ID: NEW'));assert.equal(s.opened.length,0);});
test('editing a caregiver query invalidates a previous selection callback',async()=>{const s=workflow(async()=>({items:[{name:'First Caregiver'}]}));s.api.selectClient({office:'office-a',name:'Fictional Member',memberId:'TEST'});s.button('Attendant / supervisory visit').click();const input=walk(s.root).find(e=>e.placeholder==='First or last name');input.value='First';await s.button('Find caregiver').onclick();const detached=s.button('First Caregiver');input.value='Second';input.oninput();detached.click();s.button('Prepare supervisory visit').click();assert.equal(s.opened.length,0);assert.ok(s.root.textContent.includes('Choose the caregiver'));});
test('selected admission drafts use only the chosen office, client and immutable template',async()=>{const form={id:'blank',office:'office-a',title:'Fictional blank form',pages:['page'],textFields:[],signatureFields:[],requiredSigners:['member','staff']},s=workflow((path,body)=>path.startsWith('/staff/admission-templates/')?form:{id:'new-draft',state:'draft',data:body.data});s.api.setTemplates([{id:'blank',title:form.title,pageCount:1}]);s.api.selectClient({office:'office-a',name:'Fictional Member',memberId:'TEST'});walk(s.root).find(e=>e.type==='checkbox').checked=true;await s.button('Prepare selected documents').onclick();const saved=s.calls.find(c=>c.body?.data).body.data;assert.equal(saved.clientName,'Fictional Member');assert.equal(saved.office,'office-a');assert.equal(saved.memberId,'TEST');assert.equal(saved.templateId,'blank');assert.equal(s.opened.length,1);});

test('packet membership is saved server-side and export controls appear only when all included forms are signed',async()=>{
 const form={id:'blank',office:'office-a',title:'Fictional blank form',pages:['page'],textFields:[],signatureFields:[],requiredSigners:['member','staff']};const s=workflow((path,body)=>path.endsWith('/search')?{items:[]}:path.startsWith('/staff/admission-templates/')?form:path.startsWith('/staff/admission-packets/')?{id:'packet',items:[]}:body?{id:'new-draft',state:'draft',data:body.data}:undefined);s.api.setTemplates([{id:'blank',title:form.title,pageCount:1}]);s.api.selectClient({office:'office-a',name:'Fictional Member',memberId:'TEST'});walk(s.root).find(e=>e.type==='checkbox').checked=true;await s.button('Prepare selected documents').onclick();const created=s.calls.find(call=>call.path.startsWith('/staff/admission-packets/')&&call.body?.documentIds);assert.equal(created.body.memberId,'TEST');assert.deepEqual(Array.from(created.body.documentIds),['new-draft']);assert(!s.root.textContent.includes('Download / print completed packet'));s.api.recordChanged({id:'new-draft',state:'signing'});assert(!s.root.textContent.includes('Download / print completed packet'));s.api.recordChanged({id:'new-draft',state:'signed'});assert(s.root.textContent.includes('Completed — fully signed'));assert(s.root.textContent.includes('Download / print completed packet'));
});

test('document previews hide downloading and printing until the server record is complete',async()=>{
 for(const completed of [false,true]){const root=new Element('div'),window={},lib={GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve({numPages:1,getPage:async()=>({getViewport:()=>({width:612,height:792}),render:()=>({promise:Promise.resolve()}),cleanup(){}})}),destroy:async()=>{}})};const source=fs.readFileSync(process.env.PRIVATE_PDF_SCRIPT || new URL('../public/assets/workforce-private-pdf.js',import.meta.url),'utf8').replace(/import\(["']\/assets\/authorization-reader\/pdf.mjs["']\)/,'importPdf()');vm.runInNewContext(source,{window,document:{createElement:t=>new Element(t),addEventListener(){},querySelectorAll:()=>[]},URL:{createObjectURL:()=> 'blob:synthetic'},Uint8Array,importPdf:async()=>lib});await window.WorkforcePrivatePdf.show(root,{arrayBuffer:async()=>new ArrayBuffer(1)},'test.pdf',()=>true,{allowExport:completed,completed});assert.equal(walk(root).some(e=>e.tagName==='a'&&e.download==='test.pdf'),completed);assert.equal(walk(root).some(e=>e.tagName==='button'&&e.textContent==='Print document'),completed);assert.equal(root.textContent.includes('Completed — all required signatures recorded'),completed);}
});

test('a completed packet larger than the inline viewer still offers its full PDF without rendering every page',async()=>{
 const root=new Element('div'),window={},lib={GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve({numPages:60,getPage:()=>assert.fail('Large packet should not be rendered inline')}),destroy:async()=>{}})};
 const source=fs.readFileSync(process.env.PRIVATE_PDF_SCRIPT || new URL('../public/assets/workforce-private-pdf.js',import.meta.url),'utf8').replace(/import\(["']\/assets\/authorization-reader\/pdf.mjs["']\)/,'importPdf()');vm.runInNewContext(source,{window,document:{createElement:t=>new Element(t),addEventListener(){}},URL:{createObjectURL:()=> 'blob:synthetic'},Uint8Array,importPdf:async()=>lib});await window.WorkforcePrivatePdf.show(root,{arrayBuffer:async()=>new ArrayBuffer(1)},'completed-packet.pdf',()=>true,{allowExport:true,completed:true});assert(walk(root).some(e=>e.download==='completed-packet.pdf'));assert(walk(root).some(e=>e.tagName==='a'&&e.textContent==='Open PDF for printing'&&e.target==='_blank'));
});
test('the document reader displays one page, tracks review and requires each signer field separately',async()=>{const root=new Element('div'),events=new Map(),window={},callbacks={};const pdf={numPages:3,getPage:async()=>({getViewport:()=>({width:612,height:792}),render:()=>({promise:Promise.resolve()}),cleanup(){}})},lib={GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve(pdf),destroy:async()=>{}})};const source=fs.readFileSync(process.env.PRIVATE_PDF_SCRIPT || new URL('../public/assets/workforce-private-pdf.js',import.meta.url),'utf8').replace(/import\(["']\/assets\/authorization-reader\/pdf.mjs["']\)/,'importPdf()');let control;vm.runInNewContext(source,{window,document:{createElement:t=>new Element(t),addEventListener:(k,f)=>events.set(k,f),querySelectorAll:()=>[root]},Image:class{naturalWidth=600;naturalHeight=800;async decode(){}},URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},Uint8Array,importPdf:async()=>lib});await window.WorkforcePrivatePdf.show(root,{arrayBuffer:async()=>new ArrayBuffer(1)},'test.pdf',()=>true,{pages:['page-a','page-b'],signatureFields:[{role:'member',page:0,x:.1,y:.6,width:.4,height:.05},{role:'member',page:1,x:.1,y:.6,width:.4,height:.05}],onReady:c=>{control=c;},role:()=> 'member',onField:(field,index)=>{callbacks[index]=field;}});const frames=walk(root).filter(e=>e.className==='document-page');assert.equal(frames.filter(e=>!e.hidden).length,1);assert.equal(control.reviewed(),false);control.applyField(0,'Fictional Member',{style:'cursive'});assert.equal(control.complete('member'),false);assert.equal(frames[1].hidden,false);control.applyField(1,'Fictional Member',{style:'cursive'});assert.equal(control.complete('member'),true);walk(root).find(e=>e.tagName==='button'&&e.textContent==='Next page').click();assert.equal(control.reviewed(),true);control.reset();assert.equal(control.complete('member'),false);events.get('workforce-session-cleared')();assert.equal(root.children.length,0);});

test('client selection and clearing notify the containing preparation context without a write',async()=>{
 let changes=0;const s=workflow(async()=>({items:[],next:null}),{onClientChange:()=>changes++});
 s.api.selectClient({office:'office-a',id:'first',name:'Synthetic first',memberId:'FIRST'});assert.equal(changes,1);
 s.button('Change client').click();assert.equal(changes,2);
 s.api.selectClient({office:'office-a',id:'second',name:'Synthetic second',memberId:'SECOND'});assert.equal(changes,3);
 s.api.selectClient({office:'office-b',id:'foreign',name:'Synthetic foreign',memberId:'FOREIGN'});assert.equal(changes,3);
 assert.equal(s.calls.length,2);assert.ok(s.calls.every(c=>c.path==='/staff/admission-packets/search'));
 assert.deepEqual(s.calls.map(c=>c.body.memberId),['FIRST','SECOND']);
});

function pdfContext({stage,pending=deferred(),failure=false}={}){
 const root=new Element('div'),events=new Map(),calls={blob:0,load:0,page:0,render:0,cleanup:0,destroy:0,ready:0,export:0},window={};let active=true;
 const wait=async name=>{if(stage===name)await pending.promise;if(failure&&stage===name)throw Error('Synthetic PDF failure');};
 const page={getViewport:()=>({width:612,height:792}),render:()=>{calls.render++;return {promise:wait('render')};},cleanup:()=>{calls.cleanup++;}};
 const pdf={numPages:1,getPage:async()=>{calls.page++;await wait('page');return page;}};
 const lib={GlobalWorkerOptions:{},getDocument:()=>{calls.load++;return {promise:wait('document').then(()=>pdf),destroy:async()=>{calls.destroy++;}};}};
 const source=fs.readFileSync(process.env.PRIVATE_PDF_SCRIPT||new URL('../public/assets/workforce-private-pdf.js',import.meta.url),'utf8').replace(/import\(["']\/assets\/authorization-reader\/pdf.mjs["']\)/,'importPdf()');
 vm.runInNewContext(source,{window,document:{createElement:t=>new Element(t),addEventListener:(k,f)=>events.set(k,f),querySelectorAll:()=>walk(root).filter(e=>e.className?.includes('private-pdf-preview'))},Image:class{naturalWidth=600;naturalHeight=800;async decode(){await wait('image');}},URL:{createObjectURL:()=>{calls.export++;return 'blob:fictional';},revokeObjectURL(){}},Uint8Array,importPdf:async()=>{await wait('import');return lib;}});
 const options={allowExport:true,pages:['synthetic-page'],signatureFields:[{page:0,role:'member',x:.1,y:.5,width:.3,height:.05}],onReady:()=>{calls.ready++;}};
 return {root,calls,pending,options,show:()=>window.WorkforcePrivatePdf.show(root,{arrayBuffer:async()=>{calls.blob++;await wait('blob');return new ArrayBuffer(1);}},'fictional.pdf',()=>active,options),invalidate:()=>{active=false;},clear:()=>events.get('workforce-session-cleared')()};
}

test('a PDF request outside its current context does not start parsing or replace the view',async()=>{
 const s=pdfContext();s.root.append(new Element('p'));s.invalidate();await s.show();
 assert.equal(s.calls.blob,0);assert.equal(s.calls.load,0);assert.equal(s.root.children.length,1);assert.equal(s.calls.export,0);
});
for(const stage of ['import','blob'])test('a PDF context change during '+stage+' stops before the next preparation step',async()=>{
 const s=pdfContext({stage}),read=s.show();await tick();s.invalidate();s.pending.resolve();await read;
 assert.equal(s.calls.load,0);if(stage==='import')assert.equal(s.calls.blob,0);assert.equal(s.calls.ready,0);assert.equal(s.calls.export,0);
});
test('a PDF context change during page loading skips rendering and cleans the obtained page',async()=>{
 const s=pdfContext({stage:'page'}),read=s.show();await tick();s.invalidate();s.pending.resolve();await read;
 assert.equal(s.calls.render,0);assert.equal(s.calls.cleanup,1);assert.equal(s.calls.destroy,1);assert.equal(s.calls.ready,0);
});
test('a PDF context change during rendering does not append its completed page',async()=>{
 const s=pdfContext({stage:'render'}),read=s.show();await tick();s.invalidate();s.pending.resolve();await read;
 assert.equal(walk(s.root).filter(e=>e.className==='document-page').length,0);assert.equal(s.calls.cleanup,1);assert.equal(s.calls.destroy,1);assert.equal(s.calls.ready,0);assert.equal(s.calls.export,0);
});
test('a PDF context change during image decoding does not attach stale signature controls',async()=>{
 const s=pdfContext({stage:'image'}),read=s.show();await tick();s.invalidate();s.pending.resolve();await read;
 assert.equal(walk(s.root).filter(e=>e.className==='document-signature-field').length,0);assert.equal(s.calls.cleanup,1);assert.equal(s.calls.destroy,1);assert.equal(s.calls.ready,0);
});
test('session clearing during a PDF render cannot repopulate its cleared preview',async()=>{
 const s=pdfContext({stage:'render'}),read=s.show();await tick();s.clear();s.pending.resolve();await read;
 assert.equal(walk(s.root).filter(e=>e.className==='document-page').length,0);assert.equal(s.calls.ready,0);assert.equal(s.calls.export,0);assert.equal(s.calls.destroy,1);
});
for(const callback of ['onReady','onPage'])test('a PDF '+callback+' callback that invalidates the context cannot append completion or export controls',async()=>{
 const s=pdfContext();s.options.completed=true;s.options[callback]=()=>{s.calls.ready++;s.invalidate();};await s.show();
 assert.equal(s.calls.export,0);assert.doesNotMatch(s.root.textContent,/Completed — all required signatures recorded/);
});
test('obsolete PDF failures are discarded but current render failures remain visible to the caller',async()=>{
 const old=pdfContext({stage:'render',failure:true}),stale=old.show();await tick();old.invalidate();old.pending.resolve();await assert.doesNotReject(stale);assert.equal(old.calls.cleanup,1);assert.equal(old.calls.destroy,1);
 const current=pdfContext({stage:'render',failure:true}),read=current.show();await tick();current.pending.resolve();await assert.rejects(read,/Synthetic PDF failure/);assert.equal(current.calls.cleanup,1);assert.equal(current.calls.destroy,1);
});
