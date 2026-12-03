(() => {
  const root = document.getElementById('remittance-panel');
  if (!root) return;
  const usd = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'});
  const money = cents => cents === null ? 'Unreported' : usd.format(cents / 100);
  const filterNames = {all:'All claims',paid:'Payments',adjusted:'Adjustments',denied:'Denials'};
  const statuses = {'1':'Processed as primary','2':'Processed as secondary','3':'Processed as tertiary','4':'Denied','19':'Forwarded as primary','20':'Forwarded as secondary','21':'Forwarded as tertiary','22':'Reversal','23':'Forwarded','25':'Predetermination'};
  let session, office, version=0, selectedId, selected=0, filter='all', page=0;
  function element(tag,text,cls) {
    const el=document.createElement(tag);
    if(text!==undefined)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  }
  function button(text,fn,primary=false) {
    const el=element('button',text,primary?'manager-primary':'manager-secondary');
    el.type='button';el.onclick=fn;return el;
  }
  function message(text) {
    const el=element('p',text,'remit-message');el.setAttribute('role','status');return el;
  }
  function clear() {version++;session=null;office='';selectedId=null;root.replaceChildren();}
  function start(){version++;root.replaceChildren();return version;}
  function noteError(el,error) {
    const errors={invalid_835:'This file could not be read as a complete X12 835. Choose the original HHA export.',
      unsupported_835_version:'Choose a 5010 X221A1 835 export from HHA.',unsupported_835_currency:'This viewer supports US-dollar remittances.',
      overlapping_remittance:'This file overlaps an earlier import. Each payment can be imported once.',
      remittance_too_large:'Choose a file of 4 MiB or less.',too_many_remittances:'Choose an export with 100 or fewer payment transactions.',too_many_835_segments:'Choose a smaller export with at most 100,000 X12 segments.'};
    el.textContent=errors[error.code]||error.message||'Unable to open the remittance.';
  }
  const api=(action,body)=>window.workforceApi('/staff/remittances/'+action,{office,...body});
  function heading(title,action) {
    const bar=element('div',undefined,'remit-heading'),h=element('h2',title);h.tabIndex=-1;bar.append(h);
    if(action)bar.append(action);root.append(bar);h.focus({preventScroll:true});
  }
  function label(text,input) {const el=element('label',text);el.append(input);return el;}
  function select(options,value,change){
    const el=element('select');for(const [v,t] of options){const o=element('option',t);o.value=v;el.append(o);}
    el.value=String(value);el.onchange=()=>change(el.value);return el;
  }
  function jump(id){selectedId=id;selected=0;filter='all';page=0;return review();}
  async function library(){
    const v=start();heading('Imported remittances',session.grant.permissions.includes('remittances.import')?button('Import HHA export',importForm,true):null);
    const picker=select(session.grant.offices.map(x=>[x,x]),office,x=>{office=x;library();});
    root.append(label('Office',picker));
    const entries=element('div',undefined,'remit-library'),status=message('Loading imports…');root.append(status,entries);
    async function load(after=''){
      try{
        const r=await api('list',{after});if(v!==version)return;
        status.textContent=r.items.length||after?'':'No remittances imported for this office.';
        for(const item of r.items){
          const row=element('article',undefined,'remit-receipt');
          const when=new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Chicago'}).format(new Date(item.at));
          row.append(element('strong',when+' CT'),element('span',item.payments+' payment transaction'+(item.payments===1?'':'s')+' · '+item.claims+' claims'),button('Review import',()=>jump(item.id)));entries.append(row);
        }
        if(r.next){const more=button('Older imports',()=>{more.remove();load(r.next);});entries.append(more);}
      }catch(e){if(v===version)noteError(status,e);}
    }
    await load();
  }
  function importForm(){
    const v=start();heading('Import an HHA export',button('Back to imports',library));
    const form=element('form',undefined,'remit-import'),file=element('input');file.type='file';file.id='remittance-file';file.accept='.835,.edi,.x12,.txt';file.required=true;
    const submit=element('button','Import file','manager-primary');submit.type='submit';
    const status=message('');
    form.append(element('p','In HHA, open Admin → File Processing → Remittances and export the 835.'),
      label('HHA 835 file',file),element('small','Original X12 file · Up to 4 MiB · Office: '+office),submit,status);
    root.append(form);
    form.onsubmit=async event=>{
      event.preventDefault();const upload=file.files[0];if(!upload)return;
      if(!upload.size||upload.size>4*1024*1024){status.textContent='Choose a nonempty file of 4 MiB or less.';return;}
      submit.disabled=true;status.textContent='Importing…';
      try{
        const edi=await upload.text();if(v!==version)return;
        const r=await api('import',{edi});if(v!==version)return;
        selectedId=r.id;selected=0;filter='all';page=0;
        await review(r.duplicate?'Already imported. Showing the saved copy.':'Import complete.');
      }catch(e){if(v===version){noteError(status,e);submit.disabled=false;}}
    };
  }
  function metric(title,value){const card=element('div',undefined,'remit-metric');card.append(element('span',title),element('strong',value));return card;}
  function table(headers,rows){
    const wrap=element('div',undefined,'remit-scroll'),t=element('table'),head=t.createTHead().insertRow();
    for(const text of headers){const th=element('th',text);th.scope='col';head.append(th);}
    const body=t.createTBody();
    for(const row of rows){const tr=body.insertRow();for(const value of row){const td=tr.insertCell();if(typeof value==='string')td.textContent=value;else td.append(value);}}
    wrap.append(t);return wrap;
  }
  function reasons(adjustments){
    return table(['Group','Reason code','Amount','Quantity'],adjustments.map(a=>[a.group,a.reason,money(a.cents),a.quantity||'—']));
  }
  function claimRow(c){
    const detail=element('details',undefined,'remit-claim'),title=element('summary'),badge=element('span',statuses[c.status]||'Status '+c.status,c.status==='4'?'remit-badge remit-denied':'remit-badge');
    title.append(element('strong',c.reference),badge,element('span',money(c.paid)+' paid'));detail.append(title);
    const meta=element('p','Billed '+money(c.billed)+' · Member responsibility '+money(c.responsibility)+(c.payerReference?' · Payer claim '+c.payerReference:''));
    detail.append(meta);
    if(c.adjustments.length)detail.append(element('h4','Claim adjustments'),reasons(c.adjustments));
    if(c.remarks.length)detail.append(element('p','Claim remarks: '+c.remarks.join(', ')));
    for(const line of c.lines){
      const item=element('section',undefined,'remit-line');item.append(element('h4',line.code+(line.date?' · '+line.date:'')),
        element('p','Billed '+money(line.billed)+' · Paid '+money(line.paid)));
      if(line.adjustments.length)item.append(reasons(line.adjustments));
      if(line.remarks.length)item.append(element('p','Service remarks: '+line.remarks.join(', ')));
      detail.append(item);
    }
    if(matchesCodes(c)){
      const link=element('a','Look up adjustment reason codes');link.href='https://x12.org/codes/claim-adjustment-reason-codes';link.target='_blank';link.rel='noopener noreferrer';detail.append(link);
    }
    return detail;
  }
  function matchesCodes(claim){return claim.adjustments.length>0||claim.lines.some(line=>line.adjustments.length>0);}
  async function review(notice=''){
    const v=start();heading('Remittance review',button('Back to imports',library));
    const status=message('Opening payment details…');root.append(status);
    try{
      const r=await api('review',{id:selectedId,selected,filter,page});if(v!==version)return;
      status.textContent=notice;
      const p=r.payments[selected];
      if(r.payments.length>1)root.append(label('Payment transaction',select(r.payments.map((x,i)=>[String(i),x.payer+' · '+x.trace]),selected,val=>{selected=Number(val);page=0;filter='all';review();})));
      const payment=element('section',undefined,'remit-payment');payment.append(element('h3',p.payer),element('p','Payee · '+p.payee));
      const metrics=element('div',undefined,'remit-metrics');
      metrics.append(metric(p.direction==='D'?'Debit amount':'Payment amount',money(p.amount)),metric('Payment date',p.date),metric('Trace number',p.trace));
      payment.append(metrics);root.append(payment);
      const title=element('h3','Claims'),tabs=element('div',undefined,'remit-filters');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Filter claims');
      for(const [key,name] of Object.entries(filterNames)){
        const b=button(name+' ('+r.counts[key]+')',()=>{filter=key;page=0;review();});b.setAttribute('aria-pressed',String(key===filter));tabs.append(b);
      }
      root.append(title,tabs);
      if(!r.claims.length)root.append(element('p','No claims match this view.'));
      for(const c of r.claims)root.append(claimRow(c));
      if(r.total>r.pageSize){const nav=element('div',undefined,'remit-filters');
        if(page>0)nav.append(button('Previous',()=>{page--;review();}));
        nav.append(element('span','Page '+(page+1)+' of '+Math.ceil(r.total/r.pageSize)));
        if((page+1)*r.pageSize<r.total)nav.append(button('Next',()=>{page++;review();}));root.append(nav);}
      if(r.providerAdjustments.length)root.append(element('h3','Provider-level adjustments'),table(['Reason','Reference','Signed amount'],r.providerAdjustments.map(a=>[a.reason,a.reference||'—',money(a.cents)])));
    }catch(e){if(v===version)noteError(status,e);}
  }
  document.addEventListener('workforce-session-cleared',clear);
  window.WorkforceRemittances={clear,open(current){
    session=current;office=current.grant.offices.includes(office)?office:current.grant.offices[0];
    return library();
  }};
})();
