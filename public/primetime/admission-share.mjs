export function prepareMessage({channel,id,actions,feedback,valid,kind='packet'}){
 if(!valid())return;
 const node=(tag,text,cls)=>{const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;};
 const isText=channel==='sms';
 const path=(kind==='visit'?'/staff/field-visits/':'/staff/admission-packets/')+id+'/share';
 const form=node('form','');
 const addressLabel=node('label',isText?'Member or representative’s mobile number':'Member or representative’s email');
 const address=node('input','');
 address.type=isText?'tel':'email';
 address.autocomplete='off';
 address.required=true;
 address.maxLength=isText?22:254;
 addressLabel.append(address);
 const confirmation=node('label',' I confirmed this destination with the member or their authorized representative and recorded any required authorization.');
 const check=node('input','');
 check.type='checkbox';
 check.required=true;
 confirmation.prepend(check);
 const lookup=node('button','Use contact on file','btn-secondary');
 lookup.type='button';
 const submit=node('button',isText?'Prepare secure text':'Prepare secure email','btn-secondary');
 const status=node('p','');
 status.setAttribute('role','status');
 form.append(addressLabel,lookup,confirmation,submit,status);
 feedback.replaceChildren(form);
 const active=()=>valid()&&form.isConnected;
 address.oninput=()=>{check.checked=false;};
 lookup.onclick=async()=>{
  lookup.disabled=true;
  try{
   const saved=await workforceApi(path+'?channel='+channel);
   if(active()){
    address.value=saved.destination;
    check.checked=false;
    status.textContent=saved.destination?'Confirm the saved contact with the recipient before continuing.':'There is no saved contact for this method.';
   }
  }catch(error){if(active())status.textContent=error.message;}
  finally{if(active())lookup.disabled=false;}
 };
 form.onsubmit=async event=>{
  event.preventDefault();
  if(!active()||!form.reportValidity()||submit.disabled)return;
  const destination=address.value.trim();
  for(const button of actions.children)button.disabled=true;
  submit.disabled=lookup.disabled=address.disabled=check.disabled=true;
  status.textContent='Preparing private link…';
  try{
   const share=await workforceApi(path,{channel,destination,confirmed:check.checked});
   if(!active())return;
   if(share.practicePdf){
    const {showPracticeFile}=await import('/primetime/practice-share.mjs');
    if(active())showPracticeFile(share,channel,feedback,node);
    return;
   }
   const link=new URL('/primetime/admission-copy',location.origin);
   link.hash=share.token;
   const body='A private copy is ready. To open it, use the access code you received separately. '+link.href;
   const draft=node('a',isText?'Open text draft':'Open email draft','btn-secondary');
   const target=encodeURIComponent(share.destination).replace('%40','@').replace('%2B','+');
   draft.href=isText?'sms:'+target+(/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?'&':'?')+'body='+encodeURIComponent(body):'mailto:'+target+'?subject=Your%20private%20copy&body='+encodeURIComponent(body);
   const fallback=node('details','');
   fallback.append(node('summary','Use another messaging app'));
   const label=node('label','Private link for the confirmed recipient'),copy=node('input','');
   copy.readOnly=true;
   copy.value=link.href;
   copy.onfocus=()=>copy.select();
   label.append(copy);
   fallback.append(label);
   feedback.replaceChildren(node('p','Give the recipient this access code separately: '+share.code+'. It expires '+new Date(share.expiresAt).toLocaleString()+'.'),draft,fallback);
  }catch(error){if(active())status.textContent='Could not prepare the link. '+error.message;}
  finally{
   if(valid())for(const button of actions.children)button.disabled=false;
   if(active())submit.disabled=lookup.disabled=address.disabled=check.disabled=false;
  }
 };
 address.focus();
}
