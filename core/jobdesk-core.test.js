import { test } from 'node:test';
import assert from 'node:assert/strict';
import './jobdesk-core.js';
import { makeFixtures } from './fixtures.js';

const L = globalThis.JT;
const NOW = new Date('2026-12-09T03:00:00Z');

const msg = (o) => Object.assign({ message_id: 'mx' + Math.random().toString(36).slice(2, 7), thread_id: 'th_new', date: L.toISO(NOW),
  direction: 'in', from: 'no-reply@ashbyhq.com', fromName: '', to: [], view_url: '' }, o);

test('Gmail links pick the mailbox and the conversation', () => {
  assert.equal(L.gmailUrl('me@example.com', '19ab'), 'https://mail.google.com/mail/?authuser=me%40example.com#all/19ab');
  assert.equal(L.gmailUrl('', '19ab'), 'https://mail.google.com/mail/#all/19ab');
  assert.equal(L.gmailUrl('not an address/x', '19ab'), 'https://mail.google.com/mail/#all/19ab');
  assert.equal(L.gmailUrl('me@example.com', ''), '');
});

test('classifier reads the common hiring emails', () => {
  const k = (subject, snippet, from) => L.classifyMessage({ subject, snippet, from: from || 'jobs@acme.example', direction: 'in' });
  assert.deepEqual(k('Update on your application to Acme', 'Thank you for applying. Unfortunately, we have decided not to move forward with your application.'),
    { kind: 'rejection', confidence: 'high', reasons: k('Update on your application to Acme', 'Thank you for applying. Unfortunately, we have decided not to move forward with your application.').reasons });
  assert.equal(k('Interview invitation - Frontend Engineer', 'We would like to schedule an interview. Please select a time on calendly.com/acme').kind, 'interview');
  assert.equal(k('Your coding challenge', 'Please complete the take-home assessment within 5 days on HackerRank.').kind, 'assessment');
  assert.equal(k('Offer letter - Acme', 'We are pleased to offer you the position of Frontend Engineer.').kind, 'offer');
  assert.equal(k('Thank you for applying to Acme', 'We have received your application for the Frontend Engineer role.').kind, 'confirmation');
  assert.equal(k('Your verification code', 'Your security code is 123456').kind, 'ignore');
  assert.equal(k('New jobs recommended for you', 'Frontend roles near you').kind, 'ignore');
});

test('enrichMessage extracts company, title and source', () => {
  const e = L.enrichMessage(msg({ subject: 'Thank you for applying to Northwind Labs',
    snippet: 'We have received your application for the Frontend Engineer role.' }));
  assert.equal(e.kind, 'confirmation');
  assert.equal(e.company, 'Northwind Labs');
  assert.equal(e.title, 'Frontend Engineer');
  assert.equal(e.sourceLabel, 'Gmail · Ashby');
  assert.equal(L.enrichMessage(msg({ subject: 'Your verification code', snippet: 'security code 1234' })), null);
});

test('planEmailEffect respects manual status and never downgrades', () => {
  const base = { id: 'a1', company: 'Acme', status: 'Active', stage: 'Applied', status_source: 'auto', milestones: '[]', manual_fields: '[]' };
  const rej = { kind: 'rejection', confidence: 'high', message_id: 'm1', date: L.toISO(NOW) };
  assert.equal(L.planEmailEffect(base, rej, L.toISO(NOW)).patch.status, 'Rejected');

  const manual = Object.assign({}, base, { status_source: 'manual', manual_fields: '["status"]' });
  const eff = L.planEmailEffect(manual, rej, L.toISO(NOW));
  assert.equal(eff.patch.status, undefined);
  assert.match(eff.review, /set manually/);

  const offer = Object.assign({}, base, { status: 'Offer', stage: 'Offer Received' });
  assert.equal(L.planEmailEffect(offer, { kind: 'assessment', confidence: 'high', message_id: 'm2', date: L.toISO(NOW) }, L.toISO(NOW)).patch.status, undefined);

  const unsure = L.planEmailEffect(base, Object.assign({}, rej, { confidence: 'medium' }), L.toISO(NOW));
  assert.equal(unsure.patch.status, undefined);
  assert.ok(unsure.review);
});

test('findApplication matches by thread, then company and title', () => {
  const apps = [{ id: 'a1', company: 'Acme Inc', title: 'Frontend Engineer', gmail_threads: '["t1"]', archived: 'FALSE' },
    { id: 'a2', company: 'Acme', title: 'Mobile Engineer', gmail_threads: '[]', archived: 'FALSE' }];
  assert.equal(L.findApplication(apps, { thread_id: 't1', company: '', title: '' }).app.id, 'a1');
  assert.equal(L.findApplication(apps, { thread_id: 'zz', company: 'ACME', title: 'Mobile Engineer' }).app.id, 'a2');
  assert.equal(L.findApplication(apps, { thread_id: 'zz', company: 'Other Co', title: 'Mobile Engineer' }).app, null);
});

test('reduceEmails links a confirmation to a matching discovery', () => {
  const disc = { id: 'd1', company: 'Northwind Labs', title: 'Frontend Engineer', status: 'New', location: 'Remote', salary: 'USD 80k',
    skills: 'React', apply_url: 'https://jobs.example.com/1', source_url: 'https://jobs.example.com/1' };
  const m = L.enrichMessage(msg({ subject: 'Thank you for applying to Northwind Labs',
    snippet: 'We have received your application for the Frontend Engineer role.', thread_id: 'th9' }));
  const out = L.reduceEmails([], [m], { nowISO: L.toISO(NOW), discoveries: [disc] });
  assert.equal(out.newApps.length, 1);
  const a = out.newApps[0];
  assert.equal(a.discovery_id, 'd1');
  assert.equal(a.location, 'Remote');
  assert.equal(a.salary, 'USD 80k');
  assert.equal(a.status_source, 'auto');
  assert.equal(a.stage, 'Application Received');
  assert.deepEqual(a.gmail_threads, ['th9']);
  assert.equal(out.discoveryPatches.d1.status, 'Applied');
  assert.equal(out.discoveryPatches.d1.application_id, a.id);
  assert.ok(out.activity.some((x) => x.type === 'discovery_applied' && x.ref_type === 'discovery'));
});

test('reduceEmails does not duplicate an application already made from the discovery', () => {
  const disc = { id: 'd1', company: 'Northwind Labs', title: 'Frontend Engineer', status: 'Applied', application_id: 'a1' };
  const existing = { id: 'a1', company: 'Northwind Labs', title: 'Frontend Engineer', status: 'Active', stage: 'Applied', status_source: 'manual',
    milestones: '[]', manual_fields: '[]', gmail_threads: '[]', discovery_id: 'd1', archived: 'FALSE' };
  const m = L.enrichMessage(msg({ subject: 'Thank you for applying to Northwind Labs',
    snippet: 'We have received your application for the Frontend Engineer role.' }));
  const out = L.reduceEmails([existing], [m], { nowISO: L.toISO(NOW), discoveries: [disc] });
  assert.equal(out.newApps.length, 0);
  assert.deepEqual(out.discoveryPatches, {});
  assert.ok(out.patches.a1.gmail_threads.includes('th_new'));
});

test('matchDiscovery needs a similar title unless the company has one open discovery', () => {
  const discs = [{ id: 'd1', company: 'Acme', title: 'Frontend Engineer', status: 'New' },
    { id: 'd2', company: 'Acme', title: 'Data Scientist', status: 'Saved' },
    { id: 'd3', company: 'Solo', title: 'Mobile Engineer', status: 'New' }];
  assert.equal(L.matchDiscovery(discs, { company: 'Acme', title: 'Senior Frontend Engineer' }).id, 'd1');
  assert.equal(L.matchDiscovery(discs, { company: 'Acme', title: 'Product Designer' }), null);
  assert.equal(L.matchDiscovery(discs, { company: 'Acme', title: '' }), null);
  assert.equal(L.matchDiscovery(discs, { company: 'Solo', title: '' }).id, 'd3');
  assert.equal(L.matchDiscovery([{ id: 'd4', company: 'Acme', title: 'Frontend Engineer', status: 'Dismissed' }], { company: 'Acme', title: 'Frontend Engineer' }), null);
});

test('ghostCandidates flags active applications silent for more than 60 days', () => {
  const at = (d) => L.toISO(new Date(NOW.getTime() - d * 86400000));
  const a = (id, d, extra) => Object.assign({ id, status: 'Active', archived: 'FALSE', applied_at: at(d), last_email_at: '', last_status_update: '' }, extra);
  const ids = L.ghostCandidates([a('old', 61), a('fresh', 59), a('arch', 70, { archived: 'TRUE' }), a('rej', 70, { status: 'Rejected' }),
    a('replied', 70, { last_email_at: at(3) }), a('hold', 70, { status: 'On Hold' })], NOW).map((x) => x.id);
  assert.deepEqual(ids, ['old']);
});

test('a reply reopens an automatically ghosted application, not one ghosted by hand', () => {
  const reject = { kind: 'rejection', confidence: 'high', date: L.toISO(NOW), message_id: 'x', thread_id: 't', direction: 'in', from: 'hr@acme.example', subject: '', company: 'Acme' };
  const base = { id: 'a1', company: 'Acme', status: 'Active', stage: 'Applied', status_source: 'manual', manual_fields: '["status","stage","notes"]', milestones: '[]', gmail_threads: '["t"]' };
  const ghosted = Object.assign({}, base, L.ghostPatch(base, L.toISO(NOW)));
  assert.deepEqual(ghosted.manual_fields, ['notes']);
  assert.equal(L.reduceEmails([ghosted], [reject], {}).patches.a1.status, 'Rejected');
  const byHand = Object.assign({}, base, { status: 'No Response / Ghosted', stage: 'No Response / Ghosted' });
  assert.equal(L.reduceEmails([byHand], [reject], {}).patches.a1.status, undefined);
});

test('email updates a job added from Discoveries until its status is edited', () => {
  const m = { kind: 'interview', confidence: 'high', date: L.toISO(NOW) };
  const a = Object.assign(L.applicationFromDiscovery({ id: 'd1', company: 'Acme', title: 'Engineer' }, L.toISO(NOW)), { manual_fields: '["notes"]' });
  assert.equal(L.planEmailEffect(a, m).patch.status, 'Interviewing');
  assert.equal(L.planEmailEffect(Object.assign(a, { manual_fields: '["status"]' }), m).patch.status, undefined);
});

test('todayDigest sorts the demo data into sections', () => {
  const f = makeFixtures(NOW);
  const d = L.todayDigest(f, NOW);
  assert.deepEqual(d.reviewApps.map((a) => a.id), ['app_demo04'], 'a missing job title alone needs no decision');
  assert.deepEqual(d.reviewEmails.map((e) => e.message_id), ['m10', 'm11']);
  assert.equal(L.suggestedStatus(d.reviewApps[0].review_reason), 'Rejected');
  assert.deepEqual(d.inMotion.map((a) => a.id), ['app_demo01', 'app_demo02', 'app_demo03']);
  assert.deepEqual(d.newDiscoveries.map((x) => x.id), ['disc_demo02', 'disc_demo03']);
  assert.ok(d.upcoming.length >= 2);
  assert.equal(d.recentChanges.length, 4);
});

test('sanitizeCell stops formulas and serializes values', () => {
  assert.equal(L.sanitizeCell('=SUM(A1:A9)'), ' =SUM(A1:A9)');
  assert.equal(L.sanitizeCell('+6281234'), ' +6281234');
  assert.equal(L.sanitizeCell('@everyone'), ' @everyone');
  assert.equal(L.sanitizeCell(true), 'TRUE');
  assert.equal(L.sanitizeCell(['a']), '["a"]');
  assert.equal(L.sanitizeCell(null), '');
});

test('newsletters are ignored even when the subject says "interview"', () => {
  const n = { subject: 'How to Beat the Hiring Reject Machine: What It Takes to Get an Interview Right Now', snippet: 'Your weekly career tips',
    from: 'newsletters-noreply@linkedin.com', direction: 'in' };
  assert.equal(L.classifyMessage(n).kind, 'ignore');
  assert.equal(L.enrichMessage(n), null);
  // an unknown sender is caught by the subscription footer in the body
  const footer = { subject: 'Interview tips', snippet: 'tips', body: 'Tips... You are receiving this email because you subscribed to Career Weekly. Manage preferences.', from: 'hello@careerweekly.example', direction: 'in' };
  assert.equal(L.classifyMessage(footer).kind, 'ignore');
  // the same words from an ATS are still a real message
  assert.equal(L.classifyMessage({ subject: 'Next steps', body: 'Please manage your preferences. We would like to invite you to an interview, select a time.', from: 'no-reply@ashbyhq.com', direction: 'in' }).kind, 'interview');
});

test('the whole body decides, not just the snippet', () => {
  const m = { subject: 'Hello from Acme', snippet: 'Thank you for your interest in Acme.', from: 'jobs@acme.example', direction: 'in' };
  assert.equal(L.classifyMessage(m).kind, 'ignore');
  const withBody = Object.assign({}, m, { body: 'Thank you for your interest in Acme.\n\n' + 'x '.repeat(300) + '\nAfter careful review, we regret to inform you that we are not moving forward.' });
  assert.equal(L.classifyMessage(withBody).kind, 'rejection');
});

test('htmlToText strips markup and styles', () => {
  assert.equal(L.htmlToText('<style>p{color:red}</style><p>Hello&nbsp;<b>there</b></p><p>Bye</p>'), 'Hello there\nBye');
});
