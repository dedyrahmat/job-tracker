import { useEffect, useMemo, useState } from 'react';
import { ApiError } from '../api';
import { JT, type Discovery } from '../core';
import { settingOf, useDesk } from '../desk';
import { dayLabel, Icon } from '../ui';
import { go, href } from '../useData';

const TABS = ['New', 'Saved', 'Applied', 'Dismissed', 'Expired'];

export function Discoveries({ id }: { id?: string }) {
  const { data, now } = useDesk();
  const target = id ? data.discs.find((d) => d.id === id) : undefined;
  const [tab, setTab] = useState(target?.status || 'New');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('score');
  const minScore = settingOf(data, 'min_match_score') || String(JT.MIN_MATCH);

  useEffect(() => {
    if (!id) return;
    document.getElementById('disc-' + id)?.scrollIntoView({ block: 'center' });
  }, [id]);

  const list = useMemo(() => JT.sortDiscoveries(JT.filterDiscoveries(data.discs, { status: tab, q }), sort), [data.discs, tab, q, sort]);
  const countOf = (s: string) => data.discs.filter((d) => d.status === s).length;

  return (
    <div className="discs">
      <div className="toolbar">
        <div className="tabs" role="tablist" aria-label="Discovery status">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => { setTab(t); if (id) go('discoveries'); }}>
              {t}<em>{countOf(t)}</em>
            </button>
          ))}
        </div>
        <label className="search">
          <Icon name="search" size={16} />
          <span className="sr-only">Search discoveries</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Company, role, skill" />
        </label>
        <label className="field-inline">
          <span>Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="score">Best match</option><option value="deadline">Deadline</option><option value="newest">Newest</option>
          </select>
        </label>
      </div>
      <p className="hint">Found by your scheduled search. New ones show on Today when they score {minScore}% or more.</p>

      {list.length === 0
        ? <p className="empty pnl">{q ? 'No discoveries match that search.' : `No ${tab.toLowerCase()} discoveries.`}</p>
        : <ol className="disc-list">{list.map((d) => <DiscoveryRow key={d.id} d={d} focus={d.id === id} now={now} />)}</ol>}
    </div>
  );
}

function DiscoveryRow({ d, focus, now }: { d: Discovery; focus: boolean; now: Date }) {
  const { run, notify } = useDesk();
  const [busy, setBusy] = useState('');
  const score = Math.round(parseFloat(d.match_score));
  const deadline = JT.endOfDay(d.deadline);
  const link = d.apply_url || d.source_url;
  const matching = JT.parseList(d.matching_skills);
  const gaps = JT.parseList(d.gaps);

  async function act(op: 'save' | 'dismiss' | 'restore' | 'apply', done: string) {
    setBusy(op);
    const res = await run({ action: 'discovery', id: d.id, op });
    setBusy('');
    if (!(res instanceof ApiError)) notify(done);
  }
  const label = (op: string, text: string) => (busy === op ? 'Working…' : text);

  return (
    <li id={'disc-' + d.id} className={'disc pnl' + (focus ? ' focus' : '')}>
      <div className="disc-score" aria-label={isNaN(score) ? 'No score' : score + '% match'}>
        <em>{isNaN(score) ? '–' : score}</em><span>% match</span>
      </div>
      <div className="disc-body">
        <h3>{d.company} · {d.title}</h3>
        <p className="meta">
          {[d.work_arrangement, d.location, d.salary].filter(Boolean).join(' · ')}
          {deadline && <> · <b className={deadline.getTime() - now.getTime() < 3 * 86400000 ? 'due' : ''}>{deadline < now ? 'Closed ' : 'Apply by '}{dayLabel(deadline, now)}</b></>}
        </p>
        {d.why && <p className="why">{d.why}</p>}
        {(matching.length > 0 || gaps.length > 0) && (
          <dl className="skills">
            {matching.length > 0 && <div><dt><Icon name="check" size={14} />You have</dt><dd>{matching.join(', ')}</dd></div>}
            {gaps.length > 0 && <div><dt><Icon name="plus" size={14} />Gaps</dt><dd>{gaps.join(', ')}</dd></div>}
          </dl>
        )}
        <div className="actions">
          {(d.status === 'New' || d.status === 'Saved') && <>
            <button className="btn btn-primary" disabled={!!busy} onClick={() => act('apply', `${d.company} added to your applications.`)}>{label('apply', 'I applied')}</button>
            {d.status === 'New' && <button className="btn" disabled={!!busy} onClick={() => act('save', `${d.company} saved.`)}>{label('save', 'Save')}</button>}
            <button className="btn" disabled={!!busy} onClick={() => act('dismiss', `${d.company} dismissed.`)}>{label('dismiss', 'Dismiss')}</button>
          </>}
          {d.status === 'Applied' && d.application_id && <a className="btn btn-primary" href={href('applications/' + d.application_id)}>Open application</a>}
          {(d.status === 'Dismissed' || d.status === 'Expired') && (
            <button className="btn" disabled={!!busy} onClick={() => act('restore', `${d.company} is back in New.`)}>{label('restore', 'Restore')}</button>
          )}
          {link && <a className="btn btn-quiet" href={link} target="_blank" rel="noreferrer"><Icon name="external" size={14} />Job post</a>}
        </div>
      </div>
    </li>
  );
}
