(() => {
  const byId=id=>document.getElementById(id);
  const make=(tag,content,cls)=>{const el=document.createElement(tag);if(content)el.textContent=content;if(cls)el.className=cls;return el;};
  const button=(label,cls='btn-secondary')=>{const el=make('button',label,cls);el.type='button';return el;};
  const messages={office_phone_required:'The office needs to verify your mobile number. Call 713-977-7721 to update your record.',invalid_sms_phone:'Enter a valid US mobile number.',invalid_sms_code:'That code could not be verified. Try again or request a new code.',sms_rate_limited:'Please wait before requesting another code.',sms_unavailable:'Text delivery is unavailable. Please try again later.',primary_signin_required:'Choose Google or an email link to sign in.'};
  let personal=false,pending=null;
  function options(mode,providerOnly){
    byId('caregiver-email-backup')?.remove();
    if(mode!=='email')return;
    const google=byId('account-providers').querySelector('.provider-button-google');
    if(!google)return;
    byId('account-title').textContent='Sign in to your caregiver portal';
    byId('account-description').textContent='Use the account you want to use for your application.';
    if(!google.querySelector('span'))google.append(make('span','Continue with Google'));
    google.classList.add('cg-google');google.parentElement.prepend(google);
    if(providerOnly)return;
    const form=byId('workforce-login'),backup=button('Use an email link instead','account-text-button');
    backup.id='caregiver-email-backup';backup.setAttribute('aria-expanded','false');form.hidden=true;form.before(backup);
    backup.onclick=()=>{form.hidden=!form.hidden;backup.setAttribute('aria-expanded',String(!form.hidden));if(!form.hidden)byId('workforce-email').focus();};
  }
  function codeInput(){
    const group=make('fieldset',null,'cg-code');
    group.append(make('legend','Six-digit code'));
    const row=make('div',null,'cg-digits');
    group.append(row);
    const inputs=Array.from({length:6},(_,i)=>{
      const input=make('input');
      input.type='text';input.inputMode='numeric';input.pattern='[0-9]';
      input.autocomplete=i===0?'one-time-code':'off';
      input.setAttribute('aria-label','Digit '+(i+1)+' of 6');
      row.append(input);return input;
    });
    function write(index,value){
      const digits=value.replace(/[^0-9]/g,'').slice(0,6);
      if(!digits){inputs[index].value='';return;}
      if(digits.length===6)index=0;
      for(const [offset,digit] of Array.from(digits).entries()){
        if(index+offset<6)inputs[index+offset].value=digit;
      }
      inputs[Math.min(index+digits.length,5)].focus();
    }
    inputs.forEach((input,i)=>{
      input.addEventListener('focus',()=>input.select());
      input.addEventListener('click',()=>input.select());
      input.addEventListener('input',ev=>{
        if(ev.inputType?.startsWith('delete'))return;
        write(i,ev.data?.length===1?ev.data:input.value);
      });
      input.addEventListener('paste',ev=>{ev.preventDefault();write(i,ev.clipboardData.getData('text'));});
      input.addEventListener('keydown',ev=>{
        if(ev.key==='Backspace'&&!input.value&&i>0){ev.preventDefault();inputs[i-1].value='';inputs[i-1].focus();}
        if(ev.key==='ArrowLeft'&&i>0){ev.preventDefault();inputs[i-1].focus();}
        if(ev.key==='ArrowRight'&&i<5){ev.preventDefault();inputs[i+1].focus();}
      });
    });
    return {group,value:()=>inputs.map(input=>input.value).join(''),reset(){
      group.disabled=false;group.hidden=false;for(const input of inputs){input.value='';input.required=true;}inputs[0].focus();
    }};
  }
  function verifyUI(target,service,done,initial){
    target.replaceChildren();
    const title=make('h2',initial.enroll?'Verify your mobile number':'Verify it’s you'),desc=make('p',initial.enroll?'Enter a mobile number where you can receive your sign-in code.':'Send a code to your number ending in '+initial.last4+'.');
    target.classList.add('cg-verification');
    const form=make('form'),field=make('label','Mobile number'),phone=make('input');phone.type='tel';phone.autocomplete='tel';phone.required=initial.enroll;field.hidden=!initial.enroll;field.append(phone);
    const code=codeInput();code.group.hidden=true;code.group.disabled=true;
    const rememberLabel=make('label','','cg-check'),remember=make('input');remember.type='checkbox';rememberLabel.append(remember,document.createTextNode('Remember this device for 30 days'));rememberLabel.hidden=true;
    const send=make('button','Text me a code','btn-primary');send.type='submit';const resend=button('Send another code','account-text-button');resend.hidden=true;
    const note=make('p',initial.note||'By continuing, you agree to receive a verification text. Message and data rates may apply.','cg-note'),status=make('p');status.setAttribute('role','status');status.className='cg-feedback';
    form.append(field,code.group,rememberLabel,note,status,send,resend);target.append(title,desc,form);
    let challenge='',busy=false;
    async function act(isResend){if(busy)return;busy=true;send.disabled=resend.disabled=true;status.textContent='';
      try{if(!challenge||isResend){const r=await service('send',{phone:phone.value,consent:true});challenge=r.id;field.hidden=true;phone.required=false;rememberLabel.hidden=resend.hidden=false;title.textContent='Enter your verification code';desc.textContent='Enter the six digits sent to the phone ending in '+r.last4+'.';note.textContent=initial.codeHint||'Leave the box unchecked on a shared computer.';send.textContent='Verify and continue';code.reset();}
        else{await service('check',{id:challenge,code:code.value(),remember:remember.checked});done();}
      }catch(error){status.textContent=messages[error.code]||error.message||'Please try again.';}finally{busy=false;send.disabled=resend.disabled=false;}}
    form.onsubmit=ev=>{ev.preventDefault();void act(false);};resend.onclick=()=>void act(true);
  }
  async function deviceFlow(user){
    const service=async(action,body)=>{if(firebase.auth().currentUser?.uid!==user.uid)throw Error('Your account changed. Sign in again.');
      const res=await fetch('/caregiver/workforce-api/application/device/'+action,{method:body?'POST':'GET',cache:'no-store',headers:{Authorization:'Bearer '+await user.getIdToken(),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const result=await res.json();if(!res.ok)throw Object.assign(Error(messages[result.error]||'Unable to verify your phone. Please try again.'),{code:result.error});return result;};
    const args=await service('status');await modal((content,finish)=>verifyUI(content,service,finish,args));
  }
  function modal(render){return new Promise((resolve,reject)=>{const dialog=make('dialog',null,'cg-dialog'),content=make('div'),cancel=button('Cancel','account-text-button');
    dialog.setAttribute('aria-label','Verify your account');dialog.append(content,cancel);document.body.append(dialog);
    const finish=()=>{dialog.close();dialog.remove();resolve();};
    const stop=()=>{dialog.close();dialog.remove();reject(Error('Verification cancelled. Sign in again to continue.'));};
    cancel.onclick=stop;dialog.oncancel=e=>{e.preventDefault();stop();};render(content,finish);dialog.showModal();});}
  function recent(user){return modal((content,finish)=>{const info=make('p','Confirm your account to continue where you left off.'),status=make('p');content.append(make('h2','Confirm your sign-in'),info);
    if(user.providerData.some(p=>p.providerId==='google.com')){const google=button('Verify with Google','btn-primary');content.append(google);google.onclick=async()=>{google.disabled=true;try{const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({login_hint:user.email});await user.reauthenticateWithPopup(p);await user.getIdToken(true);finish();}catch{status.textContent='Choose the same Google account and try again.';}finally{google.disabled=false;}};}
    const link=make('a','Sign in again in another tab','btn-secondary');link.href='/caregiver?reauth=1';link.target='_blank';link.rel='noopener';const retry=button('I signed in — continue');retry.onclick=async()=>{const current=firebase.auth().currentUser;if(!current||current.uid!==user.uid){status.textContent='Sign in with the same account.';return;}const token=await current.getIdTokenResult(true);if(Date.now()-Date.parse(token.authTime)>14*60000){status.textContent='Finish signing in in the other tab first.';return;}finish();};content.append(link,retry,status);});}
  async function recover(reason,user){
    if(pending){if(pending.uid!==user.uid)throw Error('Account changed.');await pending.promise;return;}
    const promise=reason==='phone_verification_required'?deviceFlow(user):recent(user);
    pending={uid:user.uid,promise};try{await promise;}finally{pending=null;}
  }
  window.CaregiverEntry={async leave(user){if(!personal||!user)return;try{await fetch("/caregiver/workforce-api/application/device/leave",{method:"POST",headers:{Authorization:"Bearer "+await user.getIdToken(),"Content-Type":"application/json"},body:"{}"});}catch{}},options,verifyUI,recover,setPersonal(value){personal=value===true;},get personal(){return personal;}};
})();
