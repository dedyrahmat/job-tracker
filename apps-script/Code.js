/* Job Desk backend: a JSON API for the github.io page and the daily Gmail sync.
   Bound to the tracker spreadsheet. JT comes from 0_Core.js (core/jobdesk-core.js); use it only inside functions. */

const ID_FIELD = { Applications: 'id', Discoveries: 'id', Activity: 'id', Emails: 'message_id', Settings: 'key' };
const EDITABLE = ['company', 'title', 'location', 'work_arrangement', 'employment_type', 'salary', 'description', 'job_url', 'apply_url',
  'status', 'stage', 'recruiter_name', 'recruiter_contact', 'next_action', 'follow_up_date', 'events', 'notes', 'tags', 'skills', 'archived'];
const LONG_TEXT = { description: 1, notes: 1 };
const URL_FIELDS = { job_url: 1, apply_url: 1 };
const SYNC_BUDGET_MS = 4.5 * 60 * 1000; // Apps Script stops a run at 6 minutes

// ------------------------------------------------------------------ web entry points
function doGet() {
  return json_({ ok: true, app: 'Job Desk' }); // health check only, never data
}

function doPost(e) {
  let out;
  try {
    const raw = (e && e.postData && e.postData.contents) || '';
    if (raw.length > 200000) throw fail_('bad_request', 'Request too large.');
    const body = JSON.parse(raw || '{}');
    checkToken_(body.token);
    const handler = ACTIONS_[body.action];
    if (!handler) throw fail_('bad_request', 'Unknown action.');
    out = { ok: true, data: handler(body) };
  } catch (x) {
    if (!x.code) console.error(x && x.stack || x);
    out = { ok: false, error: x.code || 'script_error', message: x.code ? x.message : 'The script hit an error: ' + String(x && x.message || x).slice(0, 200) };
  }
  return json_(out);
}

const ACTIONS_ = {
  load: () => load_(),
  updateApplication: (b) => { updateApplication_(b.id, b.changes); return load_(); },
  createApplication: (b) => { createApplication_(b.fields, b.force); return load_(); },
  discovery: (b) => { discoveryAction_(b.id, b.op, b.linkTo); return load_(); },
  review: (b) => { reviewAction_(b); return load_(); },
  sync: () => { const summary = syncGmail(); return Object.assign(load_(), { syncSummary: summary }); }
};

// ------------------------------------------------------------------ setup (run once from the editor)
function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('API_TOKEN')) props.setProperty('API_TOKEN', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) props.setProperty('SHEET_ID', ss.getId());
  props.setProperty('GMAIL_ADDRESS', Gmail.Users.getProfile('me').emailAddress);
  JT.TABS.forEach((t) => readTab_(t)); // fails loudly if a tab or column is missing
  ScriptApp.getProjectTriggers().forEach((t) => { if (t.getHandlerFunction() === 'syncGmail') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('syncGmail').timeBased().everyDays(1).atHour(7).inTimezone('Asia/Jakarta').create();
  console.log('Job Desk is ready. Daily Gmail sync runs between 07:00 and 08:00 WIB.');
  console.log('API token (paste into the Job Desk site once per device): ' + props.getProperty('API_TOKEN'));
}

// ------------------------------------------------------------------ helpers
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function fail_(code, message) { const e = new Error(message); e.code = code; return e; }

function checkToken_(token) {
  const want = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
  if (!want) throw fail_('not_setup', 'Run setup() in the Apps Script editor first.');
  const got = String(token || '');
  let diff = got.length === want.length ? 0 : 1;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i % (got.length || 1));
  if (diff) throw fail_('unauthorized', 'That token is not valid for this Job Desk.');
}

function spreadsheet_() {
  return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw fail_('busy', 'Job Desk is busy (probably syncing Gmail). Try again in a minute.');
  try { return fn(); } finally { lock.releaseLock(); }
}

function nowISO_() { return JT.toISO(new Date()); }

// ------------------------------------------------------------------ sheet IO (columns by header name)
function readTab_(name) {
  const sheet = spreadsheet_().getSheetByName(name);
  if (!sheet) throw fail_('schema', 'The "' + name + '" tab is missing. Nothing was changed.');
  const t = JT.tableToObjects(sheet.getDataRange().getDisplayValues());
  const missing = JT.SCHEMA[name].filter((h) => t.headers.indexOf(h) < 0);
  if (missing.length) throw fail_('schema', 'The "' + name + '" tab is missing columns: ' + missing.join(', ') + '. Nothing was changed.');
  return { name: name, sheet: sheet, headers: t.headers, rows: t.rows };
}

function findRow_(t, id) {
  const idf = ID_FIELD[t.name];
  const row = t.rows.find((r) => r[idf] === id);
  if (!row) throw fail_('not_found', 'That item is no longer in the sheet. Reload and try again.');
  return row;
}

/* Write only the patched cells. Confirms the row still holds this id (someone may have edited the sheet by hand). */
function patchRow_(t, id, patch) {
  const row = findRow_(t, id);
  const idCol = t.headers.indexOf(ID_FIELD[t.name]) + 1;
  if (String(t.sheet.getRange(row._row, idCol).getDisplayValue()).trim() !== id) throw fail_('conflict', 'The sheet changed while saving. Reload and try again.');
  Object.keys(patch).forEach((k) => {
    const c = t.headers.indexOf(k);
    if (c < 0 || k === '_row') return;
    const v = JT.sanitizeCell(patch[k]);
    t.sheet.getRange(row._row, c + 1).setValue(v);
    row[k] = typeof v === 'string' ? v.trim() : String(v);
  });
}

/* appendRow is atomic against other writers, including the scheduled search that appends through the Sheets API. */
function appendRows_(t, objs) {
  objs.forEach((o) => { t.sheet.appendRow(JT.mergeRow(t.headers, [], o)); });
}

function activity_(type, source, refType, refId, summary, detail) {
  return { id: JT.makeId('act'), ts: nowISO_(), type: type, source: source, ref_type: refType, ref_id: refId || '', summary: summary, detail: detail || {} };
}

function setSettings_(values) {
  const t = readTab_('Settings'), now = nowISO_(), fresh = [];
  Object.keys(values).forEach((k) => {
    if (t.rows.some((r) => r.key === k)) patchRow_(t, k, { value: values[k], updated_at: now });
    else fresh.push({ key: k, value: values[k], updated_at: now });
  });
  appendRows_(t, fresh);
}

// ------------------------------------------------------------------ actions
function load_() {
  const tab = (n) => readTab_(n).rows;
  return { apps: tab('Applications'), discs: tab('Discoveries'), emails: tab('Emails'), activity: tab('Activity').slice(-300).reverse(), settings: tab('Settings') };
}

function cleanChanges_(changes) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) throw fail_('bad_request', 'Nothing to save.');
  const out = {};
  Object.keys(changes).forEach((k) => {
    if (EDITABLE.indexOf(k) < 0) throw fail_('bad_request', 'The field "' + k + '" cannot be edited.');
    let v = changes[k];
    if (k === 'archived') v = v === true;
    else if (k === 'events') {
      if (!Array.isArray(v) || v.length > 30) throw fail_('bad_request', 'Events must be a list.');
      v = v.map((e) => ({ type: String(e.type || 'event').slice(0, 40), title: String(e.title || '').slice(0, 200),
        start: String(e.start || '').slice(0, 40), deadline: String(e.deadline || '').slice(0, 40) }));
    } else if (k === 'tags') {
      if (!Array.isArray(v) || v.length > 30) throw fail_('bad_request', 'Tags must be a list.');
      v = v.map((x) => String(x).trim().slice(0, 40)).filter(Boolean);
    } else {
      v = String(v == null ? '' : v).trim().slice(0, LONG_TEXT[k] ? 5000 : 300);
      if (k === 'status' && JT.PRIMARY.indexOf(v) < 0) throw fail_('bad_request', 'Unknown status.');
      if (k === 'stage' && JT.STAGES.indexOf(v) < 0) throw fail_('bad_request', 'Unknown stage.');
      if (k === 'work_arrangement' && v && JT.ARRANGEMENTS.indexOf(v) < 0) throw fail_('bad_request', 'Unknown work arrangement.');
      if (k === 'employment_type' && v && JT.EMPLOYMENT.indexOf(v) < 0) throw fail_('bad_request', 'Unknown employment type.');
      if (k === 'follow_up_date' && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw fail_('bad_request', 'Follow-up date must be YYYY-MM-DD.');
      if (URL_FIELDS[k] && v && !/^https?:\/\//i.test(v)) throw fail_('bad_request', 'Links must start with http:// or https://.');
      if (k === 'company' && !v) throw fail_('bad_request', 'Company cannot be empty.');
    }
    out[k] = v;
  });
  return out;
}

/* Manual edits win: every edited field joins manual_fields, so email sync never overwrites it. */
function updateApplication_(id, rawChanges) {
  const changes = cleanChanges_(rawChanges);
  withLock_(() => {
    const t = readTab_('Applications'), app = findRow_(t, id), now = nowISO_();
    if ('status' in changes && !('stage' in changes)) changes.stage = JT.defaultStageFor(changes.status, app.stage);
    const keys = Object.keys(changes);
    const mf = JT.parseJSON(app.manual_fields, []);
    keys.forEach((k) => { if (mf.indexOf(k) < 0) mf.push(k); });
    const patch = Object.assign({}, changes, { manual_fields: mf, updated_at: now });
    const statusChanged = ('status' in changes && changes.status !== app.status) || ('stage' in changes && changes.stage !== app.stage);
    if (statusChanged) { patch.status_source = 'manual'; patch.last_status_update = now; }
    const before = { status: app.status, stage: app.stage, company: app.company };
    patchRow_(t, id, patch);
    const acts = [activity_('application_edited', 'manual', 'application', id, (before.company || 'Application') + ': edited ' + keys.join(', '), { fields: keys })];
    if (statusChanged) acts.push(activity_('status_changed', 'manual', 'application', id,
      before.company + ': ' + before.status + ' to ' + (changes.status || before.status) + (changes.stage ? ' (' + changes.stage + ')' : ''),
      { from: before.status, to: changes.status || before.status, stage: changes.stage || before.stage }));
    appendRows_(readTab_('Activity'), acts);
  });
}

function createApplication_(rawFields, force) {
  const fields = cleanChanges_(rawFields);
  if (!fields.company) throw fail_('bad_request', 'Company is required.');
  withLock_(() => {
    const t = readTab_('Applications'), now = nowISO_();
    const dup = JT.findDuplicateApplication(t.rows, fields.company, fields.title || '');
    if (dup && !force) throw fail_('duplicate', 'You already track ' + dup.company + (dup.title ? ' · ' + dup.title : '') + '.');
    if (fields.status && !fields.stage) fields.stage = JT.defaultStageFor(fields.status, '');
    const app = Object.assign({
      id: JT.makeId('app'), company: '', title: '', location: '', work_arrangement: '', employment_type: '', salary: '', description: '',
      job_url: '', apply_url: '', source: 'Manual', applied_at: now, status: 'Active', stage: 'Applied', status_source: 'manual',
      last_status_update: now, last_email_at: '', first_response_at: '', milestones: [], recruiter_name: '', recruiter_contact: '',
      next_action: '', follow_up_date: '', events: [], notes: '', documents: [], tags: [], skills: '', archived: false, discovery_id: '',
      gmail_threads: [], manual_fields: [], needs_review: false, review_reason: '', created_by: 'manual', created_at: now, updated_at: now, logo_url: ''
    }, fields);
    app.manual_fields = Object.keys(fields).filter((k) => fields[k] !== '' && fields[k] != null);
    appendRows_(t, [app]);
    appendRows_(readTab_('Activity'), [activity_('application_created', 'manual', 'application', app.id, 'Added application: ' + app.company + (app.title ? ' · ' + app.title : ''))]);
  });
}

function discoveryAction_(id, op, linkTo) {
  const statusFor = { save: 'Saved', dismiss: 'Dismissed', restore: 'New' };
  if (!statusFor[op] && op !== 'apply') throw fail_('bad_request', 'Unknown discovery action.');
  withLock_(() => {
    const discs = readTab_('Discoveries'), d = findRow_(discs, id), now = nowISO_(), acts = [];
    if (op !== 'apply') {
      patchRow_(discs, id, { status: statusFor[op], updated_at: now });
      acts.push(activity_('discovery_' + op, 'manual', 'discovery', id, statusFor[op] + ': ' + d.company + ' · ' + d.title));
    } else {
      const apps = readTab_('Applications');
      let app = linkTo ? findRow_(apps, linkTo) : JT.findDuplicateApplication(apps.rows, d.company, d.title);
      if (app) {
        patchRow_(apps, app.id, { discovery_id: d.id, updated_at: now });
      } else {
        app = JT.applicationFromDiscovery(d, now);
        appendRows_(apps, [app]);
        acts.push(activity_('application_created', 'manual', 'application', app.id, 'Added application from discovery: ' + d.company + ' · ' + d.title, { discovery_id: d.id }));
      }
      patchRow_(discs, id, { status: 'Applied', application_id: app.id, updated_at: now });
      acts.push(activity_('discovery_applied', 'manual', 'discovery', id, 'Marked as applied: ' + d.company + ' · ' + d.title, { application_id: app.id }));
    }
    appendRows_(readTab_('Activity'), acts);
  });
}

/* Review queue: clear a flag, confirm an application is still active, attach or ignore an email. */
function reviewAction_(b) {
  withLock_(() => {
    const now = nowISO_(), acts = [];
    if (b.op === 'clear' || b.op === 'stillActive') {
      const apps = readTab_('Applications'), app = findRow_(apps, b.appId);
      const patch = { needs_review: false, review_reason: '', updated_at: now };
      if (b.op === 'stillActive') patch.last_status_update = now; // restarts the 30-day silence clock
      patchRow_(apps, app.id, patch);
      acts.push(activity_(b.op === 'clear' ? 'review_cleared' : 'confirmed_active', 'manual', 'application', app.id,
        app.company + (b.op === 'clear' ? ': review cleared' : ': confirmed still active')));
    } else if (b.op === 'ignoreEmail') {
      const emails = readTab_('Emails'), em = findRow_(emails, b.messageId);
      patchRow_(emails, em.message_id, { review: false });
      acts.push(activity_('email_ignored', 'manual', 'email', em.message_id, 'Ignored email: ' + em.subject));
    } else if (b.op === 'attachEmail') {
      const emails = readTab_('Emails'), em = findRow_(emails, b.messageId);
      const apps = readTab_('Applications'), app = findRow_(apps, b.appId);
      // The user confirmed this email belongs here, so apply it even over a manually set status, and record it as manual.
      const unlocked = Object.assign({}, app, { status_source: 'auto', manual_fields: JSON.stringify(JT.parseJSON(app.manual_fields, []).filter((k) => k !== 'status' && k !== 'stage')) });
      const effect = JT.planEmailEffect(unlocked, { kind: em.kind, confidence: 'high', message_id: em.message_id, date: em.date }, now);
      const patch = Object.assign({}, effect.patch, { needs_review: false, review_reason: '', updated_at: now });
      if (patch.status) patch.status_source = 'manual';
      const threads = JT.parseJSON(app.gmail_threads, []);
      if (threads.indexOf(em.thread_id) < 0) patch.gmail_threads = threads.concat([em.thread_id]);
      patchRow_(apps, app.id, patch);
      patchRow_(emails, em.message_id, { app_id: app.id, review: false });
      acts.push(activity_('email_attached', 'manual', 'application', app.id, app.company + ': attached email "' + em.subject + '"', { message_id: em.message_id }));
      if (patch.status) acts.push(activity_('status_changed', 'manual', 'application', app.id, app.company + ': ' + app.status + ' to ' + patch.status,
        { from: app.status, to: patch.status, stage: patch.stage, message_id: em.message_id }));
    } else {
      throw fail_('bad_request', 'Unknown review action.');
    }
    appendRows_(readTab_('Activity'), acts);
  });
}

// ------------------------------------------------------------------ Gmail sync (daily trigger + "Sync now")
function syncGmail() {
  const started = Date.now();
  const settings = readTab_('Settings').rows;
  const get = (k) => { const r = settings.find((s) => s.key === k); return r ? r.value : ''; };
  const lock = JT.parseJSON(get('sync_lock'), null);
  if (lock && lock.at && Date.now() - new Date(lock.at).getTime() < 10 * 60000) throw fail_('busy', 'A Gmail sync is already running. Try again in a few minutes.');
  withLock_(() => setSettings_({ sync_lock: JSON.stringify({ at: new Date().toISOString(), by: 'script' }) }));
  try {
    // 1. Fetch and classify outside the lock, so the page can still save edits meanwhile.
    const lastAt = JT.parseDate(get('last_sync_at'));
    const query = JT.buildGmailQuery({ after: JT.gmailAfter(lastAt || new Date(), lastAt ? 2 : 30) });
    const known = {};
    readTab_('Emails').rows.forEach((e) => { known[e.message_id] = 1; });
    const me = PropertiesService.getScriptProperties().getProperty('GMAIL_ADDRESS') || '';
    const found = [];
    let pageToken = '', pages = 0, partial = false;
    do {
      const res = Gmail.Users.Threads.list('me', pageToken ? { q: query, maxResults: 50, pageToken: pageToken } : { q: query, maxResults: 50 });
      (res.threads || []).forEach((th) => {
        if (partial || Date.now() - started > SYNC_BUDGET_MS) { partial = true; return; }
        const full = Gmail.Users.Threads.get('me', th.id, { format: 'metadata', metadataHeaders: ['From', 'To', 'Subject'] });
        (full.messages || []).forEach((m) => {
          if (known[m.id]) return;
          const e = JT.enrichMessage(normalizeMessage_(m, th.id, me));
          if (e) found.push(e);
          known[m.id] = 1;
        });
      });
      pageToken = res.nextPageToken || '';
      pages++;
    } while (pageToken && pages < 20 && !partial);
    if (pageToken) partial = true;
    found.sort((a, b) => a.date.localeCompare(b.date));

    // 2. Apply inside the lock, on freshly read tabs: a manual edit made during the fetch is seen and kept.
    const summary = withLock_(() => {
      const apps = readTab_('Applications'), discs = readTab_('Discoveries'), emails = readTab_('Emails'), activity = readTab_('Activity');
      const have = {};
      emails.rows.forEach((e) => { have[e.message_id] = 1; });
      const fresh = found.filter((m) => !have[m.message_id]);
      const now = nowISO_();
      const out = JT.reduceEmails(apps.rows, fresh, { nowISO: now, discoveries: discs.rows });
      appendRows_(apps, out.newApps);
      Object.keys(out.patches).forEach((id) => patchRow_(apps, id, out.patches[id]));
      Object.keys(out.discoveryPatches).forEach((id) => patchRow_(discs, id, out.discoveryPatches[id]));
      const expired = JT.discoveriesToExpire(discs.rows, new Date()).slice(0, 25);
      expired.forEach((d) => {
        patchRow_(discs, d.id, { status: 'Expired', updated_at: now });
        out.activity.push(activity_('discovery_expired', 'auto', 'discovery', d.id, 'Expired (deadline ' + d.deadline + '): ' + d.company + ' · ' + d.title, { deadline: d.deadline }));
      });
      const text = out.newApps.length + ' new, ' + Object.keys(out.patches).length + ' updated, ' + fresh.length + (fresh.length === 1 ? ' email' : ' emails') +
        (expired.length ? ', ' + expired.length + ' expired' : '') + (partial ? ' (partial)' : '');
      out.activity.push(activity_('sync_completed', 'gmail', 'sync', '', 'Gmail sync finished: ' + text, { seconds: Math.round((Date.now() - started) / 1000) }));
      appendRows_(emails, out.emailRows);
      appendRows_(activity, out.activity);
      setSettings_({ last_sync_summary: text, last_sync_error: '', last_sync_status: partial ? 'partial' : 'ok', last_sync_at: nowISO_(), sync_lock: '' });
      return text;
    });
    return summary;
  } catch (x) {
    const msg = String(x && x.message || x).slice(0, 300);
    try {
      withLock_(() => {
        setSettings_({ last_sync_status: 'error', last_sync_error: msg, sync_lock: '' });
        appendRows_(readTab_('Activity'), [activity_('sync_failed', 'gmail', 'sync', '', 'Gmail sync failed: ' + msg.slice(0, 160))]);
      });
    } catch (ignored) { /* the sheet itself may be the problem; the lock expires on its own after 10 minutes */ }
    throw x;
  }
}

/* Gmail API message (format=metadata) to the shape the classifier expects. */
function normalizeMessage_(m, threadId, me) {
  const h = {};
  ((m.payload && m.payload.headers) || []).forEach((x) => { h[x.name.toLowerCase()] = x.value; });
  const addr = (s) => { const r = String(s || '').match(/<([^>]+)>/); return (r ? r[1] : String(s || '')).trim().toLowerCase(); };
  const from = h.from || '';
  const tid = m.threadId || threadId;
  return {
    message_id: m.id, thread_id: tid, date: JT.toISO(new Date(Number(m.internalDate))),
    direction: (m.labelIds || []).indexOf('SENT') >= 0 ? 'out' : 'in',
    from: addr(from), fromName: /</.test(from) ? from.replace(/<.*$/, '').replace(/"/g, '').trim() : '',
    to: String(h.to || '').split(',').map(addr).filter(Boolean), subject: h.subject || '', snippet: m.snippet || '',
    view_url: 'https://mail.google.com/mail/' + (me ? '?authuser=' + encodeURIComponent(me) : '') + '#all/' + tid
  };
}
