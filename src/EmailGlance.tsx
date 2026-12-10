import { useEffect, useRef, useState } from 'react';
import { readEmail, type EmailText } from './api';
import { JT, type Email } from './core';
import { emailUrl, Icon, stamp } from './ui';

/** Texts already read this visit, so opening the same email again is instant. */
const seen = new Map<string, EmailText>();

/**
 * An email's text over the page. Gmail will not load inside another page, so the script reads the
 * message and this shows it as plain text; "Open in Gmail" goes to the real thing.
 */
export function EmailGlance({ email, account, onClose }: { email: Email; account?: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState<EmailText | null>(seen.get(email.message_id) ?? null);
  const [error, setError] = useState('');
  const url = emailUrl(email, account);
  const when = JT.parseDate(email.date);

  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    if (text) return;
    let live = true;
    readEmail(email.message_id).then(
      (t) => { seen.set(email.message_id, t); if (live) setText(t); },
      (e: Error) => { if (live) setError(e.message); },
    );
    return () => { live = false; };
  }, [email.message_id, text]);

  return (
    <dialog ref={dialog} className="glance" aria-labelledby="glance-title" onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <article className="glance-panel">
        <header className="glance-head">
          <div>
            <h2 id="glance-title">{email.subject || '(no subject)'}</h2>
            <p>{[text?.from || email.from, when && stamp(when, new Date())].filter(Boolean).join(' · ')}</p>
          </div>
          {url && <a className="btn btn-sm" href={url} target="_blank" rel="noreferrer"><Icon name="external" size={14} />Open in Gmail</a>}
          <button className="btn btn-quiet icon-btn" onClick={() => dialog.current?.close()} aria-label="Close"><Icon name="close" size={20} /></button>
        </header>
        <div className="glance-body" aria-busy={!text && !error}>
          {text ? <div className="glance-text">{text.text.replace(/\n{3,}/g, '\n\n').trim()}</div>
            : error ? <p className="error" role="alert">{error}</p>
            : <>
                <p className="sr-only" role="status">Reading the email…</p>
                {[92, 100, 78, 96, 60].map((w) => <div key={w} className="skeleton skeleton-line" style={{ width: w + '%' }} />)}
              </>}
        </div>
      </article>
    </dialog>
  );
}
