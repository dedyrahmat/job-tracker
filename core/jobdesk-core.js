/* Job Desk core logic. Pure functions only: no DOM, no network.
   Sets globalThis.JT. Loaded by the React app, by Node tests and by Apps Script (copied as apps-script/0_Core.js). */
(function (root) {
  'use strict';
  var L = {};
  var TZ_OFFSET_MIN = 7 * 60; // Asia/Jakarta, no DST

  // ---------------------------------------------------------------- schema
  L.SCHEMA = {
    Applications: ['id', 'company', 'title', 'location', 'work_arrangement', 'employment_type', 'salary',
      'description', 'job_url', 'apply_url', 'source', 'applied_at', 'status', 'stage', 'status_source',
      'last_status_update', 'last_email_at', 'first_response_at', 'milestones', 'recruiter_name',
      'recruiter_contact', 'next_action', 'follow_up_date', 'events', 'notes', 'documents', 'tags', 'skills',
      'archived', 'discovery_id', 'gmail_threads', 'manual_fields', 'needs_review', 'review_reason',
      'created_by', 'created_at', 'updated_at', 'logo_url'],
    Discoveries: ['id', 'company', 'title', 'match_score', 'location', 'work_arrangement', 'employment_type',
      'salary', 'skills', 'matching_skills', 'gaps', 'why', 'description', 'discovered_at', 'deadline',
      'apply_url', 'source_url', 'status', 'application_id', 'dedupe_key', 'run_id', 'created_by',
      'updated_at', 'logo_url'],
    Activity: ['id', 'ts', 'type', 'source', 'ref_type', 'ref_id', 'summary', 'detail'],
    Emails: ['message_id', 'thread_id', 'app_id', 'date', 'direction', 'from', 'subject', 'snippet', 'kind',
      'confidence', 'company_guess', 'title_guess', 'review', 'view_url'],
    Settings: ['key', 'value', 'updated_at']
  };
  L.TABS = Object.keys(L.SCHEMA);

  L.PRIMARY = ['Active', 'Interviewing', 'Assessment', 'Offer', 'Hired', 'Rejected', 'Withdrawn', 'On Hold',
    'No Response / Ghosted', 'Position Closed'];
  L.STAGES = ['Applied', 'Application Received', 'Under Review', 'Recruiter Screening', 'Interview Scheduled',
    'Interview Completed', 'Technical Assessment', 'Assessment Submitted', 'Final Interview', 'Offer Received',
    'Offer Accepted', 'Offer Declined', 'Hired', 'Rejected', 'Withdrawn', 'On Hold', 'Position Closed',
    'No Response / Ghosted'];
  L.STAGE_TO_PRIMARY = {
    'Applied': 'Active', 'Application Received': 'Active', 'Under Review': 'Active',
    'Recruiter Screening': 'Interviewing', 'Interview Scheduled': 'Interviewing',
    'Interview Completed': 'Interviewing', 'Technical Assessment': 'Assessment',
    'Assessment Submitted': 'Assessment', 'Final Interview': 'Interviewing', 'Offer Received': 'Offer',
    'Offer Accepted': 'Hired', 'Offer Declined': 'Withdrawn', 'Hired': 'Hired', 'Rejected': 'Rejected',
    'Withdrawn': 'Withdrawn', 'On Hold': 'On Hold', 'Position Closed': 'Position Closed',
    'No Response / Ghosted': 'No Response / Ghosted'
  };
  L.OPEN_STATUSES = ['Active', 'Interviewing', 'Assessment', 'Offer', 'On Hold'];
  L.TERMINAL_STATUSES = ['Hired', 'Rejected', 'Withdrawn', 'Position Closed', 'No Response / Ghosted'];
  L.DISCOVERY_STATUSES = ['New', 'Saved', 'Applied', 'Dismissed', 'Expired'];
  L.ARRANGEMENTS = ['Remote', 'Hybrid', 'On-site'];
  L.EMPLOYMENT = ['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship'];
  L.MIN_MATCH = 70;

  // ---------------------------------------------------------------- cells
  L.colLetter = function (n) { // 1-based
    var s = '';
    while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  };
  L.sanitizeCell = function (v) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    if (typeof v === 'number') return isFinite(v) ? v : '';
    if (typeof v === 'object') v = JSON.stringify(v);
    var s = String(v);
    if (s.length > 45000) s = s.slice(0, 45000);
    if (/^[=+\-@]/.test(s)) s = ' ' + s; // stop Sheets treating text as a formula
    return s;
  };
  L.parseBool = function (v) { return v === true || /^true$/i.test(String(v == null ? '' : v).trim()); };
  L.parseJSON = function (v, fb) {
    if (v === null || v === undefined || v === '') return fb;
    if (typeof v === 'object') return v;
    try { return JSON.parse(v); } catch (e) { return fb; }
  };
  L.rowToObj = function (headers, row, rowNumber) {
    var o = { _row: rowNumber };
    for (var i = 0; i < headers.length; i++) {
      var h = headers[i];
      if (!h) continue;
      var v = row && row[i] !== undefined ? row[i] : '';
      o[h] = typeof v === 'string' ? v.trim() : v;
    }
    return o;
  };
  L.tableToObjects = function (values) {
    if (!values || !values.length) return { headers: [], rows: [] };
    var headers = values[0].map(function (h) { return String(h || '').trim(); });
    var rows = [];
    for (var r = 1; r < values.length; r++) {
      var row = values[r];
      if (!row || row.every(function (c) { return c === '' || c == null; })) continue;
      var o = L.rowToObj(headers, row, r + 1);
      if (!o.id && !o.message_id && !o.key) continue;
      rows.push(o);
    }
    return { headers: headers, rows: rows };
  };
  /* Merge patch into a freshly read row. Unknown columns and untouched cells are kept as read. */
  L.mergeRow = function (headers, currentRow, patch) {
    var out = [];
    for (var i = 0; i < headers.length; i++) {
      var h = headers[i];
      if (h && Object.prototype.hasOwnProperty.call(patch, h)) out.push(L.sanitizeCell(patch[h]));
      else out.push(currentRow && currentRow[i] !== undefined ? currentRow[i] : '');
    }
    return out;
  };
  L.makeId = function (prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  };

  // ---------------------------------------------------------------- dates
  L.parseDate = function (v) {
    if (v === null || v === undefined || v === '') return null;
    if (v instanceof Date) return isNaN(v) ? null : v;
    var s = String(v).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s += 'T00:00:00+07:00';
    var t = Date.parse(s);
    return isNaN(t) ? null : new Date(t);
  };
  L.toISO = function (d) { // Asia/Jakarta offset ISO string
    d = d || new Date();
    var t = new Date(d.getTime() + TZ_OFFSET_MIN * 60000);
    return t.toISOString().slice(0, 19) + '+07:00';
  };
  L.dayKey = function (d) { return new Date(d.getTime() + TZ_OFFSET_MIN * 60000).toISOString().slice(0, 10); };
  L.endOfDay = function (v) { // end of the local day for a date-only deadline
    var s = String(v || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(s + 'T23:59:59+07:00');
    return L.parseDate(s);
  };

  // ---------------------------------------------------------------- text helpers
  var COMPANY_SUFFIX = /\b(pt|tbk|inc|incorporated|ltd|limited|llc|llp|corp|corporation|co|company|gmbh|pte|pty|plc|sdn|bhd|group|holdings)\b/g;
  L.normCompany = function (s) {
    s = String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9぀-ヿ一-鿿 ]+/g, ' ');
    s = s.replace(COMPANY_SUFFIX, ' ').replace(/\s+/g, ' ').trim();
    return s;
  };
  var TITLE_STOP = { a: 1, an: 1, the: 1, of: 1, and: 1, for: 1, at: 1, remote: 1, role: 1, position: 1, '-': 1 };
  L.titleTokens = function (s) {
    return String(s || '').toLowerCase().replace(/front[\s-]?end/g, 'frontend').replace(/back[\s-]?end/g, 'backend')
      .replace(/[^a-z0-9+# ]+/g, ' ').split(/\s+/).filter(function (t) { return t && !TITLE_STOP[t]; });
  };
  L.titleSimilarity = function (a, b) {
    var A = L.titleTokens(a), B = L.titleTokens(b);
    if (!A.length || !B.length) return 0;
    var setB = {}, inter = 0, uni = {};
    B.forEach(function (t) { setB[t] = 1; uni[t] = 1; });
    var seen = {};
    A.forEach(function (t) { uni[t] = 1; if (setB[t] && !seen[t]) { inter++; seen[t] = 1; } });
    return inter / Object.keys(uni).length;
  };
  L.parseList = function (s) {
    if (Array.isArray(s)) return s;
    return String(s || '').split(/[,;|\n]+/).map(function (x) { return x.trim(); }).filter(Boolean);
  };
  L.decodeEntities = function (s) {
    return String(s || '').replace(/&nbsp;/gi, ' ').replace(/&[lr]squo;/g, "'")
      .replace(/&#(x?)([0-9a-f]{1,6});/gi, function (all, x, n) { var c = parseInt(n, x ? 16 : 10); return c > 0 && c <= 0x10FFFF ? String.fromCodePoint(c) : all; })
      .replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
  };
  L.discoveryKey = function (company, title, url) {
    var u = '';
    try { var p = new URL(url); u = p.hostname.replace(/^www\./, '') + p.pathname.replace(/\/+$/, ''); } catch (e) { u = ''; }
    return L.normCompany(company) + '|' + L.titleTokens(title).join(' ') + (u ? '|' + u : '');
  };

  // ---------------------------------------------------------------- email classification
  var ATS_DOMAINS = ['greenhouse-mail.io', 'greenhouse.io', 'ashbyhq.com', 'lever.co', 'smartrecruiters.com',
    'teamtailor-mail.com', 'teamtailor.com', 'workablemail.com', 'workable.com', 'recruitee.com', 'breezy.hr',
    'jobvite.com', 'icims.com', 'myworkday.com', 'bamboohr.com', 'successfactors.com', 'hrmanagement.com',
    'dover.com', 'pinpointhq.com', 'join.com', 'personio.de', 'rippling.com', 'jazzhr.com'];
  // Job boards write on behalf of many employers, so their own name is never the employer.
  var BOARD_DOMAINS = ['linkedin.com', 'jobstreet.com', 'jobstreet.co.id', 'indeed.com', 'glints.com', 'kalibrr.com', 'wellfound.com'];
  var FREE_MAIL = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com', 'proton.me', 'protonmail.com'];
  var GENERIC_NAME = /^(greenhouse|lever|ashby|ashbyhq|smartrecruiters|workable|recruitee|teamtailor|breezy|jobvite|icims|workday|no-?reply|noreply|notifications?|careers|jobs|hiring|talent|recruiting|recruitment|hr|linkedin|indeed|team|support|admin)$/i;

  function domainOf(email) { var m = String(email || '').toLowerCase().match(/@([^>\s]+)/); return m ? m[1] : ''; }
  function regDomain(d) {
    var p = d.split('.');
    if (p.length >= 3 && /^(co|com|or|ne|ac|go)$/.test(p[p.length - 2]) && p[p.length - 1].length === 2) return p.slice(-3).join('.');
    return p.slice(-2).join('.');
  }
  L.isAtsSender = function (email) {
    var d = regDomain(domainOf(email));
    return ATS_DOMAINS.indexOf(d) >= 0;
  };
  function isBoard(email) { return BOARD_DOMAINS.indexOf(regDomain(domainOf(email))) >= 0; }
  L.companyFromEmail = function (email) {
    var d = domainOf(email);
    if (!d) return '';
    var reg = regDomain(d);
    if (FREE_MAIL.indexOf(reg) >= 0 || isBoard(email)) return '';
    var labels = d.split('.');
    if (ATS_DOMAINS.indexOf(reg) >= 0) {
      var first = labels[0];
      if (labels.length > 2 && !GENERIC_NAME.test(first) && !/^(us|eu|hire|mail|email|app|jobs|careers|no-reply)$/i.test(first)) return L.titleCase(first);
      return '';
    }
    var base = reg.split('.')[0].replace(/[-_](corp|inc|group|hq|careers|jobs)$/i, '');
    return L.titleCase(base);
  };
  L.titleCase = function (s) {
    return String(s || '').replace(/[-_]+/g, ' ').replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }).trim();
  };
  L.companyFromName = function (name) {
    var n = String(name || '').replace(/^"|"$/g, '').trim();
    if (!n) return '';
    if (/ - /.test(n)) n = n.split(' - ').pop();
    n = n.replace(/\bvia\b.*$/i, '')
      .replace(/\b(hiring team|recruiting team|recruitment team|talent team|talent acquisition( team)?|careers team|careers|recruiting|recruitment|hiring)\b/gi, '')
      .replace(/[\s,:\-–]+$/g, '').trim();
    if (!n || GENERIC_NAME.test(n)) return '';
    return n;
  };
  function cleanBit(s) {
    return String(s || '').replace(/[\s　]+/g, ' ').replace(/^[\s"'“”:–-]+|[\s"'“”!.,:;–-]+$/g, '').slice(0, 120).trim();
  }
  L.extractCompany = function (m) {
    var subj = L.decodeEntities(m.subject), text = L.decodeEntities(L.mailText(m)).slice(0, 1500), r;
    r = subj.match(/\bapplication was sent to\s+(.+)$/i) // LinkedIn
      || text.match(/\bberhasil\s+dikirim(?:kan)?\s+ke\s+(.+?)(?:\s*%%|\.\s+Setiap\b)/i) // Jobstreet
      || subj.match(/^your application (?:to|for)\s+.+\s+at\s+(.+)$/i)
      || subj.match(/^your application to\s+([^:]+):\s+\S/i);
    if (r) return { name: cleanBit(r[1]), confidence: 'high' };
    r = subj.match(/^(.+?)\s*[:：]\s*Position at\b/i);
    if (r) return { name: cleanBit(r[1]), confidence: 'high' };
    r = subj.match(/\b(?:applying|application|applied)\s+(?:to|at|with)\s+(?:join\s+|the\s+)?(.+?)\s*(?:[!.](?=\s|$)|\s[-–/|]\s|$)/i);
    if (r && !/\b(role|position|job|engineer|developer|programmer|designer|craftsperson)\b/i.test(r[1])) return { name: cleanBit(r[1]), confidence: 'high' };
    r = subj.match(/\binterest in\s+(.+?)\s*[!.]?$/i);
    if (r) return { name: cleanBit(r[1]), confidence: 'high' };
    r = (subj + ' ' + text).match(/\b(?:role|position|opportunity)\s+at\s+([A-Z0-9][\w&'’-]*(?:\.\w+)*(?:\s+[A-Z0-9][\w&'’-]*(?:\.\w+)*){0,3})/);
    if (r) return { name: cleanBit(r[1]), confidence: 'medium' };
    if (m.direction === 'out') { // the sender is the user: use the recipient instead
      var rcpt = L.companyFromEmail((m.to && m.to[0]) || '');
      return { name: rcpt, confidence: 'low' };
    }
    if (isBoard(m.from)) return { name: '', confidence: 'low' };
    var byName = L.companyFromName(m.fromName);
    if (byName) return { name: byName, confidence: 'medium' };
    var byDomain = L.companyFromEmail(m.from);
    if (byDomain) return { name: byDomain, confidence: 'low' };
    return { name: '', confidence: 'low' };
  };
  L.extractTitle = function (m) {
    var subj = L.decodeEntities(m.subject), raw = L.mailText(m), r;
    var texts = [L.decodeEntities(raw).slice(0, 1500), subj];
    r = raw.match(/\bapplication was sent to [^\n]+\n+([^\n]+)\n/i) // LinkedIn puts the role on the next line
      || raw.match(/^\W*(?:position|role|job title)\s*:\W*(\w[^\n]*)$/im)
      || texts[0].match(/\blamaran\w*(?: anda| kamu)? untuk posisi\s+(.+?)\s+berhasil\b/i)
      || subj.match(/^your application (?:to|for)\s+(.+)\s+at\s+.+$/i)
      || subj.match(/^your application to\s+[^:]+:\s+(.+)$/i);
    if (r && cleanBit(r[1]).length <= 90) return cleanBit(r[1]);
    var pats = [
      /\bapplication for the (?:job|position|role) of\s+["“](.+?)["”]/i,
      /\b(?:apply|applying|applied) for\s+(?:the\s+)?([^.!]{3,90}?)\s+at\s+[A-Z]/,
      /\bposition of\s+(.+?)(?:\.\s|\.$|,\s|\s+We\b|\s+Your\b|\s+Best\b)/i,
      /\b(?:applying|applied)\s+(?:for|to)\s+(?:the|our)\s+(.+?)\s+(?:role|position|opportunity)\b/i,
      /\bapplication\s+for\s+(?:the\s+)?(.+?)\s+(?:role|position|opportunity)\b/i,
      /\bapplying\s+to\s+(?:the\s+)?(.+?)\s+at\s+[A-Z]/,
      /\breceived your application for\s+(?:the\s+)?(.+?)(?:\s+(?:role|position|opportunity)\b|[,.!]|$)/i,
      /\binterest in the\s+(.+?)\s+(?:role|position)\b/i,
      /\bapplication for\s+(.+?)\s*(?:[-–|]|$)/i,
      /\bPosition at\s+\S+[\s　]+(.+?)(?:\s*\/|$)/i
    ];
    for (var i = 0; i < pats.length; i++) {
      for (var j = 0; j < texts.length; j++) {
        r = texts[j].match(pats[i]);
        if (r) { var t = cleanBit(r[1]); if (t && t.length > 2 && t.length <= 90 && !/^(a|the|our)\b.*team$/i.test(t)) return t; }
      }
    }
    return '';
  };

  var RULES = {
    offer: { subj: /\boffer (letter|of employment)\b|\bjob offer\b|\bpleased to offer\b|\bour offer\b|\bcongratulations\b/i,
      body: /pleased to offer|(like|happy|delighted) to (extend|offer)|extend(ing)? (you )?an offer|offer of employment|offer(ing)? letter|surat penawaran kerja/i },
    // strong: a decision about this applicant. body alone ("unfortunately", "many applications") is often boilerplate.
    rejection: { subj: /\bregret\b|\bunfortunately\b|not moving forward/i,
      body: /unfortunately|other candidates|not (been )?selected|overwhelming number of applications|unable to offer|position has been filled|not (a )?(match|fit) at this time|mohon maaf/i,
      strong: new RegExp(['regret to inform', '\\bregretfully\\b', '(decided|chosen|elected) not to (move|proceed|continue|progress|pursue|advance|take)',
        '\\bnot (be )?(moving|proceeding|progressing|advancing|continuing|taking) (you|your (application|candidacy)|forward|ahead|further|with)\\b',
        "(unable to|not able to|cannot|can't|won't|will not) (move|proceed|progress|continue) (you|your|forward|further|with)\\b",
        '(decided|chosen|elected) to (move forward|move ahead|proceed|progress|continue|pursue|go)( ahead)?( with)? (other|another|(a )?different|(the )?candidates? (whose|who|that|with)|more)\\b',
        '(you|your (application|profile)) (has|have|was|were|are) not (been )?(selected|successful|shortlisted)', 'application (was|has been|is) unsuccessful',
        'position has been filled', 'no longer (under consideration|being considered|considering)', '(belum|tidak) (lolos|lulus|terpilih|(dapat|bisa) (kami )?(lanjut|melanjut))'].join('|'), 'i') },
    interview: { subj: /\binterview\b|phone screen|intro(ductory)? call|recruiter call|screening call|\bschedule a call\b|\bwawancara\b/i,
      body: /(undangan|mengundang|jadwal)[^.]{0,50}(wawancara|interview)|(invit\w+|schedul\w+|book\w*|confirm\w*)[^.]{0,50}(interview|call with|chat with)|interview (invitation|scheduled|confirmation|with)|your interview|phone screen|select a (time|slot)|calendly\.com|zoom\.us\/j|meet\.google\.com/i },
    assessment: { subj: /assessment|coding (challenge|test)|take[- ]home|technical (test|task|exercise)|hackerrank|codility|codesignal/i,
      body: /assessment|coding (challenge|test)|take[- ]home|technical (test|task|exercise)|hackerrank|codility|codesignal|test link|psikotes|tes (teknis|online)/i },
    confirmation: { subj: /thank(s| you)( again)? for (applying|your (application|interest)|submitting)|(received|submitted) your application|application (received|submitted)|your application (to|for|was sent)|we have received your application|\blamaran\w*( anda| kamu)? (berhasil|telah|sudah)/i,
      body: /\blamaran\w*( anda| kamu)?\b[^.]{0,90}(berhasil dikirim|telah (kami |di)?terima)|terima kasih (telah|sudah|atas) (melamar|lamaran)|thank(s| you) for (applying|submitting your application)|(we('| ha)ve|we) received your application|application (has been )?(received|submitted)|queued for review/i }
  };
  var PRIORITY = ['offer', 'rejection', 'interview', 'assessment', 'confirmation'];
  var IGNORE = /security code|verification code|verify your (email|account)|one[- ]time (code|password)|reset your password|confirm your email|job alert|jobs? (you may|recommended)|newsletter|unsubscribe from|aktivitas baru pada|telah (ditutup|kedaluwarsa)|\b(interview|candidate|application) experience\b/i;

  // Newsletters, digests and marketing mail mention "interview" and "job" a lot but are never about one application.
  // Only unmistakable ones are dropped: real hiring mail also carries "manage preferences" footers.
  var BULK_SENDER = /^(newsletters?|digest|marketing|promotions?|deals|job-?alerts?)([-_.]?no-?reply)?@|^(updates|notifications)-noreply@linkedin\.com$|@(email\.jobstreet|match\.indeed)\.com$/i;
  var BULK_FOOTER = /you('| a)?re receiving this (email |message )?because you (are )?subscribed/i;
  L.isBulkMail = function (m) {
    if (BULK_SENDER.test(m.from || '')) return true;
    return !L.isAtsSender(m.from) && BULK_FOOTER.test(m.body || '');
  };
  /* Plain text from an HTML email body: drops style/script, turns tags into spaces, decodes entities. */
  L.htmlToText = function (html) {
    return String(html || '').replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<div[^>]+class="?[^">]*gmail_quote[\s\S]*$/i, '')
      .replace(/\s*\n\s*/g, ' ').replace(/<br\s*\/?>|<\/(p|div|li|tr|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' ')
      .split('\n').map(L.decodeEntities).filter(Boolean).join('\n');
  };
  /* The part of an email its sender wrote, with line breaks: no quoted replies, no "similar jobs" after a LinkedIn divider. */
  L.mailText = function (m) {
    var t = String(m.body || m.snippet || '').replace(/\r/g, '').replace(/[\u00ad\u034f\u200b-\u200f\ufeff]/g, '').replace(/[‘’]/g, "'").replace(/^[ \t]*>.*$/gm, '');
    var cut = t.search(/^[ \t]*(-{2,} ?original message|(on|pada) [^\n]{5,200}(\n[^\n]{0,80})?(wrote|menulis):)/im);
    if (cut > 20) t = t.slice(0, cut);
    if (/@linkedin\.com$/i.test(m.from || '')) t = t.split(/^-{5,}/m)[0];
    return t.split('\n').map(L.decodeEntities).join('\n').replace(/(https?:\/\/[^\s?#]+)\S*/g, '$1');
  };
  // "If you are not selected..." and "until the position has been filled" describe a possibility, not a decision.
  var HEDGE = /\b(if|unless|until|once|whether|in case|as soon as|should (you|your|we)|jika|apabila|bila|kalau)\b/i;
  function states(sentences, re) {
    return sentences.some(function (s) { var i = s.search(re); return i >= 0 && !HEDGE.test(s.slice(0, i)); });
  }

  /* msg: {subject, snippet, body?, from, fromName, direction:'in'|'out', to:[...]}. body is the whole email text
     when we have it; the 100-character snippet is only the fallback. */
  L.classifyMessage = function (m) {
    var subj = L.decodeEntities(m.subject), short = L.decodeEntities(m.snippet);
    var sentences = L.mailText(m).split(/[.!?]+\s+|\n\s*\n/).map(L.decodeEntities), snip = sentences.join('. ');
    var out = { kind: 'ignore', confidence: 'low', reasons: [] };
    if (m.direction !== 'out' && L.isBulkMail(m)) { out.reasons.push('newsletter or bulk mail'); return out; }
    if (IGNORE.test(subj) || (IGNORE.test(short) && /code/i.test(subj + short) && /security|verification|one[- ]time/i.test(subj + short))) return out;
    if (/email_jobs_application_rejected/.test(m.body || '')) { // LinkedIn says so only in its tracking links
      return { kind: 'rejection', confidence: 'medium', reasons: ['LinkedIn rejection template'] };
    }

    var scores = {}, inBody = {};
    var rejected = states(sentences, RULES.rejection.strong);
    PRIORITY.forEach(function (k) {
      var sc = 0, r = RULES[k];
      inBody[k] = states(sentences, r.body);
      if (r.subj.test(subj)) sc += 3;
      if (k === 'rejection' && rejected) sc += 4;
      else if (inBody[k]) sc += 1;
      if (k === 'interview' && /selected for an interview|if you are selected|be selected for an interview/i.test(snip)) sc = Math.max(0, sc - 1);
      scores[k] = sc;
    });
    // a rejection that opens with "thank you for applying" is still a rejection
    if (rejected) { scores.confirmation = 0; scores.interview = 0; scores.assessment = 0; }
    // confirmation wording must not be read as a strong offer/interview signal
    if (scores.confirmation >= 3 && scores.interview <= 1) scores.interview = 0;
    if (scores.confirmation >= 3 && scores.offer < 3) scores.offer = 0;

    var best = null;
    PRIORITY.forEach(function (k) { if (scores[k] > 0 && (best === null || scores[k] > scores[best])) best = k; });
    if (m.direction === 'out') {
      if (/\b(application|applying|apply|cv|resume|cover letter)\b/i.test(subj + ' ' + snip) && !best) {
        out.kind = 'applied_sent'; out.confidence = 'medium'; out.reasons.push('sent application');
        return out;
      }
      if (!best) return out;
      out.kind = 'outbound_reply'; out.confidence = 'low'; return out;
    }
    if (!best) {
      var personal = !L.isAtsSender(m.from) && !/no-?reply|noreply|notification/i.test(m.from || '');
      if (personal && /recruiter|talent acquisition|hiring manager|your (profile|background|application)|opportunity at|role at/i.test(subj + ' ' + (short || snip.slice(0, 200)))) {
        out.kind = 'recruiter'; out.confidence = 'medium'; out.reasons.push('personal sender with hiring wording');
      }
      return out;
    }
    var others = PRIORITY.filter(function (k) { return k !== best && scores[k] >= 2; });
    var margin = scores[best] - Math.max.apply(null, [0].concat(PRIORITY.filter(function (k) { return k !== best; }).map(function (k) { return scores[k]; })));
    out.kind = best;
    if (scores[best] >= 3 && margin >= 2 && !others.length) out.confidence = 'high';
    else if (scores[best] >= 1 && margin >= 1) out.confidence = 'medium';
    else out.confidence = 'low';
    // Only high confidence changes a status by itself, so it takes more than a subject line, and no mixed message.
    var subjectOnly = best !== 'confirmation' && !inBody[best] && !(best === 'rejection' && rejected);
    if (out.confidence === 'high' && (subjectOnly || (rejected && RULES.interview.subj.test(subj)))) out.confidence = 'medium';
    out.reasons.push('scores ' + JSON.stringify(scores));
    return out;
  };

  // ---------------------------------------------------------------- Gmail link
  /* The conversation in the right mailbox. ?authuser=<address> is Google's own account selector: it picks that account among
     several signed in to the browser, and asks to sign in when it is not. (/u/<address>/ is not reliable: Gmail answers it with a 404.)
     Without an address Gmail opens whichever account is first. Gmail cannot link to one message inside a conversation. */
  L.gmailUrl = function (account, threadId) {
    if (!threadId) return '';
    var who = /^[^\s@/?#]+@[^\s@/?#]+$/.test(account || '') ? '?authuser=' + encodeURIComponent(account) : '';
    return 'https://mail.google.com/mail/' + who + '#all/' + encodeURIComponent(threadId);
  };

  // ---------------------------------------------------------------- Gmail search query
  L.buildGmailQuery = function (opts) {
    opts = opts || {};
    var ats = ['greenhouse-mail.io', 'ashbyhq.com', 'lever.co', 'smartrecruiters.com', 'teamtailor-mail.com',
      'workablemail.com', 'workable.com', 'recruitee.com', 'breezy.hr', 'jobvite.com', 'icims.com',
      'myworkday.com', 'bamboohr.com', 'hrmanagement.com', 'pinpointhq.com', 'personio.de', 'jazzhr.com'];
    var phrases = ['"thank you for applying"', '"thanks for applying"', '"your application"', '"received your application"',
      '"application for"', '"regret to inform"', '"not moving forward"', '"interview"', '"assessment"',
      '"coding challenge"', '"take-home"', '"next steps"', '"candidacy"', '"job offer"', '"offer letter"',
      '"talent acquisition"', '"recruiter"', 'lamaran', 'lamaranmu', 'wawancara', 'psikotes', 'melamar'];
    var q = '-category:promotions -category:social -from:newsletters-noreply@linkedin.com -in:spam ' +
      '(from:(' + ats.join(' OR ') + ') OR ' + phrases.join(' OR ') + ' OR (in:sent (application OR applying OR resume OR CV)))';
    if (opts.after) q += ' after:' + opts.after;
    return q;
  };
  L.gmailAfter = function (d, overlapDays) {
    var t = new Date(d.getTime() - (overlapDays || 2) * 86400000);
    return L.dayKey(t).replace(/-/g, '/');
  };

  // ---------------------------------------------------------------- status planning
  var KIND_TARGET = {
    rejection: { status: 'Rejected', stage: 'Rejected', milestone: 'rejected' },
    interview: { status: 'Interviewing', stage: 'Interview Scheduled', milestone: 'interview' },
    assessment: { status: 'Assessment', stage: 'Technical Assessment', milestone: 'assessment' },
    offer: { status: 'Offer', stage: 'Offer Received', milestone: 'offer' }
  };
  var GHOSTED = 'No Response / Ghosted';
  /* Set by hand, so email sync must not change it. Jobs added from Discoveries stay open to email until their status is edited. */
  L.statusLocked = function (app) {
    var manual = L.parseJSON(app.manual_fields, []);
    return manual.indexOf('status') >= 0 || manual.indexOf('stage') >= 0 || (app.status_source === 'manual' && !app.discovery_id);
  };
  var RANK = { Active: 1, Interviewing: 3, Assessment: 2, Offer: 5, Hired: 6 };

  L.milestonesFor = function (app) {
    var set = {};
    L.parseJSON(app.milestones, []).forEach(function (m) { set[m] = 1; });
    var s = app.status;
    if (s === 'Interviewing') { set.response = 1; set.interview = 1; }
    if (s === 'Assessment') { set.response = 1; set.assessment = 1; }
    if (s === 'Offer' || s === 'Hired') { set.response = 1; set.offer = 1; }
    if (s === 'Rejected') { set.response = 1; set.rejected = 1; }
    if (/interview/i.test(app.stage || '')) { set.response = 1; set.interview = 1; }
    return Object.keys(set);
  };

  /* Decide how one classified email changes one application. Returns {patch, activity[], review}. */
  L.planEmailEffect = function (app, m, nowISO) {
    var patch = {}, activity = [], review = '';
    var manual = L.parseJSON(app.manual_fields, []);
    var date = m.date || nowISO;
    var isResponse = ['rejection', 'interview', 'assessment', 'offer', 'recruiter'].indexOf(m.kind) >= 0 && m.confidence !== 'low';
    var lastEmail = L.parseDate(app.last_email_at), mdate = L.parseDate(date);
    if (mdate && (!lastEmail || mdate > lastEmail)) patch.last_email_at = date;
    var ms = L.parseJSON(app.milestones, []).slice();
    function addMs(x) { if (ms.indexOf(x) < 0) ms.push(x); }
    if (isResponse) {
      addMs('response');
      var fr = L.parseDate(app.first_response_at);
      if (mdate && (!fr || mdate < fr)) patch.first_response_at = date;
    }
    var target = KIND_TARGET[m.kind];
    if (target && m.confidence !== 'low') addMs(target.milestone);
    if (target) {
      var cur = app.status || 'Active';
      var statusLocked = L.statusLocked(app);
      var terminal = L.TERMINAL_STATUSES.indexOf(cur) >= 0 && cur !== GHOSTED; // a reply reopens a silent application
      var same = cur === target.status;
      var downgrade = !terminal && RANK[cur] && RANK[target.status] && RANK[target.status] < RANK[cur] && m.kind !== 'rejection';
      if (m.confidence !== 'high') {
        review = 'Email looks like "' + m.kind + '" but is not clear enough to change the status automatically.';
      } else if (same) {
        // nothing to change
      } else if (statusLocked) {
        review = 'Email suggests ' + target.status + ', but the status was set manually. Left unchanged.';
      } else if (terminal) {
        review = 'Email suggests ' + target.status + ', but the application is already ' + cur + '. Left unchanged.';
      } else if (downgrade) {
        // later, lower-ranked emails (for example an assessment reminder after an offer) are logged only
      } else {
        patch.status = target.status; patch.stage = target.stage;
        patch.status_source = 'auto'; patch.last_status_update = date;
        activity.push({ type: 'status_changed', source: 'gmail', summary: (app.company || 'Application') + ': ' + cur + ' to ' + target.status,
          detail: { from: cur, to: target.status, stage: target.stage, message_id: m.message_id } });
        if (m.kind === 'interview' || m.kind === 'assessment') {
          if (!app.next_action && manual.indexOf('next_action') < 0)
            patch.next_action = m.kind === 'interview' ? 'Check the email for the interview time and add it to the schedule' : 'Check the email for the assessment deadline';
        }
      }
    } else if (m.kind === 'confirmation') {
      if ((app.stage === 'Applied' || !app.stage) && !L.statusLocked(app)) {
        patch.stage = 'Application Received'; patch.last_status_update = app.last_status_update || date;
      }
    } else if (m.kind === 'recruiter' && m.confidence !== 'high') {
      review = review || 'Possible recruiter message. Confirm it belongs to this application.';
    }
    var prevMs = L.parseJSON(app.milestones, []);
    if (ms.length !== prevMs.length) patch.milestones = ms;
    if (isResponse && m.kind !== 'rejection' && m.kind !== 'interview' && m.kind !== 'assessment' && m.kind !== 'offer') {
      activity.push({ type: 'recruiter_email', source: 'gmail', summary: (app.company || 'Application') + ': message from recruiter', detail: { message_id: m.message_id } });
    } else if (target && !activity.length && m.confidence !== 'low') {
      activity.push({ type: m.kind === 'rejection' ? 'rejection_email' : m.kind + '_email', source: 'gmail',
        summary: (app.company || 'Application') + ': ' + m.kind + ' email', detail: { message_id: m.message_id } });
    }
    return { patch: patch, activity: activity, review: review };
  };

  // ---------------------------------------------------------------- application matching
  L.findApplication = function (apps, m) {
    var isNew = m.isNewApplicationKind;
    // A new confirmation must not disappear into an archived application.
    var live = apps.filter(function (a) { return a.id && !(isNew && L.parseBool(a.archived)); });
    // Job boards reuse one subject, so Gmail threads unrelated employers together.
    var threads = isNew && isBoard(m.from) ? [] : live.filter(function (a) { return L.parseJSON(a.gmail_threads, []).indexOf(m.thread_id) >= 0; });
    var company = L.normCompany(m.company);
    var pool = threads.length ? threads : (company ? live.filter(function (a) { return L.normCompany(a.company) === company; }) : []);
    if (!pool.length) return { app: null, ambiguous: false };
    if (m.title) {
      var best = null, bs = 0;
      pool.forEach(function (a) { var s = L.titleSimilarity(a.title, m.title); if (s > bs) { bs = s; best = a; } });
      if (best && bs >= 0.5) return { app: best, ambiguous: false };
      if (threads.length === 1 && !isNew) return { app: threads[0], ambiguous: false };
      var current = pool.filter(function (a) { return !L.parseBool(a.archived); });
      if (!isNew && current.length === 1 && !current[0].title) return { app: current[0], ambiguous: false };
      return { app: null, ambiguous: false };
    }
    var open = pool.filter(function (a) { return !L.parseBool(a.archived); });
    var cand = open.length ? open : pool;
    if (cand.length === 1) return { app: cand[0], ambiguous: false };
    if (m.kind === 'confirmation' || m.kind === 'applied_sent') {
      cand = cand.slice().sort(function (a, b) { return String(b.applied_at).localeCompare(String(a.applied_at)); });
      return { app: cand[0], ambiguous: false };
    }
    return { app: null, ambiguous: true };
  };

  /* Pure reducer. apps: current Applications (objects). msgs: classified, deduplicated email records
     sorted oldest first. Returns what to write; the caller performs the writes. */
  L.reduceEmails = function (apps, msgs, opts) {
    opts = opts || {};
    var nowISO = opts.nowISO || L.toISO(new Date());
    var work = {}; apps.forEach(function (a) { work[a.id] = Object.assign({}, a); });
    var discs = (opts.discoveries || []).map(function (d) { return Object.assign({}, d); });
    var created = {}, touched = {}, activity = [], emailRows = [], discoveryPatches = {};
    function allApps() { return Object.keys(work).map(function (k) { return work[k]; }); }
    function addActivity(a, ref) {
      activity.push({ id: L.makeId('act'), ts: nowISO, type: a.type, source: a.source || 'gmail', ref_type: a.ref_type || 'application',
        ref_id: ref || '', summary: a.summary, detail: a.detail || {} });
    }
    msgs.forEach(function (m) {
      if (m.kind === 'ignore' || m.kind === 'outbound_reply') return;
      var rec = {
        message_id: m.message_id, thread_id: m.thread_id, app_id: '', date: m.date, direction: m.direction, from: m.from,
        subject: m.subject, snippet: (m.snippet || '').slice(0, 160), kind: m.kind, confidence: m.confidence,
        company_guess: m.company || '', title_guess: m.title || '', review: false, view_url: m.view_url || ''
      };
      var isNewKind = m.kind === 'confirmation' || m.kind === 'applied_sent';
      var match = L.findApplication(allApps(), Object.assign({}, m, { isNewApplicationKind: isNewKind }));
      var app = match.app;
      if (!app && isNewKind && m.company) {
        var id = L.makeId('app');
        var reasons = [];
        if (m.companyConfidence === 'low') reasons.push('Company was guessed from the sender address');
        app = {
          id: id, company: m.company, title: m.title || '', location: '', work_arrangement: '', employment_type: '', salary: '',
          description: '', job_url: '', apply_url: '', source: m.sourceLabel || 'Gmail', applied_at: m.date,
          status: 'Active', stage: m.kind === 'applied_sent' ? 'Applied' : 'Application Received', status_source: 'auto',
          last_status_update: m.date, last_email_at: m.date, first_response_at: '', milestones: [], recruiter_name: '',
          recruiter_contact: '', next_action: '', follow_up_date: '', events: [], notes: '', documents: [], tags: [], skills: '',
          archived: false, discovery_id: '', gmail_threads: [m.thread_id], manual_fields: [], needs_review: reasons.length > 0,
          review_reason: reasons.join('. '), created_by: 'gmail', created_at: nowISO, updated_at: nowISO, logo_url: ''
        };
        var disc = L.matchDiscovery(discs, m);
        if (disc) { // the scheduled search found this job: carry its details over and close the loop
          app = Object.assign(L.applicationFromDiscovery(disc, nowISO), {
            id: id, applied_at: m.date, stage: app.stage, status_source: 'auto', last_status_update: m.date,
            last_email_at: m.date, gmail_threads: [m.thread_id], created_by: 'gmail', needs_review: false, review_reason: ''
          });
          reasons = [];
          disc.status = 'Applied'; disc.application_id = id;
          discoveryPatches[disc.id] = { status: 'Applied', application_id: id, updated_at: nowISO };
          addActivity({ type: 'discovery_applied', source: 'gmail', ref_type: 'discovery', summary: 'Applied (confirmed by email): ' + disc.company + ' · ' + disc.title,
            detail: { application_id: id, message_id: m.message_id } }, disc.id);
        }
        work[id] = app; created[id] = true; touched[id] = true;
        addActivity({ type: 'application_detected', source: 'gmail', summary: 'New application detected: ' + app.company + (app.title ? ' · ' + app.title : ''),
          detail: { message_id: m.message_id, thread_id: m.thread_id, discovery_id: disc ? disc.id : '' } }, id);
        rec.app_id = id; rec.review = reasons.length > 0;
        emailRows.push(rec);
        return;
      }
      if (!app) {
        rec.review = m.kind !== 'applied_sent'; // a confirmation lands here only when no company could be read
        emailRows.push(rec);
        return;
      }
      rec.app_id = app.id;
      var manual = L.parseJSON(app.manual_fields, []);
      var effect = L.planEmailEffect(app, m, nowISO);
      var patch = effect.patch;
      // never touch manually edited fields
      Object.keys(patch).forEach(function (k) { if (manual.indexOf(k) >= 0 && ['last_email_at', 'first_response_at', 'milestones'].indexOf(k) < 0) delete patch[k]; });
      var threads = L.parseJSON(app.gmail_threads, []);
      if (threads.indexOf(m.thread_id) < 0) { threads = threads.concat([m.thread_id]); patch.gmail_threads = threads; }
      if (!app.title && m.title && manual.indexOf('title') < 0) patch.title = m.title;
      if (effect.review) {
        patch.needs_review = true; patch.review_reason = effect.review; rec.review = true;
        addActivity({ type: 'review_flagged', source: 'gmail', summary: (app.company || 'Application') + ': needs review. ' + effect.review, detail: { message_id: m.message_id } }, app.id);
      }
      if (Object.keys(patch).length) { patch.updated_at = nowISO; work[app.id] = Object.assign({}, app, patch); touched[app.id] = true; }
      effect.activity.forEach(function (a) { addActivity(a, app.id); });
      emailRows.push(rec);
    });
    var newApps = [], patches = {};
    Object.keys(touched).forEach(function (id) {
      if (created[id]) newApps.push(work[id]);
      else {
        var before = apps.find(function (a) { return a.id === id; }), diff = {};
        Object.keys(work[id]).forEach(function (k) { if (k !== '_row' && JSON.stringify(work[id][k]) !== JSON.stringify(before[k])) diff[k] = work[id][k]; });
        if (Object.keys(diff).length) patches[id] = diff;
      }
    });
    return { newApps: newApps, patches: patches, activity: activity, emailRows: emailRows, discoveryPatches: discoveryPatches };
  };

  // ---------------------------------------------------------------- discoveries
  L.discoveriesToExpire = function (list, now) {
    return list.filter(function (d) {
      if (d.status !== 'New' && d.status !== 'Saved') return false;
      var end = L.endOfDay(d.deadline);
      return end && end < now;
    });
  };
  L.applicationFromDiscovery = function (d, nowISO) {
    return {
      id: L.makeId('app'), company: d.company, title: d.title, location: d.location || '', work_arrangement: d.work_arrangement || '',
      employment_type: d.employment_type || '', salary: d.salary || '', description: d.description || '', job_url: d.source_url || '',
      apply_url: d.apply_url || '', source: 'Job discovery', applied_at: nowISO, status: 'Active', stage: 'Applied', status_source: 'manual',
      last_status_update: nowISO, last_email_at: '', first_response_at: '', milestones: [], recruiter_name: '', recruiter_contact: '',
      next_action: '', follow_up_date: '', events: [], notes: '', documents: [], tags: [], skills: d.skills || '', archived: false,
      discovery_id: d.id, gmail_threads: [], manual_fields: [], needs_review: false, review_reason: '', created_by: 'manual',
      created_at: nowISO, updated_at: nowISO, logo_url: d.logo_url || ''
    };
  };
  L.findDuplicateApplication = function (apps, company, title) {
    var c = L.normCompany(company);
    return apps.find(function (a) {
      return L.normCompany(a.company) === c && !L.parseBool(a.archived) && L.titleSimilarity(a.title, title) >= 0.8;
    }) || null;
  };

  // ---------------------------------------------------------------- filter / sort
  L.sortApps = function (list, key) {
    var f = {
      newest: function (a, b) { return String(b.applied_at).localeCompare(String(a.applied_at)); },
      oldest: function (a, b) { return String(a.applied_at).localeCompare(String(b.applied_at)); },
      updated: function (a, b) { return String(b.updated_at || b.last_status_update).localeCompare(String(a.updated_at || a.last_status_update)); },
      company: function (a, b) { return String(a.company).localeCompare(String(b.company)); }
    }[key] || null;
    return f ? list.slice().sort(f) : list.slice();
  };
  L.filterApps = function (list, f) {
    f = f || {};
    var q = String(f.q || '').toLowerCase().trim();
    var from = f.from ? L.parseDate(f.from) : null, to = f.to ? L.endOfDay(f.to) : null;
    return list.filter(function (a) {
      var arch = L.parseBool(a.archived);
      if (f.archived === 'only' ? !arch : (f.archived === 'include' ? false : arch)) return false;
      if (f.status && a.status !== f.status) return false;
      if (f.company && L.normCompany(a.company) !== L.normCompany(f.company)) return false;
      if (f.location && String(a.location).toLowerCase().indexOf(String(f.location).toLowerCase()) < 0) return false;
      if (f.arrangement && a.work_arrangement !== f.arrangement) return false;
      if (f.employment && a.employment_type !== f.employment) return false;
      if (f.tag && L.parseList(a.tags).map(function (t) { return t.toLowerCase(); }).indexOf(String(f.tag).toLowerCase()) < 0) return false;
      if (from || to) { var d = L.parseDate(a.applied_at); if (!d) return false; if (from && d < from) return false; if (to && d > to) return false; }
      if (q && (a.company + ' ' + a.title + ' ' + a.location + ' ' + a.tags).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  };
  L.sortDiscoveries = function (list, key) {
    var num = function (v) { var n = parseFloat(v); return isNaN(n) ? -1 : n; };
    var f = {
      score: function (a, b) { return num(b.match_score) - num(a.match_score); },
      newest: function (a, b) { return String(b.discovered_at).localeCompare(String(a.discovered_at)); },
      oldest: function (a, b) { return String(a.discovered_at).localeCompare(String(b.discovered_at)); },
      updated: function (a, b) { return String(b.updated_at || b.discovered_at).localeCompare(String(a.updated_at || a.discovered_at)); },
      deadline: function (a, b) {
        var da = L.endOfDay(a.deadline), db = L.endOfDay(b.deadline);
        if (da && db) return da - db; if (da) return -1; if (db) return 1; return 0;
      }
    }[key];
    return f ? list.slice().sort(f) : list.slice();
  };
  L.filterDiscoveries = function (list, f) {
    f = f || {};
    var q = String(f.q || '').toLowerCase().trim();
    var minScore = f.minScore ? parseFloat(f.minScore) : 0;
    var from = f.from ? L.parseDate(f.from) : null, to = f.to ? L.endOfDay(f.to) : null;
    return list.filter(function (d) {
      if (f.status ? d.status !== f.status : false) return false;
      if (!f.status && !f.showDismissed && (d.status === 'Dismissed')) return false;
      if (minScore && !(parseFloat(d.match_score) >= minScore)) return false;
      if (f.company && L.normCompany(d.company) !== L.normCompany(f.company)) return false;
      if (f.location && String(d.location).toLowerCase().indexOf(String(f.location).toLowerCase()) < 0) return false;
      if (f.arrangement && d.work_arrangement !== f.arrangement) return false;
      if (f.employment && d.employment_type !== f.employment) return false;
      if (from || to) { var x = L.parseDate(d.discovered_at); if (!x) return false; if (from && x < from) return false; if (to && x > L.endOfDay(L.dayKey(to))) return false; }
      if (f.deadlineBefore) { var dl = L.endOfDay(d.deadline); if (!dl || dl > L.endOfDay(f.deadlineBefore)) return false; }
      if (q && (d.company + ' ' + d.title + ' ' + d.skills + ' ' + d.location).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  };

  // ---------------------------------------------------------------- analytics
  L.windowStart = function (days, now) { return days > 0 ? new Date(now.getTime() - days * 86400000) : null; };
  L.periodApps = function (apps, days, now) {
    var start = L.windowStart(days, now);
    return apps.filter(function (a) {
      var d = L.parseDate(a.applied_at);
      if (!d) return false;
      return (!start || d >= start) && d <= new Date(now.getTime() + 60000);
    });
  };
  L.median = function (arr) {
    if (!arr.length) return null;
    var s = arr.slice().sort(function (a, b) { return a - b; }), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };
  L.computeMetrics = function (apps, days, now) {
    var per = L.periodApps(apps, days, now);
    var total = per.length, c = { response: 0, interview: 0, assessment: 0, offer: 0, rejected: 0 }, delays = [];
    per.forEach(function (a) {
      var ms = L.milestonesFor(a);
      ['response', 'interview', 'assessment', 'offer', 'rejected'].forEach(function (k) { if (ms.indexOf(k) >= 0) c[k]++; });
      var fr = L.parseDate(a.first_response_at), ap = L.parseDate(a.applied_at);
      if (fr && ap && fr >= ap) delays.push((fr - ap) / 86400000);
    });
    var open = apps.filter(function (a) { return !L.parseBool(a.archived) && L.OPEN_STATUSES.indexOf(a.status) >= 0; }).length;
    var rate = function (n) { return total ? n / total : null; };
    var weeks = days > 0 ? days / 7 : (function () {
      var ds = per.map(function (a) { return L.parseDate(a.applied_at); }).filter(Boolean);
      if (!ds.length) return 0;
      return Math.max(1, (now - Math.min.apply(null, ds.map(Number))) / 86400000 / 7);
    })();
    return {
      total: total, active: open, interviews: c.interview, assessments: c.assessment, offers: c.offer, rejections: c.rejected,
      responded: c.response, responseRate: rate(c.response), interviewRate: rate(c.interview), rejectionRate: rate(c.rejected),
      offerRate: rate(c.offer), medianDaysToResponse: L.median(delays), respondedWithDate: delays.length,
      perWeek: weeks ? total / weeks : null
    };
  };
  L.activitySeries = function (apps, days, now) {
    var per = L.periodApps(apps, days, now);
    if (!per.length && days === 0) return [];
    var spanDays = days > 0 ? days : Math.max(1, Math.ceil((now - Math.min.apply(null, per.map(function (a) { return +L.parseDate(a.applied_at); }))) / 86400000) + 1);
    var weekly = spanDays > 45, buckets = [], map = {};
    var startDay = new Date(now.getTime() - (spanDays - 1) * 86400000);
    if (!weekly) {
      for (var i = 0; i < spanDays; i++) { var d = new Date(startDay.getTime() + i * 86400000), k = L.dayKey(d); map[k] = { label: k, count: 0 }; buckets.push(map[k]); }
    } else {
      var n = Math.ceil(spanDays / 7);
      for (var j = 0; j < n; j++) { var ws = new Date(now.getTime() - (n - 1 - j) * 7 * 86400000); var key = 'w' + j; map[key] = { label: 'Week of ' + L.dayKey(new Date(ws.getTime() - 6 * 86400000)), count: 0, from: ws.getTime() - 7 * 86400000, to: ws.getTime() }; buckets.push(map[key]); }
    }
    per.forEach(function (a) {
      var dt = L.parseDate(a.applied_at);
      if (!weekly) { var b = map[L.dayKey(dt)]; if (b) b.count++; }
      else { for (var x = 0; x < buckets.length; x++) { if (dt.getTime() > buckets[x].from && dt.getTime() <= buckets[x].to) { buckets[x].count++; break; } } }
    });
    return buckets;
  };
  L.pipelineCounts = function (apps) {
    var live = apps.filter(function (a) { return !L.parseBool(a.archived); });
    return L.PRIMARY.map(function (s) { return { status: s, count: live.filter(function (a) { return a.status === s; }).length }; });
  };
  L.upcomingEvents = function (apps, now, limit) {
    var out = [];
    apps.forEach(function (a) {
      if (L.parseBool(a.archived)) return;
      L.parseJSON(a.events, []).forEach(function (e) {
        var d = L.parseDate(e.start || e.deadline);
        if (d && d >= now) out.push({ app: a, event: e, when: d });
      });
      var fu = L.endOfDay(a.follow_up_date);
      if (fu && fu >= now && L.OPEN_STATUSES.indexOf(a.status) >= 0) out.push({ app: a, event: { type: 'follow-up', title: 'Follow up' }, when: L.parseDate(a.follow_up_date) });
    });
    out.sort(function (a, b) { return a.when - b.when; });
    return limit ? out.slice(0, limit) : out;
  };

  // ---------------------------------------------------------------- email enrichment (moved from the page so the sync script can use it)
  var ATS_LABEL = { 'ashbyhq.com': 'Ashby', 'lever.co': 'Lever', 'greenhouse-mail.io': 'Greenhouse', 'smartrecruiters.com': 'SmartRecruiters', 'teamtailor-mail.com': 'Teamtailor', 'workablemail.com': 'Workable', 'workable.com': 'Workable', 'recruitee.com': 'Recruitee', 'breezy.hr': 'Breezy' };
  L.sourceLabel = function (email) {
    var d = String(email || '').split('@')[1] || '';
    var keys = Object.keys(ATS_LABEL);
    for (var i = 0; i < keys.length; i++) if (d === keys[i] || d.endsWith('.' + keys[i])) return 'Gmail · ' + ATS_LABEL[keys[i]];
    return 'Gmail';
  };
  /* n: {message_id, thread_id, date, direction, from, fromName, to, subject, snippet, view_url}. Returns null for mail to skip. */
  L.enrichMessage = function (n) {
    var c = L.classifyMessage(n);
    if (c.kind === 'ignore' || c.kind === 'outbound_reply') return null;
    var co = L.extractCompany(n);
    return Object.assign({}, n, { kind: c.kind, confidence: c.confidence, company: co.name, companyConfidence: co.confidence,
      title: L.extractTitle(n), sourceLabel: n.direction === 'out' ? 'Gmail · sent' : L.sourceLabel(n.from) });
  };

  // ---------------------------------------------------------------- follow-up helpers (Job Desk on Pages)
  L.GHOST_DAYS = 60;
  /* Stage to show after a status change: keep the current stage if it belongs to the new status. */
  L.defaultStageFor = function (status, stage) {
    if (stage && L.STAGE_TO_PRIMARY[stage] === status) return stage;
    return { Active: 'Under Review', Interviewing: 'Interview Scheduled', Assessment: 'Technical Assessment', Offer: 'Offer Received' }[status] || status;
  };
  /* Latest sign of life on an application: applied, last email, or last status change. */
  L.lastActivityAt = function (a) {
    var ds = [a.applied_at, a.last_email_at, a.last_status_update].map(L.parseDate).filter(Boolean);
    return ds.length ? new Date(Math.max.apply(null, ds.map(Number))) : null;
  };
  /* Active applications with no news for GHOST_DAYS. The daily sync marks them as ghosted. */
  L.ghostCandidates = function (apps, now) {
    var cutoff = now.getTime() - L.GHOST_DAYS * 86400000;
    return apps.filter(function (a) {
      if (L.parseBool(a.archived) || a.status !== 'Active') return false;
      var last = L.lastActivityAt(a);
      return !!last && last.getTime() < cutoff;
    });
  };
  /* Drops any manual lock on the status: the machine set this one, so a reply may change it again. */
  L.ghostPatch = function (app, nowISO) {
    return { status: GHOSTED, stage: GHOSTED, status_source: 'auto', last_status_update: nowISO, updated_at: nowISO,
      manual_fields: L.parseJSON(app.manual_fields, []).filter(function (k) { return k !== 'status' && k !== 'stage'; }) };
  };
  /* The status an email of this kind points to, '' when none. */
  L.statusForKind = function (kind) { return KIND_TARGET[kind] ? KIND_TARGET[kind].status : ''; };
  /* The status an unclear email pointed to, read back from the review reason it left. */
  L.suggestedStatus = function (reason) {
    var r = /suggests (\w+)/.exec(reason || ''), k = /looks like "(\w+)"/.exec(reason || '');
    return r ? r[1] : (k ? L.statusForKind(k[1]) : '');
  };
  /* Flagged for the person. A missing job title alone is not worth asking about (rows from before that rule still carry it). */
  L.needsReview = function (app) {
    return L.parseBool(app.needs_review) && app.review_reason !== 'Job title was not in the email';
  };
  /* A confirmation email for a job the scheduled search found: same company, and a similar title
     (or no title in the email and only one open discovery at that company). */
  L.matchDiscovery = function (discs, m) {
    var company = L.normCompany(m.company);
    if (!company) return null;
    var open = (discs || []).filter(function (d) {
      return (d.status === 'New' || d.status === 'Saved') && L.normCompany(d.company) === company;
    });
    if (!open.length) return null;
    if (!m.title) return open.length === 1 ? open[0] : null;
    var best = null, bs = 0;
    open.forEach(function (d) { var s = L.titleSimilarity(d.title, m.title); if (s > bs) { bs = s; best = d; } });
    return bs >= 0.5 ? best : null;
  };
  /* Everything the Today screen shows, from the loaded tabs. */
  L.todayDigest = function (data, now) {
    var apps = data.apps || [], live = apps.filter(function (a) { return !L.parseBool(a.archived); });
    var minScore = parseFloat((data.settings || []).reduce(function (v, s) { return s.key === 'min_match_score' ? s.value : v; }, '')) || L.MIN_MATCH;
    var weekAgo = now.getTime() - 7 * 86400000;
    var rank = { Offer: 0, Interviewing: 1, Assessment: 2 };
    return {
      reviewApps: live.filter(L.needsReview),
      reviewEmails: (data.emails || []).filter(function (e) { return L.parseBool(e.review) && !e.app_id; }),
      upcoming: L.upcomingEvents(live, now, 8),
      inMotion: live.filter(function (a) { return rank[a.status] !== undefined; })
        .sort(function (a, b) { return rank[a.status] - rank[b.status] || String(b.last_status_update).localeCompare(String(a.last_status_update)); }),
      newDiscoveries: (data.discs || []).filter(function (d) { return d.status === 'New' && parseFloat(d.match_score) >= minScore; })
        .sort(function (a, b) { return parseFloat(b.match_score) - parseFloat(a.match_score); }),
      recentChanges: (data.activity || []).filter(function (x) {
        var t = L.parseDate(x.ts); return x.type === 'status_changed' && t && t.getTime() >= weekAgo;
      }).sort(function (a, b) { return String(b.ts).localeCompare(String(a.ts)); })
    };
  };

  root.JT = L;
})(globalThis);
