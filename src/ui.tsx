import type { ReactNode } from 'react';
import { JT, type Activity, type Email } from './core';
import { useDesk } from './desk';

// ------------------------------------------------------------------ time: the sheet stores +07:00, so labels are always Jakarta time
const TZ = 'Asia/Jakarta';
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o });
const fWeekDay = fmt({ weekday: 'short', day: 'numeric' });
const fTime = fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const fDate = fmt({ day: 'numeric', month: 'short' });
const fDateYear = fmt({ day: 'numeric', month: 'short', year: 'numeric' });

export const time = (d: Date) => fTime.format(d);

const dayDiff = (d: Date, now: Date) =>
  Math.round((Date.parse(JT.dayKey(d)) - Date.parse(JT.dayKey(now))) / 86400000);

export function dayLabel(d: Date, now: Date) {
  const n = dayDiff(d, now);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  if (Math.abs(n) < 7) return fWeekDay.format(d);
  return (JT.dayKey(d).slice(0, 4) === JT.dayKey(now).slice(0, 4) ? fDate : fDateYear).format(d);
}
/** Day plus clock time, for things that happened at a moment. */
export const stamp = (d: Date, now: Date) => dayLabel(d, now) + ' ' + time(d);
export const daysSince = (d: Date | null, now: Date) => (d ? Math.max(0, Math.floor((now.getTime() - d.getTime()) / 86400000)) : null);
/** "Today", "Yesterday", "12 days ago". */
export function ago(d: Date | null, now: Date) {
  if (!d) return '';
  const n = -dayDiff(d, now);
  return n <= 1 ? dayLabel(d, now) : n + ' days ago';
}
export const pct = (v: number | null) => (v == null ? '–' : Math.round(v * 100) + '%');
export const plural = (n: number, one: string, many = one + 's') => n + ' ' + (n === 1 ? one : many);

// ------------------------------------------------------------------ icons: one 24px grid, round caps, 2px stroke
const PATHS: Record<string, ReactNode> = {
  dashboard: <><rect x="3.5" y="3.5" width="7" height="9" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="5" rx="1.5" /><rect x="13.5" y="11.5" width="7" height="9" rx="1.5" /><rect x="3.5" y="15.5" width="7" height="5" rx="1.5" /></>,
  applications: <><rect x="3" y="7.5" width="18" height="12.5" rx="2" /><path d="M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5M3 13h18" /></>,
  discoveries: <><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></>,
  arrow: <path d="M5 12h13M13 7l5 5-5 5" />,
  back: <path d="M19 12H6M11 7l-5 5 5 5" />,
  chevron: <path d="M6 9.5l6 6 6-6" />,
  sync: <path d="M19 9.5A7.5 7.5 0 0 0 5.4 8M5 4v4.5h4.5M5 14.5A7.5 7.5 0 0 0 18.6 16M19 20v-4.5h-4.5" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 7.5l8.5 6 8.5-6" /></>,
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 2.5V6.5M16 2.5V6.5" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  list: <path d="M8.5 6H20M8.5 12H20M8.5 18H20M4 6h.01M4 12h.01M4 18h.01" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  person: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c.6-3.8 3.7-6 7.5-6s6.9 2.2 7.5 6" /></>,
  archive: <><rect x="3" y="4" width="18" height="5" rx="1.5" /><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  undo: <path d="M8.5 6L4.5 10l4 4M4.5 10H14a5 5 0 0 1 0 10h-3" />,
  edit: <path d="M4.5 19.5l1-4.5L16 4.5l3.5 3.5L9 18.5z" />,
};
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>
  );
}

// ------------------------------------------------------------------ status: a colour, a word and a shape of its own, never colour alone
const MARKS: Record<string, ReactNode> = {
  'Active': <circle cx="6" cy="6" r="4.25" fill="none" stroke="currentColor" strokeWidth="2.5" />,
  'Interviewing': <circle cx="6" cy="6" r="5.25" fill="currentColor" />,
  'Assessment': <path d="M6 .5L11.5 6 6 11.5.5 6z" fill="currentColor" />,
  'Offer': <rect x="1" y="1" width="10" height="10" rx="1.5" fill="currentColor" />,
  'Hired': <path d="M6 .5l5.5 11H.5z" fill="currentColor" />,
  'Rejected': <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />,
  'Withdrawn': <path d="M6 1.5L10.5 6 6 10.5 1.5 6z" fill="none" stroke="currentColor" strokeWidth="2" />,
  'On Hold': <path d="M3.5 2v8M8.5 2v8" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" />,
  'No Response / Ghosted': <rect x="1.75" y="1.75" width="8.5" height="8.5" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />,
  'Position Closed': <path d="M1.5 6h9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />,
};
const SHORT: Record<string, string> = { 'No Response / Ghosted': 'Ghosted', 'Position Closed': 'Closed' };
export const shortStatus = (s: string) => SHORT[s] || s || 'No status';

function StatusMark({ status }: { status: string }) {
  return (
    <svg className="mark" width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
      {MARKS[status] || <circle cx="6" cy="6" r="2" fill="currentColor" />}
    </svg>
  );
}

export function Pill({ status }: { status: string }) {
  return <span className="pill" data-status={status}><StatusMark status={status} />{shortStatus(status)}</span>;
}

/** The same label as a dropdown: pick a status and it is saved. */
export function StatusSelect({ status, label, onChange }: { status: string; label: string; onChange: (status: string) => void }) {
  return (
    <span className="pill pill-select" data-status={status}>
      <StatusMark status={status} />
      <select value={status} aria-label={label} onChange={(e) => onChange(e.target.value)}>
        {!JT.PRIMARY.includes(status) && <option value={status}>{shortStatus(status)}</option>}
        {JT.PRIMARY.map((s) => <option key={s} value={s}>{shortStatus(s)}</option>)}
      </select>
      <Icon name="chevron" size={12} />
    </span>
  );
}

// ------------------------------------------------------------------ proof: the email behind an automatic change
export function proofEmail(a: Activity, emails: Email[]): Email | null {
  const id = JT.parseJSON<{ message_id?: string }>(a.detail, {}).message_id;
  return id ? emails.find((e) => e.message_id === id) || null : null;
}

/** Gmail link for an email, in the mailbox the sync reads: the browser may be signed in to several accounts. Built from the thread, so older rows work too. */
export function emailUrl(e: Email, account?: string): string {
  return JT.gmailUrl(account, e.thread_id) || e.view_url;
}

/** A link to the email. A plain click shows its text in a dialog; Ctrl, Cmd, Shift or middle click still goes to Gmail in a new tab. */
export function EmailLink({ email, className, title, children }: { email: Email; className?: string; title?: string; children: ReactNode }) {
  const { data, openEmail } = useDesk();
  return (
    <a className={className} href={emailUrl(email, data.account)} target="_blank" rel="noreferrer" title={title}
      onClick={(e) => { if (e.button === 0 && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) { e.preventDefault(); openEmail(email); } }}>{children}</a>
  );
}

export function ProofLink({ email, label = 'Email' }: { email: Email | null; label?: string }) {
  const { data } = useDesk();
  if (!email) return null;
  return emailUrl(email, data.account)
    ? <EmailLink email={email} className="by" title={email.subject}><Icon name="mail" size={14} />{label}</EmailLink>
    : <span className="by" title={email.subject}><Icon name="mail" size={14} />{label}</span>;
}

/** Why a log row happened: the email that caused it, else who did it. Never blank. */
export function Because({ a, emails }: { a: Activity; emails: Email[] }) {
  const email = proofEmail(a, emails);
  if (email) return <ProofLink email={email} />;
  if (a.source === 'manual') return <span className="by"><Icon name="person" size={14} />You</span>;
  if (a.source === 'scheduler') return <span className="by"><Icon name="discoveries" size={14} />Scheduled search</span>;
  if (a.source === 'auto') return <span className="by"><Icon name="clock" size={14} />No reply for {JT.GHOST_DAYS} days</span>;
  return <span className="by"><Icon name="mail" size={14} />{a.source === 'gmail' ? 'Email sync' : a.source || 'System'}</span>;
}

/** "Interviewing to Offer" from a status_changed row (detail first, summary as the fallback). */
export function statusMove(a: Activity): { from: string; to: string } | null {
  const d = JT.parseJSON<{ from?: string; to?: string }>(a.detail, {});
  if (d.from && d.to) return { from: d.from, to: d.to };
  const m = /: (.+) to (.+)$/.exec(a.summary || '');
  return m ? { from: m[1], to: m[2] } : null;
}

export const companyOf = (a: Activity) => (a.summary || '').split(':')[0];
