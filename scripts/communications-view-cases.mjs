import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const settle=async()=>{await new Promise(setImmediate);await new Promise(setImmediate);};
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};};
const contact=name=>({id:name,name,kind:'client',status:'active',source:'office',phone:''});
const response=(items=[],next=null)=>({ok:true,officeId:'synthetic-office',permissions:['read'],items,next});

function setup(code,read){
 const events=new Map(),calls=[];
 const all=element=>[element,...element.children.flatMap(child=>typeof child==='string'?[]:all(child))];
 let root;
 class Element{
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.listeners=new Map();this.attributes={};this._text='';this.parent=null;const classes=new Set();this.classList={add:value=>classes.add(value),toggle:(value,on)=>on?classes.add(value):classes.delete(value),contains:value=>classes.has(value)};}
  append(...children){for(const child of children){if(typeof child!=='string')child.parent=this;this.children.push(child);}}
  replaceChildren(...children){for(const child of this.children)if(typeof child!=='string')child.parent=null;this.children=[];this._text='';this.append(...children);}
  set textContent(value){this.replaceChildren();this._text=String(value);}
  get textContent(){return this._text+this.children.map(child=>typeof child==='string'?child:child.textContent).join(' ');}
  get isConnected(){return this===root||!!this.parent?.isConnected;}
  setAttribute(key,value){this.attributes[key]=String(value);}
  addEventListener(name,action){this.listeners.set(name,action);}
  closest(){return{hidden:false};}
  querySelector(){return null;}
 }
 root=new Element('div');root.id='communicationsRoot';root.dataset.workforce='true';
 const document={getElementById:id=>all(root).find(item=>item.id===id)||null,createElement:tag=>new Element(tag),addEventListener:(name,action)=>events.set(name,action)};
 const window={workforceApi:async(path,body)=>{calls.push({path,body});assert.equal(body,undefined,'These view regressions may issue GET reads only');if(path.endsWith('/settings'))return{...response(),settings:{timezone:'America/Chicago'}};if(path.includes('/contacts')){const url=new URL(path,'https://synthetic.invalid');return read(url.searchParams.get('q')||'',url.searchParams.get('cursor'));}return response();}};
 class FormData{constructor(form){this.fields=new Map(all(form).filter(item=>item.name).map(item=>[item.name,item.value]));}get(name){return this.fields.get(name);}}
 vm.runInNewContext(code,{window,document,FormData,URLSearchParams,AbortController,DOMException,Date,Intl});
 const panel=()=>document.getElementById('comms-panel-contacts'),status=()=>all(root).find(item=>item.attributes.role==='status');
 return{root,calls,panel,status,
  emit:(name,detail)=>events.get(name)?.({detail}),
  async open(){events.get('workforce-session')?.({detail:{}});await settle();await document.getElementById('comms-tab-contacts').listeners.get('click')();await settle();},
  async search(value){const form=all(panel()).find(item=>item.tagName==='FORM');all(form).find(item=>item.name==='q').value=value;form.listeners.get('submit')({preventDefault(){}});await settle();},
  async more(){const more=all(panel()).find(item=>item.tagName==='BUTTON'&&item.textContent==='More contacts');assert.ok(more);const pending=more.listeners.get('click')();await settle();return{pending};}
 };
}

for(const file of ['source/primetime/communications.js','public/primetime/communications.js']){
 const code=readFileSync(file,'utf8');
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
