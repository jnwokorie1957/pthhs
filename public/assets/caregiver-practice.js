(() => {
  const preview=new URLSearchParams(location.search).get('preview')==='john-doe';
  let uid='',selected='primary',packetVersion='';
  const receipts=new Map(),drafts=new Map(),forms=new Map(),steps=new Map();
  function reset(){uid='';packetVersion='';selected='primary';drafts.clear();receipts.clear();forms.clear();steps.clear();}
  function enable(actor){reset();if(preview&&window.CaregiverEntry.personal&&actor.applicationsEnabled&&!actor.existingCaregiver)uid=actor.uid;}
  function select(id){
    if(!uid)return;
    if(id!=='primary'&&!drafts.has(id))throw Error('This practice draft has cleared. Open My application to start again.');
    selected=id;
    if(!drafts.has(id))drafts.set(id,{state:'draft',answers:{},revision:0});
  }
  function create(){
    if(!uid)throw Error('Open the private practice position first.');
    const id=drafts.has('primary')?crypto.randomUUID():'primary';drafts.set(id,{state:'draft',answers:{},revision:0});select(id);return id;
  }
  function items(){return Array.from(drafts,([applicationId,draft],i)=>({applicationId,state:draft.state,title:'John Doe · Practice application '+(i+1)}));}
  function request(path,body,user){
    if(!uid)return;
    if(user?.uid!==uid)throw Error('Your account changed. Reopen the practice application.');
    if(['/application/phone-photo/start','/application/phone-photo/status','/application/phone-photo/cancel'].includes(path))return;
    if(!body && /^\/application\/reading-documents\/\d{1,2}$/.test(path))return;
    if(path==='/application/packet'||path==='/application/session'||path==='/opportunities'&&!body)return;
    if(path==='/applications'&&!body)return {items:items()};
    if(path==='/application'||path==='/applications/'+selected){
      if(body)drafts.set(selected,{state:'draft',packetVersion:drafts.get(selected)?.packetVersion||packetVersion,answers:{...body.answers},revision:(drafts.get(selected)?.revision||0)+1});
      const draft=drafts.get(selected);
      return {application:draft?.revision?draft:null};
    }
    if(path==='/application/documents'&&!body)return {items:[],receivedKinds:[...(receipts.get(selected)||[])]};
    const upload=path.match(/^\/application\/documents\/upload\/(identity|social_security|insurance_card|direct_deposit)$/);
    if(upload && body instanceof Blob){
      const id=selected,owner=uid;
      return (async()=>{
        if(!body.size || body.size>32_000_000)throw Error('Choose a file up to 32 MB.');
        const bytes=new Uint8Array(await body.slice(0,12).arrayBuffer());
        const prefix=Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
        const pdf=/^255044462d/.test(prefix);
        if(pdf ? !/%%EOF\s*$/.test(await body.slice(-1024).text()) : !/^(ffd8ff|89504e470d0a1a0a|52494646.{8}57454250|49492a00|4d4d002a)/.test(prefix)) throw Error('Choose a readable PDF, JPEG, PNG, WebP or TIFF.');
        if(uid!==owner||selected!==id)throw Error('The application changed. Choose the file again.');
        const kinds=receipts.get(id)||new Set();kinds.add(upload[1]);receipts.set(id,kinds);
        return {practice:true};
      })();
    }
    if(!body && /^\/application\/forms\/(?:cch|i9|new_hire|w4)\?context=employer$/.test(path))return;
    const kind=path.match(/^\/application\/forms\/(cch|i9|new_hire|w4)$/)?.[1];
    if(kind){
      const key=selected+':'+kind;
      if(body){
        const previous=forms.get(key);
        if(previous?.state==='submitted')throw Error('This practice form has already been submitted.');
        forms.set(key,{fields:{...body.fields},state:body.submit?'submitted':'draft',revision:(previous?.revision||0)+1,
          signature:body.submit?{...structuredClone(body.signature),signedAt:new Date().toISOString()}:null});
      }
      // The John Doe exercise models an accepted offer entirely in memory.
      if(body)return {form:forms.get(key)};
      return window.workforceApi(path+'?context=employer').then(({employer})=>({form:forms.get(key)||null,employer:{...employer,offerAccepted:true}}));
    }
    throw Error('This practice application uses sample information. Uploads, downloads and submissions are disabled.');
  }
  function banner(){if(!uid)return;let box=document.getElementById('practice-context');if(!box){box=document.createElement('section');box.id='practice-context';box.className='cg-practice';document.getElementById('caregiver-summary').prepend(box);}box.textContent='John Doe · Practice application. Use sample files. Practice files stay on this device. Refreshing clears practice progress.';}
  document.addEventListener('workforce-caregiver-session',banner);
  document.addEventListener('workforce-session-cleared',()=>{reset();document.getElementById('practice-context')?.remove();});
  window.CaregiverPractice={preview,enable,request,items,select,create,receivePhoto(kind,app){if(!uid||app!==selected)return;const kinds=receipts.get(app)||new Set();kinds.add(kind);receipts.set(app,kinds);},setPacketVersion(version){if(uid)packetVersion=version;},rememberStep(label){steps.set(selected,label);},resume(){return steps.get(selected)||'PAS attendant role';},get active(){return !!uid;}};
})();
