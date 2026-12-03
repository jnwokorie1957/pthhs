(() => {
  const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n;};
  
  function panel(parent,title){const section=el('section',null,'cg-card');section.append(el('h2',title));parent.append(section);return section;}
  function action(parent,text,fn){const b=el('button',text,'btn-secondary');b.type='button';b.onclick=fn;parent.append(b);}
  function schedule(parent,items){for(const item of items){const row=el('div',null,'cg-shift');row.append(el('strong',item.day),el('span',item.start+' – '+item.end),el('span',item.client));parent.append(row);}}
  function home(target,{api,actor,current,navigate}){
    const wrap=el('div',null,'cg-grid');target.append(wrap);const jobs=panel(wrap,'Open positions'),list=el('div');jobs.append(list);action(jobs,actor.existingCaregiver?'Browse opportunities':'My applications',()=>navigate(actor.existingCaregiver?'opportunities':'application'));
    list.textContent='Loading openings…';
    api('/opportunities').then(result=>{if(!current())return;list.replaceChildren();if(!result.items.length){list.append(el('p','No open positions are listed right now.'));return;}for(const job of result.items.slice(0,3)){const row=el('div',null,'cg-opening');row.append(el('strong','Personal care attendant'),el('p',[job.location,job.weeklyHours+' hours/week',job.schedule].filter(Boolean).join(' · ')));action(row,'View position',()=>{const url=new URL(location.href);url.searchParams.set('opportunity',job.id);history.replaceState(null,'',url);navigate('opportunities',{},true);});list.append(row);}}).catch(()=>{if(current())list.textContent='Openings could not be loaded. Open the job board to try again.';});
    if(window.CaregiverEntry?.personal&&!actor.existingCaregiver&&actor.applicationsEnabled){const demo=panel(wrap,'John Doe · practice position');demo.append(el('p','Personal care attendant · Houston · 12 hours/week'),el('p','Try the caregiver application with fictional information.'));action(demo,'Try practice position',()=>location.assign('/caregiver?preview=john-doe#application'));}
    const week=panel(wrap,'My Master Week');
    if(!actor.existingCaregiver){week.append(el('p','Once the office links your HHA caregiver profile and assigns recurring shifts, your schedule will appear here.'));return;}
    const body=el('div','Checking HHAeXchange…');week.append(body);
    api('/application/master-week').then(result=>{if(!current())return;body.replaceChildren(el('p',result.from+' through '+result.through+' · Central time'));if(result.items.length)schedule(body,result.items);else body.append(el('p','No recurring shifts were confirmed for these dates.'));}).catch(()=>{if(current())body.textContent='Your HHA Master Week could not be verified. Contact scheduling to confirm your shifts.';});
  }
  function date(value){
    if(!value||Number.isNaN(Date.parse(value)))return '';
    return new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',year:'numeric'}).format(new Date(value));
  }
  async function applications(target,{api,current,navigate}){
    const practice=window.CaregiverPractice;
    const rows=practice?.active?practice.items():(await api('/application/summaries')).items;
    if(!current())return;
    const open=id=>navigate('application',{applicationId:id||'primary'});
    const actions=el('div',null,'cg-app-list');target.append(actions);
    const start=panel(actions,'New application');
    start.append(el('p','Apply to join our caregiver team, even when no positions are listed.'));
    const startButton=el('button','Start application','btn-primary');
    startButton.type='button';start.append(startButton);
    const status=el('p');status.setAttribute('role','status');
    startButton.onclick=async()=>{
      startButton.disabled=true;
      try{const id=practice?.active?practice.create():(await api('/application/new',{})).applicationId;
        if(current())open(id);
      }catch(error){if(current()){status.textContent=error.message;start.append(status);}}
      finally{startButton.disabled=false;}
    };
    const jobs=panel(actions,'Open positions');jobs.append(el('p','Find openings by area, schedule and weekly hours.'));
    action(jobs,'Browse opportunities',()=>navigate('opportunities'));
    function group(title,entries,submitted){
      if(!entries.length)return;
      target.append(el('h2',title));const list=el('div',null,'cg-app-list');target.append(list);
      for(const item of entries.sort((a,b)=>String(b.submittedAt||b.updatedAt||'').localeCompare(String(a.submittedAt||a.updatedAt||'')))){
        const card=panel(list,item.title||(item.opportunity?'Personal care attendant · '+item.opportunity.location:'Caregiver application'));
        card.append(el('p',[submitted?'Submitted':'Draft',date(item.submittedAt||item.updatedAt)].filter(Boolean).join(' · ')));
        action(card,submitted?'View application':'Continue application',()=>submitted?navigate('application',{receipt:item.applicationId||'primary'}):open(item.applicationId));
      }
    }
    group('Drafts',rows.filter(row=>row.state==='draft'),false);
    group('Previous applications',rows.filter(row=>row.state==='submitted'),true);
  }
  function recordPath(id){
    if(id==='primary')return '/application';
    return /^general-[0-9a-f]{32}$/.test(id)?'/application/general/'+id:'/applications/'+encodeURIComponent(id);
  }
  async function receipt(target,{id,api,current,navigate}){
    const [result,schema]=await Promise.all([api(recordPath(id)),api('/application/packet')]);if(!current())return;
    const record=result.application;if(record?.state!=='submitted')throw Error('This application has not been submitted.');
    const header=el('h1','Submitted application');target.replaceChildren(header);
    target.append(el('p',[date(record.submittedAt),'Read only'].filter(Boolean).join(' · '),'portal-lead'));
    const groups=new Map();
    for(const field of schema.packet.fields){
      const value=record.answers?.[field.id];if(value==null||value==='')continue;
      if(!groups.has(field.section))groups.set(field.section,[]);
      groups.get(field.section).push([field.label,['ssn','birthDate'].includes(field.id)?'Provided securely':String(value)]);
    }
    for(const [label,values] of groups){const section=el('details',null,'portal-task'),list=el('dl');
      section.append(el('summary',label),list);for(const [name,value] of values)list.append(el('dt',name),el('dd',value));target.append(section);}
    action(target,'Back to My applications',()=>navigate('application'));
  }
  window.CaregiverHome={home,schedule,applications,receipt};
})();
