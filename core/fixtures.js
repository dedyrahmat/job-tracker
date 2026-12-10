// Synthetic demo data: fictional companies and people only. Used by core tests and the dev mock API (VITE_MOCK=1).
const DAY = 86400000;
const iso = (t) => new Date(t + 7 * 3600000).toISOString().slice(0, 19) + '+07:00';
const J = JSON.stringify;

export function makeFixtures(now = new Date()) {
  const t = now.getTime();
  const ago = (d, h = 0) => iso(t - d * DAY - h * 3600000);
  const ahead = (d, h = 0) => iso(t + d * DAY + h * 3600000);

  const app = (o) => ({
    id: o.id, company: o.company, title: o.title || '', location: o.location || '', work_arrangement: o.work_arrangement || '',
    employment_type: o.employment_type || 'Full-time', salary: o.salary || '', description: o.description || '',
    job_url: o.job_url || '', apply_url: o.apply_url || '', source: o.source || 'Gmail', applied_at: o.applied_at,
    status: o.status || 'Active', stage: o.stage || 'Application Received', status_source: o.status_source || 'auto',
    last_status_update: o.last_status_update || o.applied_at, last_email_at: o.last_email_at || o.applied_at,
    first_response_at: o.first_response_at || '', milestones: J(o.milestones || []), recruiter_name: o.recruiter_name || '',
    recruiter_contact: o.recruiter_contact || '', next_action: o.next_action || '', follow_up_date: o.follow_up_date || '',
    events: J(o.events || []), notes: o.notes || '', documents: '[]', tags: J(o.tags || []), skills: o.skills || '',
    archived: o.archived ? 'TRUE' : 'FALSE', discovery_id: o.discovery_id || '', gmail_threads: J(o.gmail_threads || []),
    manual_fields: J(o.manual_fields || []), needs_review: o.needs_review ? 'TRUE' : 'FALSE', review_reason: o.review_reason || '',
    created_by: o.created_by || 'gmail', created_at: o.applied_at, updated_at: o.last_status_update || o.applied_at, logo_url: ''
  });

  const apps = [
    app({ id: 'app_demo01', company: 'Kestrel Pay', title: 'Senior Frontend Engineer', location: 'Remote (APAC)', work_arrangement: 'Remote',
      salary: 'USD 70k–90k', applied_at: ago(26), status: 'Offer', stage: 'Offer Received', last_status_update: ago(1), last_email_at: ago(1),
      first_response_at: ago(20), milestones: ['response', 'interview', 'offer'], recruiter_name: 'Maya Lind', recruiter_contact: 'maya@kestrel.example',
      next_action: 'Reply to the offer by Friday', gmail_threads: ['thr_k1', 'thr_k2'], source: 'Gmail · Ashby', skills: 'React, TypeScript' }),
    app({ id: 'app_demo02', company: 'Northwind Labs', title: 'React Native Developer', location: 'Remote', work_arrangement: 'Remote',
      applied_at: ago(18), status: 'Interviewing', stage: 'Interview Scheduled', last_status_update: ago(3), last_email_at: ago(3),
      first_response_at: ago(9), milestones: ['response', 'interview'], next_action: 'Prepare system design notes',
      events: [{ type: 'interview', title: 'Technical interview', start: ahead(2, -3) }], gmail_threads: ['thr_n1'], source: 'Gmail · Greenhouse' }),
    app({ id: 'app_demo03', company: 'Arbor Health', title: 'Mobile Engineer', location: 'Hybrid · 2 days on-site', work_arrangement: 'Hybrid',
      applied_at: ago(15), status: 'Assessment', stage: 'Technical Assessment', last_status_update: ago(4), last_email_at: ago(4),
      first_response_at: ago(4), milestones: ['response', 'assessment'], next_action: 'Finish the take-home before the deadline',
      events: [{ type: 'deadline', title: 'Take-home due', deadline: ahead(4) }], gmail_threads: ['thr_a1'], source: 'Gmail · SmartRecruiters' }),
    app({ id: 'app_demo04', company: 'Tidewater Games', title: 'Frontend Engineer', location: 'Remote', work_arrangement: 'Remote',
      needs_review: true, review_reason: 'Email looks like "rejection" but is not clear enough to change the status automatically.', applied_at: ago(9), last_email_at: ago(9), gmail_threads: ['thr_t1'], source: 'Gmail · Lever', follow_up_date: ago(0).slice(0, 10) }),
    app({ id: 'app_demo05', company: 'Lumen Freight', title: 'Web Developer', applied_at: ago(5), stage: 'Applied', source: 'Job discovery',
      discovery_id: 'disc_demo01', created_by: 'manual', status_source: 'manual', location: 'Remote', work_arrangement: 'Remote' }),
    app({ id: 'app_demo06', company: 'Orbital Foods', title: 'Frontend Developer', applied_at: ago(64), last_email_at: ago(64),
      gmail_threads: ['thr_o1'], source: 'Gmail · Workable', location: 'Remote', work_arrangement: 'Remote' }),
    app({ id: 'app_demo07', company: 'Konsorsium Teknologi Pembayaran Nusantara International', title: 'Senior Front-End Web Engineer (React, Design Systems)',
      applied_at: ago(37), last_email_at: ago(37), gmail_threads: ['thr_kt1'], source: 'Gmail · sent', stage: 'Applied', location: 'On-site', work_arrangement: 'On-site' }),
    app({ id: 'app_demo08', company: 'Quill & Co', title: 'Frontend Engineer', applied_at: ago(30), status: 'Rejected', stage: 'Rejected',
      last_status_update: ago(12), last_email_at: ago(12), first_response_at: ago(12), milestones: ['response', 'rejected'], gmail_threads: ['thr_q1'] }),
    app({ id: 'app_demo09', company: 'Brightline Studio', title: 'React Developer', applied_at: ago(22), status: 'Rejected', stage: 'Rejected',
      last_status_update: ago(6), last_email_at: ago(6), first_response_at: ago(6), milestones: ['response', 'rejected'], gmail_threads: ['thr_b1'] }),
    app({ id: 'app_demo10', company: 'Nimbus Analytics', title: 'Frontend Engineer', applied_at: ago(60), status: 'No Response / Ghosted',
      stage: 'No Response / Ghosted', status_source: 'manual', manual_fields: ['status', 'stage'], last_status_update: ago(20) }),
    app({ id: 'app_demo11', company: 'Harbor Mobility', title: 'Mobile Developer', applied_at: ago(40), status: 'Position Closed', stage: 'Position Closed',
      last_status_update: ago(25), status_source: 'manual', manual_fields: ['status', 'stage'] }),
    app({ id: 'app_demo12', company: 'Copperleaf', title: '', applied_at: ago(2), last_email_at: ago(2), gmail_threads: ['thr_c1'],
      needs_review: true, review_reason: 'Job title was not in the email', source: 'Gmail · Teamtailor' }),
    app({ id: 'app_demo13', company: 'Fieldnote', title: 'Frontend Engineer', applied_at: ago(12), status: 'On Hold', stage: 'On Hold',
      status_source: 'manual', manual_fields: ['status', 'stage'], last_status_update: ago(8), notes: 'Hiring freeze until next quarter.' }),
    app({ id: 'app_demo14', company: 'Old Archive Ltd', title: 'Web Developer', applied_at: ago(90), archived: true, status: 'Rejected', stage: 'Rejected' })
  ];

  const disc = (o) => ({
    id: o.id, company: o.company, title: o.title, match_score: String(o.match_score), location: o.location || 'Remote',
    work_arrangement: o.work_arrangement || 'Remote', employment_type: 'Full-time', salary: o.salary || '', skills: o.skills || 'React, TypeScript',
    matching_skills: o.matching_skills || 'React, TypeScript', gaps: o.gaps || '', why: o.why || '', description: o.description || '',
    discovered_at: o.discovered_at, deadline: o.deadline || '', apply_url: o.apply_url || 'https://jobs.example.com/' + o.id,
    source_url: o.apply_url || 'https://jobs.example.com/' + o.id, status: o.status || 'New', application_id: o.application_id || '',
    dedupe_key: o.id, run_id: 'run_demo', created_by: 'scheduler', updated_at: o.discovered_at, logo_url: ''
  });
  const discs = [
    disc({ id: 'disc_demo01', company: 'Lumen Freight', title: 'Web Developer', match_score: 78, discovered_at: ago(6), status: 'Applied', application_id: 'app_demo05' }),
    disc({ id: 'disc_demo02', company: 'Saltmarsh Robotics', title: 'Frontend Engineer (React)', match_score: 91, discovered_at: ago(1),
      why: 'React and TypeScript product UI, fully remote and open to applicants in your time zone.', gaps: 'Three.js nice-to-have',
      skills: 'React, TypeScript, Three.js', salary: 'USD 60k–80k', deadline: ahead(10).slice(0, 10),
      description: 'Build the operator console for warehouse robots: dashboards, live maps and fleet controls.' }),
    disc({ id: 'disc_demo03', company: 'Pinecrest Learning', title: 'React Native Engineer', match_score: 84, discovered_at: ago(1),
      why: 'Cross-platform mobile role with an existing React Native codebase.', gaps: 'Native iOS modules', skills: 'React Native, TypeScript, Swift',
      description: 'Own the student app on iOS and Android.' }),
    disc({ id: 'disc_demo04', company: 'Vela Maps', title: 'Senior Frontend Developer', match_score: 73, discovered_at: ago(4), status: 'Saved',
      why: 'Mapping-heavy frontend; strong React fit.', gaps: 'WebGL experience', work_arrangement: 'Hybrid', location: 'Hybrid · Singapore' }),
    disc({ id: 'disc_demo05', company: 'Drift Commerce', title: 'Frontend Engineer', match_score: 68, discovered_at: ago(4),
      why: 'Below your threshold: role leans toward backend work.', gaps: 'Go, Postgres' }),
    disc({ id: 'disc_demo06', company: 'Granite Cloud', title: 'Mobile Engineer', match_score: 80, discovered_at: ago(8), status: 'Dismissed' })
  ];

  const mail = (id, app_id, d, kind, subject, snippet, from, extra = {}) => ({
    message_id: id, thread_id: extra.thread_id || 'thr_' + id, app_id, date: d, direction: extra.direction || 'in', from,
    subject, snippet, kind, confidence: extra.confidence || 'high', company_guess: extra.company_guess || '', title_guess: '',
    review: extra.review ? 'TRUE' : 'FALSE', view_url: 'https://mail.google.com/mail/#all/' + (extra.thread_id || 'thr_' + id)
  });
  const emails = [
    mail('m01', 'app_demo01', ago(26), 'confirmation', 'Thank you for applying to Kestrel Pay', 'We have received your application for the Senior Frontend Engineer role.', 'no-reply@ashbyhq.example', { thread_id: 'thr_k1' }),
    mail('m02', 'app_demo01', ago(20), 'interview', 'Interview invitation: Kestrel Pay', 'We would like to schedule an interview with you. Please select a time that works.', 'maya@kestrel.example', { thread_id: 'thr_k2' }),
    mail('m03', 'app_demo01', ago(1), 'offer', 'Your offer from Kestrel Pay', 'We are pleased to offer you the position of Senior Frontend Engineer.', 'maya@kestrel.example', { thread_id: 'thr_k2' }),
    mail('m04', 'app_demo02', ago(18), 'confirmation', 'Thank you for applying to Northwind Labs', 'Thanks for applying! Our team will review your application.', 'no-reply@greenhouse-mail.example', { thread_id: 'thr_n1' }),
    mail('m05', 'app_demo02', ago(3), 'interview', 'Northwind Labs: technical interview', 'Your interview is confirmed. Join with the link below.', 'talent@northwind.example', { thread_id: 'thr_n1' }),
    mail('m06', 'app_demo03', ago(4), 'assessment', 'Arbor Health coding challenge', 'Please complete the take-home assessment within 5 days.', 'careers@arbor.example', { thread_id: 'thr_a1' }),
    mail('m07', 'app_demo08', ago(12), 'rejection', 'Your application to Quill & Co', 'Unfortunately, we have decided not to move forward with your application.', 'jobs@quill.example', { thread_id: 'thr_q1' }),
    mail('m08', 'app_demo09', ago(6), 'rejection', 'Update on your application', 'We regret to inform you that we will not be moving forward.', 'no-reply@brightline.example', { thread_id: 'thr_b1' }),
    mail('m09', 'app_demo12', ago(2), 'confirmation', 'We have received your application!', 'Thanks for your interest in Copperleaf.', 'no-reply@teamtailor.example', { thread_id: 'thr_c1', review: true }),
    mail('m10', '', ago(1, 5), 'interview', 'Quick chat about a frontend role?', 'Hi, I came across your profile and would love to schedule a call with you.', 'sam@mosaic-talent.example', { review: true, confidence: 'medium', company_guess: 'Mosaic Talent' }),
    mail('m11', '', ago(0, 20), 'interview', 'Availability for a call next week', 'Could you share a few times for a first conversation about the Web Developer role?', 'people@lumen.example', { review: true, confidence: 'medium', company_guess: 'Lumen Freight' }),
    mail('m12', 'app_demo04', ago(0, 9), 'rejection', 'About your Tidewater Games application', 'Thank you for your time. We have moved to the next stage with other people for now.', 'jobs@tidewater.example', { thread_id: 'thr_t1', review: true, confidence: 'medium' })
  ];

  const act = (id, ts, type, source, ref_id, summary, detail) => ({ id, ts, type, source, ref_type: 'application', ref_id, summary, detail: JSON.stringify(detail || {}) });
  const activity = [
    act('act_d01', ago(1), 'status_changed', 'gmail', 'app_demo01', 'Kestrel Pay: Interviewing to Offer', { message_id: 'm03', from: 'Interviewing', to: 'Offer' }),
    act('act_d02', ago(3), 'status_changed', 'gmail', 'app_demo02', 'Northwind Labs: Active to Interviewing', { message_id: 'm05', from: 'Active', to: 'Interviewing' }),
    act('act_d03', ago(4), 'status_changed', 'gmail', 'app_demo03', 'Arbor Health: Active to Assessment', { message_id: 'm06', from: 'Active', to: 'Assessment' }),
    act('act_d04', ago(6), 'status_changed', 'gmail', 'app_demo09', 'Brightline Studio: Active to Rejected', { message_id: 'm08', from: 'Active', to: 'Rejected' }),
    act('act_d05', ago(2), 'application_detected', 'gmail', 'app_demo12', 'New application detected: Copperleaf', { message_id: 'm09' }),
    act('act_d06', ago(0, 2), 'sync_completed', 'gmail', '', 'Gmail sync finished: 1 new, 2 updated, 4 emails'),
    act('act_d07', ago(1, 2), 'discoveries_added', 'scheduler', 'run_demo', 'Scheduled search added 2 discoveries (5 verified, threshold 70%)')
  ];

  const settings = [
    { key: 'schema_version', value: '1', updated_at: ago(30) },
    { key: 'min_match_score', value: '70', updated_at: ago(30) },
    { key: 'initial_scan_done', value: 'TRUE', updated_at: ago(30) },
    { key: 'last_sync_summary', value: '1 new, 2 updated, 4 emails', updated_at: ago(0, 2) },
    { key: 'last_sync_status', value: 'ok', updated_at: ago(0, 2) },
    { key: 'last_sync_error', value: '', updated_at: ago(0, 2) },
    { key: 'last_sync_at', value: ago(0, 2), updated_at: ago(0, 2) }
  ];

  return { apps, discs, emails, activity, settings };
}
