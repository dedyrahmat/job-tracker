import type { ReactNode } from 'react';
import { JT, type Activity, type Email } from './core';

// ------------------------------------------------------------------ time: the sheet stores +07:00, so labels are always Jakarta time
const TZ = 'Asia/Jakarta';
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o });
const fWeekDay = fmt({ weekday: 'short', day: 'numeric' });
const fTime = fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const fDate = fmt({ day: 'numeric', month: 'short' });
const fDateYear = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
const fDayNum = fmt({ day: 'numeric' });
const fWeek = fmt({ weekday: 'short' });
const fMonth = fmt({ month: 'short' });

export const time = (d: Date) => fTime.format(d);
export const dayNum = (d: Date) => fDayNum.format(d);
/** "THU DEC" for the band's small line. */
export const signDay = (d: Date) => (fWeek.format(d) + ' ' + fMonth.format(d)).toUpperCase();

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
export const pct = (v: number | null) => (v == null ? '–' : Math.round(v * 100) + '%');

// ------------------------------------------------------------------ pictograms: one 24px grid, square caps, 2.5 stroke
const PATHS: Record<string, ReactNode> = {
  arrow: <path d="M3 12h16M12 5l7 7-7 7" />,
  back: <path d="M21 12H5M12 5l-7 7 7 7" />,
  next: <path d="M5 4l9 8-9 8M14 4v16" />,
  changed: <path d="M19 9a7.5 7.5 0 0 0-13.4-1.6M4 4v5h5M5 15a7.5 7.5 0 0 0 13.4 1.6M20 20v-5h-5" />,
  alert: <path d="M12 3v12M12 18.5v2.5" />,
  discovery: <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" />,
  mail: <><path d="M3 5h18v14H3z" /><path d="M3 6l9 7 9-7" /></>,
  external: <path d="M14 3h7v7M21 3l-9 9M19 14v7H3V5h7" />,
  plus: <path d="M12 4v16M4 12h16" />,
  close: <path d="M5 5l14 14M19 5L5 19" />,
  board: <path d="M3 4h5v16H3zM9.5 4h5v11h-5zM16 4h5v14h-5z" />,
  table: <path d="M3 4h18v16H3zM3 9.5h18M3 15h18M9 9.5V20" />,
  sync: <path d="M19 9a7.5 7.5 0 0 0-13.4-1.6M4 4v5h5M5 15a7.5 7.5 0 0 0 13.4 1.6M20 20v-5h-5" />,
  calendar: <path d="M3 5h18v16H3zM3 10h18M8 2v5M16 2v5" />,
  list: <path d="M3 5h18M3 12h18M3 19h11" />,
  search: <path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L21 21" />,
  person: <path d="M12 3.5a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c.8-4 4-6 8-6s7.2 2 8 6" />,
  archive: <path d="M3 4h18v5H3zM5 9v11h14V9M9.5 13h5" />,
  check: <path d="M4 12.5l5 5L20 6.5" />,
  today: <path d="M3 5h18v16H3zM3 10h18M8 2v5M16 2v5M10 15h4" />,
  gear: <path d="M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3.6-3.6a4 4 0 0 0-5.7-5.7L12 6.3M14 10a4 4 0 0 0-5.7 0l-3.6 3.6a4 4 0 0 0 5.7 5.7l1.6-1.6" />,
};
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, title }: { name: IconName; size?: number; title?: string }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
      strokeLinecap="square" strokeLinejoin="miter" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
      {title && <title>{title}</title>}
      {PATHS[name]}
    </svg>
  );
}

/** Section title with a black pictogram square, as on a terminal sign. */
export function SignTitle({ icon, children, id }: { icon: IconName; children: ReactNode; id?: string }) {
  return <h2 className="sign-title" id={id}><span className="pic"><Icon name={icon} size={16} /></span>{children}</h2>;
}

// ------------------------------------------------------------------ status marks: a distinct shape per status, never colour alone
const MARKS: Record<string, ReactNode> = {
  'Active': <circle cx="6" cy="6" r="4.25" fill="none" stroke="var(--st-active)" strokeWidth="2.5" />,
  'Interviewing': <circle cx="6" cy="6" r="5.25" fill="var(--st-interview)" />,
  'Assessment': <path d="M6 .5L11.5 6 6 11.5.5 6z" fill="var(--st-assess)" />,
  'Offer': <rect x="1" y="1" width="10" height="10" fill="var(--st-offer)" />,
  'Hired': <path d="M6 .5l5.5 11H.5z" fill="var(--st-hired)" />,
  'Rejected': <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" stroke="var(--st-rejected)" strokeWidth="3" />,
  'Withdrawn': <path d="M6 1.5L10.5 6 6 10.5 1.5 6z" fill="none" stroke="var(--st-quiet)" strokeWidth="2" />,
  'On Hold': <path d="M3 1v10M9 1v10" stroke="var(--st-hold)" strokeWidth="3" />,
  'No Response / Ghosted': <rect x="1.75" y="1.75" width="8.5" height="8.5" fill="none" stroke="var(--st-quiet)" strokeWidth="2" />,
  'Position Closed': <path d="M0 6h12" stroke="var(--st-quiet)" strokeWidth="3.5" />,
};
const SHORT: Record<string, string> = { 'No Response / Ghosted': 'Ghosted', 'Position Closed': 'Closed' };
export const shortStatus = (s: string) => SHORT[s] || s || 'No status';

export function StatusMark({ status }: { status: string }) {
  return (
    <svg className="mark" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      {MARKS[status] || <circle cx="6" cy="6" r="2" fill="var(--muted)" />}
    </svg>
  );
}

export function Status({ status, flap }: { status: string; flap?: boolean }) {
  return <span className="status"><StatusMark status={status} /><span className={flap ? 'flap' : undefined}>{shortStatus(status)}</span></span>;
}

// ------------------------------------------------------------------ proof: the email behind an automatic change
export function proofEmail(a: Activity, emails: Email[]): Email | null {
  const id = JT.parseJSON<{ message_id?: string }>(a.detail, {}).message_id;
  return id ? emails.find((e) => e.message_id === id) || null : null;
}

export function ProofLink({ email }: { email: Email | null }) {
  if (!email) return null;
  return email.view_url
    ? <a className="proof" href={email.view_url} target="_blank" rel="noreferrer" title={email.subject}><Icon name="mail" size={14} />Email</a>
    : <span className="proof" title={email.subject}><Icon name="mail" size={14} />Email</span>;
}

/** Why a log row happened: the email that caused it, else who did it. Never blank. */
export function Because({ a, emails }: { a: Activity; emails: Email[] }) {
  const email = proofEmail(a, emails);
  if (email) return <ProofLink email={email} />;
  if (a.source === 'manual') return <span className="by"><Icon name="person" size={14} />You</span>;
  if (a.source === 'scheduler') return <span className="by"><Icon name="discovery" size={14} />Scheduled search</span>;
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
