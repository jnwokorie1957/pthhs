(() => {
  const form = document.getElementById('workforce-login');
  const status = document.getElementById('session-status');
  const signout = document.getElementById('workforce-signout');
  if (!form) return;
  const staff = ['/workforce', '/workforce/'].includes(location.pathname) || location.pathname.startsWith('/primetime/');
  const prefix = staff ? '/primetime/workforce-api' : '/caregiver/workforce-api';
  let auth, generation = 0, staffAuth, workspaceAssets;
  const errors = {authorization_client_required:'Choose the verified member before saving.',authorization_client_mismatch:'The authorization does not match the verified member and office.',admission_packet_changed:'The packet changed or a document belongs to a different member. Refresh the packet before continuing.',admission_packet_export_limit:'This packet is too large to export together. Open each completed form to download or print it separately.',staff_phase_pending:'This feature is planned for a later staff-portal release.',form_not_complete:'Download and printing become available after every required signer has signed.',invalid_document_fields:'Check the form field labels and locations.',document_text_overflow:'A form answer does not fit its mapped box. Shorten the answer or ask the template administrator to enlarge that field.',document_text_unsupported:'A form answer contains a character the PDF font cannot print. Ask the office to review the document.',invalid_admission_copy:'The admission template changed or its fixed fields were edited. Open a new copy from the admission library.',admission_template_signature_fields_required:'Map a signature location for every required signer before saving the admission template.',invalid_admission_template:'Choose a blank admission PDF or image and confirm it contains no client information.',admission_template_exists:'This admission template is already saved. Refresh the form library to use it.',client_directory_unavailable:'Client information is unavailable from HHA. Check the source connection and try again.',client_directory_changed:'The HHA member list changed. Refresh the directory before continuing.',client_name_required:'Enter at least two letters of the client name, or choose Browse members.',field_visit_incomplete:'Complete the required visit answers before signing.',field_visit_signature_fields_required:'Add a document signature location for every required signer, then save the draft.',invalid_signature_fields:'Check the signature page and box positions.',signature_fields_overlap:'Signature locations cannot overlap.',correction_reason_required:'Enter a correction reason of up to 2,000 characters.',amendment_source_changed:'The original visit changed or the correction belongs to a different client. Reopen the current record.',caregiver_preview_closed:"The caregiver preview has ended. The portal launches January 1, 2027. Please call 713-977-7721 for help.",
    opportunity_unavailable: 'This position is no longer available. Please browse the current openings.',
    opportunity_already_selected: 'A caregiver has already been selected for this opening.',
    opportunity_response_recorded: 'A response is already on file for this opportunity. Refresh to see it.',
    opportunity_selection_changed: 'The opening has changed since the notice was sent. Contact the office to confirm the current details.',
    filled_assignment_required: 'Close the accepted opening before confirming shifts. An edited opening requires a new selection.',
    accepted_assignment_required: 'This schedule requires a caregiver who accepted the opening.',
    invalid_assignment_schedule: 'Check the dates, workdays and same-day shift times.',
    schedule_hours_mismatch: 'The shifts must add up to the posted weekly hours.',
    assignment_schedule_conflict: 'These hours overlap another confirmed portal assignment. Choose different days or times.',
    opportunity_office_mismatch: 'Another office manages this opening. Contact your office about applying.',
    existing_caregiver_not_active: 'Your caregiver status could not be confirmed as active. Contact the office for help applying.',
    invalid_opportunity: 'Check the recruiting area, hours, ZIP and at least one broad assistance need.',
    caregiver_document_download_failed_application_http_400_vendor_negative_310_reason_file_unavailable: 'HHA has this document record, but no file is attached.',
    hha_document_not_attached: 'HHA has this document record, but no file is attached.',
    caregiver_account_unavailable: 'This caregiver profile is unavailable to your account.',
    print_packet_too_large: 'Packet too large. Print each file separately.',
    invalid_caregiver_name: 'Enter a first or last name.',
    provider_managed_password: 'This account uses an external sign-in provider or is unavailable for password reset.',
    account_reset_limit: 'A reset was requested recently. Please wait before sending another email.',
    revision_conflict: 'This record changed. Refresh and reopen its latest revision.',
    independent_privacy_review_required: 'A different authorized staff member must review the public details and confirm the privacy attestation.',
    privacy_review_stale: 'The public details need a new privacy review.',
    invalid_transition: 'This action is unavailable for the current status. Refresh the list.',
    workforce_forbidden: 'Your current permissions do not allow this action in this office.',
    staff_access_required: 'Individual staff access has not been granted to this account.',
    staff_invite_unavailable: 'No active invitation matches this work email. Ask the owner to send a new invitation.',
    staff_invite_link_required: 'Open the original invitation from your work email to set up your account.',
    staff_training_required: 'Complete staff training to open the workspace.',
    staff_training_incomplete: 'Training progress is still being recorded. Try continuing in a moment.',
    staff_password_setup_required: 'Set your staff password before continuing.',
    staff_username_taken: 'That username is already in use. Choose another or leave it blank.',
    invalid_staff_username: 'Use 3 to 32 letters, numbers, periods, hyphens, or underscores. Start with a letter or number.',
    weak_staff_password: 'Use at least 8 characters with uppercase, lowercase, a number, and a special character.',
    staff_auth_rate_limit: 'Too many requests. Please wait before trying again.',
    staff_auth_unavailable: 'Staff email is temporarily unavailable. Please try again.',
    staff_already_registered: 'This account already has staff access on file. Use Manage existing access to change it.',
    invalid_staff_email: 'Enter a valid work email address.',
    staff_access_revoked: 'Staff access has been revoked.',
    invalid_staff_grant: 'Check the role, offices and explicit permissions.',
    invalid_staff_target: 'Use another verified staff member’s Firebase UID.',
    owner_grant_requires_offline_review: 'Owner access requires a separate administrative review.',
    staff_identity_unverified: 'The staff account must be enabled with a verified email.',
    verified_identity_required: 'Sign in again using your verified email.',
    existing_access_pending: 'Existing caregiver access is being prepared.',
    hha_email_review_required: 'Your HHA email or account link needs office review.',
    hha_profile_unavailable: 'Your HHA profile is unavailable. Please try again or contact the office.',
    workforce_release_pending: 'This workforce service is awaiting release verification.'
    ,application_collection_pending: 'Online applications are awaiting release verification.'
    ,document_collection_pending: 'Private document uploads are awaiting security and retention verification.'
    ,document_key_unavailable: 'Secure document storage is temporarily unavailable. Please try again later.'
    ,document_verification_unavailable: 'Email verification is being configured. Document access is temporarily unavailable.'
    ,document_verification_delivery_failed: 'We could not confirm that your code was sent. Close this window and request a new code.'
    ,hha_transfer_in_progress: 'The HHA transfer is being checked. Please try again shortly.'
    ,hha_transfer_review_required: 'This earlier submission needs office review before it can be transferred.'
    ,document_verification_required: 'Verify your email again to open this document.'
    ,invalid_document_code: 'The code is incorrect, expired, or already used. Try again or request a new code.'
    ,document_verification_limit: 'Too many verification requests. Please wait ten minutes.'
    ,recent_sign_in_required: 'Please sign in again before accessing sensitive records. Saved progress is kept securely.'
    ,existing_caregiver_on_file: 'Your existing caregiver profile is on file. A new application or identity upload is not required.'
    ,employee_reactivation_review: 'You already have an employment account. Contact the office for file updates or reactivation; another full application is not required.'
    ,application_incomplete: 'Complete the required application fields before submitting.'
    ,invalid_answers: 'Check the dates, email, Social Security number format and field lengths.'
    ,signature_required: 'Review the declaration and confirm electronic signing. Your signing name must match your application.'
    ,minimum_age_required: 'You must be at least 18 years old to submit a caregiver application. Check your date of birth.'
    ,invalid_signature: 'Draw your signature again or choose your name in cursive, then confirm electronic signing.'
    ,document_image_required: 'Choose a JPEG or PNG photograph.'
    ,unreadable_document_image: 'This image could not be processed. Choose a clear JPEG or PNG photograph.'
    ,invalid_document_size: 'Choose a JPEG or PNG no larger than 8 MB.'
    ,document_upload_unconfirmed: 'The upload could not be confirmed. Check its status before trying again.'
    ,upload_limit_reached: 'The upload attempt limit has been reached. Please try again later.'
    ,save_application_first: 'Save your application before uploading documents.'
    ,cch_signature_required: 'Sign and submit the DPS CCH Verification Form under Tax & employment forms.'
    ,required_documents_missing: 'Upload the required ID and Social Security card, or contact the office about an approved alternative arrangement.'
    ,invalid_pdf: 'Choose a complete PDF file, or upload a clear JPEG or PNG.'
    ,address_lookup_unavailable: 'Address suggestions are unavailable. You can still type your complete address.'
    ,address_lookup_limit: 'Please type your address manually or try suggestions again later.'
    ,form_revision_conflict: 'This form changed. Reopen the latest saved form before continuing.'
    ,form_already_submitted: 'This signed form is already submitted. Contact the office to request a correction.'
    ,invalid_form_fields: 'Check the form fields and allowed choices. Use standard letters and numbers.'
    ,form_incomplete: 'Complete the required personal information and select exactly one filing or citizenship status. Check any conditional fields in the official instructions.'
    ,i9_offer_required: 'Your I-9 draft can be saved here. Signing opens after the office records your accepted job offer.'
    ,form_not_found: 'Save a form draft before downloading it.'
  };
  const message = s => { status.textContent = s; };
  const hide = () => {
    document.getElementById('staff-workspace')?.setAttribute('hidden', '');
    document.getElementById('caregiver-summary')?.setAttribute('hidden', '');
  };
  function loadWorkspace() {
    if (workspaceAssets) return workspaceAssets;

    const scripts = document.getElementById('workforce-workspace-scripts');
    const message = 'The workspace could not load. Reload the page and try again.';
    if (!scripts?.content) throw Error(message);
    const resources = [];
    const waitFor = element => {
      resources.push(new Promise((resolve, reject) => {
        element.addEventListener('load', resolve, {once:true});
        element.addEventListener('error', () => reject(Error(message)), {once:true});
      }));
    };
    for (const slot of document.querySelectorAll('template[data-workforce-workspace-style]')) {
      // Insert in the original cascade order.
      const style = slot.content.firstElementChild.cloneNode();
      waitFor(style);
      slot.before(style);
    }
    for (const source of scripts.content.querySelectorAll('script[src]')) {
      const script = document.createElement('script');
      // Fetch in parallel while keeping dependency and event-handler order.
      script.async = false;
      script.src = source.getAttribute('src');
      waitFor(script);
      document.body.append(script);
    }
    // Reload after a partial failure so initialized controllers are never duplicated.
    workspaceAssets = Promise.all(resources);
    return workspaceAssets;
  }
  async function api(path, body, download = false, documentAccess = '') {
    if (download && window.WorkforceDocumentAccess?.sensitive(path) && !documentAccess) {
      const proof = await window.WorkforceDocumentAccess.authorize(api, path);
      return api(path, body, download, proof);
    }
    const guest=['/existing-caregiver/access','/staff-auth/password-setup','/staff-auth/resolve-username'].includes(path);
    if (!auth?.currentUser&&!guest) throw Error('Sign in required.');
    const token = guest ? '' : await auth.currentUser.getIdToken();
    const r = await fetch(prefix + path, {
      method: body ? 'POST' : 'GET', cache: 'no-store',
      headers: { ...(documentAccess ? {'X-Document-Access': documentAccess} : {}), ...(token ? {Authorization: 'Bearer '+token} : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    if (r.ok && download) return r.blob();
    const result = await r.json();
    if (!r.ok) throw Object.assign(Error(errors[result.error] || 'The request could not be completed. Retry or contact the office.'), {code: result.error});
    return result;
  }
  window.workforceApi = api;
  async function session(user, choosePassword = false, activationCode = '') {
    const sequence = ++generation;
    hide(); signout.hidden = !user;
    document.dispatchEvent(new CustomEvent('workforce-session-cleared'));
    if (!user) { form.hidden = false; message('Sign in with your username or work email and password.'); return; }
    form.hidden = true; message('Verifying account access…');
    try {
      const actor = await api(staff ? '/session' : '/application/session').catch(error => {
        if (!staff || sequence !== generation || error.code !== 'staff_access_required') throw error;
        return api('/staff/invitations/accept', activationCode ? {activationCode} : {});
      });
      if (sequence !== generation) return;
      if (staff && (choosePassword || actor.passwordSetupRequired)) {
        message('');
        staffAuth.setup(user.email);
        return;
      }
      if (staff && actor.trainingRequired) {
        message('');
        window.WorkforceTraining.require(() => {
          if (sequence === generation) session(user);
        });
        return;
      }
      message('Opening your staff workspace…');
      await loadWorkspace();
      if (sequence !== generation) return;
      message('Signed in. Permissions are verified for this session.');
      if (staff) document.dispatchEvent(new CustomEvent('workforce-session', { detail: actor }));
      else document.dispatchEvent(new CustomEvent('workforce-caregiver-session', { detail: actor }));
    } catch (error) {
      if (sequence === generation) { message('Access unavailable: ' + error.message + '. Contact the office or reload to retry.'); hide(); }
    }
  }
  async function start() {
    try {
      const r = await fetch(prefix + '/configuration', { cache: 'no-store' });
      if (!r.ok) throw Error();
      const config = await r.json();
      if (!(staff ? config.staffEnabled : config.accountsEnabled)) {
        message(staff ? 'Staff access is awaiting release verification.' : 'Online account registration and applications are not open yet. Please call the office about applying.'); return;
      }
      auth = firebase.auth();
      await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
      if (auth.isSignInWithEmailLink(location.href)) {
        const params = new URLSearchParams(location.search);
        let continuation;
        try { continuation = new URL(params.get('continueUrl')); } catch { /* Direct action URL. */ }
        const state = continuation?.origin === location.origin && continuation.pathname === '/workforce'
          ? continuation.searchParams : params;
        staffAuth.link(location.href, state.get('staffSetup') === '1', state.get('staffInvite') || '');
      }
      auth.onAuthStateChanged(user => {
        if (staffAuth.pending()) { form.hidden = false; message('Confirm the email that received this link.'); }
        else session(user);
      });
    } catch { message('Secure sign-in is unavailable. Please retry later.'); }
  }
  if (!staff) { window.WorkforceAccount.start({createAuth:()=>{auth=firebase.auth();return auth;},api,loadWorkspace}); return; }
  window.WorkforceSendPasswordReset=email=>auth.sendPasswordResetEmail(email,{url:location.origin+'/caregiver'});
  window.WorkforceSendStaffInvitation = ({email, activationCode}) => {
    const url = new URL('/workforce', location.origin);
    url.searchParams.set('staffSetup', '1');
    url.searchParams.set('staffInvite', activationCode);
    return auth.sendSignInLinkToEmail(email, {url:url.href,handleCodeInApp:true});
  };
  staffAuth=window.WorkforceManagementAuth({form,auth:()=>auth,session,message,api});
  signout.addEventListener('click', async () => {
    ++generation; hide(); document.dispatchEvent(new CustomEvent('workforce-session-cleared'));
    try { await auth.signOut(); } catch { message('Sign-out could not be confirmed. Close this browser session.'); }
  });
  // Wait for the entry page DOM before restoring a cached login.
  if (['loading', 'interactive'].includes(document.readyState)) document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();
