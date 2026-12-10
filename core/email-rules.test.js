// How real hiring emails are read. Wording follows mail seen in the wild; every name is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './jobdesk-core.js';

const L = globalThis.JT;
let n = 0;
const msg = (o) => ({ message_id: 'm' + ++n, thread_id: 't' + n, date: '2026-12-01T09:00:00+07:00', direction: 'in', from: 'no-reply@ashbyhq.com',
  fromName: '', to: [], snippet: '', view_url: '', ...o });
const read = (o) => { const c = L.classifyMessage(msg(o)); return c.kind + '/' + c.confidence; };
const app = (o) => ({ id: 'a' + ++n, company: 'Northwind', title: '', status: 'Active', stage: 'Application Received', status_source: 'auto',
  archived: 'FALSE', gmail_threads: '[]', manual_fields: '[]', milestones: '[]', applied_at: '2026-11-01T09:00:00+07:00', ...o });
const linkedIn = (company, title) => msg({ from: 'jobs-noreply@linkedin.com', fromName: 'LinkedIn', subject: 'Sam, your application was sent to ' + company,
  body: `Your application was sent to ${company}\n\n${title}\n${company}\nSingapore\nView job: https://www.linkedin.com/comm/jobs/view/1/?x=y\n\n---------------------------------------------------------\n\nView similar jobs you may be interested in\n\nInterview Coach\nOther Company\nJakarta\n` });

test('confirmations with rejection-like boilerplate are not rejections', () => {
  const subject = 'Thank you for applying to Northwind';
  for (const body of [
    'We received your application. Due to the overwhelming number of applications, only shortlisted candidates will be contacted.',
    'Thank you for applying. If you have not been selected you will hear from us within two weeks.',
    'We received your application. We keep it on file until the position has been filled.',
    'We received your application. Unfortunately we cannot reply to everyone.',
  ]) assert.equal(read({ subject, body }), 'confirmation/high', body);
});

test('real rejections are recognised, however politely worded', () => {
  for (const body of [
    'Thank you for applying. We have decided not to progress your application further at this time.',
    "Thank you for applying for the position of Developer. On this occasion, we’ll not be taking your application any further.",
    'After reviewing your application, we have decided to move forward with candidates whose experience aligns more closely.',
    "We’ve taken a thorough look; regretfully, we will not be moving forward with your application.",
    'It is unfortunate that we have decided to move forward with a different candidate.',
    'We have received an overwhelming number of applications. We have decided to pursue other candidates.',
    'Mohon maaf, Anda belum lolos ke tahap selanjutnya.',
  ]) assert.equal(read({ subject: 'Update on your application to Northwind', body }), 'rejection/high', body);
});

test('a quoted older rejection does not decide a new message', () => {
  const body = 'We would like to schedule an interview with you.\n\nOn Mon, 2 Nov 2026 at 10:00, Pat <pat@northwind.example> wrote:\n> We are not moving forward with the backend role.';
  assert.equal(read({ subject: 'Interview invitation', body }), 'interview/high');
  assert.match(L.htmlToText('<p>New text</p><div class="gmail_quote">We regret to inform you</div>'), /^New text$/);
});

test('a subject alone never changes a status', () => {
  assert.equal(read({ subject: 'How I passed the interview', body: 'Stories for you', from: 'noreply@stories.example' }), 'interview/medium');
  assert.equal(read({ subject: 'Congratulations on your purchase', body: 'Receipt', from: 'shop@store.example' }), 'offer/medium');
  assert.equal(read({ subject: 'Your Interview Experience with Northwind', body: 'Tell us how it went' }), 'ignore/low');
});

test('real mail is not mistaken for a newsletter or a security code', () => {
  assert.equal(read({ subject: 'Thank you for applying to Northwind', from: 'careers@northwind.example', body: 'We received your application. Manage preferences' }), 'confirmation/high');
  assert.equal(read({ subject: 'Interview', from: 'messages-noreply@linkedin.com', body: 'Can we schedule an interview?' }), 'interview/high');
  assert.equal(read({ subject: 'Interview invitation', from: 'jobs@northwind.example', body: 'We would like to schedule an interview about code and application security. Follow our newsletter.' }), 'interview/high');
  assert.equal(read({ subject: 'Get an interview right now', from: 'newsletters-noreply@linkedin.com', body: 'Schedule an interview' }), 'ignore/low');
});

test('LinkedIn confirmations become one application per employer, with the role', () => {
  const found = [linkedIn('Northwind', 'Frontend Developer'), linkedIn('Contoso Group', 'React Engineer')].map(L.enrichMessage);
  const out = L.reduceEmails([], found, {});
  assert.deepEqual(out.newApps.map((a) => a.company + ' / ' + a.title), ['Northwind / Frontend Developer', 'Contoso Group / React Engineer']);
});

test('a LinkedIn rejection is flagged for review with its company and role', () => {
  const e = L.enrichMessage(msg({ from: 'jobs-noreply@linkedin.com', fromName: 'LinkedIn', subject: 'Your application to Software Engineer at Northwind Bank',
    body: 'Your update from Northwind Bank\n\n-----------\nHelp: https://www.linkedin.com/help?trk=eml-email_jobs_application_rejected_01-x' }));
  assert.deepEqual([e.kind, e.confidence, e.company, e.title], ['rejection', 'medium', 'Northwind Bank', 'Software Engineer']);
});

test('Indonesian mail is read', () => {
  assert.ok(/lamaran/.test(L.buildGmailQuery({})) && /wawancara/.test(L.buildGmailQuery({})));
  const e = L.enrichMessage(msg({ from: 'noreply@e.jobstreet.com', fromName: 'Lamaran Jobstreet', subject: 'Lamaranmu berhasil dikirim',
    body: 'Hai Sam, lamaranmu untuk posisi React Developer (Fintech)\nberhasil dikirimkan ke Contoso Solution\n%%x%%\n\nHai Sam,\nLamaranmu untuk posisi React Developer (Fintech) berhasil dikirim\nke Contoso Solution.\nSetiap perusahaan punya proses berbeda.' }));
  assert.deepEqual([e.kind, e.company, e.title], ['confirmation', 'Contoso Solution', 'React Developer (Fintech)']);
  assert.equal(read({ subject: 'Undangan Wawancara', from: 'hr@contoso.co.id', body: 'Kami mengundang Anda untuk wawancara kerja.' }), 'interview/high');
  assert.equal(read({ subject: 'Hai Sam, pekerjaan React Developer di Contoso telah ditutup', from: 'noreply@e.jobstreet.com', body: 'Perusahaan telah menerima lamaran Anda.' }), 'ignore/low');
});

test('company and role come out clean', () => {
  const co = (o) => L.extractCompany(msg(o)).name, role = (o) => L.extractTitle(msg(o));
  assert.equal(co({ subject: 'Thank you for applying to PT.Contoso Indonesia' }), 'PT.Contoso Indonesia');
  assert.equal(co({ subject: 'Your application to Northwind: Web Developer' }), 'Northwind');
  assert.equal(role({ subject: 'Your application to Northwind: Web Developer' }), 'Web Developer');
  assert.equal(co({ subject: 'Northwind - Thanks - Engineer', body: "Thank you for applying to the Frontend Engineer role at Northwind. We’re excited." }), 'Northwind');
  assert.equal(role({ subject: 'Thank you for applying', body: 'Thanks for taking the time to apply for Senior Mobile Engineer (React Native) at Northwind! Bye.' }), 'Senior Mobile Engineer (React Native)');
  assert.equal(co({ subject: 'Hello', from: 'support@kalibrr.com', fromName: 'Kalibrr' }), '');
});

test('matching: archived and untitled applications', () => {
  const conf = L.enrichMessage(msg({ subject: 'Thank you for applying to Northwind', body: 'We received your application.' }));
  assert.equal(L.reduceEmails([app({ archived: 'TRUE' })], [conf], {}).newApps.length, 1, 'a new confirmation is not hidden in an archived application');
  const a = app({});
  const rej = L.enrichMessage(msg({ subject: 'Your application to Northwind: Web Developer', body: 'We regret to inform you that we will not be moving forward.' }));
  assert.equal(L.reduceEmails([a], [rej], {}).patches[a.id].status, 'Rejected', 'a rejection naming the role finds the only, untitled application');
});
