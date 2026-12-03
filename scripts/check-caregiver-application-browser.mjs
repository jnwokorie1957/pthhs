// Run after building functions. The browser only sends application requests to the local fixture.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const server=path.resolve(process.env.CAREGIVER_FUNCTIONS_BUILD || 'functions/lib/workforce');
const {intakePacket,packetInventory}=await import(pathToFileURL(path.join(server,'packet.js')));
const {policyDocument}=await import(pathToFileURL(path.join(server,'policyDocuments.js')));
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
try{
 for(const practice of [false,true]){
  const page=await browser.newPage({viewport:{width:390,height:844}}), errors=[],calls=[];
  page.setDefaultTimeout(12000);page.on('pageerror',error=>errors.push(error.message));
  const received=new Set(),documents=new Set(); let slowSave,releaseSave,failSave=false,taxForm=null,finishUpload=null; let draft=null,readRequested=false,openRecord=false;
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
        if(!readRequested)return reply({error:'recent_sign_in_required'},401);
        return reply({application:{state:'submitted',answers:{firstName:'Sample'},submittedAt:'2026-11-01'}});
      }
      if(api.startsWith('/application/general/')&&openRecord){
        if(request.method()==='POST' && failSave){return reply({error:'save_unavailable'},503);}
        if(request.method()==='POST' && slowSave){slowSave();slowSave=null;await new Promise(resolve=>{releaseSave=resolve;});}
        if(request.method()==='POST')draft={state:'draft',packetVersion:intakePacket.version,revision:(draft?.revision||0)+1,answers:request.postDataJSON().answers};
        return reply({application:draft});
      }
      if(api==='/application/forms/w4'){
        if(request.method()==='POST'){const body=request.postDataJSON();taxForm={fields:body.fields,revision:(taxForm?.revision||0)+1,state:'draft'};}
        return reply({form:taxForm,employer:{}});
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
    const base=origin+'/caregiver'+(practice?'?preview=john-doe':'');
    await page.goto(base+'#home');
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
    const section='Policies & acknowledgments';
    await page.evaluate(async section=>{const params=new URLSearchParams(location.hash.split('?')[1]);await window.WorkforceNavigation.navigate('application',{applicationId:params.get('applicationId')||'primary',section});},section);
    const cards=page.locator('#policy-reading-step .packet-reading-card');
    await cards.first().waitFor();assert.equal(await cards.count(),intakePacket.readings.filter(r=>r.page!==21).length);
    assert.equal(await page.locator('.required-missing:visible').count(),0);
    for(const card of await cards.all()){
      const title=card.locator('.policy-title-button'),check=card.locator('input[type=checkbox]');assert(await check.isDisabled());
      await title.click();await card.locator('.policy-document').waitFor();
      const index=Number((await title.getAttribute('aria-controls')).split('-').pop());
      for(const source of (index===20?[20,21]:[index])){
        const lines=policyDocument(source).text.replaceAll('{{employee}}','Sample').split('\n').map(line=>line.replace(/^(## |- |1\. )/,'').trim()).filter(Boolean);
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
      const phone=await browser.newPage();await phone.context().grantPermissions(['camera'],{origin});await phone.route('**/*',handler);
      try{
        // Provide a synthetic document-sized video stream in this isolated phone browser.
        await phone.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{
          const sheet=document.createElement('canvas');sheet.width=640;sheet.height=480;
          const pen=sheet.getContext('2d');const draw=()=>{pen.fillStyle='white';pen.fillRect(0,0,640,480);pen.fillStyle='navy';pen.font='28px sans-serif';pen.fillText('SAMPLE DOCUMENT',30,100);};
          draw();const stream=sheet.captureStream(10);const tick=setInterval(draw,100);
          window.addEventListener('pagehide',()=>clearInterval(tick),{once:true});return stream;
        };});await phone.goto(link);await phone.locator('#take').click();
        await phone.getByRole('button',{name:'Capture photo'}).click();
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
    assert.deepEqual(errors,[]);console.log((practice?'John Doe preview':'Regular portal')+' passed. '+received.size+' policy texts, draft autosave, Back navigation, W-4 and uploads verified.');
  }catch(error){console.error('Fixture diagnostics',errors,calls.slice(-8),await page.locator('#application-message').textContent().catch(()=>''),await page.locator('#session-status').textContent().catch(()=>''));throw error;}finally{await page.close();}
 }
}finally{await browser.close();}
