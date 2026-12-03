(() => {
  const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n;};
  
  function panel(parent,title){const section=el('section',null,'cg-card');section.append(el('h2',title));parent.append(section);return section;}
  function action(parent,text,fn){const b=el('button',text,'btn-secondary');b.type='button';b.onclick=fn;parent.append(b);}
  function schedule(parent,items){for(const item of items){const row=el('div',null,'cg-shift');row.append(el('strong',item.day),el('span',item.start+' – '+item.end),el('span',item.client));parent.append(row);}}
  function home(target,{api,actor,current,navigate}){
    const wrap=el('div',null,'cg-grid');target.append(wrap);const jobs=panel(wrap,'Open positions'),list=el('div');jobs.append(list);action(jobs,'Browse all openings',()=>navigate('opportunities'));
    list.textContent='Loading openings…';
    api('/opportunities').then(result=>{if(!current())return;list.replaceChildren();if(!result.items.length){list.append(el('p','No open positions are listed right now.'));return;}for(const job of result.items.slice(0,3)){const row=el('div',null,'cg-opening');row.append(el('strong','Personal care attendant'),el('p',[job.location,job.weeklyHours+' hours/week',job.schedule].filter(Boolean).join(' · ')));action(row,'View position',()=>{const url=new URL(location.href);url.searchParams.set('opportunity',job.id);history.replaceState(null,'',url);navigate('opportunities',{},true);});list.append(row);}}).catch(()=>{if(current())list.textContent='Openings could not be loaded. Open the job board to try again.';});
    if(window.CaregiverEntry?.personal&&!actor.existingCaregiver&&actor.applicationsEnabled){const demo=panel(wrap,'John Doe · practice position');demo.append(el('p','Personal care attendant · Houston · 12 hours/week'),el('p','Try the caregiver application with fictional information.'));action(demo,'Try practice position',()=>location.assign('/caregiver?preview=john-doe#application'));}
    const week=panel(wrap,'My Master Week');
    if(!actor.existingCaregiver){week.append(el('p','Once the office links your HHA caregiver profile and assigns recurring shifts, your schedule will appear here.'));return;}
    const body=el('div','Checking HHAeXchange…');week.append(body);
    api('/application/master-week').then(result=>{if(!current())return;body.replaceChildren(el('p',result.from+' through '+result.through+' · Central time'));if(result.items.length)schedule(body,result.items);else body.append(el('p','No recurring shifts were confirmed for these dates.'));}).catch(()=>{if(current())body.textContent='Your HHA Master Week could not be verified. Contact scheduling to confirm your shifts.';});
  }
  async function applications(target,{load,current,navigate}){
    const practice=window.CaregiverPractice;
    const rows=practice?.active?practice.items():await load();
    if(!current())return;
    const open=id=>navigate('application',{applicationId:id||'primary'});
    const wrap=el('div',null,'cg-app-list');target.append(wrap);
    const start=panel(wrap,'New application');
    action(start,'Start a new application',()=>{
      if(practice?.active){open(practice.create());return;}
      if(!rows.length){open('primary');return;}
      navigate('opportunities');
    });
    if(!practice?.active&&rows.length)start.insertBefore(el('p','Choose an open position to apply for.'),start.lastChild);
    for(const item of rows){
      const submitted=item.state==='submitted',card=panel(wrap,item.title||(item.opportunity?'Personal care attendant · '+item.opportunity.location:'General caregiver application'));
      card.append(el('p',submitted?'Submitted':'Draft'));
      action(card,submitted?'View submitted application':'Continue application',()=>open(item.applicationId));
    }
  }
  window.CaregiverHome={home,schedule,applications};
})();
