(() => {
  const el=id=>document.getElementById(id);
  const labels={identity:'Photo ID',social_security:'Social Security card',insurance_card:'Health insurance card',direct_deposit:'Direct deposit form'};
  const token=location.hash.slice(1);history.replaceState(null,'',location.pathname);
  const status=el('status'),take=el('take'),send=el('send'),preview=el('preview');
  let pairing,file,url,finished=false;
  function discard(){file=null;preview.hidden=true;preview.removeAttribute('src');if(url)URL.revokeObjectURL(url);url=null;}
  async function request(action,body){
    const response=await fetch('/caregiver/workforce-api/phone-photo/'+action,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',headers:{'X-Photo-Link':token,...(body?{'Content-Type':'image/jpeg'}:{})},body});
    if(!response.ok){if(response.status===410)throw Error('This code has expired or was already used. Return to your computer for a new code.');throw Error('The request could not be completed. Check your connection and the status on your computer.');}
    return response.json();
  }
  async function open(){
    if(!/^[-_A-Za-z0-9]{22}\.[-_A-Za-z0-9]{43}$/.test(token)){status.textContent='Scan the QR code shown in your caregiver application.';return;}
    try{pairing=await request('open');el('title').textContent=labels[pairing.kind];el('note').textContent=pairing.practice?'Practice photo · Use a sample document. The photo stays on this phone.':'Include all four corners and make sure the text is readable.';
      status.textContent='';take.hidden=false;
    }catch(error){status.textContent=error.message;}
  }
  take.onclick=async()=>{
    const captured=await window.WorkforceCamera.capture(labels[pairing.kind]);if(!captured)return;
    discard();file=captured;url=URL.createObjectURL(file);preview.src=url;preview.hidden=false;
    take.textContent='Retake';send.hidden=false;status.textContent='Review your photo before sending.';
  };
  send.onclick=async()=>{
    if(!file||finished||send.disabled)return;
    send.disabled=true;take.disabled=true;status.textContent='Sending…';
    try{await request('send',pairing.practice?undefined:await file.arrayBuffer());finished=true;discard();take.hidden=true;send.hidden=true;el('note').textContent='';
      status.textContent='Photo received. Return to your computer to continue your application.';
    }catch(error){status.textContent=error.message;}finally{send.disabled=false;take.disabled=false;}
  };
  window.addEventListener('pagehide',discard);open();
})();
