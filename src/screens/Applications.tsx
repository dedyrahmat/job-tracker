import { useMemo, useState, type DragEvent } from 'react';
import { JT, type App } from '../core';
import { useDesk } from '../desk';
import { daysSince, dayLabel, Icon, pct, Status, StatusMark, shortStatus } from '../ui';
import { go, href, type Route } from '../useData';
import { AppDetail, NewApplication } from './AppDetail';

const PERIODS = [{ v: '30', l: 'Last 30 days' }, { v: '90', l: 'Last 90 days' }, { v: '0', l: 'All time' }];

export function Applications({ route }: { route: Route }) {
  const { data, now } = useDesk();
  const id = route.parts[1];
  const status = route.query.get('status') || '';
  const view = route.query.get('view') === 'table' ? 'table' : 'board';
  const [q, setQ] = useState('');
  const [arrangement, setArrangement] = useState('');
  const [archived, setArchived] = useState('');
  const [sort, setSort] = useState('updated');
  const [period, setPeriod] = useState('90');

  const nav = (next: { view: string }) => go('applications', { status, view: next.view === 'table' ? 'table' : '' });
  const listQuery = { status, view: view === 'table' ? 'table' : '' };

  const list = useMemo(
    () => JT.sortApps(JT.filterApps(data.apps, { q, arrangement, archived, status }), sort),
    [data.apps, q, arrangement, archived, status, sort],
  );
  const counts = JT.pipelineCounts(data.apps);
  const m = JT.computeMetrics(data.apps, Number(period), now);
  const open = id === 'new' ? null : id ? data.apps.find((a) => a.id === id) : null;

  return (
    <div className={'apps' + (id ? ' has-detail' : '')}>
      <div className="apps-main">
        <div className="toolbar" role="search">
          <label className="search">
            <Icon name="search" size={16} />
            <span className="sr-only">Search applications</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Company, role, tag" />
          </label>
          <label className="field-inline">
            <span>Setup</span>
            <select value={arrangement} onChange={(e) => setArrangement(e.target.value)}>
              <option value="">Any</option>
              {JT.ARRANGEMENTS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label className="field-inline">
            <span>Archived</span>
            <select value={archived} onChange={(e) => setArchived(e.target.value)}>
              <option value="">Hidden</option><option value="include">Shown</option><option value="only">Only</option>
            </select>
          </label>
          {view === 'table' && (
            <label className="field-inline">
              <span>Sort</span>
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="updated">Last change</option><option value="newest">Newest</option>
                <option value="oldest">Oldest</option><option value="company">Company</option>
              </select>
            </label>
          )}
          <div className="seg" role="group" aria-label="View">
            <button aria-pressed={view === 'board'} onClick={() => nav({ view: 'board' })}><Icon name="board" size={16} />Board</button>
            <button aria-pressed={view === 'table'} onClick={() => nav({ view: 'table' })}><Icon name="table" size={16} />Table</button>
          </div>
          <a className="btn btn-primary add" href={href('applications/new', listQuery)}><Icon name="plus" size={16} />Add application</a>
        </div>

        <nav className="legend legend-filter" aria-label="Filter by status">
          <a href={href('applications', { view: listQuery.view })} aria-current={!status ? 'true' : undefined} className="legend-cell">
            <em>{JT.filterApps(data.apps, {}).length}</em><span className="status">All</span>
          </a>
          {counts.filter((c) => c.count > 0 || JT.OPEN_STATUSES.includes(c.status)).map((c) => (
            <a key={c.status} href={href('applications', { status: c.status === status ? '' : c.status, view: listQuery.view })}
              aria-current={c.status === status ? 'true' : undefined} className="legend-cell">
              <em>{c.count}</em><Status status={c.status} />
            </a>
          ))}
        </nav>

        {view === 'board' ? <Board apps={list} only={status} query={listQuery} /> : <Table apps={list} query={listQuery} />}

        <section className="metrics" aria-labelledby="metrics-title">
          <div className="metrics-head">
            <h2 id="metrics-title">How the search is going</h2>
            <select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Period">
              {PERIODS.map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}
            </select>
          </div>
          <dl className="counts">
            <div><dt>Applied</dt><dd>{m.total}</dd></div>
            <div><dt>Per week</dt><dd>{m.perWeek == null ? '–' : m.perWeek.toFixed(1)}</dd></div>
            <div><dt>Got a reply</dt><dd>{pct(m.responseRate)}</dd></div>
            <div><dt>Reached interview</dt><dd>{pct(m.interviewRate)}</dd></div>
            <div><dt>Days to first reply</dt><dd>{m.medianDaysToResponse == null ? '–' : Math.round(m.medianDaysToResponse)}</dd></div>
            <div><dt>Offers</dt><dd>{m.offers}</dd></div>
          </dl>
        </section>
      </div>

      {id === 'new' && <NewApplication backTo={href('applications', listQuery)} />}
      {id && id !== 'new' && (open
        ? <AppDetail key={open.id} app={open} backTo={href('applications', listQuery)} />
        : <aside className="detail"><p className="empty">That application is not in the sheet any more. <a href={href('applications', listQuery)}>Back to the list</a></p></aside>)}
    </div>
  );
}

function Board({ apps, only, query }: { apps: App[]; only: string; query: Record<string, string> }) {
  const { data, run, now, notify } = useDesk();
  const [dragId, setDragId] = useState('');
  const [over, setOver] = useState('');
  const [flipped, setFlipped] = useState('');
  const columns = only ? [only] : JT.PRIMARY;

  function drop(e: DragEvent, status: string) {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || dragId;
    setOver(''); setDragId('');
    const app = data.apps.find((a) => a.id === id);
    if (!app || app.status === status) return;
    setFlipped(id);
    const stage = JT.defaultStageFor(status, app.stage);
    run({ action: 'updateApplication', id, changes: { status, stage } }, {
      optimistic: (d) => ({ apps: d.apps.map((a) => (a.id === id ? { ...a, status, stage, status_source: 'manual' } : a)) }),
    }).then((res) => { if (!(res instanceof Error)) notify(`${app.company} moved to ${shortStatus(status)}.`); });
  }

  return (
    <div className="board" aria-label="Applications by status">
      {columns.map((status) => {
        const cards = apps.filter((a) => a.status === status);
        return (
          <section key={status} className={'col' + (over === status ? ' over' : '')} aria-label={shortStatus(status)}
            onDragOver={(e) => { if (dragId) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== status) setOver(status); } }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(''); }}
            onDrop={(e) => drop(e, status)}>
            <h2 className="col-head"><StatusMark status={status} /><span>{shortStatus(status)}</span><em>{cards.length}</em></h2>
            <div className="col-body">
              {cards.length === 0 && <p className="col-empty">{dragId ? 'Drop here' : 'None'}</p>}
              {cards.map((a) => {
                const quiet = daysSince(JT.lastActivityAt(a), now);
                const next = JT.upcomingEvents([a], now, 1)[0];
                return (
                  <a key={a.id} href={href('applications/' + a.id, query)} className={'card' + (dragId === a.id ? ' dragging' : '')} draggable
                    onDragStart={(e) => { e.dataTransfer.setData('text/plain', a.id); e.dataTransfer.effectAllowed = 'move'; setDragId(a.id); }}
                    onDragEnd={() => { setDragId(''); setOver(''); }}>
                    <b>{a.company}</b>
                    {a.title && <span className="card-role">{a.title}</span>}
                    <span className="card-foot">
                      <Status status={a.status} flap={flipped === a.id} />
                      <span className="card-meta">
                        {next ? `${next.event.title} ${dayLabel(next.when, now)}` : quiet === 0 ? 'Updated today' : quiet != null ? `${quiet}d since last word` : ''}
                      </span>
                    </span>
                    {(JT.parseBool(a.needs_review) || JT.parseBool(a.archived)) && (
                      <span className="card-flags">
                        {JT.parseBool(a.needs_review) && <span className="flag flag-review">Needs review</span>}
                        {JT.parseBool(a.archived) && <span className="flag">Archived</span>}
                      </span>
                    )}
                  </a>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Table({ apps, query }: { apps: App[]; query: Record<string, string> }) {
  const { now } = useDesk();
  if (!apps.length) return <p className="empty pnl">No applications match these filters.</p>;
  return (
    <div className="pnl table-wrap">
      <table className="board-table apps-table">
        <thead><tr>
          <th scope="col">Company</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Stage</th>
          <th scope="col">Applied</th><th scope="col">Last word</th><th scope="col">Next action</th>
        </tr></thead>
        <tbody>
          {apps.map((a) => {
            const applied = JT.parseDate(a.applied_at), last = JT.lastActivityAt(a);
            return (
              <tr key={a.id}>
                <td className="lead"><a className="strong" href={href('applications/' + a.id, query)}>{a.company}</a></td>
                <td className="sub wide">{a.title}</td>
                <td className="end"><Status status={a.status} /></td>
                <td>{a.stage}</td>
                <td className="n">{applied ? dayLabel(applied, now) : ''}</td>
                <td className="n">{last ? `${daysSince(last, now)}d ago` : ''}</td>
                <td>{a.next_action}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
