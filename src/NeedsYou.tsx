import { useState } from 'react';
import { ApiError, type Action } from './api';
import { JT, type App, type Digest, type Email } from './core';
import { live, useChange, useDesk } from './desk';
import { emailUrl, Icon, shortStatus } from './ui';
import { href, type RunOptions } from './useData';

const FIRST = 5;

/** What the app could not work out alone. Each row is one question with the best guess as the first button. */
export function NeedsYou({ digest }: { digest: Digest }) {
  const [all, setAll] = useState(false);
  const rows = [
    ...digest.reviewEmails.map((e) => <EmailRow key={e.message_id} email={e} />),
    ...digest.reviewApps.map((a) => <AppRow key={a.id} app={a} />),
  ];
  return (
    <section className="card" aria-labelledby="needs">
      <h2 id="needs" className="card-title">Needs you{rows.length > 0 && <em>{rows.length}</em>}</h2>
      {rows.length === 0
        ? <p className="empty">Nothing needs you. Gmail is checked every morning at 07:00.</p>
        : <ul className="rows">{all ? rows : rows.slice(0, FIRST)}</ul>}
      {rows.length > FIRST && <button className="link-btn" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button>}
    </section>
  );
}

const titled = (a: App) => a.company + (a.title ? ', ' + a.title : '');

/** The application an unmatched email is most likely about: same company name, then the closest job title. */
function guessApp(e: Email, apps: App[]): App | null {
  const company = JT.normCompany(e.company_guess || '');
  const text = ` ${e.subject} ${e.snippet} `.toLowerCase();
  const pool = apps.filter((a) => {
    const c = JT.normCompany(a.company);
    return c && (c === company || (c.length > 3 && text.includes(' ' + c + ' ')));
  });
  const score = (a: App) => JT.titleSimilarity(a.title, e.title_guess || e.subject) + (JT.OPEN_STATUSES.includes(a.status) ? 1 : 0);
  return pool.sort((a, b) => score(b) - score(a))[0] ?? null;
}

function useAct() {
  const { run, notify } = useDesk();
  return async (action: Action, done: string, optimistic: RunOptions['optimistic']) => {
    const res = await run(action, { optimistic });
    if (!(res instanceof ApiError)) notify(done);
  };
}

function EmailRow({ email: e }: { email: Email }) {
  const { data } = useDesk();
  const act = useAct();
  const apps = live(data.apps);
  const guess = guessApp(e, apps);
  const [choosing, setChoosing] = useState(false);
  const [appId, setAppId] = useState('');
  const status = JT.statusForKind(e.kind);
  const url = emailUrl(e, data.account);

  const link = (id: string) => act({ action: 'review', op: 'attachEmail', messageId: e.message_id, appId: id },
    'Linked to ' + (apps.find((a) => a.id === id)?.company || 'the application') + '.',
    (d) => ({ emails: d.emails.map((x) => (x.message_id === e.message_id ? { ...x, app_id: id, review: 'FALSE' } : x)) }));
  const ignore = () => act({ action: 'review', op: 'ignoreEmail', messageId: e.message_id }, 'Email ignored.',
    (d) => ({ emails: d.emails.map((x) => (x.message_id === e.message_id ? { ...x, review: 'FALSE' } : x)) }));

  return (
    <li className="row">
      <span className="row-icon"><Icon name="mail" /></span>
      <div className="row-main">
        {url ? <a className="strong" href={url} target="_blank" rel="noreferrer" title="Open in Gmail">{e.subject || '(no subject)'}</a> : <b>{e.subject}</b>}
        <p>{guess ? <>Looks like <b>{titled(guess)}</b>{status && status !== guess.status && <>. Linking marks it {shortStatus(status)}</>}</>
          : <>From {e.company_guess || e.from}. Which application is it about?</>}</p>
      </div>
      {choosing || !guess ? (
        <form className="actions" onSubmit={(ev) => { ev.preventDefault(); if (appId) link(appId); }}>
          <select className="pick" aria-label="Application for this email" value={appId} onChange={(ev) => setAppId(ev.target.value)} required>
            <option value="">Choose application</option>
            {[...apps].sort((a, b) => a.company.localeCompare(b.company)).map((a) => <option key={a.id} value={a.id}>{titled(a)}</option>)}
          </select>
          <button className="btn btn-primary" disabled={!appId}>Link it</button>
          {guess
            ? <button type="button" className="btn" onClick={() => setChoosing(false)}>Cancel</button>
            : <button type="button" className="btn" onClick={ignore}>Ignore</button>}
        </form>
      ) : (
        <div className="actions">
          <button className="btn btn-primary" onClick={() => link(guess.id)}>Yes, link it</button>
          <button className="btn" onClick={() => setChoosing(true)}>Another</button>
          <button className="btn" onClick={ignore}>Ignore</button>
        </div>
      )}
    </li>
  );
}

function AppRow({ app: a }: { app: App }) {
  const { data } = useDesk();
  const act = useAct();
  const change = useChange();
  const suggested = JT.suggestedStatus(a.review_reason);
  const status = suggested !== a.status ? suggested : '';
  const email = data.emails.filter((e) => e.app_id === a.id && JT.parseBool(e.review)).sort((x, y) => String(y.date).localeCompare(String(x.date)))[0];
  const url = email ? emailUrl(email, data.account) : '';

  const clear = (done: string) => act({ action: 'review', op: 'clear', appId: a.id }, done,
    (d) => ({ apps: d.apps.map((x) => (x.id === a.id ? { ...x, needs_review: 'FALSE', review_reason: '' } : x)) }));

  return (
    <li className="row">
      <span className="row-icon"><Icon name="applications" /></span>
      <div className="row-main">
        <a className="strong" href={href('applications/' + a.id)}>{titled(a)}</a>
        <p>
          {status ? <>An email may mean <b>{shortStatus(status)}</b>. It is marked {shortStatus(a.status)} now.</>
            : /^Company was guessed/.test(a.review_reason) ? 'Is the company name right? It was guessed from the email address.'
            : a.review_reason || 'Check that this looks right.'}
          {url && <> <a href={url} target="_blank" rel="noreferrer">Read the email</a></>}
        </p>
      </div>
      <div className="actions">
        {status ? <>
          <button className="btn btn-primary" onClick={() => change([{ id: a.id, changes: { status } }], `${a.company} marked ${shortStatus(status)}.`)}>Mark {shortStatus(status)}</button>
          <button className="btn" onClick={() => clear(`${a.company} left as ${shortStatus(a.status)}.`)}>Ignore</button>
        </> : <>
          <button className="btn btn-primary" onClick={() => clear(a.company + ' checked.')}>Looks right</button>
          <a className="btn" href={href('applications/' + a.id, { edit: 'company' })}>Fix it</a>
        </>}
      </div>
    </li>
  );
}
