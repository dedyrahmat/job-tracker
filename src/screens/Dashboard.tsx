import { useMemo, useState, type ReactNode } from 'react';
import { JT, type Activity, type App, type Digest } from '../core';
import { GHOSTED, settingOf, useDesk } from '../desk';
import { NeedsYou } from '../NeedsYou';
import { Because, companyOf, dayLabel, Icon, pct, Pill, plural, shortStatus, stamp, statusMove, time } from '../ui';
import { href } from '../useData';

const PERIODS = [{ v: '30', l: 'Last 30 days' }, { v: '90', l: 'Last 90 days' }, { v: '0', l: 'All time' }];

export function Dashboard() {
  const { data, now } = useDesk();
  const [period, setPeriod] = useState('90');
  const digest = useMemo(() => JT.todayDigest(data, now), [data, now]);
  const m = JT.computeMetrics(data.apps, Number(period), now);
  const counts = JT.pipelineCounts(data.apps);
  const count = (s: string) => counts.find((c) => c.status === s)?.count ?? 0;
  const days = m.medianDaysToResponse == null ? 0 : Math.round(m.medianDaysToResponse);

  return (
    <div className="dashboard">
      <div className="page-head">
        <h1>Dashboard</h1>
        <select className="select-sm" value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Period for the rates">
          {PERIODS.map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}
        </select>
        <a className="btn btn-primary" href={href('applications/new')}><Icon name="plus" size={16} />Add<span className="wide-only">application</span></a>
      </div>

      <ul className="tiles">
        <Tile to={href('applications', { status: 'Active' })} label="Active" value={count('Active')}
          note={m.perWeek == null ? 'Waiting for an answer' : m.perWeek.toFixed(1) + ' applied a week'} />
        <Tile to={href('applications', { status: 'Interviewing' })} label="Interviews" value={count('Interviewing')}
          note={pct(m.interviewRate) + ' got one' + (m.offers ? ', ' + plural(m.offers, 'offer') : '')} />
        <Tile to={href('applications', { status: 'All' })} label="Replies" value={pct(m.responseRate)}
          note={days ? 'After about ' + plural(days, 'day') : `${m.responded} of ${m.total} answered`} />
        <Tile to={href('discoveries')} label="New jobs found" value={data.discs.filter((d) => d.status === 'New').length}
          note={`${digest.newDiscoveries.length} match ${settingOf(data, 'min_match_score') || JT.MIN_MATCH}% or better`} />
      </ul>

      <div className="dash-cols">
        <div className="stack">
          <NeedsYou digest={digest} />
          <RecentChanges />
        </div>
        <Upcoming digest={digest} />
      </div>
    </div>
  );
}

function Tile({ to, label, value, note }: { to: string; label: string; value: ReactNode; note: string }) {
  return <li><a className="card tile" href={to}><span>{label}</span><strong>{value}</strong><small>{note}</small></a></li>;
}

interface Line { key: string; when: Date | null; to: string; name: string; what: string; clock: string }

/** Dated things first, then the next step on anything in motion. */
function Upcoming({ digest }: { digest: Digest }) {
  const { data, now } = useDesk();
  const lines: Line[] = digest.upcoming.map((u, i) => ({
    key: 'u' + i, when: u.when, to: href('applications/' + u.app.id), name: u.app.company,
    what: u.event.type === 'follow-up' ? (u.app.next_action || 'Follow up') : u.event.title, clock: u.event.start ? time(u.when) : '',
  }));
  const soon = now.getTime() + 14 * 86400000;
  for (const d of data.discs) {
    const end = (d.status === 'New' || d.status === 'Saved') && d.deadline ? JT.endOfDay(d.deadline) : null;
    if (end && end >= now && end.getTime() <= soon) lines.push({ key: d.id, when: end, to: href('discoveries/' + d.id), name: d.company, what: 'Last day to apply', clock: '' });
  }
  const dated = new Set(digest.upcoming.map((u) => u.app.id));
  for (const a of digest.inMotion) {
    if (a.next_action && !dated.has(a.id)) lines.push({ key: a.id, when: null, to: href('applications/' + a.id), name: a.company, what: a.next_action, clock: '' });
  }
  lines.sort((a, b) => (a.when?.getTime() ?? Infinity) - (b.when?.getTime() ?? Infinity));

  return (
    <section className="card" aria-labelledby="upcoming">
      <h2 id="upcoming" className="card-title">Upcoming dates</h2>
      {lines.length === 0
        ? <p className="empty">No dates yet. Open an application and add an interview or a deadline.</p>
        : <ul className="rows dates">
            {lines.slice(0, 8).map((l) => (
              <li key={l.key}>
                <a className="row" href={l.to}>
                  <span className="when">{l.when ? dayLabel(l.when, now) : 'To do'}{l.clock && <small>{l.clock}</small>}</span>
                  <span className="row-main"><b>{l.name}</b><span>{l.what}</span></span>
                </a>
              </li>
            ))}
          </ul>}
    </section>
  );
}

const SHOWN = new Set(['status_changed', 'application_detected']);

function RecentChanges() {
  const { data, now, lastSeen } = useDesk();
  const rows = useMemo(() => {
    const at = (a: Activity) => JT.parseDate(a.ts)?.getTime() ?? 0;
    const weekAgo = now.getTime() - 7 * 86400000;
    return data.activity.filter((a) => SHOWN.has(a.type) && at(a) > Math.min(weekAgo, lastSeen?.getTime() ?? weekAgo))
      .sort((a, b) => at(b) - at(a)).slice(0, 8);
  }, [data.activity, lastSeen, now]);

  return (
    <section className="card" aria-labelledby="recent">
      <h2 id="recent" className="card-title">Recent changes<a className="title-link" href={href('activity')}>All activity</a></h2>
      {rows.length === 0
        ? <p className="empty">Nothing changed this week.</p>
        : <ul className="rows">{rows.map((a) => <ChangeRow key={a.id} a={a} fresh={!!lastSeen && (JT.parseDate(a.ts) ?? now) > lastSeen} />)}</ul>}
    </section>
  );
}

function ChangeRow({ a, fresh }: { a: Activity; fresh: boolean }) {
  const { data, run, now, notify } = useDesk();
  const app = data.apps.find((x) => x.id === a.ref_id);
  const move = statusMove(a);
  const when = JT.parseDate(a.ts);
  const latest = data.activity.find((x) => x.ref_id === a.ref_id && x.type === 'status_changed'); // rows arrive newest first
  // Only a change the app made by itself, and only while it still stands.
  const undoable = app && move && a.source !== 'manual' && latest?.id === a.id && app.status === move.to && JT.PRIMARY.includes(move.from);

  async function undo() {
    if (!app || !move) return;
    const stage = JT.parseJSON<{ from_stage?: string }>(a.detail, {}).from_stage || '';
    const changes: Record<string, string> = { status: move.from, stage: JT.STAGES.includes(stage) ? stage : JT.defaultStageFor(move.from) };
    // Not a lock: a later email may still update it, and the silence clock starts again.
    const res = await run({ action: 'updateApplications', items: [{ id: app.id, changes,
      restore: { manual_fields: JT.parseJSON<string[]>(app.manual_fields, []), status_source: 'auto', last_status_update: JT.toISO(now), review_reason: '' } }] },
    { optimistic: (d) => ({ apps: d.apps.map((x): App => (x.id === app.id ? { ...x, ...changes } : x)) }) });
    if (!(res instanceof Error)) notify(`${app.company} is ${shortStatus(move.from)} again.`);
  }

  return (
    <li className="row">
      <div className="row-main">
        <span className="change-line">
          <a className="strong" href={href('applications/' + a.ref_id)}>{app?.company || companyOf(a)}</a>
          {!move ? <span>added from an email</span> : <>
            {move.to === GHOSTED && a.source === 'auto' ? <span>marked</span> : <><span>{shortStatus(move.from)}</span><Icon name="arrow" size={14} /></>}
            <Pill status={move.to} />
          </>}
        </span>
        <p>{fresh && <span className="new-tag">New</span>}{when ? stamp(when, now) : ''}<Because a={a} emails={data.emails} /></p>
      </div>
      {undoable && <button className="btn btn-sm" onClick={undo} aria-label={`Undo: put ${app.company} back to ${shortStatus(move.from)}`}><Icon name="undo" size={14} />Undo</button>}
    </li>
  );
}
