(() => {
  let generation = 0;
  const clear = () => { generation++; };
  const text = (tag, value) => { const node = document.createElement(tag); node.textContent = value; return node; };
  // Text only: never interpret the supplied document as HTML.
  function documentBody(target, content, name) {
    let list = null;
    for (const line of content.replaceAll('{{employee}}', name || 'the applicant').split('\n')) {
      if (!line.trim()) { list = null; continue; }
      const kind = line.startsWith('- ') ? 'ul' : line.startsWith('1. ') ? 'ol' : null;
      if (kind) {
        if (!list || list.tagName.toLowerCase() !== kind) { list = document.createElement(kind); target.append(list); }
        list.append(text('li', line.slice(kind === 'ul' ? 2 : 3)));
      } else { list = null; target.append(text(line.startsWith('## ') ? 'h4' : 'p', line.replace(/^## /, ''))); }
    }
  }
  function renderOrientation(body, topics, answers, submitted, change) {
    const list=body.querySelector('ol');
    const items=Array.from(list?.children || []);
    if(items.length!==topics.length || topics.some((topic,i)=>items[i].textContent!==topic.label)) throw Error('Checklist changed');

    const progress=document.createElement('div');progress.className='orientation-progress';
    const prompt=text('p','Initial each topic after you read it.');prompt.className='orientation-prompt';
    const meter=document.createElement('div');meter.className='orientation-meter';
    const bar=document.createElement('progress');bar.max=topics.length;bar.setAttribute('aria-hidden','true');
    const count=text('span','');count.className='orientation-count';count.setAttribute('role','status');
    function updateCount() {
      const total=topics.filter(topic=>/^(?:\p{L}\p{M}*){1,8}$/u.test(answers[topic.id] || '')).length;
      const label=total+' of '+topics.length+' initialed';
      if(count.textContent!==label){bar.value=total;count.textContent=label;}
    }
    meter.append(bar,count);progress.append(prompt,meter);updateCount();

    const heading=body.querySelector('h4'), columns=document.createElement('div');
    columns.className='orientation-columns';heading.before(progress,columns);
    const initialsHeading=text('span','Initials *');initialsHeading.className='orientation-initials-heading';
    columns.append(heading,initialsHeading);
    list.className='orientation-list';list.setAttribute('role','list');
    topics.forEach((topic,index)=>{
      const item=items[index], line=document.createElement('span');line.className='orientation-topic';
      const number=text('span',String(index+1)+'.');number.className='orientation-number';number.setAttribute('aria-hidden','true');
      line.append(number,text('span',topic.label));

      const label=document.createElement('label');label.className='orientation-initials';
      const input=document.createElement('input');input.type='text';input.id='application-'+topic.id;
      input.setAttribute('aria-label','Your initials for '+topic.label);input.required=true;input.disabled=submitted;
      input.maxLength=16;input.autocomplete='off';input.setAttribute('autocapitalize','characters');input.spellcheck=false;
      input.pattern='(?:\\p{L}\\p{M}*){1,8}';input.title='Enter your initials using up to eight letters.';input.value=answers[topic.id]||'';
      input.addEventListener('input',()=>{change(topic.id,input.validity.patternMismatch?'':input.value.trim());updateCount();});
      label.append(input);item.replaceChildren(line,label);
    });
    const record=document.createElement('div');record.className='orientation-record';
    const company=body.querySelector('.policy-company');
    record.append(...Array.from(body.children).filter(node=>node.tagName==='P' && node!==company));
    if(company)record.append(company);
    list.after(record);
  }
  window.WorkforceReadings = {
    clear,
    render(target, readings, answers, onChange, submitted) {
      clear(); const sequence = generation; target.replaceChildren();
      target.append(text('h2', 'Policies & acknowledgments'));
      for (const original of readings.filter(r=>r.page!==21)) {
        const sources=original.page===20?[original,...readings.filter(r=>r.page===21)]:[original];
        const reading=sources.length>1?{...original,title:'HHSC attendant payment rates, approvals, claims & resources'}:original;
        const card = document.createElement('article'); card.className = 'packet-reading-card';
        const heading = document.createElement('h3');
        const open = text('button', reading.title); open.type = 'button'; open.className = 'policy-title-button';
        open.setAttribute('aria-expanded', 'false'); open.setAttribute('aria-controls', 'policy-document-' + reading.page);
        heading.append(open); card.append(heading);
        const body = document.createElement('div'); body.id = 'policy-document-' + reading.page; body.hidden = true; body.className = 'policy-document';
        const status = text('p', ''); status.setAttribute('role', 'status'); status.hidden = true;
        const label = document.createElement('label'); label.className = 'application-check';
        const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.id = 'application-read_page_' + reading.page;
        const readId = 'read_page_' + reading.page, termsId = 'terms_page_' + reading.page;
        let choice = answers[termsId];
        const election = reading.election;
        checkbox.checked = sources.every(r=>answers['read_page_'+r.page] === 'Read') && (!reading.agreement || choice === 'I agree')
          && (!election || election.includes(choice));
        const topics = reading.initialsTopics || [];
        if(topics.length)card.classList.add('orientation-card');
        const complete = () => topics.every(topic => /^(?:\p{L}\p{M}*){1,8}$/u.test(answers[topic.id] || ''));
        if (!submitted && checkbox.checked && !complete()) {
          checkbox.checked = false;
          onChange(readId,'');
        }
        open.id = 'policy-title-'+reading.page;
        checkbox.disabled = true; checkbox.setAttribute('aria-required', 'true');
        checkbox.onchange = () => {
          for(const source of sources)onChange('read_page_'+source.page, checkbox.checked ? 'Read' : '');
          if (reading.agreement) onChange(termsId, checkbox.checked ? 'I agree' : '');
          status.hidden = true;
        };
        label.append(checkbox, text('span', 'I read and I agree. *'));
        let loaded = false;
        open.onclick = async () => {
          if (loaded) { body.hidden = !body.hidden; open.setAttribute('aria-expanded', String(!body.hidden)); return; }
          open.disabled = true; status.textContent = 'Loading…'; status.hidden = false;
          try {
            const documents=await Promise.all(sources.map(source=>workforceApi('/application/reading-documents/'+source.page)));
            for(const [index,doc]of documents.entries()){const source=sources[index];
            if (sequence !== generation) return;
            const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(doc.text));
            const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
            if (doc.edition !== source.edition || hash !== source.contentSha256 || doc.contentSha256 !== hash) throw Error('Document changed');
            if (sequence !== generation) return;
            const company = text('p', 'Primetime Home Health Services, Inc.'); company.className = 'policy-company'; body.append(company);
            documentBody(body, doc.text, [answers.firstName, answers.lastName].filter(Boolean).join(' '));
            }
            if (reading.note) { const note = text('p', reading.note); note.className = 'policy-note'; body.append(note); }
            if (topics.length) {
              renderOrientation(body,topics,answers,submitted,(topicId,value)=>{
                onChange(topicId,value);
                if(checkbox.checked){checkbox.checked=false;onChange(readId,'');}
                checkbox.disabled=submitted || !complete();
              });
            }
            if (election) {
              const group = document.createElement('fieldset');
              group.append(text('legend', 'Health insurance coverage *'));
              election.forEach((value, index) => {
                const row = document.createElement('label');
                row.className = 'application-check';
                const option = document.createElement('input');
                option.type = 'radio';
                option.name = termsId;
                option.id = 'application-' + termsId + (index ? '-' + index : '');
                option.value = value;
                option.checked = value === choice;
                option.setAttribute('aria-required', 'true');
                option.disabled = submitted;
                option.onchange = () => {
                  if (!option.checked) return;
                  choice = value;
                  checkbox.checked = false;
                  checkbox.disabled = false;
                  onChange(readId, '');
                  onChange(termsId, value);
                };
                row.append(option, text('span', value));
                group.append(row);
              });
              body.append(group);
            }
            body.hidden = false; loaded = true; open.setAttribute('aria-expanded', 'true');
            checkbox.disabled = submitted || !complete() || !!election && !election.includes(choice);
            status.hidden = true;
          } catch { body.replaceChildren(); status.textContent = 'Unable to load. Please try again.'; status.hidden = false; }
          finally { open.disabled = false; }
        };
        card.append(body, label, status); target.append(card);
      }
    }
  };
})();
