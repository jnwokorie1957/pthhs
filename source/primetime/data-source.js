(() => {
  function timestampInstant(value) {
    const match = typeof value === 'string' && value.match(/^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/);
    if (!match) return null;
    const day = Date.parse(match[1] + 'T00:00:00Z');
    if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== match[1]) return null;
    const instant = Date.parse(value); return Number.isFinite(instant) ? instant : null;
  }
  function fetchAgeText(fetched, now = Date.now(), automatic = true) {
    let elapsed = 'unavailable (missing or invalid fetch timestamp)';
    if (fetched !== null) {
      if (!Number.isFinite(now)) elapsed = 'unavailable (invalid device clock)';
      else if (now < fetched) elapsed = 'unavailable (fetch timestamp is ahead of this device clock)';
      else {
        const minutes = Math.floor((now - fetched) / 60_000), hours = Math.floor(minutes / 60), days = Math.floor(hours / 24);
        elapsed = minutes === 0 ? 'less than 1 min' : days ? `${days} d ${hours % 24} h ${minutes % 60} min` : hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
      }
    }
    return `Approximate fetch age: ${elapsed}. Uses this device clock; ${automatic ? 'age updates locally each minute' : 'age updates paused — value held from the last display calculation'}. Age display updates do not fetch source records.`;
  }
  let automaticAgeUpdates = true;
  const ageListeners = new Set();
  function setAutomaticAgeUpdates(enabled) {
    if (enabled === automaticAgeUpdates) return;
    automaticAgeUpdates = enabled;
    for (const listener of [...ageListeners]) listener();
    renderAgeControl();
  }
  // Each display owns its timer and cleanup; the page-session choice is shared.
  function watchFetchAge(fetched, isCurrent, render, clear) {
    let active = true, timer = null, epoch = 0, calculatedAt = Date.now();
    const cancelTimer = () => {
      epoch++;
      if (timer !== null) clearInterval(timer);
      timer = null;
    };
    const stop = () => {
      if (!active) return;
      active = false;
      cancelTimer();
      ageListeners.delete(changed);
      clear();
    };
    const update = (recalculate = true) => {
      if (!active) return;
      if (!isCurrent()) { stop(); return; }
      if (recalculate) calculatedAt = Date.now();
      render(fetchAgeText(fetched, calculatedAt, automaticAgeUpdates));
    };
    const changed = () => {
      if (!active) return;
      cancelTimer();
      update(automaticAgeUpdates);
      if (active && automaticAgeUpdates && fetched !== null) {
        const capturedEpoch = epoch;
        timer = setInterval(() => {
          if (active && automaticAgeUpdates && epoch === capturedEpoch) update();
        }, 60_000);
      }
    };
    ageListeners.add(changed);
    changed();
    return stop;
  }
  // Display source durations independently of the diagnosis/verification gate.
  // Raw ActualHours/ActualHoursRounded strings have no accepted unit/format contract.
  // Their spelling never supplies units, pay/bill hours, rounding or EVV math.
  function sourceClockSpan(start, end) {
    const clock = raw => {
      const match = typeof raw === 'string' && /^(\d{4}-\d{2}-\d{2})[ T]([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{1,3}))?)?(Z|[+-](?:0\d|1[0-4]):[0-5]\d)?$/.exec(raw);
      if (!match || match[6] === '-00:00' || /[+-]14:(?!00)/.test(match[6] || '')) return null;
      const day = Date.parse(match[1] + 'T00:00:00Z');
      if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== match[1] || Number(match[1].slice(0, 4)) < 1900) return null;
      return { wall: day + Number(match[2]) * 3600000 + Number(match[3]) * 60000 + Number(match[4] || 0) * 1000 + Number((match[5] || '').padEnd(3, '0')), zone: match[6] || '' };
    };
    const from = clock(start), to = clock(end), span = from && to && from.zone === to.zone ? (to.wall - from.wall) / 60000 : null;
    // Written-clock arithmetic only; do not infer an overnight date or DST offset.
    return span !== null && span > 0 && span <= 2880 ? span : null;
  }
  function displayDuration(acceptedMinutes, start, end) {
    if (Number.isFinite(acceptedMinutes)) return `${(acceptedMinutes / 60).toFixed(2)} h · calculated`;
    const span = sourceClockSpan(start, end);
    return span === null ? 'Not supplied by HHA' : `${(span / 60).toFixed(2)} h · source clock span`;
  }
  // Legacy optional arguments never fill this source field; spans render beside clocks.
  function sourceActualHours(raw, acceptedMinutes = null, start = null, end = null, field = 'ActualHours') {
    if (typeof raw === 'string') return raw === '' ? `Empty HHA ${field}` : `${raw} · HHA (units unverified)`;
    return 'Not supplied by HHA';
  }
  function sourceRecordedClockSpan(start, end) {
    const minutes = sourceClockSpan(start, end);
    return minutes === null ? '' : `Recorded clock span: ${(minutes / 60).toFixed(2)} h · written times`;
  }
  // No calculated or clock fallback for the independently supplied rounded field.
  function sourceRoundedActualHours(raw) { return sourceActualHours(raw, null, null, null, 'ActualHoursRounded'); }
  function sourceScheduleHours(hours, minutes, acceptedMinutes = null, start = null, end = null) {
    if ((hours === null || hours === undefined) && (minutes === null || minutes === undefined)) {
      return displayDuration(acceptedMinutes, start, end);
    }
    const part = (value, unit) => value === null || value === undefined ? `${unit} not supplied` : value === '' ? `empty ${unit}` : `${value} ${unit}`;
    return `${part(hours, 'h')} ${part(minutes, 'min')} · HHA`;
  }
  function sourceEvvTypes(start, end) {
    const value = raw => raw == null ? 'Unknown' : raw === '' ? 'Empty' : raw;
    return 'EVV types in / out (source): ' + value(start) + ' / ' + value(end) + '. Event status unknown.';
  }
  window.primetimeSourceTime = Object.freeze({ timestampInstant, fetchAgeText, watchFetchAge, sourceActualHours, sourceRoundedActualHours, sourceScheduleHours, sourceClockSpan, sourceRecordedClockSpan, sourceEvvTypes });
  const preferenceKey = 'primetime.dataMode';
  let mode = 'live';
  let generation = 0;
  let active = false;
  let scope = null;
  const requests = new Set();
  try {
    if (window.sessionStorage?.getItem(preferenceKey) === 'demo') mode = 'demo';
  } catch { /* Mode selection works without browser storage. */ }

  function invalidate() {
    generation += 1;
    for (const controller of requests) controller.abort();
    requests.clear();
  }

  function announce() {
    const event = new Event('primetime-data-mode-changed');
    event.detail = Object.freeze({ mode, generation });
    document.dispatchEvent(event);
  }

  function setMode(next) {
    if (next !== 'demo' && next !== 'live') throw new Error('invalid_data_mode');
    if (next === mode) return;
    invalidate();
    mode = next;
    try { window.sessionStorage?.setItem(preferenceKey, mode); } catch { /* Optional. */ }
    announce();
  }

  function reset() {
    active = false;
    scope = null;
    invalidate();
    mode = 'live';
    try { window.sessionStorage?.removeItem(preferenceKey); } catch { /* Optional. */ }
    announce();
  }

  window.primetimeDataMode = Object.freeze({
    getMode: () => mode,
    getGeneration: () => generation,
    isLive: () => mode === 'live',
    isActive: () => active,
    setMode,
    reset,
    // Observed server settings, not browser authority. Any changed office or
    // policy clears every panel and fences responses already in flight.
    observeScope(settings) {
      if (!settings || !Number.isInteger(settings.revision)) return false;
      const next = JSON.stringify([settings.officeId, settings.officeTimezone, settings.revision]);
      if (scope === next) return false;
      const changed = scope !== null;
      scope = next;
      if (changed) { invalidate(); announce(); }
      return changed;
    },
    trackRequest(controller) {
      requests.add(controller);
      return () => requests.delete(controller);
    }
  });

  function renderAgeControl() {
    const control = document.getElementById('automaticAgeUpdates');
    const section = document.getElementById('fetchAgeControl');
    const status = document.getElementById('fetchAgeUpdateStatus');
    if (control) { control.checked = automaticAgeUpdates; control.disabled = !active || mode !== 'live'; }
    if (section) section.hidden = !active || mode !== 'live';
    if (status) status.textContent = automaticAgeUpdates
      ? 'On for this page session. Displayed ages update locally each minute. Source reads and the automatic API feed run separately.'
      : 'Paused for this page session. Existing ages stay at their last calculation; new reads show their initial age. Resume to recalculate from the original fetch receipts. Source reads and the automatic API feed run separately.';
  }
  document.getElementById('automaticAgeUpdates')?.addEventListener('change', event => {
    if (!active || mode !== 'live') { renderAgeControl(); return; }
    setAutomaticAgeUpdates(event.target.checked === true);
  });
  document.addEventListener('primetime-data-mode-changed', renderAgeControl);
  document.addEventListener('primetime-ready', () => { active = true; renderAgeControl(); });
  document.addEventListener('primetime-signed-out', event => {
    if (event.preserveDataMode === true) {
      active = false;
      invalidate();
      announce();
    } else reset();
    setAutomaticAgeUpdates(true);
    renderAgeControl();
  });
  renderAgeControl();
})();
