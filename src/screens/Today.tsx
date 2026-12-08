import { useMemo } from 'react';
import { JT, type App, type Digest, type Discovery } from '../core';
import { useDesk } from '../desk';
import { NeedsYou } from '../NeedsYou';
import { dayLabel, dayNum, Icon, proofEmail, ProofLink, signDay, stamp, Status, statusMove, SignTitle, time, companyOf } from '../ui';
import { href } from '../useData';

const LEGEND = ['Offer', 'Interviewing', 'Assessment', 'Active', 'On Hold', 'Rejected'];

export function Today() {
  const { data, now, lastSeen } = useDesk();
  const digest = useMemo(() => JT.todayDigest(data, now), [data, now]);
  const needCount = digest.reviewEmails.length + digest.reviewApps.length + digest.ghosts.length;
  const counts = JT.pipelineCounts(data.apps);

  const changed = useMemo(() => {
    const types = new Set(['status_changed', 'application_detected']);
    const since = lastSeen ?? new Date(now.getTime() - 7 * 86400000);
    return data.activity
      .filter((a) => types.has(a.type) && (JT.parseDate(a.ts)?.getTime() ?? 0) > since.getTime())
      .sort((a, b) => String(b.ts).localeCompare(String(a.ts)))
      .slice(0, 8);
  }, [data.activity, lastSeen, now]);

  return (
    <div className="today">
      <NextBand digest={digest} needCount={needCount} />
      <div className="today-cols">
        <div className="pnl pnl-main">
          <SignTitle icon="next" id="after">After that</SignTitle>
          <AfterThat digest={digest} discs={data.discs} />

          <SignTitle icon="changed" id="changed">
            Changed since you last looked
            {lastSeen && <span className="title-note">since {stamp(lastSeen, now)}</span>}
          </SignTitle>
          {changed.length === 0
            ? <p className="empty">No status changes since you last looked.</p>
            : <table className="board-table" aria-labelledby="changed">
                <thead><tr><th scope="col">When</th><th scope="col">Company</th><th scope="col">Change</th><th scope="col">Now</th><th scope="col">Because</th></tr></thead>
                <tbody>
                  {changed.map((a) => {
                    const move = statusMove(a);
                    const app = data.apps.find((x) => x.id === a.ref_id);
                    const when = JT.parseDate(a.ts);
                    return (
                      <tr key={a.id}>
                        <td className="n">{when ? stamp(when, now) : ''}</td>
                        <td><a className="strong" href={href('applications/' + a.ref_id)}>{app?.company || companyOf(a)}</a></td>
                        <td>{move ? <span className="move">{move.from}<Icon name="arrow" size={14} />{move.to}</span> : 'Added from an email'}</td>
                        <td>{(move?.to || app?.status) && <Status status={move?.to || app?.status || ''} />}</td>
                        <td>{a.source === 'gmail' || proofEmail(a, data.emails)
                          ? <ProofLink email={proofEmail(a, data.emails)} />
                          : <span className="by-you"><Icon name="person" size={14} />You</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>}

          <nav className="legend" aria-label="Applications by status">
            {LEGEND.map((s) => (
              <a key={s} href={href('applications', { status: s })} className="legend-cell">
                <em>{counts.find((c) => c.status === s)?.count ?? 0}</em>
                <Status status={s} />
              </a>
            ))}
          </nav>
        </div>

        <aside className="pnl pnl-side">
          <NeedsYou digest={digest} id="needs" />
          <SignTitle icon="discovery" id="new-disc">New discoveries</SignTitle>
          {digest.newDiscoveries.length === 0
            ? <p className="empty">No new matches above your minimum score.</p>
            : <ul className="rv-list">
                {digest.newDiscoveries.slice(0, 4).map((d) => (
                  <li className="rv" key={d.id}>
                    <a className="rv-link" href={href('discoveries/' + d.id)}>
                      <b>{d.company} · {Math.round(parseFloat(d.match_score))}%</b>
                      <span>{[d.title, d.work_arrangement || d.location].filter(Boolean).join(' · ')}</span>
                    </a>
                  </li>
                ))}
              </ul>}
          {digest.newDiscoveries.length > 4 && <a className="more" href={href('discoveries')}>All {digest.newDiscoveries.length} new discoveries</a>}
        </aside>
      </div>
    </div>
  );
}

/** The yellow sign: the very next thing on the calendar, or the next decision when nothing is scheduled. */
function NextBand({ digest, needCount }: { digest: Digest; needCount: number }) {
  const { now } = useDesk();
  const next = digest.upcoming[0];
  if (next) {
    const sub = next.event.start ? time(next.when) : 'ALL DAY';
    return (
      <section className="band" aria-labelledby="band-title">
        <div className="gate" aria-label={dayLabel(next.when, now)}>
          <span className="gate-num">{dayNum(next.when)}</span>
          <small>{signDay(next.when)} · {sub}</small>
        </div>
        <div className="band-text">
          <h1 id="band-title">{next.event.title} · {next.app.company}</h1>
          <p>{[dayLabel(next.when, now), next.app.title, next.app.next_action].filter(Boolean).join(' · ')}</p>
        </div>
        <a className="btn btn-sign" href={href('applications/' + next.app.id)}>
          <span className="sign-arrow"><Icon name="arrow" size={26} /></span>Open application
        </a>
      </section>
    );
  }
  const toNeeds = () => {
    const el = document.getElementById('needs');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el?.setAttribute('tabindex', '-1');
    el?.focus({ preventScroll: true });
  };
  return (
    <section className="band" aria-labelledby="band-title">
      <div className="gate">
        <span className="gate-num">{needCount || dayNum(now)}</span>
        <small>{needCount ? (needCount === 1 ? 'DECISION' : 'DECISIONS') : signDay(now) + ' · CLEAR'}</small>
      </div>
      <div className="band-text">
        <h1 id="band-title">{needCount ? `Nothing scheduled. ${needCount} ${needCount === 1 ? 'thing needs' : 'things need'} a decision.` : 'Nothing scheduled and nothing waiting on you.'}</h1>
        <p>{needCount ? 'Clear them and the board stays true.' : 'Gmail is checked again tomorrow at 07:00 WIB.'}</p>
      </div>
      {needCount
        ? <button className="btn btn-sign" onClick={toNeeds}><span className="sign-arrow"><Icon name="arrow" size={26} /></span>Review now</button>
        : <a className="btn btn-sign" href={href('discoveries')}><span className="sign-arrow"><Icon name="arrow" size={26} /></span>See discoveries</a>}
    </section>
  );
}

interface Line { key: string; when: Date | null; app?: App; disc?: Discovery; what: string; status: string }

function AfterThat({ digest, discs }: { digest: Digest; discs: Discovery[] }) {
  const { now } = useDesk();
  const lines: Line[] = [];
  const seen = new Set<string>();
  digest.upcoming.slice(1).forEach((u, i) => {
    seen.add(u.app.id);
    const what = u.event.type === 'follow-up'
      ? 'Follow up' + (u.app.next_action ? ' · ' + u.app.next_action : '')
      : u.event.title + (u.event.start ? ' · ' + time(u.when) : '');
    lines.push({ key: 'u' + i, when: u.when, app: u.app, what, status: u.app.status });
  });
  if (digest.upcoming[0]) seen.add(digest.upcoming[0].app.id);
  const soon = now.getTime() + 14 * 86400000;
  discs.filter((d) => (d.status === 'New' || d.status === 'Saved') && d.deadline).forEach((d) => {
    const dl = JT.endOfDay(d.deadline);
    if (dl && dl >= now && dl.getTime() <= soon) {
      lines.push({ key: d.id, when: dl, disc: d, what: `Apply before the deadline · ${Math.round(parseFloat(d.match_score) || 0)}% match`, status: '' });
    }
  });
  digest.inMotion.filter((a) => !seen.has(a.id) && a.next_action).forEach((a) => {
    lines.push({ key: a.id, when: null, app: a, what: a.next_action, status: a.status });
  });
  lines.sort((a, b) => (a.when ? a.when.getTime() : Infinity) - (b.when ? b.when.getTime() : Infinity));

  if (!lines.length) return <p className="empty">Nothing else on the board for the next two weeks.</p>;
  return (
    <table className="board-table" aria-labelledby="after">
      <thead><tr><th scope="col">When</th><th scope="col">Company</th><th scope="col">Role</th><th scope="col">What</th><th scope="col">Status</th></tr></thead>
      <tbody>
        {lines.slice(0, 8).map((l) => {
          const item = l.app || l.disc!;
          return (
            <tr key={l.key}>
              <td className="n">{l.when ? dayLabel(l.when, now) : 'No date'}</td>
              <td><a className="strong" href={href((l.app ? 'applications/' : 'discoveries/') + item.id)}>{item.company}</a></td>
              <td>{item.title}</td>
              <td>{l.what}</td>
              <td>{l.app ? <Status status={l.status} /> : <span className="status"><Icon name="discovery" size={12} />Discovery</span>}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
