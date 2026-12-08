import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, clearConnection, getConnection, MOCK, saveConnection } from './api';
import { JT } from './core';
import { DeskContext, settingOf, type Desk } from './desk';
import { Activity } from './screens/Activity';
import { Applications } from './screens/Applications';
import { Connect } from './screens/Connect';
import { Discoveries } from './screens/Discoveries';
import { Today } from './screens/Today';
import { Icon, stamp, type IconName } from './ui';
import { href, useData, useRoute } from './useData';
import './App.css';

const SEEN_KEY = 'jobdesk.lastSeen';
const NAV: { id: string; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'today' },
  { id: 'applications', label: 'Applications', icon: 'board' },
  { id: 'discoveries', label: 'Discoveries', icon: 'discovery' },
  { id: 'activity', label: 'Activity', icon: 'list' },
];

function useTick() {
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 60_000); return () => clearInterval(t); }, []);
  return tick;
}

/** Read once per visit, written when the page is hidden, so "changed since" stays stable while you look. */
function useLastSeen() {
  // Demo data is regenerated on every load, so a remembered visit would hide all of it.
  const [seen] = useState(() => (MOCK ? null : JT.parseDate(localStorage.getItem(SEEN_KEY))));
  useEffect(() => {
    const mark = () => { if (document.visibilityState === 'hidden') localStorage.setItem(SEEN_KEY, new Date().toISOString()); };
    document.addEventListener('visibilitychange', mark);
    return () => document.removeEventListener('visibilitychange', mark);
  }, []);
  return seen;
}

export default function App() {
  const [conn, setConn] = useState(getConnection);
  const [authMessage, setAuthMessage] = useState('');
  const [toast, setToast] = useState<{ text: string; at: number } | null>(null);
  const notify = useCallback((text: string) => setToast({ text, at: Date.now() }), []);
  const onError = useCallback((e: ApiError) => {
    if (e.code === 'unauthorized') {
      clearConnection(); setConn(null);
      setAuthMessage('Your Job Desk script did not accept the saved token. Connect again.');
      return;
    }
    notify(e.code === 'busy' ? 'Job Desk is busy with a Gmail sync. Try again in a moment.' : e.message);
  }, [notify]);
  const { data, loadError, busy, run, retry } = useData(!!conn, onError);
  const route = useRoute();
  const tick = useTick();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [tick, data]);
  const lastSeen = useLastSeen();
  const page = route.parts[0];

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    document.title = (conn ? NAV.find((n) => n.id === page)?.label || 'Job Desk' : 'Connect') + ' · Job Desk';
  }, [page, conn]);

  const desk: Desk | null = useMemo(() => (data ? { data, run, now, notify, lastSeen } : null), [data, run, now, notify, lastSeen]);
  const digest = useMemo(() => (data ? JT.todayDigest(data, now) : null), [data, now]);

  if (!conn) {
    return <Connect message={authMessage} onConnected={(c) => { saveConnection(c); setAuthMessage(''); setConn(c); }} />;
  }

  const counts: Record<string, number> = digest && data ? {
    discoveries: data.discs.filter((d) => d.status === 'New').length,
    activity: digest.reviewEmails.length + digest.reviewApps.length + digest.ghosts.length,
  } : {};

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="bar">
        <a className="logo" href={href('today')}><span className="logo-mark" aria-hidden="true">J</span>Job Desk</a>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <a key={n.id} href={href(n.id)} aria-current={page === n.id ? 'page' : undefined}>
              <Icon name={n.icon} size={20} />
              <span>{n.label}</span>
              {!!counts[n.id] && <em aria-label={`${counts[n.id]} new`}>{counts[n.id]}</em>}
            </a>
          ))}
        </nav>
        <SyncMenu busy={busy} desk={desk} onDisconnect={() => { clearConnection(); setConn(null); }} />
      </header>

      <main id="main" tabIndex={-1}>
        {desk ? (
          <DeskContext.Provider value={desk}>
            {page === 'today' && <Today />}
            {page === 'applications' && <Applications route={route} />}
            {page === 'discoveries' && <Discoveries key={route.parts[1] || ''} id={route.parts[1]} />}
            {page === 'activity' && <Activity />}
            {!NAV.some((n) => n.id === page) && (
              <section className="band band-quiet"><div className="band-text"><h1>No page here</h1><p><a href={href('today')}>Go to Today</a></p></div></section>
            )}
          </DeskContext.Provider>
        ) : loadError ? (
          <section className="band band-quiet" role="alert">
            <div className="band-text"><h1>Could not load your sheet</h1><p>{loadError.message}</p></div>
            <div className="actions">
              <button className="btn btn-primary" onClick={retry}>Try again</button>
              <button className="btn" onClick={() => { clearConnection(); setConn(null); }}>Change connection</button>
            </div>
          </section>
        ) : (
          <section className="band band-loading" aria-busy="true"><div className="band-text"><h1>Reading your sheet…</h1></div></section>
        )}
      </main>

      <div className="toast" role="status" aria-live="polite">{toast && <p key={toast.at}>{toast.text}</p>}</div>
    </>
  );
}

function SyncMenu({ busy, desk, onDisconnect }: { busy: boolean; desk: Desk | null; onDisconnect: () => void }) {
  const [syncing, setSyncing] = useState(false);
  const data = desk?.data;
  const at = data ? JT.parseDate(settingOf(data, 'last_sync_at')) : null;
  const status = data ? settingOf(data, 'last_sync_status') : '';
  const label = syncing ? 'Syncing Gmail…' : busy ? 'Updating…' : MOCK ? 'Demo data' : status === 'error' ? 'Gmail sync failed' : at && desk ? `Gmail synced ${stamp(at, desk.now)} WIB` : 'Gmail not synced yet';

  async function syncNow() {
    if (!desk) return;
    setSyncing(true);
    const res = await desk.run({ action: 'sync' });
    setSyncing(false);
    if (!(res instanceof ApiError)) desk.notify('Gmail sync finished: ' + (res.syncSummary || 'nothing new') + '.');
  }

  return (
    <>
      <button className={'sync' + (status === 'error' ? ' sync-error' : '')} popoverTarget="sync-menu" aria-label={label + '. Open sync menu'}>
        <Icon name="sync" size={16} /><span>{label}</span>
      </button>
      <div id="sync-menu" popover="auto" className="sync-menu">
        <h2>Gmail sync</h2>
        <dl>
          <div><dt>Last run</dt><dd>{at && desk ? stamp(at, desk.now) + ' WIB' : 'Never'}</dd></div>
          {data && settingOf(data, 'last_sync_summary') && <div><dt>Result</dt><dd>{settingOf(data, 'last_sync_summary')}</dd></div>}
          {data && status === 'error' && <div><dt>Error</dt><dd className="error">{settingOf(data, 'last_sync_error') || 'Unknown error'}</dd></div>}
          <div><dt>Schedule</dt><dd>Every morning, 07:00 to 08:00 WIB</dd></div>
        </dl>
        <button className="btn btn-primary" onClick={syncNow} disabled={!desk || syncing}>{syncing ? 'Syncing…' : 'Sync now'}</button>
        {MOCK
          ? <p className="hint">Demo data. Nothing here touches a real sheet.</p>
          : <button className="btn" onClick={onDisconnect}>Disconnect this device</button>}
      </div>
    </>
  );
}
