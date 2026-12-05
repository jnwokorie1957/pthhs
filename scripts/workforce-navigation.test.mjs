import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import './workforce-schedule-cases.mjs';
function setup(){
 const nodes=new Map(),events=new Map(),history=[],calls=[];
 const node=(tag='div')=>({tagName:tag.toUpperCase(),children:[],hidden:true,textContent:'',attrs:{},classList:{add(){},remove(){}},append(...n){this.children.push(...n);},replaceChildren(...n){this.children=n;},setAttribute(k,v){this.attrs[k]=v;},querySelector(){return {focus(){}};}});
 const el=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);};
 const loc={pathname:'/caregiver',search:'',hash:'',href:'https://pthhs.net/caregiver'};
 const window={addEventListener:(k,v)=>events.set(k,v),WorkforceReview:{flush:async()=>{}},WorkforceForms:{flush:async()=>{},clear(){}},WorkforceHha:{clear(){}}};
 const document={getElementById:el,createElement:node,querySelectorAll:()=>[],addEventListener:(k,v)=>events.set(k,v),body:node(),title:''};
 const navigateHistory=(state,title,url)=>{history.push(url);loc.hash=url.includes('#')?'#'+url.split('#')[1]:'';loc.href='https://pthhs.net'+url;};
 vm.runInNewContext(fs.readFileSync(process.env.NAVIGATION_SCRIPT||new URL('../public/assets/workforce-navigation.js',import.meta.url),'utf8'),{window,document,location:loc,history:{pushState:navigateHistory,replaceState:navigateHistory},URL,URLSearchParams,sessionStorage:{getItem(){return null;},setItem(){}},console});
 const api=async path=>{calls.push(path);return path==='/application'?{application:null}:{items:[],form:null};};
 return {window,el,events,history,calls,loc,api,nav:window.WorkforceNavigation,settle:()=>new Promise(r=>setImmediate(r))};
}
test('home reads the signed-in application and routes to the task workspace',async()=>{const s=setup();s.nav.mount({actor:{uid:'test'},api:s.api});await s.settle();assert.equal(s.el('portal-home').hidden,false);assert.deepEqual(s.calls,['/application']);assert.equal(s.loc.hash,'#home');});
test('closed application release cannot be bypassed by a bookmarked application route',async()=>{const s=setup();let opened=false;s.loc.hash='#application';s.nav.mount({actor:{uid:'test',applicationsEnabled:false},api:s.api,application:()=>opened=true});await s.settle();assert.equal(opened,false);assert.equal(s.el('portal-application-link').hidden,true);assert.deepEqual(s.calls,[]);});
test('existing caregivers cannot enter the applicant route',async()=>{const s=setup();let opened=false;s.loc.hash='#application';s.nav.mount({actor:{uid:'existing',existingCaregiver:true},api:s.api,application:()=>opened=true});await s.settle();assert.equal(opened,false);assert.equal(s.el('portal-home').hidden,false);assert.deepEqual(s.calls,[]);});
test('failed saves keep the current screen and prevent navigation',async()=>{const s=setup();s.nav.mount({actor:{uid:'test'},api:s.api});await s.settle();s.window.WorkforceReview.flush=async()=>{throw Error('Connection lost');};await s.nav.navigate('documents');assert.equal(s.loc.hash,'#home');assert.equal(s.el('portal-home').hidden,false);assert.match(s.el('session-status').textContent,/could not be saved/);});
test('a late home response cannot restore private content after sign-out',async()=>{const s=setup();let finish;s.nav.mount({actor:{uid:'test'},api:()=>new Promise(r=>finish=r)});await s.settle();s.events.get('workforce-session-cleared')();finish({application:{state:'submitted'}});await s.settle();assert.equal(s.el('portal-home').hidden,true);assert.equal(s.el('portal-home').children.length,0);});
test('browser Back restores a permitted destination after flushing changes',async()=>{const s=setup();s.nav.mount({actor:{uid:'test'},api:s.api});await s.settle();await s.nav.navigate('profile');assert.match(s.loc.hash,/#profile/);s.loc.hash='#home';s.events.get('popstate')();await s.settle();assert.equal(s.el('portal-home').hidden,false);assert.equal(s.el('portal-profile').hidden,true);});
test('application sections preserve a bookmark without persisting application answers',async()=>{const s=setup();s.nav.mount({actor:{uid:'test'},api:s.api,application(){}});await s.settle();await s.nav.navigate('application');s.nav.step('Contact information',true);assert.equal(s.loc.hash,'#application?section=Contact+information');});

const deferred=()=>{let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j;});return {promise,resolve,reject};};
async function mounted(){const s=setup();s.nav.mount({actor:{uid:'fictional'},api:s.api});await s.settle();return s;}
const walk=n=>[n,...n.children.flatMap(walk)];

test('a slower earlier review flush cannot replace the newest destination or start its forms flush',async()=>{
 const s=await mounted(),pending=deferred();let reviews=0,forms=0;
 s.window.WorkforceReview.flush=()=>++reviews===1?pending.promise:Promise.resolve();s.window.WorkforceForms.flush=async()=>{forms++;};
 const old=s.nav.navigate('profile'),latest=s.nav.navigate('documents');await latest;const reads=s.calls.length;
 pending.resolve();await old;assert.equal(s.loc.hash,'#documents');assert.equal(s.el('portal-documents').hidden,false);assert.equal(s.el('portal-profile').hidden,true);assert.equal(s.calls.length,reads);assert.equal(forms,1);
});
test('a slower earlier forms flush cannot clear or replace the newest destination',async()=>{
 const s=await mounted(),pending=deferred();let forms=0;s.window.WorkforceForms.flush=()=>++forms===1?pending.promise:Promise.resolve();
 const old=s.nav.navigate('documents');await s.settle();await s.nav.navigate('profile');const history=s.history.length,reads=s.calls.length;
 pending.resolve();await old;assert.equal(s.loc.hash,'#profile');assert.equal(s.el('portal-profile').hidden,false);assert.equal(s.history.length,history);assert.equal(s.calls.length,reads);
});
test('an obsolete history save failure cannot overwrite status or roll back the newest URL',async()=>{
 const s=await mounted(),pending=deferred();let reviews=0;s.window.WorkforceReview.flush=()=>++reviews===1?pending.promise:Promise.resolve();
 const old=s.nav.navigate('profile',{},true);await s.nav.navigate('documents');const history=s.history.length;
 pending.reject(Error('Fictional obsolete save failed'));await old;assert.equal(s.loc.hash,'#documents');assert.equal(s.history.length,history);assert.equal(s.el('session-status').textContent,'');
});
test('a pending navigation cannot continue in a replacement session after its review flush',async()=>{
 const s=await mounted(),pending=deferred(),replacementReads=[];s.window.WorkforceReview.flush=()=>pending.promise;const old=s.nav.navigate('profile');
 s.events.get('workforce-session-cleared')();s.window.WorkforceReview.flush=async()=>{};s.nav.mount({actor:{uid:'fictional-replacement'},api:async path=>{replacementReads.push(path);return s.api(path);}});await s.settle();const count=replacementReads.length;
 pending.resolve();await old;assert.equal(s.loc.hash,'#home');assert.equal(replacementReads.length,count);assert.equal(s.el('portal-home').hidden,false);assert.equal(s.el('portal-profile').hidden,true);
});
test('an obsolete forms-save error cannot affect a replacement session',async()=>{
 const s=await mounted(),pending=deferred();s.window.WorkforceForms.flush=()=>pending.promise;const old=s.nav.navigate('documents');await s.settle();
 s.events.get('workforce-session-cleared')();s.window.WorkforceForms.flush=async()=>{};s.nav.mount({actor:{uid:'fictional-replacement'},api:s.api});await s.settle();
 pending.reject(Error('Fictional previous-session save failed'));await old;assert.equal(s.loc.hash,'#home');assert.equal(s.el('session-status').textContent,'');assert.equal(s.el('portal-home').hidden,false);
});
test('an obsolete review-save error after sign-out cannot repopulate session status',async()=>{
 const s=await mounted(),pending=deferred();s.window.WorkforceReview.flush=()=>pending.promise;const old=s.nav.navigate('documents');s.events.get('workforce-session-cleared')();
 pending.reject(Error('Fictional signed-out save failed'));await old;assert.equal(s.el('session-status').textContent,'');assert.equal(s.el('portal-home').hidden,true);
});
test('a review flush completed after sign-out cannot start another forms save',async()=>{
 const s=await mounted(),pending=deferred();let forms=0;s.window.WorkforceReview.flush=()=>pending.promise;s.window.WorkforceForms.flush=async()=>{forms++;};
 const old=s.nav.navigate('documents');s.events.get('workforce-session-cleared')();pending.resolve();await old;assert.equal(forms,0);assert.equal(s.el('portal-documents').hidden,true);
});
test('a failed newest navigation keeps the current screen instead of reviving an older pending choice',async()=>{
 const s=await mounted(),pending=deferred();let reviews=0;s.window.WorkforceReview.flush=()=>++reviews===1?pending.promise:Promise.reject(Error('Fictional newest save failed'));
 const old=s.nav.navigate('profile');await s.nav.navigate('documents');pending.resolve();await old;
 assert.equal(s.loc.hash,'#home');assert.equal(s.el('portal-home').hidden,false);assert.match(s.el('session-status').textContent,/Fictional newest save failed/);
});
test('the current delayed navigation still waits for both saves and opens its destination once',async()=>{
 const s=await mounted(),review=deferred(),forms=deferred();let saves=0;s.window.WorkforceReview.flush=()=>review.promise;s.window.WorkforceForms.flush=()=>{saves++;return forms.promise;};
 const next=s.nav.navigate('profile');await s.settle();assert.equal(s.loc.hash,'#home');assert.equal(saves,0);review.resolve();await s.settle();assert.equal(saves,1);assert.equal(s.loc.hash,'#home');forms.resolve();await next;assert.equal(s.loc.hash,'#profile');assert.equal(s.el('portal-profile').hidden,false);
});
test('a current forms-save failure keeps the current view and restores a Back navigation URL',async()=>{
 const s=await mounted();s.window.WorkforceForms.flush=async()=>{throw Error('Fictional current forms save failed');};s.loc.hash='#documents';await s.nav.navigate('documents',{},true);
 assert.equal(s.loc.hash,'#home');assert.equal(s.el('portal-home').hidden,false);assert.match(s.el('session-status').textContent,/Fictional current forms save failed/);
});
test('a failed navigation does not invalidate the current screen pending read',async()=>{
 const s=setup(),pending=deferred();s.nav.mount({actor:{uid:'fictional'},api:()=>pending.promise});await s.settle();s.window.WorkforceReview.flush=async()=>{throw Error('Fictional save failed');};await s.nav.navigate('documents');
 pending.resolve({application:null});await s.settle();assert.equal(s.loc.hash,'#home');assert.equal(s.el('portal-home').hidden,false);assert.ok(walk(s.el('portal-home')).some(n=>n.textContent==='Apply to join Primetime'));assert.match(s.el('session-status').textContent,/Fictional save failed/);
});
