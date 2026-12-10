// Runs apps-script/Code.js against in-memory fakes of the Apps Script services, with synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { makeFixtures } from '../core/fixtures.js';
import { createFakeAppsScript } from '../core/fake-apps-script.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const NOW = new Date();

function boot(gmailThreads = []) {
  const ctx = vm.createContext({ console });
  vm.runInContext(read('../core/jobdesk-core.js'), ctx);
  const JT = ctx.JT;
  const { globals, sheets } = createFakeAppsScript(JT, makeFixtures(NOW), gmailThreads);
  Object.assign(ctx, globals);
  vm.runInContext(read('../apps-script/Code.js'), ctx);
  const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(Object.assign({ token: 'secret-token-123' }, body)) } }).text);
  const rows = (tab) => JT.tableToObjects(sheets[tab].values).rows;
  return { ctx, JT, sheets, post, rows };
}

const gmsg = (id, threadId, subject, snippet, from, daysAgo = 0) => ({
  id, threadId, snippet, labelIds: ['INBOX'], internalDate: String(NOW.getTime() - daysAgo * 86400000),
  payload: { headers: [{ name: 'From', value: from }, { name: 'To', value: 'me@example.com' }, { name: 'Subject', value: subject }] }
});

test('reads one saved email on demand, and nothing else', () => {
  const { post, rows } = boot();
  const e = rows('Emails')[0];
  const r = post({ action: 'readEmail', messageId: e.message_id });
  assert.equal(r.ok, true, r.message);
  assert.equal(r.data.email.subject, e.subject);
  assert.ok(r.data.email.text.includes(e.snippet));
  assert.equal(post({ action: 'readEmail', messageId: 'not_in_the_sheet' }).error, 'not_found');
  assert.equal(post({ action: 'readEmail' }).error, 'not_found');
});

test('rejects a wrong token and unknown actions', () => {
  const { post } = boot();
  assert.equal(post({ token: 'nope', action: 'load' }).error, 'unauthorized');
  assert.equal(post({ action: 'dropTables' }).error, 'bad_request');
});

test('load returns every tab', () => {
  const { post } = boot();
  const r = post({ action: 'load' });
  assert.equal(r.ok, true);
  assert.equal(r.data.apps.length, 14);
  assert.equal(r.data.discs.length, 6);
  assert.ok(r.data.settings.some((s) => s.key === 'last_sync_at'));
});

test('a manual status change locks the field and logs it', () => {
  const { post, rows } = boot();
  const r = post({ action: 'updateApplication', id: 'app_demo04', changes: { status: 'Rejected' } });
  assert.equal(r.ok, true, r.message);
  const a = rows('Applications').find((x) => x.id === 'app_demo04');
  assert.equal(a.status, 'Rejected');
  assert.equal(a.stage, 'Rejected');
  assert.equal(a.status_source, 'manual');
  assert.deepEqual(JSON.parse(a.manual_fields), ['status', 'stage']);
  assert.equal(rows('Activity').at(-1).type, 'status_changed');
});

test('edits are validated', () => {
  const { post } = boot();
  assert.equal(post({ action: 'updateApplication', id: 'app_demo04', changes: { status: 'Maybe' } }).error, 'bad_request');
  assert.equal(post({ action: 'updateApplication', id: 'app_demo04', changes: { created_by: 'x' } }).error, 'bad_request');
  assert.equal(post({ action: 'updateApplication', id: 'app_demo04', changes: { job_url: 'javascript:alert(1)' } }).error, 'bad_request');
  assert.equal(post({ action: 'updateApplication', id: 'nope', changes: { notes: 'x' } }).error, 'not_found');
});

test('a batch update changes every row, or none', () => {
  const { post, rows } = boot();
  const status = (id) => rows('Applications').find((x) => x.id === id);
  const items = ['app_demo04', 'app_demo05'].map((id) => ({ id, changes: { status: 'Withdrawn' } }));
  assert.equal(post({ action: 'updateApplications', items: items.concat([{ id: 'nope', changes: { status: 'Rejected' } }]) }).error, 'not_found');
  assert.equal(status('app_demo04').status, 'Active');
  const before = status('app_demo04');
  assert.equal(post({ action: 'updateApplications', items }).ok, true);
  assert.deepEqual([status('app_demo04').status, status('app_demo05').status], ['Withdrawn', 'Withdrawn']);

  // Undo puts back the status, and who set it, so email sync may change it again
  assert.equal(post({ action: 'updateApplications', items: [{ id: 'app_demo04', changes: { status: 'Active', stage: 'Application Received' },
    restore: { manual_fields: [], status_source: 'auto', last_status_update: before.last_status_update, review_reason: '' } }] }).ok, true);
  const a = status('app_demo04');
  assert.deepEqual([a.status, a.status_source, a.manual_fields, a.last_status_update], ['Active', 'auto', '[]', before.last_status_update]);
  assert.equal(post({ action: 'updateApplications', items: [] }).error, 'bad_request');
});

test('sync ghosts an application that has been silent for 60 days', () => {
  const { post, rows } = boot();
  assert.match(post({ action: 'sync' }).data.syncSummary, /1 ghosted/);
  const get = (id) => rows('Applications').find((x) => x.id === id);
  assert.deepEqual([get('app_demo06').status, get('app_demo06').status_source], ['No Response / Ghosted', 'auto']);
  assert.equal(get('app_demo07').status, 'Active', '37 days is not silent enough');
  const log = rows('Activity').find((x) => x.ref_id === 'app_demo06' && x.type === 'status_changed');
  assert.equal(log.source, 'auto');
});

test('notes that look like formulas are stored as text', () => {
  const { post, sheets, JT } = boot();
  post({ action: 'updateApplication', id: 'app_demo04', changes: { notes: '=IMPORTXML("http://evil")' } });
  const col = JT.SCHEMA.Applications.indexOf('notes');
  const row = sheets.Applications.values.find((r) => r[0] === 'app_demo04');
  assert.equal(row[col], ' =IMPORTXML("http://evil")');
});

test('create, apply a discovery, and review actions', () => {
  const { post, rows } = boot();
  assert.equal(post({ action: 'createApplication', fields: { company: 'Kestrel Pay', title: 'Senior Frontend Engineer' } }).error, 'duplicate');
  assert.equal(post({ action: 'createApplication', fields: { company: 'Zephyr Works', title: 'Web Developer', tags: ['test'] } }).ok, true);
  assert.ok(rows('Applications').some((a) => a.company === 'Zephyr Works' && a.created_by === 'manual'));

  assert.equal(post({ action: 'discovery', id: 'disc_demo03', op: 'apply' }).ok, true);
  const d = rows('Discoveries').find((x) => x.id === 'disc_demo03');
  assert.equal(d.status, 'Applied');
  assert.ok(rows('Applications').some((a) => a.id === d.application_id && a.discovery_id === 'disc_demo03'));

  assert.equal(post({ action: 'review', op: 'attachEmail', messageId: 'm10', appId: 'app_demo04' }).ok, true);
  const a = rows('Applications').find((x) => x.id === 'app_demo04');
  assert.equal(a.status, 'Interviewing');
  assert.equal(a.status_source, 'manual');
  assert.equal(rows('Emails').find((e) => e.message_id === 'm10').app_id, 'app_demo04');

  assert.equal(post({ action: 'review', op: 'stillActive', appId: 'app_demo06' }).ok, true);
});

test('sync applies emails, links discoveries, keeps manual statuses and never duplicates', () => {
  const threads = [
    { id: 'thr_new1', messages: [gmsg('g1', 'thr_new1', 'Thank you for applying to Saltmarsh Robotics',
      'We have received your application for the Frontend Engineer (React) role.', 'Saltmarsh Robotics <no-reply@ashbyhq.com>', 1)] },
    { id: 'thr_t1', messages: [gmsg('g2', 'thr_t1', 'Update on your application to Tidewater Games',
      'Thank you for your interest. Unfortunately, we have decided not to move forward with your application.', 'jobs@tidewater.example')] },
    { id: 'thr_f1', messages: [gmsg('g3', 'thr_f1', '=HYPERLINK("x") Interview invitation',
      'We would like to schedule an interview with you for the Frontend Engineer role at Fieldnote.', 'talent@fieldnote.example')] }
  ];
  const { post, rows, JT, sheets } = boot(threads);
  const r = post({ action: 'sync' });
  assert.equal(r.ok, true, r.message);

  const disc = rows('Discoveries').find((x) => x.id === 'disc_demo02');
  assert.equal(disc.status, 'Applied');
  const linked = rows('Applications').find((a) => a.id === disc.application_id);
  assert.equal(linked.discovery_id, 'disc_demo02');
  assert.equal(linked.salary, 'USD 60k–80k');

  assert.equal(rows('Applications').find((a) => a.id === 'app_demo04').status, 'Rejected');
  const emailsAfterFirst = rows('Emails').length;
  const subjCol = JT.SCHEMA.Emails.indexOf('subject');
  const injected = sheets.Emails.values.find((r) => r[0] === 'g3');
  assert.ok(injected[subjCol].startsWith(' ='), 'subject starting with = is stored as text');

  const s = (k) => rows('Settings').find((x) => x.key === k).value;
  assert.equal(s('last_sync_status'), 'ok');
  assert.equal(s('sync_lock'), '');

  assert.equal(post({ action: 'sync' }).ok, true);
  assert.equal(rows('Emails').length, emailsAfterFirst, 'second sync adds no duplicate emails');
  assert.equal(JT.parseBool(rows('Applications').find((a) => a.id === 'app_demo04').archived), false);
});

test('sync never overrides a status set by hand', () => {
  const threads = [{ id: 'thr_h1', messages: [gmsg('h1', 'thr_h1', 'Your application to Fieldnote',
    'Unfortunately, we have decided not to move forward with your application for Frontend Engineer.', 'jobs@fieldnote.example')] }];
  const { post, rows } = boot(threads);
  assert.equal(post({ action: 'sync' }).ok, true);
  const a = rows('Applications').find((x) => x.id === 'app_demo13');
  assert.equal(a.status, 'On Hold');
  assert.equal(a.needs_review, 'TRUE');
});

test('an unreadable body does not stop the sync', () => {
  const m = gmsg('gu1', 'thr_u1', 'Thank you for applying to Brightpath Labs', 'We have received your application.', 'Brightpath Talent <jobs@brightpath.example>');
  Object.assign(m.payload, { mimeType: 'text/plain', body: { data: { not: 'bytes' } } });
  const { post, rows, ctx } = boot([{ id: 'thr_u1', messages: [m] }]);
  ctx.Utilities.newBlob = () => { throw new Error('Could not decode string.'); };
  assert.equal(post({ action: 'sync' }).ok, true);
  assert.equal(rows('Emails').find((e) => e.message_id === 'gu1').kind, 'confirmation');
  assert.match(rows('Settings').find((x) => x.key === 'last_sync_summary').value, /1 unreadable/);
});

test('a sync cut short resumes at the oldest email it did not reach', () => {
  const company = ['Alder Labs', 'Birch Labs', 'Cedar Labs'];
  const threads = company.map((c, i) => ({ id: 'thr_p' + i, messages: [gmsg('gp' + i, 'thr_p' + i, 'Thank you for applying to ' + c, 'We have received your application.', 'no-reply@ashbyhq.com', i * 5)] })); // newest first, like Gmail
  const { post, rows, ctx, JT } = boot(threads);
  vm.runInContext('let skew = 0; const realNow = Date.now; Date.now = () => realNow() + skew; const realGet = Gmail.Users.Threads.get; Gmail.Users.Threads.get = (...a) => { skew += 3 * 60000; return realGet(...a); };', ctx);
  const setting = (k) => rows('Settings').find((x) => x.key === k)?.value;
  assert.equal(post({ action: 'sync' }).ok, true);
  assert.equal(setting('last_sync_status'), 'partial');
  assert.ok(rows('Emails').some((e) => e.message_id === 'gp2') && !rows('Emails').some((e) => e.message_id === 'gp0'), 'oldest first');
  assert.equal(JT.dayKey(JT.parseDate(setting('sync_cursor'))), JT.dayKey(new Date(NOW.getTime() - 5 * 86400000)));
});

test('sync reads the whole email body, so a rejection buried below the snippet is found', () => {
  const bytes = (s) => Array.from(new Int8Array(Buffer.from(s))); // the Gmail service in Apps Script hands over signed bytes
  const m = gmsg('gb1', 'thr_b1', 'Hello from Brightpath Labs', 'Thank you for your interest in Brightpath Labs.', 'Brightpath Talent <jobs@brightpath.example>');
  m.payload.mimeType = 'multipart/alternative';
  m.payload.parts = [{ mimeType: 'text/plain', body: { data: bytes('Thank you for your interest.\n\n' + 'filler '.repeat(80) + '\nWe regret to inform you that we are not moving forward.') } }];
  const { post, rows } = boot([{ id: 'thr_b1', messages: [m] }]);
  post({ action: 'sync' });
  assert.equal(rows('Emails').find((e) => e.message_id === 'gb1')?.kind, 'rejection');
});
