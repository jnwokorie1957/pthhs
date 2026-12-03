(() => {
  const screen=document.querySelector('#sample');
  const drafts=[];
  let working=false;
  function text(tag,value){const el=document.createElement(tag);el.textContent=value;screen.append(el);return el;}
  function page(title){
    screen.classList.remove('cg-verification');screen.replaceChildren();
    const heading=text('h2',title);heading.tabIndex=-1;heading.focus({preventScroll:true});
  }
  function button(title,fn,primary=false){const b=text('button',title);b.type='button';if(primary)b.className='btn-primary';b.onclick=fn;return b;}
  function start(){
    drafts.length=0;working=false;page('Create your caregiver account');
    button('Continue with Google',()=>{page('Choose your Google account');text('p','In the portal, Google opens its own account chooser. Use this sample to continue.');button('Alex Morgan · alex@example.com',()=>phone(true),true);},true);
    button('Use an email link instead',()=>{page('Sign in by email');text('p','Send a one-time link to the sample address alex@example.com.');button('Send sample link',()=>{page('Check your email');text('p','Open the sign-in link delivered to alex@example.com.');button('Open sample sign-in link',()=>phone(true),true);},true);});
    button('Try a returning caregiver',()=>{working=true;phone(false);});
  }
  function phone(enroll){
    window.CaregiverEntry.verifyUI(screen,async(action,data)=>{
      if(action==='send'){
        if(enroll&&data.phone.replace(/\D/g,'').slice(-10)!=='7135550142')throw Error('Use the sample number (713) 555-0142.');
        return {id:'sample',last4:'0142'};
      }
      if(data.code!=='246810')throw Error('Enter the sample code 246810.');
    },home,{enroll,last4:'0142',note:'Use the sample number (713) 555-0142. No text will be sent.',codeHint:'Use sample code 246810.'});
    if(enroll){const input=screen.querySelector('input[type=tel]');input.placeholder='(713) 555-0142';input.focus();}
  }
  function home(){
    page('Open positions');text('strong','John Doe · Personal care attendant');text('p','Houston · 12 hours/week · Practice position');
    button('View position',()=>{page('Personal care attendant');text('p','John Doe · Houston · Monday, Wednesday and Friday, 9 AM–1 PM.');button('Apply for this position',()=>application(null),true);button('Back to Home',home);});
    text('h2','My Master Week');
    if(working)window.CaregiverHome.schedule(screen,['Monday','Wednesday','Friday'].map(day=>({day,start:'9:00 AM',end:'1:00 PM',client:'Sample assigned client'})));
    else text('p','Your recurring shifts appear here once you have an assignment.');
    button('My applications',choices);button('Restart walkthrough',start);
  }
  function choices(){
    page('My applications');text('h3','New application');text('p','Apply even when no positions are listed.');button('Start application',()=>application(null),true);
    button('Browse opportunities',()=>{page('Open positions');text('p','John Doe · Personal care attendant · Houston');button('View practice position',()=>application(null));button('Back to My applications',choices);});
    if(drafts.some(d=>!d.submitted))text('h3','Drafts');
    drafts.forEach((draft,i)=>{if(!draft.submitted)button('Continue practice application '+(i+1),()=>application(draft));});
    if(drafts.some(d=>d.submitted))text('h3','Previous applications');
    drafts.forEach((draft,i)=>{if(!draft.submitted)return;button('View application '+(i+1),()=>{page('Submitted application');text('p','Read only');text('p',[draft.first,draft.last].join(' '));button('Back to My applications',choices);});});
    button('Back to Home',home);
  }
  function application(draft){
    page('Contact information');const current=draft||{first:'',last:''};
    const fields=[['first','First name'],['last','Last name']];
    for(const [key,name] of fields){
      const label=text('label',name),input=document.createElement('input');input.type='text';input.autocomplete='off';input.value=current[key];input.oninput=()=>{current[key]=input.value;if(!drafts.includes(current))drafts.push(current);};label.append(input);
    }
    button('Save practice draft',()=>{if(!drafts.includes(current))drafts.push(current);choices();},true);
    button('Submit practice application',()=>{if(!drafts.includes(current))drafts.push(current);current.submitted=true;choices();});button('Back to My applications',choices);
  }
  start();
})();
