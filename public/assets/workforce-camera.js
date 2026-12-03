(() => {
  let current = null;
  const node = (tag, value) => { const el = document.createElement(tag); if (value) el.textContent = value; return el; };
  const stop = stream => stream?.getTracks().forEach(track => track.stop());
  const documentRatio = 8 / 5;
  function clear() { current?.close(); window.WorkforcePhonePhoto?.clear(); }
  function modal(title, done) {
    clear(); const dialog = node('dialog'); dialog.className = 'document-camera';
    const heading = node('h2', title); heading.id = 'document-camera-title'; dialog.setAttribute('aria-labelledby', heading.id);
    const close = node('button', 'Close'); close.type = 'button'; close.className = 'btn-secondary';
    const state = { dialog, stream: null, url: null, close() {
      if (current !== state) return;
      current = null; stop(state.stream); if (state.url) URL.revokeObjectURL(state.url);
      dialog.close(); dialog.remove(); done?.(null);
    } };
    current = state; dialog.append(heading); close.onclick = state.close;
    dialog.addEventListener('cancel', event => { event.preventDefault(); state.close(); });
    dialog.addEventListener('close', state.close); document.body.append(dialog); dialog.showModal();
    return { state, close };
  }
  window.WorkforceCamera = {
    clear,
    capture(title) {
      return new Promise(resolve => {
        const { state, close } = modal(title, resolve), dialog = state.dialog;
        dialog.className += ' document-camera-capture';
        const frame = node('div'); frame.className = 'capture-frame';
        const video = node('video'); video.autoplay = true; video.muted = true; video.playsInline = true;
        frame.append(video);
        const status = node('p', 'Allow camera access to take a photo.'); status.setAttribute('role', 'status');
        const capture = node('button', 'Capture photo'); capture.type = 'button'; capture.className = 'btn-primary'; capture.disabled = true;
        const actions = node('div'); actions.className = 'capture-actions'; actions.append(capture, close);
        dialog.append(frame, status, actions);
        let capturing = false;
        const frameReady = () => video.videoWidth >= 160 && video.videoHeight >= 100;
        video.onresize = video.onloadeddata = () => {
          if (current !== state || capturing) return;
          capture.disabled = !frameReady();
          status.textContent = capture.disabled ? 'Waiting for the camera…' : 'Fit all four corners inside the horizontal frame.';
        };
        capture.onclick = () => {
          if (current !== state || capturing || !frameReady()) return;
          capturing = true; capture.disabled = true;
          const canvas = node('canvas');
          // Match the centered object-fit: cover preview, including after rotating the phone.
          const width = Math.min(video.videoWidth, video.videoHeight * documentRatio);
          const height = width / documentRatio;
          const left = (video.videoWidth - width) / 2, top = (video.videoHeight - height) / 2;
          canvas.width = 8 * Math.floor(Math.min(width, 2400) / 8);
          canvas.height = canvas.width / documentRatio;
          canvas.getContext('2d').drawImage(video, left, top, width, height, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(blob => {
            if (current !== state) return;
            if (!blob) { status.textContent = 'Unable to capture. Please try again.'; capturing = false; capture.disabled = !frameReady(); return; }
            resolve(new File([blob], 'document-photo.jpg', { type: 'image/jpeg' })); state.close();
          }, 'image/jpeg', .9);
        };
        (async () => {
          try {
            if (!navigator.mediaDevices?.getUserMedia) throw Error('unsupported');
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, aspectRatio: { ideal: documentRatio }, width: { ideal: 1920 }, height: { ideal: 1200 } }, audio: false });
            if (current !== state) { stop(stream); return; }
            state.stream = stream; video.srcObject = stream; await video.play();
          } catch (error) {
            if (current !== state) return;
            stop(state.stream); frame.hidden = true;
            status.textContent = error.name === 'NotAllowedError' ? 'Camera access was blocked. Allow camera access in your browser and try again, or use Upload file.' : 'Camera unavailable. Connect a camera and try again, or use Upload file.';
          }
        })();
      });
    },
    view(blob, title) {
      const { state, close } = modal(title); state.url = URL.createObjectURL(blob);
      const image = node('img'); image.alt = title; image.src = state.url; state.dialog.append(image, close);
    }
  };
  window.addEventListener('pagehide', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) current?.close(); });
})();
