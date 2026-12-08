import { useMemo, useState } from 'react';
import { JT, type Activity as Row } from '../core';
import { useDesk } from '../desk';
import { NeedsYou } from '../NeedsYou';
import { Because, Icon, SignTitle, stamp, type IconName } from '../ui';
import { href } from '../useData';

const GROUPS: { id: string; label: string; icon: IconName; test: (t: string) => boolean }[] = [
  { id: 'status', label: 'Status changes', icon: 'changed', test: (t) => t === 'status_changed' },
  { id: 'email', label: 'Emails', icon: 'mail', test: (t) => /email|application_detected|review_flagged/.test(t) },
  { id: 'discovery', label: 'Discoveries', icon: 'discovery', test: (t) => t.startsWith('discover') },
  { id: 'sync', label: 'Syncs', icon: 'sync', test: (t) => t.startsWith('sync') },
  { id: 'edit', label: 'Your edits', icon: 'person', test: (t) => /edited|created|review_cleared|confirmed_active/.test(t) },
];
const iconFor = (t: string): IconName => GROUPS.find((g) => g.test(t))?.icon || 'list';
const PAGE = 50;

export function Activity() {
  const { data, now } = useDesk();
  const digest = useMemo(() => JT.todayDigest(data, now), [data, now]);
  const [group, setGroup] = useState('');
  const [shown, setShown] = useState(PAGE);
  const g = GROUPS.find((x) => x.id === group);
  const sorted = useMemo(() => [...data.activity].sort((a, b) => String(b.ts).localeCompare(String(a.ts))), [data.activity]);
  const rows = g ? sorted.filter((a) => g.test(a.type)) : sorted;

  return (
    <div className="activity">
      <section className="pnl pnl-main" aria-labelledby="log">
        <SignTitle icon="list" id="log">Activity</SignTitle>
        <div className="tabs" role="group" aria-label="Show">
          <button aria-pressed={!group} onClick={() => { setGroup(''); setShown(PAGE); }}>Everything</button>
          {GROUPS.map((x) => <button key={x.id} aria-pressed={group === x.id} onClick={() => { setGroup(x.id); setShown(PAGE); }}>{x.label}</button>)}
        </div>
        {rows.length === 0 ? <p className="empty">Nothing here yet.</p> : (
          <table className="board-table log" aria-labelledby="log">
            <thead><tr><th scope="col">When</th><th scope="col">What</th><th scope="col">Because</th></tr></thead>
            <tbody>{rows.slice(0, shown).map((a) => <LogRow key={a.id} a={a} />)}</tbody>
          </table>
        )}
        {rows.length > shown && <button className="btn more" onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, rows.length - shown)} more</button>}
        <p className="hint">The sheet keeps every row. This page shows the latest 300.</p>
      </section>
      <aside className="pnl pnl-side">
        <NeedsYou digest={digest} id="needs" />
      </aside>
    </div>
  );
}

function LogRow({ a }: { a: Row }) {
  const { data, now } = useDesk();
  const d = JT.parseDate(a.ts);
  const target = a.ref_type === 'application' && a.ref_id ? 'applications/' + a.ref_id : a.ref_type === 'discovery' && a.ref_id ? 'discoveries/' + a.ref_id : '';
  return (
    <tr className={a.type === 'sync_failed' ? 'failed' : undefined}>
      <td className="n lead">{d ? stamp(d, now) : ''}</td>
      <td className="wide">
        <span className="log-what">
          <span className="pic pic-sm"><Icon name={iconFor(a.type)} size={14} /></span>
          {target ? <a href={href(target)}>{a.summary}</a> : a.summary}
        </span>
      </td>
      <td className="end"><Because a={a} emails={data.emails} /></td>
    </tr>
  );
}
