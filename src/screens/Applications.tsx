import { useMemo, useState } from 'react';
import { JT, type App } from '../core';
import { GHOSTED, isOpen, useChange, useDesk } from '../desk';
import { ago, dayLabel, Icon, plural, shortStatus, StatusSelect } from '../ui';
import { href, type Route } from '../useData';
import { AppDetail, NewApplication } from './AppDetail';

const ALWAYS = ['Active', 'Interviewing', 'Rejected', GHOSTED];

function inTab(a: App, tab: string) {
  if (tab === 'Archived') return JT.parseBool(a.archived);
  return !JT.parseBool(a.archived) && (tab === 'All' || (tab === 'Open' ? isOpen(a) : a.status === tab));
}

export function Applications({ route }: { route: Route }) {
  const { data } = useDesk();
  const id = route.parts[1];
  const tab = route.query.get('status') || 'Open';
  const query = { status: tab === 'Open' ? '' : tab };
  const back = href('applications', query);
  const [q, setQ] = useState('');
  const [arrangement, setArrangement] = useState('');
  const [sort, setSort] = useState('newest');

  const found = useMemo(
    () => JT.sortApps(JT.filterApps(data.apps, { q, arrangement, archived: 'include' }), sort),
    [data.apps, q, arrangement, sort],
  );
  const list = found.filter((a) => inTab(a, tab));
  const size = (t: string) => data.apps.filter((a) => inTab(a, t)).length;
  const tabs = ['Open', ...JT.PRIMARY.filter((s) => ALWAYS.includes(s) || size(s) > 0), 'All', ...(size('Archived') || tab === 'Archived' ? ['Archived'] : [])];
  const open = id && id !== 'new' ? data.apps.find((a) => a.id === id) : null;
  const elsewhere = found.filter((a) => inTab(a, 'All')).length;

  return (
    <div className={'apps' + (id ? ' has-detail' : '')}>
      <div className="apps-main">
        <div className="page-head">
          <h1>Applications</h1>
          <a className="btn btn-primary" href={href('applications/new', query)}><Icon name="plus" size={16} />Add application</a>
        </div>

        <nav className="chips" aria-label="Filter by status">
          {tabs.map((t) => (
            <a key={t} className="chip" href={href('applications', { status: t === 'Open' ? '' : t })} aria-current={t === tab ? 'true' : undefined}>
              {shortStatus(t)}<em>{size(t)}</em>
            </a>
          ))}
        </nav>

        <div className="toolbar" role="search">
          <label className="search">
            <Icon name="search" size={16} />
            <span className="sr-only">Search applications</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search company, role or tag" />
          </label>
          <select className="select-sm" value={arrangement} onChange={(e) => setArrangement(e.target.value)} aria-label="Work setup">
            <option value="">Any setup</option>
            {JT.ARRANGEMENTS.map((a) => <option key={a}>{a}</option>)}
          </select>
          <select className="select-sm" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">
            <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
            <option value="updated">Last change</option><option value="company">Company A to Z</option>
          </select>
        </div>

        {list.length > 0 ? <List apps={list} archived={tab === 'Archived'} query={query} openId={open?.id} /> : (
          <div className="card blank">
            {q || arrangement ? <>
              <h2>No match in {shortStatus(tab)}</h2>
              <div className="actions">
                {elsewhere > 0 && tab !== 'All' && <a className="btn" href={href('applications', { status: 'All' })}>See {plural(elsewhere, 'match', 'matches')} in All</a>}
                <button className="btn" onClick={() => { setQ(''); setArrangement(''); }}>Clear the search</button>
              </div>
            </> : <>
              <h2>No applications here</h2>
              <p>{data.apps.length ? 'Choose another status above.' : 'Applications appear on their own when a confirmation email arrives. You can also add one yourself.'}</p>
            </>}
          </div>
        )}
      </div>

      {id === 'new' && <NewApplication backTo={back} />}
      {id && id !== 'new' && (open
        ? <AppDetail key={open.id} app={open} backTo={back} edit={route.query.get('edit') || ''} />
        : <aside className="detail"><p className="empty">That application is not in the sheet any more. <a href={back}>Back to the list</a></p></aside>)}
    </div>
  );
}

function List({ apps, archived, query, openId }: { apps: App[]; archived: boolean; query: Record<string, string>; openId?: string }) {
  const { now } = useDesk();
  const change = useChange();
  const [picked, setPicked] = useState<string[]>([]);
  const chosen = apps.filter((a) => picked.includes(a.id));
  const all = chosen.length === apps.length;
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const bulk = (changes: Record<string, unknown>, done: string) => {
    change(chosen.map((a) => ({ id: a.id, changes })), plural(chosen.length, 'application') + ' ' + done);
    setPicked([]);
  };

  return (
    <div className="card list-card">
      <table className="list">
        <thead><tr>
          <th scope="col" className="c-pick">
            <label><input type="checkbox" aria-label="Select all" checked={all} ref={(el) => { if (el) el.indeterminate = chosen.length > 0 && !all; }}
              onChange={() => setPicked(all ? [] : apps.map((a) => a.id))} /><span className="only-narrow" aria-hidden="true">Select all</span></label>
          </th>
          <th scope="col">Application</th><th scope="col">Status</th><th scope="col" className="c-date">Applied</th>
          <th scope="col" className="c-date">Last news</th><th scope="col" className="c-next">Next</th>
        </tr></thead>
        <tbody>
          {apps.map((a) => {
            const next = JT.upcomingEvents([a], now, 1)[0];
            const nextText = next ? `${dayLabel(next.when, now)}: ${next.event.type === 'follow-up' && a.next_action ? a.next_action : next.event.title}` : a.next_action;
            const news = ago(JT.lastActivityAt(a), now);
            return (
              <tr key={a.id} data-open={a.id === openId || undefined} data-picked={picked.includes(a.id) || undefined}>
                <td className="c-pick"><label><input type="checkbox" checked={picked.includes(a.id)} onChange={() => toggle(a.id)} aria-label={'Select ' + a.company} /></label></td>
                <td className="c-name">
                  <a className="strong" href={href('applications/' + a.id, query)} aria-current={a.id === openId ? 'true' : undefined}>{a.company}</a>
                  {a.title ? <span>{a.title}</span> : <a className="add-title" href={href('applications/' + a.id, { ...query, edit: 'title' })}>Add title</a>}
                </td>
                <td className="c-status">
                  <StatusSelect status={a.status} label={'Status of ' + a.company}
                    onChange={(status) => change([{ id: a.id, changes: { status } }], `${a.company} marked ${shortStatus(status)}.`)} />
                </td>
                <td className="c-date">{ago(JT.parseDate(a.applied_at), now)}</td>
                <td className="c-date c-news"><span className="only-narrow">{news && 'Last news: '}</span>{news}</td>
                <td className="c-next">{nextText}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {chosen.length > 0 && (
        <div className="bulk" role="region" aria-label="Selected applications">
          <b>{chosen.length} selected</b>
          <select className="select-sm" value="" aria-label="Change status of the selected applications"
            onChange={(e) => bulk({ status: e.target.value }, 'marked ' + shortStatus(e.target.value) + '.')}>
            <option value="" disabled>Change status</option>
            {JT.PRIMARY.map((s) => <option key={s} value={s}>{shortStatus(s)}</option>)}
          </select>
          <button className="btn" onClick={() => bulk({ archived: !archived }, archived ? 'back in the list.' : 'archived.')}><Icon name="archive" size={16} />{archived ? 'Unarchive' : 'Archive'}</button>
          <button className="btn btn-quiet" onClick={() => setPicked([])}>Clear</button>
        </div>
      )}
    </div>
  );
}
