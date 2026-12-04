(() => {
  const clone = value => JSON.parse(JSON.stringify(value));
  function element(tag, text) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    return el;
  }
  function draw(canvas, strokes) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#152739';
    for (const stroke of strokes) {
      ctx.beginPath();
      stroke.forEach(([x,y],i) => ctx[i ? 'lineTo' : 'moveTo'](x * canvas.width, y * canvas.height));
      ctx.stroke();
    }
  }
  function paint(target, name, appearance) {
    target.replaceChildren();
    if (appearance.style === 'drawn') {
      const canvas = element('canvas'); canvas.width = 650; canvas.height = 130;
      canvas.className = 'signature-applied-drawing'; canvas.setAttribute('aria-label', 'Handwritten signature of '+name);
      draw(canvas, appearance.strokes); target.append(canvas);
    } else {
      const text = element('span', name); text.className = 'signature-cursive'; target.append(text);
    }
  }
  function mount(target, options) {
    const {name = '', appearance = {style:'cursive'}, onChange = () => {}, readOnly = false} = options;
    const editable = Boolean(options.editableName && !readOnly);
    let style = appearance.style, strokes = clone(appearance.strokes || []), active = null, pointer = null;
    const box = element('section'); box.className = 'signature-choice';
    box.append(element('h3','Your electronic signature'));
    const actions = element('div'); actions.className = 'workforce-actions';
    const preview = element('p', name); preview.className = 'signature-cursive';
    const nameLabel = element('label', 'Full name'); nameLabel.className = 'signature-name-label';
    const input = element('input'); input.type = 'text'; input.className = 'signature-name-input';
    input.autocomplete = 'name'; input.maxLength = 250; input.value = options.initialName ?? name;
    input.oninput = () => { input.removeAttribute('aria-invalid'); onChange(); };
    nameLabel.append(input);
    const canvas = element('canvas'); canvas.width = 650; canvas.height = 130;
    canvas.className = 'signature-pad'; canvas.setAttribute('aria-label', 'Draw your signature with a mouse, pen or finger');
    const buttons = [];
    const focusName = () => { if (editable && !nameLabel.hidden) { input.focus(); input.select(); } };
    for (const [choice,label] of [['cursive','Typed signature'],['drawn','Hand-drawn signature']]) {
      const button = element('button',label); button.type = 'button'; button.className = 'btn-secondary'; button.disabled = readOnly;
      button.onclick = () => {
        if (style !== choice) { style = choice; active = null; pointer = null; update(); onChange(); }
        focusName();
      };
      buttons.push([choice,button]); actions.append(button);
    }
    const reset = element('button','Clear drawing'); reset.type = 'button'; reset.className = 'account-text-button'; reset.disabled = readOnly;
    reset.onclick = () => { strokes = []; active = null; pointer = null; draw(canvas,strokes); onChange(); };
    const hint = element('p', name ? 'Signing as '+name+'.' : 'Enter your full name as it appears on your application.');
    hint.className = 'small-note';
    const expectedName = () => options.signerName?.() || name;
    function update() {
      nameLabel.hidden = !editable || (style === 'drawn' && !!expectedName());
      preview.hidden = editable || style !== 'cursive';
      canvas.hidden = reset.hidden = style !== 'drawn';
      for (const [choice,b] of buttons) b.setAttribute('aria-pressed',String(choice === style));
      draw(canvas,strokes);
    }
    const point = e => {
      const r = canvas.getBoundingClientRect(), norm = v => Math.round(Math.max(0, Math.min(1,v)) * 10000) / 10000;
      return [norm((e.clientX-r.left)/r.width),norm((e.clientY-r.top)/r.height)];
    };
    const points = () => strokes.reduce((n,s) => n+s.length,0);
    canvas.onpointerdown = e => {
      if (readOnly || active || style !== 'drawn' || strokes.length >= 80 || points() > 1598) return;
      e.preventDefault(); canvas.setPointerCapture(e.pointerId); pointer = e.pointerId; active = [point(e)]; strokes.push(active); onChange();
    };
    function extend(e) {
      if (!active || e.pointerId !== pointer || points() >= 1600) return;
      const p = point(e), last = active[active.length-1];
      if (p[0] !== last[0] || p[1] !== last[1]) { active.push(p); draw(canvas,strokes); }
    }
    canvas.onpointermove = extend;
    canvas.onpointerup = canvas.onpointercancel = e => {
      if (!active || e.pointerId !== pointer) return;
      if (e.type === 'pointerup') extend(e);
      if (active.length < 2) strokes.pop();
      pointer = null; active = null; draw(canvas,strokes); onChange();
    };
    const snapshot = () => style === 'drawn' ? {style,strokes:clone(strokes)} : {style};
    box.append(actions,nameLabel,preview,canvas,reset,hint); target.append(box); update();
    return {
      snapshot, focusName,
      getName: () => editable && (style === 'cursive' || !expectedName()) ? input.value.trim() : expectedName().trim(),
      get() {
        if (style === 'drawn' && (!strokes.length || strokes.some(s => s.length < 2))) throw Error('Draw your signature or choose Typed signature.');
        return snapshot();
      }
    };
  }
  window.WorkforceSignature = {mount,paint};
})();
// Reusable appearances are encrypted on this browser. Consent and document
// signatures are never reused: each document still requires review and submit.
(() => {
 const original=window.WorkforceSignature.mount,copy=v=>JSON.parse(JSON.stringify(v));let database,validationSerial=0;
 const db=()=>database??=new Promise((resolve,reject)=>{const r=indexedDB.open('workforce-signature-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('vault');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 async function store(id,value,remove=false){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction('vault',value===undefined&&!remove?'readonly':'readwrite'),s=tx.objectStore('vault'),r=remove?s.delete(id):value===undefined?s.get(id):s.put(value,id);let result;r.onsuccess=()=>{result=r.result;};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
 async function vault(scope){const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(scope))),b=>b.toString(16).padStart(2,'0')).join('');let key=await store('key:'+id);if(!key){key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);await store('key:'+id,key);}const aad=new TextEncoder().encode(id);return {async read(){const r=await store(id);return r?JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:r.iv,additionalData:aad},key,r.bytes))):null;},async save(value){const iv=crypto.getRandomValues(new Uint8Array(12)),bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,new TextEncoder().encode(JSON.stringify(value)));await store(id,{iv,bytes});},forget:()=>store(id,undefined,true)};}
  window.WorkforceSignature.mount = function(target, options) {
    if (options.readOnly) return original(target, options);
    const node = (tag, text) => { const el = document.createElement(tag); if (text) el.textContent = text; return el; };
    const button = (label, fn) => { const b = node('button',label); b.type = 'button'; b.className = 'btn-secondary'; b.onclick = fn; return b; };
    const box = node('section'); box.className = 'signature-reusable';
    const picker = node(options.dialog ? 'dialog' : 'div'); picker.className = 'signature-picker'; picker.hidden = true;
    picker.setAttribute('aria-label','Choose your signature');
    const mount = node('div'), errorText = node('p'), feedback = node('p');
    errorText.setAttribute('role','alert'); errorText.hidden = true; errorText.className = 'signature-validation';
    errorText.id = 'signature-validation-'+(++validationSerial);
    feedback.setAttribute('role','status'); feedback.className = 'small-note';
    let ui, applied = options.appliedSignature || null, touched = !!applied, savedVault = null, operation = 0;
    const field = button('Tap to add your signature', () => {
      touched = true; errorText.hidden = true; picker.hidden = false;
      if (options.dialog && !picker.open) picker.showModal();
      field.setAttribute('aria-expanded','true'); ui.focusName();
    });
    field.className = 'signature-field'; field.setAttribute('aria-expanded','false');
    function close() {
      if (options.dialog && picker.open) picker.close();
      picker.hidden = true; field.setAttribute('aria-expanded','false');
    }
    function display() {
      if (!applied) { field.textContent = 'Tap to add your signature'; return; }
      window.WorkforceSignature.paint(field,applied.name,applied.appearance);
      field.append(node('small','Signature applied · Tap to change'));
    }
    function invalidate() {
      touched = true; applied = null; errorText.hidden = true; feedback.textContent = '';
      for(const input of mount.querySelectorAll('[aria-describedby="'+errorText.id+'"]')){
        input.removeAttribute('aria-invalid');input.removeAttribute('aria-describedby');
      }
      display(); options.onChange?.();
    }
    function render(value, name) {
      mount.replaceChildren(); ui = original(mount,{...options,appearance:value,initialName:name,onChange:invalidate});
    }
    render(applied?.appearance || options.appearance || {style:'cursive'},applied?.name ?? options.initialName ?? options.name);
    display();
    const rememberLabel = node('label','Remember this signature on this browser'), remember = node('input');
    remember.type = 'checkbox'; remember.checked = true; rememberLabel.className = 'signature-remember'; rememberLabel.prepend(remember);
    const normalized = name => name.trim().replace(/\s+/g,' ').toLowerCase();
    const apply = button('Use this signature',async () => {
      if (picker.hidden || apply.matches(':disabled')) return;
      const seq = ++operation;
      let invalidField=mount.querySelector('.signature-name-label:not([hidden]) input');
      try {
        const name = ui.getName(), expected = options.signerName?.() || options.name || '';
        if (!name) throw Error('Enter your full name before applying your signature.');
        if (expected && normalized(name) !== normalized(expected)) throw Error('Enter your name as it appears on the application: '+expected+'.');
        invalidField=mount.querySelector('canvas.signature-pad:not([hidden])');
        const value = ui.get(); invalidField=null; touched = true;
        applied = {name,appearance:copy(value)}; display(); close();
        options.onChange?.(); options.onApply?.(copy(value),name);
        feedback.textContent = 'Signature applied.';
        if (savedVault) {
          try {
            if (remember.checked) await savedVault.save({name,appearance:value});
            else await savedVault.forget();
            if (seq === operation && applied) feedback.textContent = remember.checked ? 'Signature applied and remembered on this browser.' : 'Signature applied.';
          } catch { if (seq === operation && applied) feedback.textContent = 'Signature applied. Browser storage is unavailable.'; }
        }
      } catch (error) {
        errorText.hidden = false; errorText.textContent = error.message;
        if(invalidField && !picker.hidden){
          invalidField.setAttribute('aria-invalid','true');invalidField.setAttribute('aria-describedby',errorText.id);
          if(invalidField.tagName==='CANVAS')invalidField.tabIndex=-1;
          invalidField.focus({preventScroll:true});invalidField.scrollIntoView({block:'nearest'});
        }
        if (picker.hidden) feedback.textContent = error.message;
      }
    });
    apply.className = 'btn-primary';
    // Mobile browsers can suppress the click immediately following a pen stroke.
    // Handle a deliberate finger tap here, leaving pointer drawing and form consent separate.
    let tapStart = null;
    apply.addEventListener('touchstart', event => {
      const touch = event.touches[0];
      tapStart = event.touches.length === 1 && !event.defaultPrevented && !apply.matches(':disabled')
        ? {id: touch.identifier, x: touch.clientX, y: touch.clientY} : null;
    }, {passive: true});
    function withinTap(touch) {
      return tapStart && touch.identifier === tapStart.id
        && Math.hypot(touch.clientX - tapStart.x, touch.clientY - tapStart.y) <= 10;
    }
    apply.addEventListener('touchmove', event => {
      if (event.touches.length !== 1 || !withinTap(event.touches[0])) tapStart = null;
    }, {passive: true});
    apply.addEventListener('touchcancel', () => { tapStart = null; });
    apply.addEventListener('touchend', event => {
      const touch = event.changedTouches[0];
      const tapped = event.touches.length === 0 && withinTap(touch);
      tapStart = null;
      if (!event.cancelable || event.defaultPrevented) return;
      event.preventDefault(); // Suppress the browser's subsequent compatibility click.
      if (!tapped || picker.hidden || !apply.isConnected || apply.matches(':disabled')
        || !apply.contains(document.elementFromPoint(touch.clientX,touch.clientY))) return;
      apply.focus({preventScroll:true});
      apply.click();
    }, {passive: false});
    const forget = button('Forget saved signature', async () => {
      try { operation++; await savedVault?.forget(); remember.checked = false; render({style:'cursive'},options.name); invalidate(); feedback.textContent = 'Saved signature removed from this browser.'; }
      catch { errorText.hidden = false; errorText.textContent = 'Could not remove the saved signature. Please try again.'; }
    });
    picker.append(mount,rememberLabel,errorText,apply,forget);
    if (options.dialog) {
      picker.append(button('Cancel signature',close));
      picker.oncancel = event => { event.preventDefault(); close(); };
    }
    box.append(field,picker,feedback); target.append(box);
    const uid = window.firebase?.auth?.().currentUser?.uid;
    if (uid && options.name?.trim()) {
      vault(uid+'|'+(options.context || 'self')+'|'+options.name.trim().toLowerCase()).then(async v => {
        const saved = await v.read();
        if (!box.isConnected || window.firebase?.auth?.().currentUser?.uid !== uid) return;
        savedVault = v;
        if (saved && !touched && normalized(saved.name) === normalized(options.name)) {
          render(saved.appearance,saved.name); feedback.textContent = 'Your remembered signature is available to review and apply.';
        }
      }).catch(() => { if (!applied) feedback.textContent = 'This browser cannot remember your signature.'; });
    }
    return {
      get() {
        if (!applied) throw Error('Open the signature field and choose Use this signature first.');
        return copy(applied.appearance);
      },
      getName: () => applied?.name ?? ui.getName(),
      snapshot: () => ui.snapshot(), open: () => field.click(), invalidate
    };
  };
})();
