(() => {
  let employer={}, applicationData={}, confirmations={read:false,consent:false},signatureUi=null,appearance={style:'cursive'};
  let version=0,saveQueue=Promise.resolve(),busy=false,renderNumber=0,renderTask=null,libraryPromise=null,schemaPromise=null;
  let guidedEntry = false, appliedSignature = null, draftSignerName, dateTimer, openedOn, serverDate, clockOffset = 0;
  function fullName() {
    if (applicationData.firstName && applicationData.lastName) return [applicationData.firstName,applicationData.lastName].join(' ').trim();
    if (kind === 'cch') return String(fields['Applicant Name Print'] || '').trim();
    const ids = kind === 'i9' ? ['First Name Given Name','Last Name (Family Name)'] :
      kind === 'w4' ? schema.fields.slice(0,2).map(f=>f.id) : ['firstName','lastName'];
    return ids.every(id=>fields[id]) ? ids.map(id=>fields[id]).join(' ').trim() : '';
  }
  const scrollTop=()=>{panel.scrollIntoView?.({block:'start',behavior:'instant'});panel.querySelector('button')?.focus({preventScroll:true});};
  async function action(task,trigger=document.activeElement){
    if(busy)return;
    busy=true;const sequence=generation;panel.setAttribute('aria-busy','true');
    panel.querySelector('#official-action-error')?.remove();status('Working…');
    try{await task();}
    catch(error){
      if(sequence===generation){
        const issue=error.issue||serverIssue(error);
        if(issue)await showIssue(issue);
        else{
          const message = errorMessage(error);status(message,true);
          const notice=text('p',message);notice.id='official-action-error';notice.className='official-field-error';
          notice.setAttribute('role','alert');notice.tabIndex=-1;
          if(trigger?.isConnected && panel.contains(trigger))trigger.after(notice);else panel.prepend(notice);
          notice.focus({preventScroll:true});notice.scrollIntoView({block:'nearest'});
        }
      }
    }finally{if(sequence===generation&&document.getElementById('portal-form-status').textContent==='Working…')status('Ready. Your saved entries are up to date.');busy=false;panel.removeAttribute('aria-busy');}
  }
  function returnToApplication(){
    const label={i9:'I-9',w4:'W-4',new_hire:'Texas New Hire information',cch:'DPS CCH acknowledgment'}[kind];
    const signed=record?.state==='submitted',loaded=!!schema&&!!pdf,waiting=offerPending();
    clear();window.WorkforceReview?.formReturned(label,signed);
    if(!signed){
      const message=!loaded?'Choose a form to try again.':waiting?'I-9 draft saved. You can sign after the office records your accepted offer.':label+' draft saved. Reopen it and use the signing action to submit it to the office.';
      document.getElementById('application-message').textContent=message;status(message);
    }
  }

  let generation = 0, pdf = null, loadingTask = null, schema, kind, record = null, fields = {}, pageNumber = 1, dirty = false, ready = Promise.resolve();
  const panel = document.getElementById('portal-form-editor');
  const text = (tag, value) => { const node = document.createElement(tag); node.textContent = value; if(tag==='button')node.className='btn-secondary'; return node; };
  const signingDate = signedAt => new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date(signedAt));
  function prefillFromApplication(app) {
    const first = app.firstName || '', last = app.lastName || '';
    const name = first && last ? [first,last].join(' ').trim() : '';
    const street = [app.street,app.unit].filter(Boolean).join(' ');
    const ssn = /^\d{3}-?\d{2}-?\d{4}$/.test(app.ssn || '') ? app.ssn : '';
    const birth = /^(\d{4})-(\d{2})-(\d{2})$/.exec(app.birthDate || '');
    const dob = birth ? [birth[2],birth[3],birth[1]].join('/') : '';
    let values;
    if (kind === 'w4') {
      const city = [app.city,[app.state,app.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
      values = Object.fromEntries(schema.fields.slice(0,5).map((field,i) => [field.id,[first,last,street,city,ssn][i]]));
    } else if (kind === 'new_hire') {
      values = {firstName:first,middleName:app.middleName,lastName:last,address:street,city:app.city,state:app.state,zip:app.zip,employeeSSN:ssn,birthDate:dob};
    } else if (kind === 'cch') {
      values = {'Applicant Name Print':name};
    } else {
      values = {'First Name Given Name':first,'Last Name (Family Name)':last,'Address Street Number and Name':app.street,
        'Apt Number (if any)':app.unit,'City or Town':app.city,State:app.state,'ZIP Code':app.zip,
        'Date of Birth mmddyyyy':dob,'US Social Security Number':ssn,"Employees E-mail Address":app.email,'Telephone Number':app.phone};
    }
    let changed = false;
    for (const [id,value] of Object.entries(values)) {
      const current = String(fields[id] || '').trim();
      const masked = schema.fields.some(f=>f.id===id && f.sensitive) && /^[*•x]{3}-?[*•x]{2}-?\d{4}$/i.test(current);
      if (value && current !== value && (!current || masked || kind === 'cch')) { fields[id] = value; changed = true; }
    }
    return changed;
  }
  function updateSigningDate() {
    if (!schema) return;
    const today = signingDate(Date.now()+clockOffset);
    employer.signingDate = record?.signature?.signedAt ? signingDate(record.signature.signedAt) : (today === openedOn && serverDate ? serverDate : today);
    const date = document.getElementById('official-signature-date');
    if (date) date.value = employer.signingDate;
  }
  document.addEventListener('visibilitychange',()=>{if (!document.hidden) updateSigningDate();});
  function paintSignatureLine() {
    const line = document.getElementById('official-signature-name');
    if (!line || line.tagName !== 'BUTTON') return;
    const signature = record?.signature || appliedSignature;
    line.value = signature?.name || '';
    line.disabled = record?.state === 'submitted' || offerPending();
    line.setAttribute('aria-label',offerPending() ? 'I-9 signing opens after the office records your accepted offer' : signature ? 'Signature of '+signature.name : 'Add your signature');
    if (signature) window.WorkforceSignature.paint(line,signature.name,signature.appearance || {style:'cursive'});
    else line.textContent = offerPending() ? 'Awaiting accepted offer' : 'Add signature';
  }
  function bindSignatureLine() {
    let field = document.getElementById('official-signature-name');
    if (!field) {
      const row = text('label','Signature'); row.className = 'official-signing-detail'; field = document.createElement('input'); row.append(field); panel.append(row);
    }
    const line = text('button',''); line.type = 'button'; line.id = 'official-signature-name'; line.className = 'official-signature-line';
    field.replaceWith(line);
    line.onclick = () => signatureUi?.open();
    if (!document.getElementById('official-signature-date')) {
      const row = text('label',record?.signature ? 'Date signed' : 'Today’s date'); row.className = 'official-signing-detail';
      const date = document.createElement('input'); date.id = 'official-signature-date'; date.readOnly = true; row.append(date); panel.append(row);
    }
    paintSignatureLine(); updateSigningDate();
  }
  const offerPending = () => kind==='i9' && record?.state!=='submitted' && employer.offerAccepted!==true;
  const status = (value,error=false) => {document.getElementById('portal-form-status').textContent=value;const local=document.getElementById('official-form-feedback');if(local){local.textContent=value;local.classList.toggle('error',error);}};
  function errorMessage(error){
    const messages={
      application_not_found:'Save your first and last names in Contact information, then reopen this form.',
      signature_required:'Check the name in Contact information, then review the form and apply your matching signature.',
      invalid_signature:'Open the signature field and type your full name or draw a clear signature, then select Use this signature.',
      form_revision_conflict:'A newer draft exists. Keep this tab open to copy any changes, then reopen the form to load the latest version.',
      form_version_review_required:'The office has a newer edition of this form. Contact the office about updating your draft.',
      form_already_submitted:'The office already has a signed copy. Reopen it from Documents & forms to view it.',
      i9_offer_required:'The office must record your accepted job offer before you can sign the I-9. You can still save a draft.',
    };
    if(error instanceof TypeError && /fetch|network|load failed/i.test(error.message))return 'The form could not reach the office. Keep it open, check your connection and try saving again.';
    return messages[error.code]||error.message||'Saving failed. Keep this form open and try again.';
  }
  let autosaveTimer;
  function pending(){return !!schema && !!pdf && record?.state!=='submitted' && dirty;}
  function scheduleAutosave(){
    const sequence=generation;
    clearTimeout(autosaveTimer);
    autosaveTimer=setTimeout(()=>save().catch(error=>{if(sequence===generation)status('Draft not saved. '+errorMessage(error),true);}),900);
  }
  async function saveNavigation(){
    const sequence=generation;
    do {clearTimeout(autosaveTimer);await save();} while(sequence===generation && pending());
  }
  let attemptedPage = null, signingAttempt = false;
  let activeIssue=null;
  function clearIssue(){
    activeIssue=null;panel.querySelector('#official-field-error')?.remove();
    for(const control of panel.querySelectorAll('[aria-describedby~="official-field-error"]')){
      const tokens=control.getAttribute('aria-describedby').split(/\s+/).filter(id=>id!=='official-field-error');
      if(tokens.length)control.setAttribute('aria-describedby',tokens.join(' '));else control.removeAttribute('aria-describedby');
      control.classList.remove('required-missing');control.removeAttribute('aria-invalid');
    }
  }
  function serverIssue(error){
    if(!schema)return;
    const id=error.fieldIds?.[0] || (error.code==='signature_required'||error.code==='invalid_signature'?'official-signature-name':null);
    if(!id)return;
    const index=schema.fields.findIndex(f=>f.id===id),field=schema.fields[index];
    if(field){
      const local=refreshCompleteness().find(issue=>issue.controlId==='official-'+index || issue.controlIds?.includes('official-'+index) || (kind==='w4'&&index===3&&issue.controlId.startsWith('official-city-')));
      if(local)return local;
      return {label:'Check '+field.label+' and try again.',controlId:kind==='w4'&&index===3?'official-city-0':'official-'+index,page:field.page};
    }
    const labels={'official-signature-name':'Apply the signature matching your name in Contact information.','official-form-read':'Check the box to confirm your review of the form.','official-electronic-consent':'Confirm electronic consent before submitting.'};
    if(labels[id])return {label:labels[id],controlId:id,page:pageNumber};
  }
  async function showIssue(issue){
    clearIssue();
    if(issue.page && pageNumber!==issue.page){pageNumber=issue.page;await renderPage();}
    let control=document.getElementById(issue.controlId);
    if(control?.closest('.pdf-stage:not(.guided-entry)'))panel.querySelector('#official-guide-toggle')?.click();
    if(control?.disabled){control=panel.querySelector('.form-return-bar button');}
    if(!control){status(issue.label,true);return;}
    const note=text('p',issue.label);note.id='official-field-error';note.className='official-field-error';note.setAttribute('role','alert');
    const group=control.closest('.pdf-status-group')||control.closest('.pdf-field,.application-check,.official-signing-detail');
    (group||control).after(note);
    for(const id of issue.controlIds||[control.id]){
      const target=document.getElementById(id);if(!target)continue;
      target.classList.add('required-missing');target.setAttribute('aria-invalid','true');
      const described=new Set((target.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));described.add(note.id);
      target.setAttribute('aria-describedby',[...described].join(' '));
    }
    activeIssue=issue;status(issue.label,true);
    control.focus({preventScroll:true});control.scrollIntoView({block:'center',behavior:'instant'});
  }
  function invalidDraftField(){
    for(const [index,field] of schema.fields.entries()){
      const value=fields[field.id];
      if(typeof value!=='string')continue;
      const checked=field.sensitive?value.replace(/[ -]/g,''):value;
      let format='';
      if(checked.length>field.maxLength)format='Use up to '+field.maxLength+' characters.';
      else if(/[^\x20-\x7e\xa0-\xff\u2013\u2014\u2018\u2019\u201c\u201d]/.test(checked))format='Remove unsupported characters or line breaks.';
      else if(field.type==='select'&&value&&!field.options?.includes(value))format='Choose an option from the list.';
      if(format)return {label:field.label+'. '+format,controlId:kind==='w4'&&index===3?'official-city-0':'official-'+index,page:field.page};
    }
  }
  function refreshCompleteness() {
    const target=document.getElementById('official-form-completion');if(!target||!schema)return [];
    const issues=[],exempt=kind==='w4'&&fields[schema.fields[15].id]===true;
    const add=(label,controlId,page=1)=>issues.push({label,controlId,page});
    if(record?.state!=='submitted'){
      for(const [i,field]of schema.fields.entries()){
        if(!field.required||field.type==='checkbox'||(exempt&&kind==='w4'&&i>=5&&i<=14))continue;
        if(kind==='w4'&&i===3){
          const [city,state,zip]=window.WorkforceFormFields.cityParts(fields[field.id]);
          if(!city.trim())add('Enter your city or town.','official-city-0');
          if(!/^[A-Z]{2}$/.test(state))add('Enter the two-letter state abbreviation.','official-city-1');
          if(!/^\d{5}(?:-\d{4})?$/.test(zip))add('Enter a five-digit ZIP code or ZIP+4.','official-city-2');
        }
        else if(!String(fields[field.id]??'').trim())add(kind==='cch'?'Add your first and last names in Contact information, then reopen this form.':'Complete '+field.label+'.','official-'+i,field.page);
      }
      const group=kind==='i9'?schema.fields.filter(f=>/^CB_[1-4]$/.test(f.id)):kind==='w4'&&!exempt?schema.fields.slice(5,8):[];
      if(group.length&&group.filter(f=>fields[f.id]===true).length!==1){add(kind==='i9'?'Choose one citizenship or immigration status.':'Choose one filing status.','official-'+schema.fields.indexOf(group[0]));issues[issues.length-1].controlIds=group.map(f=>'official-'+schema.fields.indexOf(f));}
    }
    const requireField=(id,label)=>{if(!String(fields[id]||'').trim())add(label,'official-'+schema.fields.findIndex(f=>f.id===id),1);};
    if(kind==='i9'&&record?.state!=='submitted'){
      if(fields.CB_3===true)requireField('3 A lawful permanent resident Enter USCIS or ANumber','USCIS / A-number for lawful permanent resident');
      if(fields.CB_4===true){requireField('Exp Date mmddyyyy','Employment authorization expiry or N/A when permitted');const ids=['USCIS ANumber','Form I94 Admission Number','Foreign Passport Number and Country of IssuanceRow1'];if(ids.filter(id=>String(fields[id]||'').trim()).length!==1)add('Enter exactly one USCIS number, I-94 number, or foreign passport and country','official-'+schema.fields.findIndex(f=>f.id===ids[0]),1);}
    }
    if(record?.state!=='submitted'){
      const ssnId=kind==='i9'?'US Social Security Number':kind==='new_hire'?'employeeSSN':kind==='w4'?schema.fields[4].id:null;
      if(ssnId&&fields[ssnId]&&!/^\d{3}-?\d{2}-?\d{4}$/.test(String(fields[ssnId])))add('Social Security number — enter all nine digits','official-'+schema.fields.findIndex(f=>f.id===ssnId),1);
      if(kind==='w4'&&!exempt)for(const field of schema.fields.slice(9,12))if(String(fields[field.id]??'').trim()&&!/^\d{1,9}(?:\.\d{1,2})?$/.test(String(fields[field.id])))add(field.label+' — enter an amount such as 0 or 100.00','official-'+schema.fields.indexOf(field),1);
      if(!offerPending()&&!appliedSignature)add('Choose Add signature, then Use this signature.','official-signature-name',pageNumber);
      if(!offerPending()&&kind!=='cch'&&!confirmations.read)add('Check the box to confirm that you reviewed the form.','official-form-read',pageNumber);
      if(!offerPending()&&kind!=='cch'&&!confirmations.consent)add('Check the box to consent to electronic signing.','official-electronic-consent',pageNumber);
    }
    if(activeIssue && !issues.some(i=>i.controlId===activeIssue.controlId) && invalidDraftField()?.controlId!==activeIssue.controlId)clearIssue();
    window.WorkforceReview?.paintMissing(target,signingAttempt || attemptedPage===pageNumber ? issues : [],'Complete these items before signing');
    return issues;
  }
  for(const event of ['input','change'])panel.addEventListener(event,refreshCompleteness);
  function clear(){clearIssue();clearTimeout(autosaveTimer);clearInterval(dateTimer);appliedSignature=null;draftSignerName=undefined;serverDate='';openedOn='';clockOffset=0;attemptedPage=null;signingAttempt=false;window.WorkforceNavigation?.formClosed();generation++;renderNumber++;renderTask?.cancel();renderTask=null;loadingTask?.destroy().catch(()=>{});loadingTask=null;pdf=null;schema=null;employer={};applicationData={};fields={};record=null;dirty=false;signatureUi=null;appearance={style:'cursive'};confirmations={read:false,consent:false};version=0;panel.replaceChildren();}
  function save(submit=false){
    const sequence=generation;
    saveQueue=saveQueue.catch(()=>undefined).then(async()=>{
      if(sequence!==generation||!schema||!pdf||record?.state==='submitted'||(!dirty&&!submit))return;
      const currentVersion=version,snapshot={...fields};
      const issue=invalidDraftField();if(issue)throw Object.assign(Error(issue.label),{issue});
      if(submit&&kind==='i9'&&employer.offerAccepted!==true)throw Error('I-9 signing opens after the office records your accepted job offer. Save this draft and continue your application.');
      const result=await workforceApi('/application/forms/'+kind,{revision:record?.revision||0,fields:snapshot,submit,...(submit?{signature:{name:appliedSignature?.name,electronicConsent:kind==='cch'||confirmations.consent,formRead:kind==='cch'||confirmations.read,appearance:signatureUi.get()}}:{})});
      if(sequence!==generation)return;record=result.form;dirty=version!==currentVersion;
      updateSigningDate();
      status(record.state==='submitted'?'Signed and submitted to the office.':dirty?'Saved. Your latest changes still need saving.':'Form draft saved securely.');
    });return saveQueue;
  }
  async function renderPage() {
    const sequence = generation,renderId=++renderNumber;clearIssue();if(signatureUi){appearance=signatureUi.snapshot();draftSignerName=signatureUi.getName();}signatureUi=null;renderTask?.cancel();panel.replaceChildren();
    const feedback=document.createElement('p');feedback.id='official-form-feedback';feedback.className='form-feedback';feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');panel.append(feedback);
    const bar=text('div','');bar.className='form-return-bar';bar.append(text('strong','My application / '+({i9:'I-9',w4:'W-4',new_hire:'Texas new-hire information',cch:'DPS CCH acknowledgment'}[kind])));const exit=text('button',record?.state==='submitted'?'Return to application':'Save & return to application');exit.type='button';exit.onclick=()=>action(async()=>{await saveNavigation();returnToApplication();});bar.append(exit);
    if(record?.state!=='submitted'&&!offerPending()){
      const review=text('button','Review & sign');review.type='button';review.id='official-review-sign';review.disabled=true;review.className='btn-primary';
      review.onclick=()=>{const field=panel.querySelector('.signature-field');field?.focus({preventScroll:true});field?.scrollIntoView({block:'center'});};bar.append(review);
    }
    panel.append(bar);
    if(offerPending()){const notice=text('p','The office must record your accepted job offer before you can sign the I-9. You can fill out this draft and continue your application now.');notice.className='notice';panel.append(notice);}

    const completion=document.createElement('section');completion.id='official-form-completion';completion.hidden=true;completion.setAttribute('aria-label','Missing required form fields');panel.append(completion);
    const page = await pdf.getPage(pageNumber); if (sequence !== generation||renderId!==renderNumber) return;
    const pageCount = kind === 'new_hire' ? 1 : pdf.numPages;
    const nav = document.createElement('div'); nav.className = 'workforce-actions';
    for (const [label, direction] of [['Previous form page', -1], ['Next form page', 1]]) {
      const button = text('button', label); button.type = 'button'; button.disabled = pageNumber + direction < 1 || pageNumber + direction > pageCount;
      button.onclick=()=>action(async()=>{if (direction > 0 && !window.WorkforceReview?.freeNavigation()) {
        attemptedPage=pageNumber;
        const issue=refreshCompleteness().find(item => document.getElementById(item.controlId) && !['official-signature-name','official-form-read','official-electronic-consent'].includes(item.controlId));
        if(issue){await showIssue(issue);return;}
      }
      attemptedPage=null;signingAttempt=false;await saveNavigation();pageNumber+=direction;await renderPage();scrollTop();}); nav.append(button);
    }
    if(pageCount>1){nav.append(text('span', 'Page ' + pageNumber + ' of ' + pageCount)); panel.append(nav);}
    const viewport = page.getViewport({scale: 1.5}), canvas = document.createElement('canvas'); canvas.width = viewport.width; canvas.height = viewport.height; canvas.className = 'official-form-canvas';
    canvas.setAttribute('aria-label', 'Official ' + kind.toUpperCase() + ' page ' + pageNumber); canvas.setAttribute('role', 'img'); const scroll=document.createElement('div');scroll.className='pdf-scroll';const stage=document.createElement('div');stage.className='pdf-stage';stage.append(canvas);scroll.append(stage);const guide=text('button','');guide.type='button';guide.id='official-guide-toggle';
    if(schema.fields.some(field=>field.page===pageNumber)){
      const updateGuide=()=>{stage.classList.toggle('guided-entry',guidedEntry);guide.textContent=guidedEntry?'Show official page':'Use larger fields';guide.setAttribute('aria-pressed',String(guidedEntry));};
      guide.onclick=()=>{guidedEntry=!guidedEntry;updateGuide();};updateGuide();panel.append(guide);
    }
    panel.append(scroll);
    renderTask=page.render({canvasContext:canvas.getContext('2d'),viewport});try{await renderTask.promise;}catch(e){if(e.name==='RenderingCancelledException')return;throw e;}if(sequence!==generation||renderId!==renderNumber)return;
    const content=await page.getTextContent();if(sequence!==generation)return;
    const transcript = document.createElement('details'); transcript.append(text('summary','Read this form page as text'));
    transcript.append(text('p',content.items.map(item=>item.str||'').join(' '))); panel.append(transcript);
    updateSigningDate();
    window.WorkforceFormFields.render({target:stage,schema,kind,pageNumber,fields,employer,fullName:record?.signature?.name||fullName(),readOnly:record?.state==='submitted',legacyTexas:kind==='new_hire'&&record?.state==='submitted'&&!record.newHireEmployer&&!window.CaregiverPractice?.active,onChange:(id,value)=>{
      if(fields[id]===value)return;
      const hadSignature=!!appliedSignature;
      fields[id]=value;dirty=true;version++;if(hadSignature)signatureUi?.invalidate();confirmations={read:false,consent:false};scheduleAutosave();
      if(hadSignature){const note=panel.querySelector('.signature-reusable [role=status]');if(note)note.textContent='Your answers changed. Review the form and apply your signature again.';}
      status('Saving changes…');
      for(const key of ['official-form-read','official-electronic-consent']){const check=document.getElementById(key);if(check)check.checked=false;}
      const group=kind==='i9'?schema.fields.filter(f=>/^CB_[1-4]$/.test(f.id)):kind==='w4'?schema.fields.slice(5,8):[];
      if(value===true&&group.some(f=>f.id===id))for(const other of group.filter(f=>f.id!==id)){fields[other.id]=false;const control=document.getElementById('official-'+schema.fields.indexOf(other));if(control)control.checked=false;}
      if(kind==='w4'&&id===schema.fields[15].id){for(let i=5;i<=14;i++){const f=schema.fields[i],control=document.getElementById('official-'+i);if(value===true)delete fields[f.id];if(control){control.disabled=value===true;if(value===true){control.value='';control.checked=false;}control.setAttribute('aria-required',String(value!==true&&f.required));const star=control.parentElement.querySelector('.pdf-required');if(star)star.hidden=value===true;}}}
    }});
    panel.append(text('p',kind==='cch'?(fullName()?'Review Section 1 and apply your signature.':'Add your first and last name in Contact information, then reopen this form to sign.'):kind==='new_hire'?'Complete the employee boxes on this report and send them to the office. Employer information is filled automatically. The office confirms the actual date of hire, pay and reporting; this portal does not file the report with Texas.':'Required entries are marked *. Choose one status. For W-4 Step 3, enter 0 where an amount does not apply; follow the official exemption instructions if claiming exemption.'));
    const actions=document.createElement('div');actions.className='workforce-actions';
    const saveButton=text('button','Save form draft');saveButton.type='button';saveButton.disabled=record?.state==='submitted';saveButton.onclick=()=>action(async()=>{saveButton.disabled=true;try{await save();}finally{saveButton.disabled=false;}});actions.append(saveButton);
    const download=text('button','Download my saved form');download.type='button';download.disabled=!record;download.onclick=async()=>{try {await save();const blob=await workforceApi('/application/forms/'+kind+'/pdf',undefined,true),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='private-'+kind+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){status(e.message);}};actions.append(download);panel.append(actions);
    if(record?.state!=='submitted'){
      if(kind==='cch') panel.append(text('p','By selecting Acknowledge, sign & submit, you acknowledge Section 1 and sign this form electronically.'));
      else panel.append(text('h3',kind==='new_hire'?'Sign the Texas new hire confirmation':'Review, sign & submit this form'),text('p',kind==='i9'?'Complete all employee Section 1 fields and review the official attestation. Sign only after accepting a job offer. The employer and preparer/translator sign their own sections.':kind==='new_hire'?'Review your employee information and apply your signature to the portal confirmation.':'Review all five pages, your withholding selections and the Step 5 declaration before signing. Your signature is the final entry. Employer fields are completed by the office.'));
      if(kind!=='cch'&&!offerPending())for(const [id,label]of [['official-form-read','I have reviewed the complete official form and its declaration.'],['official-electronic-consent','I choose to sign this form electronically and submit it to Primetime.']]){const row=document.createElement('label');row.className='application-check';const input=document.createElement('input');input.type='checkbox';input.id=id;input.checked=id==='official-form-read'?confirmations.read:confirmations.consent;input.onchange=()=>{confirmations[id==='official-form-read'?'read':'consent']=input.checked;};row.append(input,text('span',label));panel.append(row);}
      bindSignatureLine();
      if(!offerPending())signatureUi = window.WorkforceSignature.mount(panel,{
        name:fullName(), signerName:fullName, initialName:draftSignerName, appearance, appliedSignature, editableName:true, dialog:true,
        onChange:()=>{appliedSignature=null;paintSignatureLine();},
        onApply:(value,name)=>{appliedSignature={name,appearance:value};paintSignatureLine();updateSigningDate();refreshCompleteness();}
      });
      const review=document.getElementById('official-review-sign');if(review)review.disabled=!signatureUi;
      if(offerPending()){const later=text('button','Save draft & continue application');later.type='button';later.onclick=()=>action(async()=>{await saveNavigation();returnToApplication();});panel.append(later);}
      else {const submit=text('button',kind==='cch'?'Acknowledge, sign & submit':kind==='new_hire'?'Confirm & send employee information':'Sign & submit '+(kind==='i9'?'I-9 employee section':'W-4'));submit.type='button';submit.className='btn-primary';submit.onclick=()=>action(async()=>{signingAttempt=true;const missing=refreshCompleteness();if(missing.length){await showIssue(missing[0]);return;}submit.disabled=true;try{await save(true);returnToApplication();}finally{submit.disabled=false;}},submit);panel.append(submit);}

    }
    if(record?.state==='submitted'){bindSignatureLine();window.WorkforceSignature.mount(panel,{name:record.signature.name,appearance:record.signature.appearance||{style:'cursive'},readOnly:true});const done=text('button','Continue application');done.type='button';done.onclick=()=>returnToApplication();panel.append(done);}
    refreshCompleteness();
  }
  window.WorkforceForms={clear,pending,flush:async()=>{await ready;await saveNavigation();},open:async (selected,application={})=>{
    await saveNavigation(); clear(); const sequence=generation; kind=selected;guidedEntry=window.matchMedia('(max-width: 700px)').matches;applicationData={...application};pageNumber=1;window.WorkforceNavigation?.form(selected);status('Loading the official form…');
    ready=(async()=>{try {
      const [library,response,saved]=await Promise.all([libraryPromise??=import('/assets/form-viewer/pdf.mjs'),schemaPromise??=fetch('/assets/forms/schema.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Form definitions unavailable');return r.json();}).catch(e=>{schemaPromise=null;throw e;}),workforceApi('/application/forms/'+kind)]);
      if(sequence!==generation)return;const schemas=response;schema=schemas[kind];record=saved.form;employer={...(saved.employer||{})};fields={...(record?.fields||{})};
      const serverTime=Date.parse(employer.asOf);
      clockOffset=Number.isFinite(serverTime)?serverTime-Date.now():0;
      openedOn=signingDate(Date.now()+clockOffset);serverDate=employer.signingDate;
      updateSigningDate();
      if(record?.state!=='submitted')dateTimer=setInterval(updateSigningDate,30_000);
      const prefilled = record?.state !== 'submitted' && prefillFromApplication(application);
      library.GlobalWorkerOptions.workerSrc='/assets/form-viewer/pdf.worker.mjs';const task=library.getDocument({url:'/assets/forms/'+schema.file,isEvalSupported:false,enableXfa:false});loadingTask=task;pdf=await task.promise;
      if(sequence!==generation){task.destroy();return;}dirty=!record||prefilled;if(record&&prefilled)scheduleAutosave();await renderPage();scrollTop();status(record?.state==='submitted'?'Signed form submitted to the office.':'Your entries save automatically as you fill out this form.');
    }catch(e){if(sequence!==generation)return;const message='The form could not be opened. '+errorMessage(e);status(message,true);const notice=text('p',message);notice.setAttribute('role','alert');notice.className='official-field-error';const back=text('button','Back to application');back.type='button';back.onclick=()=>returnToApplication();panel.replaceChildren(notice,back);}})();await ready;
  }};
})();
