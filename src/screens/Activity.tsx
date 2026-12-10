import { useMemo, useState } from 'react';
import { JT, type Activity as Row } from '../core';
import { useDesk } from '../desk';
import { Because, Icon, stamp, type IconName } from '../ui';
import { href } from '../useData';

const GROUPS: { id: string; label: string; icon: IconName; test: (t: string) => boolean }[] = [
  { id: 'status', label: 'Status changes', icon: 'sync', test: (t) => t === 'status_changed' },
  { id: 'email', label: 'Emails', icon: 'mail', test: (t) => /email|application_detected|review_flagged/.test(t) },
  { id: 'discovery', label: 'Discoveries', icon: 'discoveries', test: (t) => t.startsWith('discover') },
  { id: 'sync', label: 'Syncs', icon: 'clock', test: (t) => t.startsWith('sync') },
  { id: 'edit', label: 'Your edits', icon: 'edit', test: (t) => /edited|created|review_cleared|confirmed_active/.test(t) },
];
const iconFor = (t: string): IconName => GROUPS.find((g) => g.test(t))?.icon || 'list';
const PAGE = 50;

export function Activity() {
  const { data } = useDesk();
  const [group, setGroup] = useState('');
  const [shown, setShown] = useState(PAGE);
  const g = GROUPS.find((x) => x.id === group);
  const sorted = useMemo(() => [...data.activity].sort((a, b) => String(b.ts).localeCompare(String(a.ts))), [data.activity]);
  const rows = g ? sorted.filter((a) => g.test(a.type)) : sorted;

  return (
    <div className="activity">
      <div className="page-head">
        <h1>Activity</h1>
        <a className="btn" href={href('dashboard')}><Icon name="back" size={16} />Dashboard</a>
      </div>
      <div className="chips" role="group" aria-label="Show">
        <button className="chip" aria-pressed={!group} onClick={() => { setGroup(''); setShown(PAGE); }}>Everything</button>
        {GROUPS.map((x) => <button className="chip" key={x.id} aria-pressed={group === x.id} onClick={() => { setGroup(x.id); setShown(PAGE); }}>{x.label}</button>)}
      </div>
      <section className="card" aria-label="Activity log">
        {rows.length === 0 ? <p className="empty">Nothing here yet.</p> : <ol className="rows">{rows.slice(0, shown).map((a) => <LogRow key={a.id} a={a} />)}</ol>}
        {rows.length > shown && <button className="link-btn" onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, rows.length - shown)} more</button>}
      </section>
      <p className="hint">The sheet keeps every row. This page shows the latest 300.</p>
    </div>
  );
}

function LogRow({ a }: { a: Row }) {
  const { data, now } = useDesk();
  const d = JT.parseDate(a.ts);
  const target = a.ref_type === 'application' && a.ref_id ? 'applications/' + a.ref_id : a.ref_type === 'discovery' && a.ref_id ? 'discoveries/' + a.ref_id : '';
  return (
    <li className={'row' + (a.type === 'sync_failed' ? ' failed' : '')}>
      <span className="row-icon"><Icon name={iconFor(a.type)} size={16} /></span>
      <div className="row-main">
        {target ? <a href={href(target)}>{a.summary}</a> : <span>{a.summary}</span>}
        <p>{d ? stamp(d, now) : ''}<Because a={a} emails={data.emails} /></p>
      </div>
    </li>
  );
}
