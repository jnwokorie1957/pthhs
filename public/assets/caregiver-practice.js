(() => {
  const preview=new URLSearchParams(location.search).get('preview')==='john-doe';
  let uid='',selected='primary',packetVersion='';
  const drafts=new Map(),forms=new Map(),steps=new Map();
  function reset(){uid='';packetVersion='';selected='primary';drafts.clear();forms.clear();steps.clear();}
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
    if(!body && /^\/application\/reading-documents\/\d{1,2}$/.test(path))return;
    if(path==='/application/packet'||path==='/application/session'||path==='/opportunities'&&!body)return;
    if(path==='/applications'&&!body)return {items:items()};
    if(path==='/application'||path==='/applications/'+selected){
      if(body)drafts.set(selected,{state:'draft',packetVersion:drafts.get(selected)?.packetVersion||packetVersion,answers:{...body.answers},revision:(drafts.get(selected)?.revision||0)+1});
      const draft=drafts.get(selected);
      return {application:draft?.revision?draft:null};
    }
    if(path==='/application/documents'&&!body)return {items:[]};
    const kind=path.match(/^\/application\/forms\/(cch|i9|new_hire|w4)$/)?.[1];
    if(kind){const key=selected+':'+kind;if(body)forms.set(key,{fields:{...body.fields},state:body.submit?'submitted':'draft',revision:(forms.get(key)?.revision||0)+1});return {form:forms.get(key)||null};}
    throw Error('This practice application uses sample information. Uploads, downloads and submissions are disabled.');
  }
  function banner(){if(!uid)return;let box=document.getElementById('practice-context');if(!box){box=document.createElement('section');box.id='practice-context';box.className='cg-practice';document.getElementById('caregiver-summary').prepend(box);}box.textContent='John Doe · Practice application. Use fictional information. Refreshing clears your practice drafts.';}
  document.addEventListener('workforce-caregiver-session',banner);
  document.addEventListener('workforce-session-cleared',()=>{reset();document.getElementById('practice-context')?.remove();});
  window.CaregiverPractice={preview,enable,request,items,select,create,setPacketVersion(version){if(uid)packetVersion=version;},rememberStep(label){steps.set(selected,label);},resume(){return steps.get(selected)||'PAS attendant role';},get active(){return !!uid;}};
})();
