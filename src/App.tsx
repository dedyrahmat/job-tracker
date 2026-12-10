import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { ApiError, clearConnection, getConnection, MOCK, saveConnection } from './api';
import { JT } from './core';
import { DeskContext, settingOf, type Desk } from './desk';
import { Activity } from './screens/Activity';
import { Applications } from './screens/Applications';
import { Connect } from './screens/Connect';
import { Dashboard } from './screens/Dashboard';
import { Discoveries } from './screens/Discoveries';
import { EmailGlance } from './EmailGlance';
import { Icon, stamp, type IconName } from './ui';
import type { Email } from './core';
import { href, useData, useRoute } from './useData';
import './App.css';

const SEEN_KEY = 'jobdesk.lastSeen';
const NAV: { id: string; label: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'applications', label: 'Applications', icon: 'applications' },
  { id: 'discoveries', label: 'Discoveries', icon: 'discoveries' },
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
  const [toast, setToast] = useState<Toast | null>(null);
  const [reading, setReading] = useState<Email | null>(null);
  const notify = useCallback((text: string, undo?: () => void) => setToast({ text, undo, at: Date.now() }), []);
  const closeToast = useCallback(() => setToast(null), []);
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
  const page = route.parts[0] === 'today' ? 'dashboard' : route.parts[0]; // links saved before the dashboard
  const tab = page === 'activity' ? 'dashboard' : page;

  useEffect(() => {
    document.title = (conn ? (page === 'activity' ? 'Activity' : NAV.find((n) => n.id === page)?.label || 'No page here') : 'Connect') + ' · Job Desk';
  }, [page, conn]);

  useLayoutEffect(() => { window.scrollTo(0, 0); }, [page]); // a hash link keeps the old page's scroll

  const desk: Desk | null = useMemo(() => (data ? { data, run, now, notify, lastSeen, openEmail: setReading } : null), [data, run, now, notify, lastSeen]);
  const digest = useMemo(() => (data ? JT.todayDigest(data, now) : null), [data, now]);

  if (!conn) {
    return <Connect message={authMessage} onConnected={(c) => { saveConnection(c); setAuthMessage(''); setConn(c); }} />;
  }

  const counts: Record<string, { n: number; what: string }> = digest && data ? {
    dashboard: { n: digest.reviewEmails.length + digest.reviewApps.length, what: 'to decide' },
    discoveries: { n: data.discs.filter((d) => d.status === 'New').length, what: 'new' },
  } : {};
  const disconnect = () => { clearConnection(); setConn(null); };

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <header className="side">
        <a className="logo" href={href('dashboard')}><span className="logo-mark" aria-hidden="true">J</span>Job Desk</a>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <a key={n.id} href={href(n.id)} aria-current={tab === n.id ? 'page' : undefined}>
              <Icon name={n.icon} size={20} />
              <span>{n.label}</span>
              {!!counts[n.id]?.n && <em>{counts[n.id].n}<span className="sr-only"> {counts[n.id].what}</span></em>}
            </a>
          ))}
        </nav>
        <SyncMenu busy={busy} desk={desk} onDisconnect={disconnect} />
      </header>

      <main id="main" tabIndex={-1}>
        {desk ? (
          <DeskContext.Provider value={desk}>
            {page === 'dashboard' && <Dashboard />}
            {page === 'applications' && <Applications route={route} />}
            {page === 'discoveries' && <Discoveries key={route.parts[1] || ''} id={route.parts[1]} />}
            {page === 'activity' && <Activity />}
            {!NAV.some((n) => n.id === tab) && (
              <section className="card notice-card"><h1>No page here</h1><p>That link does not lead anywhere. <a href={href('dashboard')}>Go to the dashboard</a></p></section>
            )}
          </DeskContext.Provider>
        ) : loadError ? (
          <section className="card notice-card" role="alert">
            <h1>Could not load your sheet</h1>
            <p>{loadError.message}</p>
            <div className="actions">
              <button className="btn btn-primary" onClick={retry}>Try again</button>
              <button className="btn" onClick={disconnect}>Change connection</button>
            </div>
          </section>
        ) : <Loading />}
      </main>

      {reading && data && <EmailGlance email={reading} account={data.account} onClose={() => setReading(null)} />}

      <div className="toast" role="region" aria-label="Notifications">
        <div className="sr-only" role="status">{toast && toast.text + (toast.undo ? ' Undo available.' : '')}</div>
        {toast && <ToastBox key={toast.at} toast={toast} onClose={closeToast} />}
      </div>
    </>
  );
}

function Loading() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">Reading your sheet…</p>
      <div className="skeleton skeleton-title" />
      <div className="tiles">{[0, 1, 2, 3].map((n) => <div key={n} className="skeleton skeleton-tile" />)}</div>
      <div className="skeleton skeleton-list" />
    </div>
  );
}

interface Toast { text: string; at: number; undo?: () => void }

/** Closes by itself, but waits while the pointer or the keyboard is on it. */
function ToastBox({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held) return;
    const t = setTimeout(onClose, toast.undo ? 8000 : 5000);
    return () => clearTimeout(t);
  }, [held, toast, onClose]);
  return (
    <div className="toast-box" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <p aria-hidden="true">{toast.text}</p>
      {toast.undo && <button className="toast-btn" onClick={() => { onClose(); toast.undo?.(); }}>Undo</button>}
      <button className="toast-btn" onClick={onClose} aria-label="Close message"><Icon name="close" size={16} /></button>
    </div>
  );
}

function SyncMenu({ busy, desk, onDisconnect }: { busy: boolean; desk: Desk | null; onDisconnect: () => void }) {
  const [syncing, setSyncing] = useState(false);
  const data = desk?.data;
  const at = data ? JT.parseDate(settingOf(data, 'last_sync_at')) : null;
  const status = data ? settingOf(data, 'last_sync_status') : '';
  const label = syncing ? 'Syncing Gmail…' : busy ? 'Updating…' : status === 'error' ? 'Sync failed' : at && desk ? `Synced ${stamp(at, desk.now)}` : 'Not synced yet';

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
