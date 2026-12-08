import { useState } from 'react';
import { JT, type App, type Digest, type Email } from './core';
import { live, useDesk } from './desk';
import type { Action } from './api';
import { daysSince, Icon, SignTitle } from './ui';
import { href } from './useData';

/** The review queue: unmatched emails, flagged applications and 30-day silences. Every item ends in a decision. */
export function NeedsYou({ digest, id }: { digest: Digest; id?: string }) {
  const { data, run, now, notify } = useDesk();
  const [working, setWorking] = useState('');
  const [attaching, setAttaching] = useState('');
  const count = digest.reviewEmails.length + digest.reviewApps.length + digest.ghosts.length;

  async function act(key: string, action: Action, done: string) {
    setWorking(key);
    const res = await run(action);
    setWorking('');
    if (!(res instanceof Error)) notify(done);
  }
  const busy = (key: string) => working === key;

  return (
    <section className="needs" aria-labelledby={id}>
      <SignTitle icon="alert" id={id}>Needs you · {count}</SignTitle>
      {count === 0 && <p className="empty">Nothing needs you. Gmail is checked every morning at 07:00 WIB.</p>}
      <ul className="rv-list">
        {digest.reviewEmails.map((e) => (
          <li className="rv" key={e.message_id}>
            <b>{e.subject || '(no subject)'}</b>
            <p>{e.company_guess || e.from} · not matched to an application</p>
            {attaching === e.message_id
              ? <AttachForm email={e} apps={live(data.apps)} busy={busy(e.message_id)} onCancel={() => setAttaching('')}
                  onAttach={(appId) => act(e.message_id, { action: 'review', op: 'attachEmail', messageId: e.message_id, appId }, 'Email attached.')} />
              : <div className="actions">
                  <button className="btn btn-primary" onClick={() => setAttaching(e.message_id)} disabled={!!working}>Attach to…</button>
                  <button className="btn" disabled={!!working} onClick={() => act(e.message_id, { action: 'review', op: 'ignoreEmail', messageId: e.message_id }, 'Email ignored.')}>
                    {busy(e.message_id) ? 'Working…' : 'Ignore'}</button>
                  {e.view_url && <a className="btn btn-quiet" href={e.view_url} target="_blank" rel="noreferrer"><Icon name="mail" size={14} />Open email</a>}
                </div>}
          </li>
        ))}
        {digest.reviewApps.map((a) => (
          <li className="rv" key={a.id}>
            <b>{a.company}{a.title ? ' · ' + a.title : ''}</b>
            <p>{a.review_reason || 'Check that this application looks right.'}</p>
            <div className="actions">
              <a className="btn btn-primary" href={href('applications/' + a.id)}>Check it</a>
              <button className="btn" disabled={!!working} onClick={() => act(a.id, { action: 'review', op: 'clear', appId: a.id }, a.company + ' marked as checked.')}>
                {busy(a.id) ? 'Working…' : 'Looks right'}</button>
            </div>
          </li>
        ))}
        {digest.ghosts.map((a) => (
          <li className="rv" key={a.id}>
            <b>{a.company}{a.title ? ' · ' + a.title : ''}</b>
            <p>No word for {daysSince(JT.lastActivityAt(a), now)} days. Mark as ghosted?</p>
            <div className="actions">
              <button className="btn btn-primary" disabled={!!working}
                onClick={() => act(a.id + ':g', { action: 'updateApplication', id: a.id, changes: { status: 'No Response / Ghosted' } }, a.company + ' marked as ghosted.')}>
                {busy(a.id + ':g') ? 'Working…' : 'Mark ghosted'}</button>
              <button className="btn" disabled={!!working} onClick={() => act(a.id, { action: 'review', op: 'stillActive', appId: a.id }, a.company + ' kept active for another 30 days.')}>
                {busy(a.id) ? 'Working…' : 'Still active'}</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AttachForm({ email, apps, busy, onAttach, onCancel }: { email: Email; apps: App[]; busy: boolean; onAttach: (id: string) => void; onCancel: () => void }) {
  const guess = email.company_guess ? JT.normCompany(email.company_guess) : '';
  const sorted = [...apps].sort((a, b) => a.company.localeCompare(b.company));
  const [appId, setAppId] = useState(() => sorted.find((a) => guess && JT.normCompany(a.company) === guess)?.id || '');
  const fieldId = 'attach-' + email.message_id;
  return (
    <form className="attach" onSubmit={(ev) => { ev.preventDefault(); if (appId) onAttach(appId); }}>
      <label htmlFor={fieldId}>Which application is this email about?</label>
      <select id={fieldId} value={appId} onChange={(ev) => setAppId(ev.target.value)} required>
        <option value="">Choose an application</option>
        {sorted.map((a) => <option key={a.id} value={a.id}>{a.company}{a.title ? ' · ' + a.title : ''}</option>)}
      </select>
      <div className="actions">
        <button className="btn btn-primary" disabled={!appId || busy}>{busy ? 'Attaching…' : 'Attach'}</button>
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </form>
  );
}
