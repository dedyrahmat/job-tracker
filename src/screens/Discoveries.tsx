import { useEffect, useMemo, useState } from 'react';
import { ApiError } from '../api';
import { JT, type Discovery } from '../core';
import { settingOf, useDesk } from '../desk';
import { dayLabel, Icon } from '../ui';
import { href } from '../useData';

const TABS = ['New', 'Saved', 'Applied', 'Dismissed', 'Expired'];
type Op = 'save' | 'dismiss' | 'restore' | 'apply';
const AFTER: Record<Op, string> = { save: 'Saved', dismiss: 'Dismissed', restore: 'New', apply: 'Applied' };
const BACK_TO: Record<string, Op> = { New: 'restore', Saved: 'save', Dismissed: 'dismiss' };

export function Discoveries({ id }: { id?: string }) {
  const { data } = useDesk();
  const target = id ? data.discs.find((d) => d.id === id) : undefined;
  const [tab, setTab] = useState(target?.status || 'New');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('score');
  const [openId, setOpenId] = useState(id || '');
  const minScore = Number(settingOf(data, 'min_match_score')) || JT.MIN_MATCH;

  useEffect(() => {
    if (id) document.getElementById('disc-' + id)?.scrollIntoView({ block: 'center' });
  }, [id]);

  const list = useMemo(() => JT.sortDiscoveries(JT.filterDiscoveries(data.discs, { status: tab, q }), sort), [data.discs, tab, q, sort]);
  const size = (s: string) => data.discs.filter((d) => d.status === s).length;

  return (
    <div className="discs">
      <div className="page-head"><h1>Discoveries</h1></div>
      <div className="chips" role="group" aria-label="Filter by status">
        {TABS.map((t) => (
          <button key={t} className="chip" aria-pressed={tab === t} onClick={() => setTab(t)}>{t}<em>{size(t)}</em></button>
        ))}
      </div>
      <div className="toolbar" role="search">
        <label className="search">
          <Icon name="search" size={16} />
          <span className="sr-only">Search discoveries</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search company, role or skill" />
        </label>
        <select className="select-sm" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">
          <option value="score">Best match first</option><option value="deadline">Deadline first</option><option value="newest">Newest first</option>
        </select>
      </div>

      {list.length === 0 ? (
        <div className="card blank">
          <h2>{q ? 'No match in ' + tab : `No ${tab.toLowerCase()} jobs`}</h2>
          <p>{q ? 'Try another word, or another list above.' : tab === 'New' ? 'Your scheduled search adds jobs here when it finds a good match.' : 'Choose another list above.'}</p>
        </div>
      ) : (
        <ul className="card rows">
          {list.map((d) => <DiscoveryRow key={d.id} d={d} open={d.id === openId} onToggle={() => setOpenId(d.id === openId ? '' : d.id)} minScore={minScore} />)}
        </ul>
      )}
    </div>
  );
}

function DiscoveryRow({ d, open, onToggle, minScore }: { d: Discovery; open: boolean; onToggle: () => void; minScore: number }) {
  const { run, now, notify } = useDesk();
  const score = Math.round(parseFloat(d.match_score));
  const deadline = JT.endOfDay(d.deadline);
  const left = deadline ? deadline.getTime() - now.getTime() : 0;
  const link = d.apply_url || d.source_url;
  const matching = JT.parseList(d.matching_skills);
  const gaps = JT.parseList(d.gaps);
  const meta = [...new Set([d.work_arrangement, d.location, d.salary].filter(Boolean))].join(' · ');

  const send = (op: Op) => run({ action: 'discovery', id: d.id, op }, {
    optimistic: (x) => ({ discs: x.discs.map((y) => (y.id === d.id ? { ...y, status: AFTER[op] } : y)) }),
  });
  async function act(op: Op, done: string) {
    const back = op === 'apply' ? undefined : BACK_TO[d.status];
    if (await send(op) instanceof ApiError) return;
    notify(done, back && (() => { send(back); }));
  }

  return (
    <li id={'disc-' + d.id}>
      <div className="row disc">
        <span className={'score' + (score >= minScore ? ' good' : '')}>{isNaN(score) ? '–' : score + '%'}<span className="sr-only"> match</span></span>
        <div className="row-main">
          <button className="disc-toggle" aria-expanded={open} aria-controls={'why-' + d.id} onClick={onToggle}>
            <span><b>{d.company}</b> <span>{d.title}</span></span><Icon name="chevron" size={16} />
          </button>
          <p>{meta}{deadline && <span className={left > 0 && left < 3 * 86400000 ? 'due' : ''}>{left < 0 ? 'Closed ' : 'Apply by '}{dayLabel(deadline, now)}</span>}</p>
        </div>
        <div className="actions">
          {(d.status === 'New' || d.status === 'Saved') && <>
            <button className="btn btn-primary" onClick={() => act('apply', `${d.company} added to your applications.`)}>I applied</button>
            {d.status === 'New' && <button className="btn" onClick={() => act('save', `${d.company} saved.`)}>Save</button>}
            <button className="btn" onClick={() => act('dismiss', `${d.company} dismissed.`)}>Dismiss</button>
          </>}
          {d.status === 'Applied' && d.application_id && <a className="btn" href={href('applications/' + d.application_id)}>Open application</a>}
          {(d.status === 'Dismissed' || d.status === 'Expired') && <button className="btn" onClick={() => act('restore', `${d.company} is back in New.`)}>Restore</button>}
        </div>
      </div>
      <div className="disc-more" id={'why-' + d.id} hidden={!open}>
        {d.why && <p>{d.why}</p>}
        {(matching.length > 0 || gaps.length > 0) && (
          <dl>
            {matching.length > 0 && <div><dt>You have</dt><dd>{matching.join(', ')}</dd></div>}
            {gaps.length > 0 && <div><dt>Missing</dt><dd>{gaps.join(', ')}</dd></div>}
          </dl>
        )}
        {d.description && <p className="muted">{d.description}</p>}
        {link && <a className="by" href={link} target="_blank" rel="noreferrer"><Icon name="external" size={14} />Read the job post</a>}
      </div>
    </li>
  );
}
