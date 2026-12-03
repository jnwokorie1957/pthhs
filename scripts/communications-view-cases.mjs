import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const settle=async()=>{await new Promise(setImmediate);await new Promise(setImmediate);};
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};};
const contact=name=>({id:name,name,kind:'client',status:'active',source:'office',phone:''});
const response=(items=[],next=null)=>({ok:true,officeId:'synthetic-office',permissions:['read'],items,next});

function setup(code,read,reportRows=[],options={}){
 const events=new Map(),windowEvents=new Map(),calls=[],printSnapshots=[];
 const afterprint=()=>{for(const entry of [...(windowEvents.get('afterprint')||[])]){if(entry.once)windowEvents.get('afterprint').delete(entry);entry.action();}};
 const all=element=>[element,...element.children.flatMap(child=>typeof child==='string'?[]:all(child))];
 let root;
 class Element{
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.listeners=new Map();this.attributes={};this._text='';this.parent=null;const classes=new Set();this.classList={add:value=>classes.add(value),toggle:(value,on)=>on?classes.add(value):classes.delete(value),contains:value=>classes.has(value)};}
  append(...children){for(const child of children){if(typeof child!=='string')child.parent=this;this.children.push(child);}}
  replaceChildren(...children){for(const child of this.children)if(typeof child!=='string')child.parent=null;this.children=[];this._text='';this.append(...children);}
  set textContent(value){this.replaceChildren();this._text=String(value);}
  get textContent(){return this._text+this.children.map(child=>typeof child==='string'?child:child.textContent).join(' ');}
  get innerText(){return this.textContent;}
  remove(){if(this.parent){this.parent.children=this.parent.children.filter(child=>child!==this);this.parent=null;}}
  get isConnected(){return this===root||!!this.parent?.isConnected;}
  setAttribute(key,value){this.attributes[key]=String(value);}
  addEventListener(name,action){this.listeners.set(name,action);}
  closest(){return{hidden:false};}
  querySelector(){return null;}
 }
 root=new Element('div');root.id='communicationsRoot';root.dataset.workforce=options.host==='primetime'?'false':'true';
 const workspace=new Element('div');workspace.classList.add('is-active');
 const document={getElementById:id=>id==='messagesWorkspace'?workspace:all(root).find(item=>item.id===id)||null,createElement:tag=>new Element(tag),addEventListener:(name,action)=>events.set(name,action)};
 const window={workforceApi:async(path,body)=>{calls.push({path,body});if(body!==undefined){assert.equal(options.allowReportAdvance,true,'These view regressions may issue GET reads only');assert.match(path,/^\/staff\/communications\/reports\/synthetic-a\/advance$/);assert.equal(JSON.stringify(body),'{}');}if(path.endsWith('/settings'))return{...response(),settings:{timezone:'America/Chicago'}};if(path.includes('/reports')&&options.reportApi)return options.reportApi(new URL(path,'https://synthetic.invalid'),body);if(path.endsWith('/rows'))return response(reportRows);if(path.endsWith('/reports'))return response([{id:'synthetic-report',from:'2026-11-28',to:'2026-11-30',state:'complete',counts:{changes:reportRows.length}}]);if(path.includes('/contacts')){const url=new URL(path,'https://synthetic.invalid');return read(url.searchParams.get('q')||'',url.searchParams.get('cursor'));}return response();}};
 const api=window.workforceApi;window.workforceApi=async(path,body)=>{const data=path.endsWith('/mail')&&options.mail?response(options.mail):await api(path,body);if(path.endsWith('/mail')&&options.mail){calls.push({path,body});assert.equal(body,undefined);}return options.officeId?{...data,officeId:options.officeId}:data;};
 window.primetimeApiFetch=async(path,request)=>{assert.equal(request.method,'GET');const data=await window.workforceApi(path.replace('/primetime/api/','/staff/'));return{ok:true,json:async()=>data};};
 window.primetimeDataMode={isLive:()=>options.live!==false};
 window.addEventListener=(name,action,{once=false}={})=>{if(!windowEvents.has(name))windowEvents.set(name,new Set());windowEvents.get(name).add({action,once});};
 window.removeEventListener=(name,action)=>{for(const entry of windowEvents.get(name)||[])if(entry.action===action)windowEvents.get(name).delete(entry);};
 window.print=()=>{printSnapshots.push(document.getElementById('communicationsPrint')?.innerText||'');if(options.printMode==='throw')throw Error('Synthetic print unavailable');if(options.printMode!=='deferred')afterprint();};
 class FormData{constructor(form){this.fields=new Map(all(form).filter(item=>item.name).map(item=>[item.name,item.value]));}get(name){return this.fields.get(name);}}
 vm.runInNewContext(code,{window,document,FormData,URLSearchParams,AbortController,DOMException,Date,Intl});
 const panel=()=>document.getElementById('comms-panel-contacts'),status=()=>all(root).find(item=>item.attributes.role==='status');
 const reportPanel=()=>document.getElementById('comms-panel-reports');
 const start=async()=>{events.get(options.host==='primetime'?'primetime-ready':'workforce-session')?.({detail:{}});await settle();};
 return{root,calls,panel,status,reportPanel,printSnapshots,afterprint,printPaper:()=>document.getElementById('communicationsPrint'),printListeners:()=>[...(windowEvents.get('afterprint')||[])].map(entry=>entry.action),
  async startReports(){await start();await document.getElementById('comms-tab-reports').listeners.get('click')();await settle();await(await this.reportButton('Open report')).pending;},
  async tab(id){await document.getElementById('comms-tab-'+id).listeners.get('click')();await settle();},
  async click(label){const control=all(root).find(item=>item.tagName==='BUTTON'&&item.textContent===label);assert.ok(control,'Missing control: '+label);await control.listeners.get('click')();await settle();},
  async reports(){events.get('workforce-session')?.({detail:{}});await settle();await document.getElementById('comms-tab-reports').listeners.get('click')();await settle();},
  async reportButton(label,index=0){const control=all(reportPanel()).filter(item=>item.tagName==='BUTTON'&&item.textContent===label)[index];assert.ok(control,'Missing report control: '+label);const pending=control.listeners.get('click')();await settle();return{pending};},
  emit:(name,detail)=>events.get(name)?.({detail}),
  async open(){events.get('workforce-session')?.({detail:{}});await settle();await document.getElementById('comms-tab-contacts').listeners.get('click')();await settle();},
  async report(){events.get('workforce-session')?.({detail:{}});await settle();await document.getElementById('comms-tab-reports').listeners.get('click')();await settle();await all(root).find(item=>item.tagName==='BUTTON'&&item.textContent==='Open report').listeners.get('click')();await settle();return document.getElementById('comms-panel-reports');},
  async search(value){const form=all(panel()).find(item=>item.tagName==='FORM');all(form).find(item=>item.name==='q').value=value;form.listeners.get('submit')({preventDefault(){}});await settle();},
  async more(){const more=all(panel()).find(item=>item.tagName==='BUTTON'&&item.textContent==='More contacts');assert.ok(more);const pending=more.listeners.get('click')();await settle();return{pending};}
 };
}

for(const file of ['source/primetime/communications.js','public/primetime/communications.js']){
 const code=readFileSync(file,'utf8');
 for(const host of ['staff','primetime']){
  const printRows=[{name:'Fictional report print',category:'changes',detail:'synthetic observation',date:'2026-12-01',dateBasis:'observed'}];
  const printView=(options={})=>{options.host=host;return setup(code,()=>response(),printRows,options);};
  test(file+' '+host+': blocking print captures the report then removes its temporary copy and listener',async()=>{
   const view=printView();await view.startReports();await view.click('Print loaded report');assert.equal(view.printSnapshots.length,1);assert.match(view.printSnapshots[0],/Fictional report print.*Observed 2026-12-01 · Effective date unknown/);assert.equal(view.printPaper(),null);assert.equal(view.printListeners().length,0);
  });
  test(file+' '+host+': a failed print clears temporary text while keeping the current error visible',async()=>{
   const view=printView({printMode:'throw'});await view.startReports();await view.click('Print loaded report');assert.equal(view.printPaper(),null);assert.equal(view.printListeners().length,0);assert.match(view.status().textContent,/Synthetic print unavailable/);
  });
  test(file+' '+host+': deferred print keeps the authorized copy until its completion event',async()=>{
   const view=printView({printMode:'deferred'});await view.startReports();await view.click('Print loaded report');assert.match(view.printPaper().textContent,/Fictional report print/);assert.equal(view.printListeners().length,1);view.afterprint();assert.equal(view.printPaper(),null);assert.equal(view.printListeners().length,0);
  });
  test(file+' '+host+': sign-out clears a deferred print without waiting for afterprint',async()=>{
   const view=printView({printMode:'deferred'});await view.startReports();await view.click('Print loaded report');view.emit(host==='staff'?'workforce-session-cleared':'primetime-signed-out');assert.equal(view.printPaper(),null);assert.equal(view.printListeners().length,0);assert.doesNotMatch(view.root.textContent,/Fictional report print/);
  });
  test(file+' '+host+': view, data mode and office changes discard temporary print copies',async()=>{
   for(const change of ['view','mode','office']){const options={printMode:'deferred'},view=printView(options);await view.startReports();await view.click('Print loaded report');if(change==='view')view.emit(host==='staff'?'workforce-communications-view':'primetime-view-changed',host==='staff'?{active:false}:{view:'overview'});if(change==='mode'){const reads=view.calls.length;options.live=false;view.emit('primetime-data-mode-changed');if(host==='primetime')assert.equal(view.calls.length,reads,'Demo switch must not request office data');}if(change==='office'){options.officeId='other-synthetic-office';await view.click('Refresh');}assert.equal(view.printPaper(),null,change);assert.equal(view.printListeners().length,0,change);}
  });
  test(file+' '+host+': an older cleanup callback cannot remove a newer letter print',async()=>{
   const view=printView({printMode:'deferred',mail:[{id:'fictional-letter',name:'Fictional letter print',address:'Synthetic postal address',body:'Synthetic letter content',state:'prepared'}]});await view.startReports();await view.click('Print loaded report');const old=view.printListeners()[0];assert.ok(old);await view.tab('mail');await view.click('Print letter');const paper=view.printPaper();assert.match(paper.textContent,/Fictional letter print.*Synthetic postal address.*Synthetic letter content/s);old();assert.equal(view.printPaper(),paper);assert.equal(view.printListeners().length,1);view.afterprint();assert.equal(view.printPaper(),null);assert.equal(view.printListeners().length,0);assert.ok(view.calls.every(call=>call.body===undefined));
  });
 }
 const reports=[{id:'synthetic-a',from:'2026-11-01',to:'2026-11-08',state:'complete',counts:{}},{id:'synthetic-b',from:'2026-11-08',to:'2026-11-15',state:'complete',counts:{}}];
 const row=name=>({name,category:'mail',detail:'synthetic',date:'2026-11-01'});
 const reportView=(reportApi,extra={})=>setup(code,()=>response(),[],{reportApi,...extra});
 test(file+': a late report detail cannot replace the newer selection',async()=>{
  const old=deferred(),current=deferred(),view=reportView(url=>url.pathname.endsWith('/reports')?response(reports):url.pathname.includes('/synthetic-a/')?old.promise:current.promise);await view.reports();
  const first=await view.reportButton('Open report'),second=await view.reportButton('Open report',1);current.resolve(response([row('Current fictional report')]));await second.pending;old.resolve(response([row('Older fictional report')]));await first.pending;
  assert.match(view.reportPanel().textContent,/Current fictional report/);assert.doesNotMatch(view.reportPanel().textContent,/Older fictional report/);
 });
 test(file+': Back to reports discards an in-flight row page',async()=>{
  const oldPage=deferred(),view=reportView(url=>url.pathname.endsWith('/reports')?response(reports):url.searchParams.has('cursor')?oldPage.promise:response([row('First fictional row')],'page-two'));await view.reports();await(await view.reportButton('Open report')).pending;
  const page=await view.reportButton('More report rows');await(await view.reportButton('Back to reports')).pending;oldPage.resolve(response([row('Late fictional row')]));await page.pending;
  assert.match(view.reportPanel().textContent,/Weekly change reports/);assert.doesNotMatch(view.reportPanel().textContent,/Late fictional row|Print loaded report/);
 });
 test(file+': an old report-list page cannot append inside a selected report',async()=>{
  const oldPage=deferred(),view=reportView(url=>url.pathname.endsWith('/reports')?(url.searchParams.has('cursor')?oldPage.promise:response(reports,'more-reports')):response([row('Selected fictional report')]));await view.reports();
  const page=await view.reportButton('More reports');await(await view.reportButton('Open report')).pending;oldPage.resolve(response([{...reports[1],from:'OLD LIST PAGE'}]));await page.pending;
  assert.match(view.reportPanel().textContent,/Selected fictional report/);assert.doesNotMatch(view.reportPanel().textContent,/OLD LIST PAGE/);
 });
 test(file+': stale report errors stay quiet and current read errors remain visible',async()=>{
  const old=deferred(),current=deferred(),view=reportView(url=>url.pathname.endsWith('/reports')?response(reports):url.pathname.includes('/synthetic-a/')?old.promise:current.promise);await view.reports();
  const first=await view.reportButton('Open report'),second=await view.reportButton('Open report',1);old.reject(Error('OLDER REPORT FAILED'));await first.pending;assert.doesNotMatch(view.status().textContent,/OLDER REPORT FAILED/);
  current.reject(Error('CURRENT REPORT FAILED'));await second.pending;assert.match(view.status().textContent,/CURRENT REPORT FAILED/);
 });
 test(file+': leaving a pending report build stops further pages and preserves the selected report',async()=>{
  const build=deferred(),view=reportView((url,body)=>body?build.promise:url.pathname.endsWith('/reports')?response([{...reports[0],state:'building'},reports[1]]):response([row('Selected during build')]),{allowReportAdvance:true});await view.reports();
  const pending=await view.reportButton('Continue building');await(await view.reportButton('Open report')).pending;build.resolve({...response(),report:{...reports[0],state:'building'}});await pending.pending;
  assert.equal(view.calls.filter(call=>call.body!==undefined).length,1);assert.match(view.reportPanel().textContent,/Selected during build/);
 });
 test(file+': current report pagination and an uninterrupted bounded build still complete',async()=>{
  let advances=0;const view=reportView((url,body)=>body?{...response(),report:{...reports[0],state:++advances===2?'complete':'building'}}:url.pathname.endsWith('/reports')?response([{...reports[0],state:'building'}]):url.searchParams.has('cursor')?response([row('Second current row')]):response([row('First current row')],'page-two'),{allowReportAdvance:true});await view.reports();await(await view.reportButton('Continue building')).pending;
  assert.equal(advances,2);await(await view.reportButton('More report rows')).pending;assert.match(view.reportPanel().textContent,/First current row.*Second current row.*Print loaded report/);
 });
 test(file+': sign-out prevents pending report rows from restoring private content',async()=>{
  const pending=deferred(),view=reportView(url=>url.pathname.endsWith('/reports')?response(reports):pending.promise);await view.reports();const read=await view.reportButton('Open report');view.emit('workforce-session-cleared');pending.resolve(response([row('Late fictional report')]));await read.pending;
  assert.equal(view.reportPanel().textContent,'');assert.doesNotMatch(view.root.textContent,/Late fictional report/);assert.match(view.status().textContent,/Sign in/);
 });
 test(file+': change report dates distinguish observations, unknown effective dates and unchanged legacy history',async()=>{
  const rows=[{name:'Current fictional change',category:'changes',detail:'discharged',date:'2026-11-29',dateBasis:'observed',observedAt:'2026-11-29T15:00:00.000Z',effectiveDate:null},{name:'Legacy fictional change',category:'changes',detail:'inactive',date:'2020-01-01'},{name:'Fictional mail task',category:'mail',detail:'prepared',date:'2026-11-30'}],saved=JSON.stringify(rows),view=setup(code,()=>response(),rows),panel=await view.report();
  assert.match(panel.textContent,/Client changes are selected by observation time/);assert.match(panel.textContent,/discharged · Observed 2026-11-29 · Effective date unknown/);assert.match(panel.textContent,/inactive · Stored date 2020-01-01 · Legacy date unvalidated/);assert.match(panel.textContent,/prepared · 2026-11-30/);assert.equal(JSON.stringify(rows),saved);
 });
 test(file+': a late contact search cannot replace the newer result',async()=>{
  const first=deferred(),second=deferred(),view=setup(code,q=>q==='first'?first.promise:q==='second'?second.promise:response());await view.open();
  await view.search('first');await view.search('second');second.resolve(response([contact('Current fictional contact')]));await settle();
  assert.match(view.panel().textContent,/Current fictional contact/);
  first.resolve(response([contact('Older fictional contact')]));await settle();
  assert.match(view.panel().textContent,/Current fictional contact/);assert.doesNotMatch(view.panel().textContent,/Older fictional contact/);
 });
 test(file+': an old contact page cannot append to a different search',async()=>{
  const oldPage=deferred(),newQuery=deferred(),view=setup(code,(q,cursor)=>cursor?oldPage.promise:q==='new'?newQuery.promise:response([contact('Original fictional contact')],'old-page'));await view.open();
  const page=await view.more();await view.search('new');newQuery.resolve(response([contact('New fictional contact')]));await settle();
  oldPage.resolve(response([contact('Old page fictional contact')]));await page.pending;await settle();
  assert.match(view.panel().textContent,/New fictional contact/);assert.doesNotMatch(view.panel().textContent,/Old page fictional contact|Original fictional contact/);
 });
 test(file+': stale search errors stay quiet while current errors remain visible',async()=>{
  const old=deferred(),current=deferred(),view=setup(code,q=>q==='old'?old.promise:q==='failing'?current.promise:response([contact('Current fictional contact')]));await view.open();
  await view.search('old');await view.search('new');old.reject(Error('OLDER READ FAILED'));await settle();assert.doesNotMatch(view.status().textContent,/OLDER READ FAILED/);
  await view.search('failing');current.reject(Error('CURRENT READ FAILED'));await settle();assert.match(view.status().textContent,/CURRENT READ FAILED/);
 });
 test(file+': sign-out clears pending contact results and status',async()=>{
  const pending=deferred(),view=setup(code,q=>q?pending.promise:response());await view.open();await view.search('pending');view.emit('workforce-session-cleared');pending.resolve(response([contact('Late fictional contact')]));await settle();
  assert.equal(view.panel().textContent,'');assert.doesNotMatch(view.root.textContent,/Late fictional contact/);assert.match(view.status().textContent,/Sign in/);
 });
}
