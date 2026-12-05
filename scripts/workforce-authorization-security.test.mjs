import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';import vm from'node:vm';
const tick=()=>new Promise(resolve=>setImmediate(resolve)),deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
class Element{constructor(tag){this.tagName=tag;this.children=[];this.value='';this.textContent='';this.attrs={};this.style={};}append(...x){this.children.push(...x);}prepend(...x){this.children.unshift(...x);}replaceChildren(...x){this.children=x;this.textContent='';}setAttribute(k,v){this.attrs[k]=v;}focus(){}showModal(){this.open=true;}close(){this.open=false;}remove(){this.removed=true;}}
const walk=e=>[e,...e.children.flatMap(walk)];
test('payer suggestions parse explicit programs and date ranges, while ambiguity and invalid dates remain unconfirmed',async()=>{
 const source=fs.readFileSync(new URL('../public/assets/workforce-authorization-extract.js',import.meta.url),'utf8'),{suggestedFields}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 const result=suggestedFields('Example Health Plan\nMember Name: Fictional Member\nSubscriber ID: PAYER-1\nPrior Authorization #: A123\nService Dates: 01/01/2027 - 03/31/2027\nProgram: STAR+PLUS\nApproved Services: Personal assistance\nAuthorized Hours: 20 weekly');assert.equal(result.payer,'Example Health Plan');assert.equal(result.payerProgram,'medicaid_managed_care');assert.equal(result.startDate,'2027-01-01');assert.equal(result.endDate,'2027-03-31');assert.equal(result.memberId,'PAYER-1');assert.equal(result.authorizationNumber,'A123');assert.equal(suggestedFields('Medicare and Medicaid managed care\nEnd Date: 02/31/2027').payerProgram,'unknown');assert.equal(suggestedFields('End Date: 02/31/2027').endDate,'');assert.equal(suggestedFields('Example Health Plan\nOther Insurance').payer,'');
});
test('password confirmation refreshes the real identity token and clears the password without storing it',async()=>{
 const body=new Element('body'),events=new Map(),calls=[];const user={uid:'staff',email:'staff@example.invalid',reauthenticateWithCredential:async credential=>calls.push(credential),getIdToken:async force=>calls.push(force)},auth=()=>({currentUser:user});auth.EmailAuthProvider={credential:(email,password)=>({email,password})};const window={firebase:{auth}};vm.runInNewContext(fs.readFileSync(new URL('../public/assets/workforce-reauth.js',import.meta.url),'utf8'),{window,document:{body,createElement:tag=>new Element(tag),addEventListener:(name,fn)=>events.set(name,fn)}});
 const done=window.WorkforceReauthenticate.confirm(),form=walk(body).find(e=>e.tagName==='form'),password=walk(body).find(e=>e.type==='password');password.value='Synthetic-only';await form.onsubmit({preventDefault(){}});await done;assert.equal(password.value,'');assert.equal(calls[0].password,'Synthetic-only');assert.equal(calls[1],true);assert.equal(body.children[0].removed,true);
});
test('a cancelled password request cannot complete or clear a newer confirmation dialog',async()=>{
 const body=new Element('body'),events=new Map(),pending=deferred();let count=0;const user={uid:'staff',email:'staff@example.invalid',reauthenticateWithCredential:()=>++count===1?pending.promise:Promise.resolve(),getIdToken:async()=>{}},auth=()=>({currentUser:user});auth.EmailAuthProvider={credential:()=>({})};const window={firebase:{auth}};vm.runInNewContext(fs.readFileSync(new URL('../public/assets/workforce-reauth.js',import.meta.url),'utf8'),{window,document:{body,createElement:tag=>new Element(tag),addEventListener:(name,fn)=>events.set(name,fn)}});
 const first=window.WorkforceReauthenticate.confirm().catch(e=>e.message),old=body.children[0],form=walk(old).find(e=>e.tagName==='form');const submitting=form.onsubmit({preventDefault(){}});walk(old).find(e=>e.textContent==='Cancel').onclick();await first;const second=window.WorkforceReauthenticate.confirm(),current=body.children[1];pending.resolve();await submitting;assert.equal(window.WorkforceReauthenticate.confirm(),second);assert(!current.removed);const cancelled=second.catch(e=>e.message);events.get('workforce-session-cleared')();await cancelled;assert(current.removed);
});
test('member selection rejects stale results and never links a cross-office match',async()=>{
 const root=new Element('form'),pending=deferred(),selected=[],window={workforceApi:()=>pending.promise};vm.runInNewContext(fs.readFileSync(new URL('../public/assets/workforce-authorization-member.js',import.meta.url),'utf8'),{window,document:{createElement:tag=>new Element(tag)}});const control=window.WorkforceAuthorizationMember.mount(root,{office:()=> 'a',current:()=>true,onSelect:row=>selected.push(row)});const read=control.suggest('Fictional Member');control.clear();pending.resolve({items:[{id:'1',office:'a',name:'Fictional Member',memberId:'TEST'}]});await read;assert.equal(control.get(),null);assert.equal(selected.length,0);window.workforceApi=async()=>({items:[{id:'2',office:'b',name:'Fictional Member'}]});await control.suggest('Fictional Member');assert.equal(control.get(),null);window.workforceApi=async()=>({items:[{id:'1',office:'a',name:'Fictional Member',memberId:'TEST'}]});await control.suggest('Fictional Member');assert.equal(control.get().id,'1');
});

test('Clients confirms an expired staff sign-in in place and resumes only the current read', async () => {
  class DirectoryElement extends Element {
    set textContent(value) { this.text = value; this.children = []; }
    get textContent() { return this.text; }
  }
  const clients = new DirectoryElement('section'), history = new DirectoryElement('section'), body = new DirectoryElement('body');
  const listeners = new Map(), reads = [];
  const document = { body, createElement: tag => new DirectoryElement(tag),
    getElementById: id => id === 'staff-clients' ? clients : history,
    addEventListener(type, fn) { listeners.set(type, [...(listeners.get(type) || []), fn]); } };
  const find = (root, label) => walk(root).find(e => e.textContent === label);
  let fresh = true;
  const user = { uid: 'staff', email: 'staff@example.invalid',
    async reauthenticateWithCredential(credential) { assert.equal(credential.password, 'synthetic'); },
    async getIdToken(force) { assert.equal(force, true); fresh = true; } };
  const auth = () => ({ currentUser: user });
  auth.EmailAuthProvider = { credential: (email, password) => ({ email, password }) };
  const window = { firebase: { auth } };
  const row = { id:'17', name:'Sample member', memberId:'sample', addresses:[], status:'Active' };
  const workforceApi = async (path, body) => {
    reads.push([path, body?.name]);
    if (!fresh) throw Object.assign(Error('Sign in again'), { code:'recent_sign_in_required' });
    return body ? { items:[row], coverage:'Office records', next:null } : row;
  };
  const ctx = vm.createContext({ window, document, workforceApi });
  for (const name of ['reauth','directory-history']) {
    vm.runInContext(fs.readFileSync(new URL('../public/assets/workforce-'+name+'.js',import.meta.url),'utf8'),ctx);
  }
  for (const fn of listeners.get('workforce-session')) fn({ detail:{ grant:{ permissions:[] } } });
  window.WorkforceDirectoryHistory.show('clients');
  await tick();
  const search = walk(clients).find(el => el.type === 'search');
  search.value = 'fr'; fresh = false;
  await find(clients,'Search').onclick();
  const confirm = find(clients,'Confirm password').onclick();
  const dialog = body.children.at(-1);
  assert.ok(find(dialog,'Confirm and continue'));
  walk(dialog).find(el => el.type === 'password').value = 'synthetic';
  await walk(dialog).find(el => el.tagName === 'form').onsubmit({ preventDefault(){} });
  await confirm;
  assert.deepEqual(reads.slice(-2), [['/staff/clients/search','fr'],['/staff/clients/search','fr']]);
  assert.equal(search.value, 'fr'); assert.ok(find(clients,'Sample member'));

  fresh = false;
  await find(clients,'View member').onclick();
  let pending = find(clients,'Confirm password').onclick();
  find(body.children.at(-1),'Cancel').onclick();
  await pending;
  assert.equal(reads.filter(([path]) => path === '/staff/clients/17').length, 1);
  pending = find(clients,'Confirm password').onclick();
  window.WorkforceDirectoryHistory.show('home');
  const stale = body.children.at(-1);
  walk(stale).find(el => el.type === 'password').value = 'synthetic';
  await walk(stale).find(el => el.tagName === 'form').onsubmit({ preventDefault(){} });
  await pending;
  assert.equal(reads.filter(([path]) => path === '/staff/clients/17').length, 1);
});
