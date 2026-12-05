import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const source=fs.readFileSync(new URL('../public/assets/workforce-management.js',import.meta.url),'utf8');
function setup(request=async()=>({items:[]})){
 const elements=new Map(),events=new Map();
 const make=(dataset={})=>({dataset,hidden:true,textContent:'',value:'',attrs:{},handlers:{},clicks:0,replaceChildren(){},setAttribute(key,value){this.attrs[key]=value;},focus(){},addEventListener(name,fn){this.handlers[name]=fn;},dispatchEvent(event){this.handlers[event.type]?.(event);},click(){this.clicks++;this.handlers.click?.();this.onclick?.();}});
 const el=id=>{if(!elements.has(id))elements.set(id,make());return elements.get(id);};
 const names=['overview','accounts','applications','opportunities','access','applicants','authorizations','fieldvisits','clients','activity','communications'],panels=names.map(managerPanel=>make({managerPanel})),links=names.map(managerGo=>make({managerGo,managerView:managerGo}));
 const features=[make({managerFeature:'opportunities'})];
 const doc={getElementById:el,querySelectorAll:selector=>selector==='[data-manager-panel]'?panels:selector==='[data-manager-feature]'?features:links,dispatchEvent:event=>events.get(event.type)?.forEach(fn=>fn(event)),addEventListener:(name,fn)=>{if(!events.has(name))events.set(name,[]);events.get(name).push(fn);}};
 const scrolls=[];const context=vm.createContext({document:doc,window:{scrollTo:options=>scrolls.push(options),workforceApi:request,WorkforceRecruiting:{refresh:async()=>{}}},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options?.detail;}},Event:class{constructor(type){this.type=type;}},Promise});vm.runInContext(fs.readFileSync(new URL('../public/assets/workforce-contract.js',import.meta.url),'utf8'),context);vm.runInContext(source,context);
 const emit=(name,detail)=>events.get(name)?.forEach(fn=>fn({detail}));
 return {el,panels,links,features,scrolls,show:context.window.WorkforceManagement.show,emit,settle:()=>new Promise(resolve=>setImmediate(resolve))};
}
const owner={grant:{role:'owner',offices:['office-a'],permissions:['opportunities.read','opportunities.edit','applications.review','accounts.support','staff.manage']}};
test('staff workspace shows one task at a time without a second inbox read on navigation',async()=>{
 const s=setup();s.emit('workforce-session',owner);await s.settle();assert.equal(s.panels.filter(p=>!p.hidden).length,1);assert.equal(s.panels[0].hidden,false);
 s.show('accounts');assert.equal(s.panels[1].hidden,false);assert.equal(s.panels[0].hidden,true);
 s.show('applications');s.show('applications');assert.equal(s.el('personnel-refresh').clicks,0);assert.equal(s.panels[2].hidden,false);
});
test('restricted staff cannot navigate to owner or unrelated data tools',()=>{
 const s=setup();s.emit('workforce-session',{grant:{role:'hr',offices:['office-a'],permissions:['accounts.support']}});
 assert.equal(s.show('access'),false);assert.equal(s.show('applications'),false);assert.equal(s.show('opportunities'),false);assert.equal(s.show('accounts'),true);
 assert.equal(s.links.find(link=>link.dataset.managerGo==='access').hidden,true);assert.equal(s.features[0].hidden,true);
});
test('office staff land on a scoped home and only managers can replay training or review team access', () => {
  const s = setup();
  const permissions = ['accounts.support', 'applications.review', 'opportunities.read'];
  s.emit('workforce-session', {grant:{role:'office', offices:['office-a'], permissions}});
  assert.deepEqual(s.links.filter(link => !link.hidden).map(link => link.dataset.managerGo), ['overview', 'accounts', 'applications', 'opportunities']);
  assert.equal(s.panels[0].hidden, false);
  assert.equal(s.show('overview'), true);
  assert.equal(s.show('access'), false);
  assert.equal(s.el('staff-training-replay').hidden, true);
  s.emit('workforce-session-cleared');
  s.emit('workforce-session', {grant:{role:'office_manager', offices:['office-a'], permissions:[...permissions, 'staff.review']}});
  assert.equal(s.show('overview'), true);
  assert.equal(s.show('access'), true);
  assert.equal(s.el('staff-training-replay').hidden, false);
});
test('summary cards reflect received states and never substitute a failed count with zero',async()=>{
 const s=setup();s.emit('workforce-session',owner);s.emit('workforce-applications-updated',{state:'unavailable'});assert.equal(s.el('manager-count-applications').textContent,'—');assert.match(s.el('manager-applications-coverage').textContent,/unavailable/);
 s.emit('workforce-opportunities-updated',{items:['draft','draft','review','approved','published','published','published','published'].map(state=>({state,office:'office-a'})),limitPerOffice:100});assert.equal(s.el('manager-count-published').textContent,'4');assert.equal(s.el('manager-pipeline-review').textContent,'1');
});
test('sign-out clears all management summaries and ignores later list events',async()=>{
 const s=setup();s.emit('workforce-session',owner);s.emit('workforce-session-cleared');s.emit('workforce-applications-updated',{items:[{state:'submitted'}],limitPerOffice:50});await s.settle();
 assert.equal(s.el('manager-nav').hidden,true);assert.equal(s.el('manager-count-applications').textContent,'—');assert.ok(s.panels.every(panel=>panel.hidden));assert.equal(s.show('accounts'),false);
});

test('opening a staff section starts at its heading without resetting restored navigation',async()=>{const s=setup();s.emit('workforce-session',owner);await s.settle();const before=s.scrolls.length;s.show('accounts');assert.equal(s.scrolls.length,before+1);assert.equal(s.scrolls.at(-1).top,0);s.show('applications',false);assert.equal(s.scrolls.length,before+1);});

test('phase-one navigation exposes applicant review and opportunities without later clinical or HR tools',()=>{
 const s=setup();s.emit('workforce-session',{grant:{active:true,role:'office',offices:['office-a'],permissions:['applicants.review','opportunities.read','opportunities.edit']},release:{phase:'phase_one',modules:[]}});
 assert.deepEqual(s.links.filter(link=>!link.hidden).map(link=>link.dataset.managerGo),['overview','opportunities','applicants']);for(const view of ['accounts','applications','fieldvisits','clients','authorizations','activity','access'])assert.equal(s.show(view),false,view);assert.equal(s.show('applicants'),true);
});
test('January client directory appears without exposing forms or authorization management',()=>{
 const s=setup();
 s.emit('workforce-session',{grant:{active:true,role:'office',offices:['office-a'],permissions:['applicants.review','opportunities.read']},release:{phase:'phase_one',modules:[],clientDirectory:true}});
 assert.equal(s.links.find(link=>link.dataset.managerGo==='clients').hidden,false);
 assert.equal(s.show('clients'),true);
 assert.equal(s.show('fieldvisits'),false);
 assert.equal(s.show('authorizations'),false);
 s.emit('workforce-session-cleared');
 assert.equal(s.show('clients'),false);
});
