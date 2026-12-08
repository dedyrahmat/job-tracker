import { useState, type FormEvent } from 'react';
import { ApiError, call, type Connection } from '../api';
import { Icon } from '../ui';

// The token is sent to this URL, so only accept an Apps Script web-app address.
const SCRIPT_URL = /^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+|macros)\/s\/[\w-]+\/exec$/;

export function Connect({ message, onConnected }: { message?: string; onConnected: (c: Connection) => void }) {
  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');
  const [error, setError] = useState(message || '');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const c = { url: url.trim(), token: token.trim() };
    if (!SCRIPT_URL.test(c.url)) { setError('That is not an Apps Script web-app URL. It starts with https://script.google.com/macros/s/ and ends with /exec.'); return; }
    setBusy(true); setError('');
    try {
      await call({ action: 'load' }, c);
      onConnected(c);
    } catch (err) {
      setError(err instanceof ApiError && err.code === 'unauthorized' ? 'The script did not accept that token. Copy it again from the setup() log.' : (err as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <div className="connect">
      <header className="bar"><span className="logo"><span className="logo-mark" aria-hidden="true">J</span>Job Desk</span></header>
      <section className="band band-connect" aria-labelledby="connect-title">
        <div className="gate"><span className="pic pic-lg"><Icon name="link" size={40} /></span></div>
        <div className="band-text">
          <h1 id="connect-title">Connect Job Desk to your sheet</h1>
          <p>The URL and token stay in this browser and go only to your own Apps Script.</p>
        </div>
      </section>
      <div className="connect-cols">
        <form className="pnl connect-form" onSubmit={submit}>
          <label className="field"><span>Web-app URL</span>
            <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} required placeholder="https://script.google.com/macros/s/…/exec" autoComplete="off" spellCheck={false} />
          </label>
          <label className="field"><span>Token</span>
            <input type="password" value={token} onChange={(e) => setToken(e.target.value)} required autoComplete="off" spellCheck={false} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Checking…' : 'Connect'}</button>
        </form>
        <div className="pnl connect-help">
          <h2>Where to find them</h2>
          <ol>
            <li><b>Token:</b> open the sheet's Apps Script editor, run <code>setup()</code> once, and copy the token from the execution log.</li>
            <li><b>URL:</b> the web-app address printed by <code>npm run deploy:script</code>, ending in <code>/exec</code>.</li>
            <li>Each device asks once. Disconnect from the sync menu to forget them.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
