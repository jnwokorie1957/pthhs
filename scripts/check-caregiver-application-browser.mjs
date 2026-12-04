// Run after building functions. The browser only sends application requests to the local fixture.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const server=path.resolve(process.env.CAREGIVER_FUNCTIONS_BUILD || 'functions/lib/workforce');
const {intakePacket,packetInventory}=await import(pathToFileURL(path.join(server,'packet.js')));
const {policyDocument}=await import(pathToFileURL(path.join(server,'policyDocuments.js')));
const {formRecord,formSchema,renderOfficialForm,storeFormRecord,readFormRecord}=await import(pathToFileURL(path.join(server,'eforms.js')));
const {employerDetails}=await import(pathToFileURL(path.join(server,'dates.js')));
const {prepareDocument}=await import(pathToFileURL(path.join(server,'documents.js')));
const {createRequire}=await import('node:module');
const requireBuild=createRequire(path.join(server,'documents.js'));const sharp=requireBuild('sharp');
const {PDFDocument}=requireBuild('pdf-lib');const sample=await PDFDocument.create();sample.addPage();const original=Buffer.from(await sample.save());
const pdf=Buffer.alloc(32_000_000,32);original.copy(pdf);pdf.write('%%EOF',pdf.length-5);
const {deviceValid}=await import(pathToFileURL(path.join(server,'caregiverVerification.js')));
const now=Date.now(), day=86400000, signedIn=Math.floor((now-29*day)/1000);
const device={uid:'fixture',expires:(signedIn*1000)+30*day,authTime:signedIn,remember:true,revokedAt:'v1'};
const origin='http://localhost:44444', hosted='https://pthhs.net';
const stage=process.env.CAREGIVER_STATIC_DIR;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
const assets=new Map();
async function asset(route,pathname){
  const candidate=stage && path.join(stage,pathname==='/caregiver'?'caregiver.html':pathname.slice(1));
  if(candidate && fs.existsSync(candidate))return route.fulfill({path:candidate});
  const key=pathname+new URL(route.request().url()).search;
  if(!assets.has(key))assets.set(key,(async()=>{const response=await fetch(hosted+key);assert(response.ok,'Unavailable public asset '+pathname);return {contentType:response.headers.get('content-type'),body:Buffer.from(await response.arrayBuffer())};})());
  return route.fulfill(await assets.get(key));
}
async function touchPath(cdp, target, path, end='touchEnd') {
  await target.scrollIntoViewIfNeeded();
  const bounds=await target.boundingBox();
  for (const [index,[x,y]] of path.entries()) {
    await cdp.send('Input.dispatchTouchEvent',{
      type:index?'touchMove':'touchStart',
      touchPoints:[{id:1,x:bounds.x+x*bounds.width,y:bounds.y+y*bounds.height}],
    });
  }
  await cdp.send('Input.dispatchTouchEvent',{type:end,touchPoints:[]});
}
async function checkPrimary(page, signedForms, acceptOffer, failNextSubmit, rejectNextAddress) {
  const signedName='Avery Example';
  const editor=page.locator('#portal-form-editor'), line=editor.locator('#official-signature-name');
  const open=async kind=>{await page.locator('#complete-'+kind).click();await line.waitFor();};
  const submit=kind=>editor.getByRole('button',{name:{
    i9:'Sign & submit I-9 employee section',w4:'Sign & submit W-4',
    cch:'Acknowledge, sign & submit',new_hire:'Confirm & send employee information',
  }[kind],exact:true});
  async function apply(style,remember=false){
    await line.click();
    const picker=editor.locator('dialog.signature-picker[open]');
    await picker.getByRole('button',{name:style==='drawn'?'Hand-drawn signature':'Typed signature',exact:true}).click();
    await picker.getByLabel('Remember this signature on this browser').setChecked(remember);
    if(style==='drawn'){
      const pad=picker.locator('canvas.signature-pad');await pad.scrollIntoViewIfNeeded();
      const box=await pad.boundingBox();
      await page.mouse.move(box.x+box.width*.1,box.y+box.height*.7);await page.mouse.down();
      await page.mouse.move(box.x+box.width*.35,box.y+box.height*.15,{steps:5});
      await page.mouse.move(box.x+box.width*.72,box.y+box.height*.65,{steps:8});await page.mouse.up();
    }else await picker.locator('.signature-name-input').fill(signedName);
    await picker.getByRole('button',{name:'Use this signature',exact:true}).click();
    await picker.waitFor({state:'hidden'});
    assert.equal(await line.evaluate(n=>n.value),signedName);
  }
  async function correction(id){
    await page.waitForFunction(id=>{
      const field=document.getElementById(id);
      return field===document.activeElement && field?.getAttribute('aria-invalid')==='true';
    },id);
  }
  await page.goto(origin+'/caregiver#application?applicationId=primary&section=Documents');
  await page.locator('#private-documents').waitFor();
  await page.locator('#application-next').click();await correction('social_security-choose');
  const documentError=page.locator('#application-action-error');await documentError.waitFor();
  assert.match(await documentError.innerText(),/social security/i);
  assert.match(await page.locator('#social_security-choose').getAttribute('aria-describedby'),/application-action-error/);
  const upload=page.locator('#direct_deposit-upload-form');
  assert.equal(await upload.locator('[aria-invalid=true]').count(),0);
  for(const sel of ['h3','[role=status]']){
    const rect=await upload.locator(sel).first().boundingBox();
    assert(rect && rect.width>50 && rect.height<70,'Direct deposit upload '+sel+' has space for readable text');
  }
  await page.locator('#social_security-file').setInputFiles({name:'sample-card.pdf',mimeType:'application/pdf',buffer:original});
  await page.locator('#social_security-upload-form.document-received').waitFor();
  await page.locator('#application-next').click();await page.locator('#complete-i9').waitFor();
  await open('i9');
  assert.equal(await submit('i9').count(),0,'Unaccepted offers cannot submit a signed I-9');
  await editor.getByRole('button',{name:'Save draft & continue application'}).click();
  await page.locator('#complete-w4').waitFor();
  assert.equal(signedForms.get('i9')?.state,'draft');
  acceptOffer();

  for(const kind of ['w4','i9','new_hire','cch']){
    await open(kind);
    if(kind==='w4'){
      const street=editor.locator('#official-2');
      await street.fill('100 Test Street 🏠');
      await editor.getByRole('button',{name:'Save & return to application'}).click();
      await correction('official-2');
      assert.equal(await street.inputValue(),'100 Test Street 🏠');
      assert(await editor.locator('#official-field-error').isVisible());
      // A stricter server may reject a value which passed the browser's validation.
      rejectNextAddress();
      await street.fill('100 Test Street');
      const rejection=page.waitForResponse(r=>r.url().includes('/application/forms/w4')&&r.status()===400);
      await editor.getByRole('button',{name:'Save & return to application'}).click();
      assert.deepEqual((await (await rejection).json()).fieldIds,[(await formSchema('w4')).fields[2].id]);
      await correction('official-2');assert(await editor.locator('#official-field-error').isVisible());
      await street.fill('101 Test Street');
      const missingCity=editor.locator('#official-city-0');
      await missingCity.fill('');
      await submit(kind).click();await correction('official-city-0');
      assert(await editor.locator('#official-field-error').isVisible());
      await missingCity.fill('Houston');await editor.locator('#official-5').check();
      for(const i of [9,10,11])await editor.locator('#official-'+i).fill('0');
      await submit(kind).click();await correction('official-signature-name');
      await apply('cursive',true);
      await editor.getByRole('button',{name:'Save & return to application'}).click();
      await open(kind);
      // A previously remembered appearance needs fresh consent and a real click for this form.
      await editor.locator('.signature-reusable [role=status]').filter({hasText:/remembered signature/i}).waitFor();
      await apply('cursive',true);
      failNextSubmit();
    }else if(kind==='i9'){
      const index=(await formSchema(kind)).fields.findIndex(field=>field.id==='CB_1');
      await submit(kind).click();await correction('official-'+index);
      await editor.locator('#official-'+index).check();
      await apply('drawn');
    }else await apply('cursive');
    if(kind!=='cch'){
      await submit(kind).click();await correction('official-form-read');
      await editor.locator('#official-form-read').check();
      await submit(kind).click();await correction('official-electronic-consent');
      await editor.locator('#official-electronic-consent').check();
    }
    await submit(kind).click();
    if(kind==='w4'){
      // A failed write must keep the signed form and draft values in view for an explicit retry.
      await page.waitForFunction(()=>document.getElementById('official-form-feedback')?.classList.contains('error'));
      assert(await editor.isVisible());assert.equal(await line.evaluate(n=>n.value),signedName);
      assert.equal(await editor.locator('#official-11').inputValue(),'0');
      assert.equal(signedForms.get(kind).state,'draft');await submit(kind).click();
    }
    await page.locator('#complete-'+kind).waitFor();
    assert.equal(signedForms.get(kind).state,'submitted');
    assert.equal(signedForms.get(kind).signature.name,signedName);
    assert.equal(signedForms.get(kind).signature.appearance.style,kind==='i9'?'drawn':'cursive');
    await open(kind);assert(await line.isDisabled());assert.equal(await line.evaluate(n=>n.value),signedName);
    await editor.getByRole('button',{name:'Continue application'}).click();
  }
}
try{
 const cases=['primary','additional','practice'];
 const selected=process.env.CAREGIVER_BROWSER_CASE;
 if(selected)assert(cases.includes(selected),'Unknown browser test case');
 for(const scenario of selected?[selected]:cases){
  const primary=scenario==='primary',practice=scenario==='practice';
  const page=await browser.newPage({viewport:primary?{width:1440,height:900}:{width:390,height:844},hasTouch:practice,isMobile:practice}), errors=[],calls=[];
  page.setDefaultTimeout(12000);page.on('pageerror',error=>errors.push(error.message));
  const received=new Set(),documents=new Set(),signedForms=new Map(); let slowSave,releaseSave,failSave=false,finishUpload=null; let draft=null,readRequested=false,openRecord=false;
  let offerAccepted=!primary, failNextSubmit=false, rejectAddress=false;
  if(primary){
    draft={state:'draft',packetVersion:intakePacket.version,revision:1,answers:{jobDescriptionRead:'Yes',
      firstName:'Avery',lastName:'Example',ssn:'000-00-1234',birthDate:'1990-01-02',street:'100 Test Street',
      city:'Houston',state:'TX',zip:'77000',phone:'(713) 555-0100',email:'avery@example.invalid'}};
    documents.add('identity');
  }
  let session;
  const handler=async route=>{
    const request=route.request(),url=new URL(request.url()),p=url.pathname, reply=(data,status=200)=>route.fulfill({json:data,status});
    if(url.origin!==origin)return route.abort();
    if(p.startsWith('/__/firebase/')) {
      let code='firebase.apps=[{}];';
      if(p.includes('app-compat'))code='window.firebase={apps:[{}]};';
      if(p.includes('auth-compat'))code="const user={uid:'fixture',email:'test@example.invalid',providerData:[{providerId:'google.com'}],emailVerified:true,getIdToken:async()=>'local-test'};const auth={currentUser:user,setPersistence:async()=>{},isSignInWithEmailLink:()=>false,onAuthStateChanged:cb=>setTimeout(()=>cb(user),0),getRedirectResult:async()=>({})};firebase.auth=()=>auth;firebase.auth.Auth={Persistence:{LOCAL:'local'}};";
      return route.fulfill({contentType:'text/javascript',body:code});
    }
    if(p.includes('/workforce-api/')){
      const api=p.split('/workforce-api')[1];calls.push(api);
      if(api==='/application/phone-photo/start'){
        const data=request.postDataJSON();
        assert.equal(data.practice,practice);assert.equal(data.kind,'direct_deposit');
        session={kind:data.kind,state:'waiting',practice,id:crypto.randomUUID(),token:'a'.repeat(22)+'.'+'b'.repeat(43),expires:Date.now()+300000};
        return reply({id:session.id,token:session.token,expires:session.expires});
      }
      if(api==='/application/phone-photo/status'){assert.equal(request.postDataJSON().id,session.id);return reply({state:session.state,kind:session.kind,practice});}
      if(api.startsWith('/phone-photo/')){
        assert.equal(request.headers()['x-photo-link'],session.token);
        if(api.endsWith('/send')){
          if(practice)assert.equal(request.postDataBuffer()?.length||0,0);
          else{const photo=request.postDataBuffer();const metadata=await sharp(photo).metadata();assert(metadata.width>=100&&metadata.height>=100, 'Camera dimensions '+metadata.width+'x'+metadata.height);await sharp(photo,{failOn:'warning'}).jpeg().toBuffer();await prepareDocument(photo);documents.add(session.kind);}
          session.state='received';return reply({state:'received'});
        }
        return reply({kind:session.kind,practice,expires:session.expires});
      }
      if(api==='/configuration')return reply({portalClosed:false,accountsEnabled:true,applicationsEnabled:true,personalEarlyAccess:true,enabledSignInProviders:['google.com']});
      if(api==='/application/session'&&!deviceValid(device,'fixture',signedIn,'v1',now))return reply({error:'phone_verification_required'},401);
      if(api==='/application/session')return reply({uid:'fixture',applicationsEnabled:true,documentsEnabled:true,existingCaregiver:false});
      if(api==='/application/summaries')return reply({items:[{state:'submitted',applicationId:'primary',submittedAt:'2026-11-01'}]});
      if(api==='/opportunities')return reply({items:[]});
      if(api==='/application/documents')return reply({items:[],receivedKinds:[...documents]});
      if(api.startsWith('/application/documents/upload/')){
        assert.equal(practice,false);assert.equal(request.headers()['content-type'],'application/octet-stream');
        const kind=api.split('/').pop(),data=request.postDataBuffer();
        if(kind==='identity')assert.equal(data.length,32_000_000);
        await prepareDocument(data);if(kind==='insurance_card')await new Promise(resolve=>{finishUpload=resolve;});documents.add(kind);return reply({document:{kind}});
      }
      if(api==='/application/new'){openRecord=true;return reply({applicationId:'general-'+'1'.repeat(32)});}
      if(api==='/application/packet')return reply({packet:intakePacket,inventory:packetInventory});
      if(api==='/application'){
        if(primary){
          if(request.method()==='POST')draft={...draft,revision:draft.revision+1,answers:request.postDataJSON().answers};
          return reply({application:draft});
        }
        if(!readRequested)return reply({error:'recent_sign_in_required'},401);
        return reply({application:{state:'submitted',answers:{firstName:'Sample'},submittedAt:'2026-11-01'}});
      }
      if(api.startsWith('/application/general/')&&openRecord){
        if(request.method()==='POST' && failSave){return reply({error:'save_unavailable'},503);}
        if(request.method()==='POST' && slowSave){slowSave();slowSave=null;await new Promise(resolve=>{releaseSave=resolve;});}
        if(request.method()==='POST')draft={state:'draft',packetVersion:intakePacket.version,revision:(draft?.revision||0)+1,answers:request.postDataJSON().answers};
        return reply({application:draft});
      }
      const selectedForm=api.match(/^\/application\/forms\/(w4|i9|new_hire|cch)$/)?.[1];
      if(selectedForm){
        if(url.searchParams.get('context')==='employer')return reply({employer:employerDetails('00-0000000')});
        const previous=signedForms.get(selectedForm)||null,schema=await formSchema(selectedForm);
        if(request.method()==='POST'){
          const input=request.postDataJSON();
          if(input.submit&&failNextSubmit){failNextSubmit=false;return reply({error:'temporarily_unavailable'},503);}
          if(rejectAddress && !input.submit && selectedForm==='w4'){
            rejectAddress=false;return reply({error:'invalid_form_fields',fieldIds:[schema.fields[2].id]},400);
          }
          const name=primary?[draft.answers.firstName,draft.answers.lastName].join(' '):'Sample Revised';
          try{
            const next=formRecord('fixture','office',schema,previous,input,name,offerAccepted,new Date().toISOString());
            signedForms.set(selectedForm,primary?readFormRecord(structuredClone(storeFormRecord(next))):next);
          }
          catch(e){return reply({error:e.code,...(Array.isArray(e.fieldIds)?{fieldIds:e.fieldIds}:{})},e.status||400);}
        }
        const form=signedForms.get(selectedForm)||null;
        const at=form?.state==='submitted'?new Date(Date.now()+7*day):new Date();
        return reply({form,employer:{...employerDetails('00-0000000',at),offerAccepted}});
      }
      const policy=api.match(/^\/application\/reading-documents\/(\d+)$/);
      if(policy && request.method()==='GET'){const n=Number(policy[1]);received.add(n);return reply(policyDocument(n));}
      errors.push('Unexpected request '+api);return reply({error:'unsupported'},403);
    }
    if(p==='/caregiver'||p.startsWith('/assets/')||p.startsWith('/wp-content/'))return asset(route,p);
    return route.fulfill({status:404,body:''});
  };
  await page.route('**/*',handler);
  try{
    if(primary){
      await checkPrimary(page,signedForms,()=>{offerAccepted=true;},()=>{failNextSubmit=true;},()=>{rejectAddress=true;});
      assert.deepEqual(errors,[]);
      console.log('Regular primary application passed. Document corrections, pre-offer I-9, consent, remembered signatures, submission retry and signed records verified.');
      continue;
    }
    const base=origin+'/caregiver'+(practice?'?preview=john-doe':'');
    await page.goto(base+'#home');
    await page.getByRole('heading',{name:'Caregiver dashboard'}).waitFor();
    await page.getByRole('heading',{name:'My Master Week'}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    const applications=page.locator('[data-portal-route="application"]').first();
    await applications.click();await page.getByRole('button',{name:'Start application'}).waitFor();
    assert.equal(calls.includes('/application'),false);assert.equal(await page.locator('nav [data-portal-route="opportunities"]').count(),0);
    if(!practice){
      assert(calls.includes('/application/summaries'));readRequested=true;
      await page.getByRole('button',{name:'View application'}).click();await page.getByRole('heading',{name:'Submitted application'}).waitFor();
      await page.locator('#portal-home details summary').first().click();await page.getByText('Sample',{exact:true}).waitFor();
      assert.equal(await page.locator('#portal-home input,#portal-home textarea,#portal-home select').count(),0);
      await applications.click();
    }
    await page.getByRole('button',{name:'Start application'}).click();
    await page.locator('#job-description-read').waitFor();assert.equal(await page.locator('.required-missing:visible').count(),0);
    await page.locator('#application-next').click();assert.equal(await page.locator('#job-description-read').getAttribute('aria-invalid'),'true');
    await page.locator('#job-description-read').check();await page.locator('#application-next').click();
    await page.locator('#application-firstName').waitFor();assert.equal(await page.locator('.required-missing:visible').count(),0);
    await page.locator('#application-next').click();assert(await page.locator('.required-missing:visible').count()>1);
    assert(await page.locator('#application-firstName').evaluate(n=>n===document.activeElement));
    await page.locator('#application-firstName').fill('Sample');await page.waitForFunction(()=>!document.querySelector('#application-firstName').hasAttribute('aria-invalid'));
    await page.locator('#application-email').fill('sample@');
    if(!practice){
      failSave=true;await page.locator('#application-back').click();
      await page.waitForFunction(()=>document.getElementById('application-message').textContent.includes('could not'));
      assert.equal(await page.locator('#application-email').inputValue(),'sample@');
      failSave=false;const started=new Promise(resolve=>{slowSave=resolve;});
      await page.locator('#application-back').click();await Promise.race([started,new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error('Expected draft save')),12000);t.unref();})]);
      await page.locator('#application-lastName').fill('Revised');
      releaseSave();
    } else {await page.locator('#application-lastName').fill('Revised');await page.locator('#application-back').click();}
    await page.locator('#job-description-read').waitFor();
    await page.goBack();await page.locator('#application-email').waitFor();
    assert.equal(await page.locator('#application-email').inputValue(),'sample@');
    assert.equal(await page.locator('#application-lastName').inputValue(),'Revised');
    await page.locator('#application-lastName').fill('');
    const appId=new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('applicationId')||'primary';
    await page.evaluate(id=>window.WorkforceNavigation.navigate('application',{section:'Tax & employment forms',applicationId:id}),appId);
    await page.locator('#complete-w4').click();
    const taxInput=page.locator('#official-0');
    await taxInput.waitFor();await taxInput.fill('Draft example');
    if(!practice)await page.waitForFunction(()=>document.getElementById('portal-form-status').textContent.includes('draft saved'));
    await page.getByRole('button',{name:'Save & return to application'}).click();
    await page.locator('#complete-w4').waitFor();assert.equal(new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('applicationId')||'primary',appId);
    await page.locator('#complete-w4').click();await taxInput.waitFor();assert.equal(await taxInput.inputValue(),'Draft example');
    await page.getByRole('button',{name:'Save & return to application'}).click();
    await page.locator('#complete-w4').waitFor();
    const navigateSection = section => page.evaluate(({applicationId,section}) => window.WorkforceNavigation.navigate('application',{applicationId,section}),{applicationId:appId,section});
    await navigateSection('Contact information');
    for (const [id,value] of Object.entries({firstName:'Sample',lastName:'Revised',email:'sample@example.invalid',street:'100 Test Street',city:'Houston',state:'TX',zip:'77000',birthDate:'1990-01-02',ssn:'000-00-1234'})){
      const input=page.locator('#application-'+id);await input.fill(value);
    }
    await page.locator('#application-firstName').focus();
    assert.equal(await page.locator('#application-ssn').inputValue(),'***-**-1234');
    await navigateSection('Tax & employment forms');
    for(const kind of ['w4','i9','cch','new_hire']){
      await page.locator('#complete-'+kind).click();
      const line=page.locator('#official-signature-name');await line.waitFor();
      const schema=await formSchema(kind);
      if(kind==='w4'){
        assert.equal(await page.locator('#official-0').inputValue(),'Draft example','Keep edits when filling a previously blank SSN');
        await page.locator('#official-0').fill('Sample');
        assert.equal(await page.locator('#official-4').inputValue(),'***-**-1234');
        assert.equal(await page.locator('#official-employer-companyAddress').inputValue(),employerDetails('').companyAddress);
        assert(await page.locator('#official-employer-companyAddress').isDisabled());
        await page.locator('#official-5').check();
        for(const i of [9,10,11])await page.locator('#official-'+i).fill('0');
      }
      if(kind==='i9'){
        const index=schema.fields.findIndex(f=>f.id==='CB_1');
        await page.locator('#official-'+index).check();
      }
      if(kind==='cch'){
        assert.equal(await page.locator('#official-0').inputValue(),'Sample Revised');
        assert(await page.locator('#official-0').isDisabled());
        assert.equal(await page.locator('#official-employer-name').inputValue(),employerDetails('').name);
      }
      if(kind==='new_hire'){
        assert.equal(await page.getByRole('button',{name:'Next form page'}).count(),0);
        assert.equal(await page.locator('[id^="official-employer-"]').count(),7);
        for(const key of ['name','street','city','state','zip','phone','fax']){
          const field=page.locator('#official-employer-'+key);assert(await field.isDisabled());assert((await field.inputValue()).trim());
        }
      }
      const expectedDate=employerDetails('').signingDate;
      assert.equal(await page.locator('#official-signature-date').inputValue(),expectedDate);
      const applySignature=async style=>{
        await line.click();
        const picker=page.locator('dialog.signature-picker[open]');
        await picker.getByRole('button',{name:style==='cursive'?'Typed signature':'Hand-drawn signature',exact:true}).click();
        await picker.getByLabel('Remember this signature on this browser').uncheck();
        if(style==='cursive'){
          const input=picker.locator('.signature-name-input');await input.fill('Another Name');await picker.getByRole('button',{name:'Use this signature',exact:true}).click();
          await picker.locator('[role=alert]:visible').waitFor();await input.fill('Sample Revised');
        }else if(practice){
          const apply=picker.getByRole('button',{name:'Use this signature',exact:true});
          await apply.evaluate(button=>{
            button.dataset.testClickCount='0';
            button.addEventListener('click',()=>{button.dataset.testClickCount=String(Number(button.dataset.testClickCount)+1);});
          });
          const cdp=await page.context().newCDPSession(page);
          try {
            await touchPath(cdp,apply,[[.5,.5]],'touchCancel');
            await touchPath(cdp,apply,[[.2,.5],[.8,.5],[.2,.5]]);
            assert.equal(await apply.getAttribute('data-test-click-count'),'0');
            await touchPath(cdp,picker.locator('canvas.signature-pad'),[[.12,.65],[.32,.22],[.72,.67]]);
            await apply.tap();
            assert.equal(await page.locator('dialog.signature-picker button[data-test-click-count]').getAttribute('data-test-click-count'),'1');
          } finally { await cdp.detach(); }
        }else{
          const pad=picker.locator('canvas.signature-pad');await pad.scrollIntoViewIfNeeded();const bounds=await pad.boundingBox();
          await page.mouse.move(bounds.x+bounds.width*.12,bounds.y+bounds.height*.65);await page.mouse.down();
          await page.mouse.move(bounds.x+bounds.width*.32,bounds.y+bounds.height*.22,{steps:6});
          await page.mouse.move(bounds.x+bounds.width*.72,bounds.y+bounds.height*.67,{steps:9});await page.mouse.up();
        }
        if(style!=='drawn'||!practice){
          const apply=picker.getByRole('button',{name:'Use this signature',exact:true});
          if(style==='cursive'&&!practice)await apply.press('Enter');
          else await apply.click();
        }
        await picker.waitFor({state:'hidden'});
        assert.equal(await line.evaluate(el=>el.value),'Sample Revised');
        await line.locator(style==='cursive'?'.signature-cursive':'canvas.signature-applied-drawing').waitFor();
      };
      const style=(kind==='i9'&&!practice)||(kind==='w4'&&practice)?'drawn':'cursive';
      if(kind==='i9'||kind==='w4')await applySignature(style==='drawn'?'cursive':'drawn');
      await applySignature(style);
      if(kind==='i9'){
        await page.getByRole('button',{name:'Next form page'}).click();
        await page.getByRole('button',{name:'Previous form page'}).click();await line.waitFor();assert.equal(await line.evaluate(el=>el.value),'Sample Revised');
      }
      if(kind!=='cch'){await page.locator('#official-form-read').check();await page.locator('#official-electronic-consent').check();}
      const submit=page.getByRole('button',{name:{w4:'Sign & submit W-4',i9:'Sign & submit I-9 employee section',cch:'Acknowledge, sign & submit',new_hire:'Confirm & send employee information'}[kind],exact:true});
      await submit.click();
      await page.locator('#complete-'+kind).waitFor();
      await page.locator('#complete-'+kind).click();await line.waitFor();
      assert(await line.isDisabled());assert.equal(await line.evaluate(el=>el.value),'Sample Revised');
      await line.locator(style==='cursive'?'.signature-cursive':'canvas.signature-applied-drawing').waitFor();
      assert.equal(await page.locator('#official-signature-date').inputValue(),expectedDate);
      if(!practice){
        const signed=signedForms.get(kind);assert.equal(signed.signature.appearance.style,style);
        const bytes=await renderOfficialForm(signed,{...employerDetails('00-0000000'),firstDay:'01/01/2027'});
        if(process.env.CAREGIVER_FORM_REVIEW_DIR)fs.writeFileSync(path.join(process.env.CAREGIVER_FORM_REVIEW_DIR,kind+'.pdf'),bytes);
        const form=(await PDFDocument.load(bytes)).getForm();
        if(kind!=='new_hire'){
          assert.equal(form.getTextField({i9:'Signature of Employee',w4:'Employee electronic signature',cch:'Applicant Signature'}[kind]).getText(),'Sample Revised');
        }else assert(!form.getTextField('employer_ein').getText());
      }
      await page.getByRole('button',{name:'Continue application',exact:true}).click();await page.locator('#complete-'+kind).waitFor();
    }

    const section='Policies & acknowledgments';
    await page.evaluate(async section=>{const params=new URLSearchParams(location.hash.split('?')[1]);await window.WorkforceNavigation.navigate('application',{applicationId:params.get('applicationId')||'primary',section});},section);
    const cards=page.locator('#policy-reading-step .packet-reading-card');
    await cards.first().waitFor();assert.equal(await cards.count(),intakePacket.readings.filter(r=>r.page!==21).length);
    assert.equal(await page.locator('.required-missing:visible').count(),0);
    for(const card of await cards.all()){
      const title=card.locator('.policy-title-button'),check=card.locator('input[type=checkbox]');assert(await check.isDisabled());
      await title.click();await card.locator('.policy-document').waitFor();
      const index=Number((await title.getAttribute('aria-controls')).split('-').pop());
      await card.locator('.policy-document .policy-company').nth(index===20?1:0).waitFor();
      for(const source of (index===20?[20,21]:[index])){
        const lines=policyDocument(source).text.replaceAll('{{employee}}','Sample Revised').split('\n').map(line=>line.replace(/^(## |- |1\. )/,'').trim()).filter(Boolean);
        const visibleText=(await card.locator('.policy-document').innerText()).replace(/\s+/g,' ');
        assert(lines.length>0 && lines.every(line=>visibleText.includes(line.replace(/\s+/g,' '))),'Missing policy text for '+source);
      }
      if(index===17){assert(await check.isDisabled());await card.getByRole('radio',{name:'Decline'}).check();}
      if(index===19){
        const inputs=card.locator('.orientation-initials input');assert.equal(await inputs.count(),11);assert(await check.isDisabled());
        const count=card.locator('.orientation-count');
        assert.equal(await count.innerText(),'0 of 11 initialed');
        const boxes=await inputs.evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();const style=getComputedStyle(node);return {left:r.left,height:r.height,topBorder:style.borderTopWidth,bottom:style.borderBottomWidth};}));
        assert(boxes.every(box=>Math.abs(box.left-boxes[0].left)<1 && box.height>=44 && box.topBorder==='0px' && parseFloat(box.bottom)>0));
        for(let i=0;i<11;i++){assert(await check.isDisabled());await inputs.nth(i).fill('SA');}
        assert.equal(await count.innerText(),'11 of 11 initialed');
        await check.check();await inputs.first().fill('');assert.equal(await count.innerText(),'10 of 11 initialed');assert(await check.isDisabled());assert(!await check.isChecked());
        await inputs.first().fill('SA');
      }else assert.equal(await card.locator('.orientation-initials').count(),0);
      assert(await check.isEnabled());await check.check();
    }
    assert.deepEqual([...received].sort((a,b)=>a-b),intakePacket.readings.map(r=>r.page).sort((a,b)=>a-b));
    await page.locator('#application-next').click();await page.locator('#private-documents').waitFor();
    assert.equal(await page.locator('.required-missing:visible').count(),0);
    await page.locator('#application-next').click();
    for(const kind of ['identity','social_security']){
      await page.locator('#'+kind+'-choose.required-missing').waitFor();
    }
    for(const kind of ['identity','social_security','insurance_card','direct_deposit']){
      await page.locator('#'+kind+'-take-photo').click();
      await page.getByRole('button',{name:'Use phone camera'}).waitFor();
      if(kind!=='direct_deposit'){await page.getByRole('dialog').getByRole('button',{name:'Close'}).click();continue;}
      await page.getByRole('button',{name:'Use phone camera'}).click();
      const canvas=page.locator('.photo-qr canvas');await canvas.waitFor();
      let link=origin+'/assets/caregiver-phone.html#'+session.token;
      if(process.env.CAREGIVER_QR_DECODER){
        await page.addScriptTag({path:process.env.CAREGIVER_QR_DECODER});
        const decoded=await canvas.evaluate(c=>{const img=c.getContext('2d').getImageData(0,0,c.width,c.height);return window.jsQR(img.data,img.width,img.height)?.data;});
        assert.equal(decoded,link);link=decoded;
      }
      const phone=await browser.newPage({viewport:practice?{width:844,height:390}:{width:390,height:844}});await phone.context().grantPermissions(['camera'],{origin});await phone.route('**/*',handler);
      try{
        // Provide a synthetic document-sized video stream in this isolated phone browser.
        await phone.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{
          const sheet=document.createElement('canvas');sheet.width=480;sheet.height=640;
          const pen=sheet.getContext('2d');const draw=()=>{pen.fillStyle='white';pen.fillRect(0,0,480,640);pen.fillStyle='navy';pen.font='28px sans-serif';pen.fillText('SAMPLE DOCUMENT',40,330);};
          draw();const stream=sheet.captureStream(10);const tick=setInterval(draw,100);
          window.addEventListener('pagehide',()=>clearInterval(tick),{once:true});return stream;
        };});await phone.goto(link);await phone.locator('#take').click();
        const viewfinder=phone.locator('.capture-frame video');await viewfinder.waitFor();
        const geometry=await viewfinder.boundingBox();assert(Math.abs(geometry.width/geometry.height-1.6)<0.015);
        await phone.getByRole('button',{name:'Capture photo'}).click();
        const preview=phone.locator('#preview[src]');await preview.waitFor();
        await preview.evaluate(img=>img.decode());
        assert.deepEqual(await preview.evaluate(img=>[img.naturalWidth,img.naturalHeight]),[480,300]);

        await phone.getByRole('button',{name:'Use this photo'}).click();
        await phone.getByText('Photo received.',{exact:false}).waitFor();
        assert.equal(new URL(phone.url()).hash,'');
        await page.locator('#direct_deposit-upload-form.document-received').waitFor();
        await page.locator('.phone-photo-dialog').waitFor({state:'detached'});
      }finally{await phone.close();}
    }
    for(const [kind,filename,type,data] of [
      ['identity','sample.pdf','application/pdf',pdf],
      ['social_security','sample.jpg','image/jpeg',await sharp({create:{width:200,height:200,channels:3,background:'white'}}).jpeg().toBuffer()],
      ['insurance_card','sample.png','image/png',await sharp({create:{width:200,height:200,channels:3,background:'white'}}).png().toBuffer()]
    ]){
      await page.locator('#'+kind+'-file').setInputFiles({name:filename,mimeType:type,buffer:data});
      if(!practice && kind==='insurance_card'){
        await page.locator('#application-back').click();
        for(let i=0;!finishUpload&&i<100;i++)await new Promise(resolve=>setTimeout(resolve,50));
        assert(finishUpload,'Insurance upload request was not received');assert(await page.locator('#private-documents').isVisible());
        finishUpload();await page.locator('#policy-reading-step').waitFor();
        await page.locator('#application-next').click();await page.locator('#private-documents').waitFor();
      }
      await page.waitForFunction(kind=>document.getElementById(kind+'-selection')?.textContent.startsWith('Uploaded'),kind);
      if(kind==='identity'){assert.equal(await page.locator('#identity-choose').getAttribute('aria-invalid'),null);assert.equal(await page.locator('#social_security-choose').getAttribute('aria-invalid'),'true');}
    }
    for(const kind of ['identity','social_security','insurance_card','direct_deposit']){
      assert(await page.locator('#'+kind+'-upload-form.document-received').isVisible());
      assert.equal(await page.locator('#'+kind+'-choose').getAttribute('aria-invalid'),null);
    }
    assert.equal(await page.locator('#required-document-checklist li.document-received').count(),2);
    await page.locator('#application-next').click();await page.locator('#official-forms').waitFor();
    assert.equal(documents.size,practice?0:4);
    await page.locator('[data-portal-route="documents"]').click();
    const checklist=page.locator('#portal-documents');
    await checklist.getByText('4 documents received.',{exact:true}).waitFor();
    assert.equal(await checklist.getByRole('link',{name:'Upload direct deposit form'}).count(),0);
    assert.equal(await checklist.getByRole('link',{name:'View signed form'}).count(),4);
    assert.deepEqual(errors,[]);console.log((practice?'John Doe preview':'Regular portal')+' passed. '+received.size+' policy texts, draft autosave, Back navigation, all four signed forms, landscape camera and document receipts verified.');
  }catch(error){console.error('Fixture diagnostics',errors,calls.slice(-8),await page.locator('#application-message').textContent().catch(()=>''),await page.locator('#session-status').textContent().catch(()=>''));throw error;}finally{await page.close();}
 }
}finally{await browser.close();}
