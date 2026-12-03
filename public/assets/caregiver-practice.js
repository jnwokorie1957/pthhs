(() => {
  const preview=new URLSearchParams(location.search).get('preview')==='john-doe';
  let uid='',draft=null;const forms=new Map();
  function reset(){uid='';draft=null;forms.clear();}
  function enable(actor){reset();if(preview&&window.CaregiverEntry.personal&&actor.applicationsEnabled&&!actor.existingCaregiver)uid=actor.uid;}
  function request(path,body,user){
    if(!uid||user?.uid!==uid)return;
    if(path==='/application/packet'||path==='/application/session'||path==='/opportunities'&&!body)return;
    if(path==='/application'){
      if(body)draft={state:'draft',answers:{...body.answers},revision:(draft?.revision||0)+1};
      return {application:draft};
    }
    if(path==='/applications'&&!body)return {items:draft?[{...draft,applicationId:'primary'}]:[]};
    if(path==='/application/documents'&&!body)return {items:[]};
    const kind=path.match(/^\/application\/forms\/(cch|i9|new_hire|w4)$/)?.[1];
    if(kind){if(body)forms.set(kind,{fields:{...body.fields},state:body.submit?'submitted':'draft',revision:(forms.get(kind)?.revision||0)+1});return {form:forms.get(kind)||null};}
    throw Error('This practice application uses sample information. Uploads, downloads and submissions are disabled.');
  }
  function banner(){if(!uid)return;let box=document.getElementById('practice-context');if(!box){box=document.createElement('section');box.id='practice-context';box.className='cg-practice';document.getElementById('caregiver-summary').prepend(box);}box.textContent='John Doe · Practice application. Use fictional information. Changes stay in this tab and clear when you refresh.';}
  document.addEventListener('workforce-caregiver-session',banner);
  document.addEventListener('workforce-session-cleared',()=>{reset();document.getElementById('practice-context')?.remove();});
  window.CaregiverPractice={preview,enable,request,get active(){return !!uid;}};
})();
