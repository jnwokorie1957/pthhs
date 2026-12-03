(() => {
  let current=null;
  function element(tag,label,className){
    const el=document.createElement(tag);
    if(label)el.textContent=label;
    if(className)el.className=className;
    return el;
  }
  function clear(){current?.close();}
  function open({title,kind,app,practice,prepare,received,local}){
    clear();
    const dialog=element('dialog',null,'phone-photo-dialog');
    const heading=element('h2',title);heading.id='photo-choice-title';dialog.setAttribute('aria-labelledby',heading.id);
    const content=element('div'),message=element('p');message.setAttribute('role','status');
    const button=(label,style)=>{const el=element('button',label,style);el.type='button';return el;};
    const close=button('Close','btn-secondary');
    let timer,session,done=false;
    const api=(action,body)=>window.workforceApi('/application/phone-photo/'+action,body);
    const state={close(){
      if(current!==state)return;
      current=null;clearTimeout(timer);dialog.close();dialog.remove();
      if(session&&!done)void api('cancel',{id:session.id}).catch(()=>{});
    }};
    current=state;close.onclick=state.close;dialog.oncancel=e=>{e.preventDefault();state.close();};
    dialog.append(heading,content,message,close);document.body.append(dialog);dialog.showModal();
    const here=button('Use this camera','btn-primary'),phone=button('Use phone camera','btn-secondary');
    content.className='photo-choice-actions';content.append(here,phone);
    here.onclick=()=>{state.close();local();};
    phone.onclick=async()=>{
      phone.disabled=true;here.disabled=true;message.textContent='Preparing your QR code…';
      try{
        await prepare();if(current!==state)return;
        const {default:qrCode}=await import('./caregiver-qr.mjs');
        if(current!==state)return;
        session=await api('start',{kind,app,practice});
        if(current!==state){void api('cancel',{id:session.id}).catch(()=>{});return;}
        const url=new URL('/assets/caregiver-phone.html',location.origin);url.hash=session.token;
        const qr=qrCode(0,'M');qr.addData(url.href);qr.make();
        const size=qr.getModuleCount(),scale=6,margin=4,canvas=element('canvas');
        canvas.width=canvas.height=(size+2*margin)*scale;
        canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Scan to photograph '+title+' on your phone');
        const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#102c36';
        for(let row=0;row<size;row++)for(let col=0;col<size;col++)if(qr.isDark(row,col))ctx.fillRect((col+margin)*scale,(row+margin)*scale,scale,scale);
        content.className='photo-qr';content.replaceChildren(element('p','Scan with your phone camera. Leave this page open.'),canvas);
        message.textContent='Waiting for your photo · Code expires in 5 minutes.';
        async function poll(){
          if(current!==state)return;
          if(Date.now()>session.expires+20000){message.textContent='This code expired. Close and select Use phone camera for a new code.';canvas.hidden=true;return;}
          try{
            const result=await api('status',{id:session.id});if(current!==state)return;
            if(result.state==='received'){
              done=true;await received(result);state.close();return;
            }
            if(result.state==='uploading')message.textContent='Receiving your photo…';
            if(!['uploading','waiting'].includes(result.state)){canvas.hidden=true;message.textContent='This code is no longer active. Close and start again.';return;}
          }catch(error){if(current!==state)return;if(error.code==='photo_link_unavailable'){canvas.hidden=true;message.textContent='This code is no longer active. Close and start again.';return;}message.textContent='Checking the upload status…';}
          if(current===state)timer=setTimeout(poll,2500);
        }
        timer=setTimeout(poll,1000);
      }catch(error){if(current===state){message.textContent='Could not start the phone camera link. '+error.message;phone.disabled=false;here.disabled=false;}}
    };
  }
  window.WorkforcePhonePhoto={open,clear};
  window.addEventListener('pagehide',clear);
  window.addEventListener('popstate',clear);
  document.addEventListener('workforce-session-cleared',clear);
})();
