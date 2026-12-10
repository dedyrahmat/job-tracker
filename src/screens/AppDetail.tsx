import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ApiError } from '../api';
import { JT, type App, type AppEvent } from '../core';
import { tagsOf, useChange, useDesk } from '../desk';
import { dayLabel, emailUrl, Icon, proofEmail, ProofLink, shortStatus, stamp, StatusSelect } from '../ui';
import { go } from '../useData';

// Typed text waits for Save. Status, stage, dates and tags save at once.
const TYPED = ['next_action', 'notes', 'company', 'title', 'location', 'work_arrangement', 'employment_type', 'salary',
  'job_url', 'apply_url', 'recruiter_name', 'recruiter_contact', 'description'] as const;
type Draft = Partial<Record<(typeof TYPED)[number], string>>;

/** Unsaved text per application, so opening another row does not lose it. */
const drafts = new Map<string, Draft>();

/** Beside the list on wide screens, the whole screen on phones. Escape or Back returns to the list. */
function Panel({ backTo, title, children }: { backTo: string; title: ReactNode; children: ReactNode }) {
  const head = useRef<HTMLHeadingElement>(null);
  const opener = useRef<Element | null>(null);
  useLayoutEffect(() => {
    opener.current ??= document.activeElement;
    head.current?.focus({ preventScroll: true });
  }, []);
  // Closing hands the keyboard back to the row that was opened, unless focus already moved on.
  useEffect(() => () => {
    if (document.activeElement === document.body && opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true });
  }, []);
  return (
    <aside className="detail" aria-labelledby="detail-title" onKeyDown={(e) => { if (e.key === 'Escape') location.hash = backTo; }}>
      <div className="detail-head">
        <h2 id="detail-title" ref={head} tabIndex={-1}>{title}</h2>
        <a className="btn btn-quiet icon-btn" href={backTo} aria-label="Back to the list"><Icon name="close" size={20} /></a>
      </div>
      {children}
    </aside>
  );
}

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={'field' + (wide ? ' wide' : '')}><span>{label}</span>{children}</label>;
}

/** Saves when the field is left, or on Enter. */
function TagsField({ app }: { app: App }) {
  const change = useChange();
  const saved = tagsOf(app).join(', ');
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    const tags = JT.parseList(text ?? saved);
    if (text !== null && tags.join(', ') !== saved) change([{ id: app.id, changes: { tags } }], 'Tags saved.');
    setText(null);
  };
  return (
    <Field label="Tags">
      <input value={text ?? saved} onChange={(e) => setText(e.target.value)} onBlur={commit} placeholder="remote, referral"
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }} />
    </Field>
  );
}

function FollowUpField({ app }: { app: App }) {
  const change = useChange();
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (value: string) => {
    setDraft(null);
    if (value !== app.follow_up_date) change([{ id: app.id, changes: { follow_up_date: value } }], value ? 'Follow-up date saved.' : 'Follow-up date removed.');
  };
  return (
    <Field label="Follow up on">
      {/* Typing a year passes through 0002, 0020 and 0202, so only a real year saves before the field is left. */}
      <input type="date" value={draft ?? app.follow_up_date} onBlur={() => { if (draft !== null) commit(draft); }}
        onChange={(e) => { if (e.target.value >= '2020') commit(e.target.value); else setDraft(e.target.value); }} />
    </Field>
  );
}

export function AppDetail({ app, backTo, edit }: { app: App; backTo: string; edit: string }) {
  const { data, now, notify } = useDesk();
  const change = useChange();
  const [draft, setDraft] = useState<Draft>(() => drafts.get(app.id) ?? {});
  const [saving, setSaving] = useState(false);
  const editRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (edit) editRef.current?.focus(); }, [edit]);

  const put = (d: Draft) => { drafts.set(app.id, d); setDraft(d); };
  const text = (k: (typeof TYPED)[number]) => ({
    value: draft[k] ?? app[k] ?? '',
    onChange: (e: { target: { value: string } }) => put({ ...draft, [k]: e.target.value }),
  });
  const changes = Object.fromEntries(TYPED.flatMap((k) => {
    const v = draft[k]?.trim();
    return v === undefined || v === (app[k] || '').trim() ? [] : [[k, v]];
  }));
  const dirty = Object.keys(changes).length > 0;

  const locked = JT.statusLocked(app);
  const lastMove = data.activity.find((a) => a.ref_id === app.id && a.type === 'status_changed');
  const proof = lastMove ? proofEmail(lastMove, data.emails) : null;
  const threads = JT.parseJSON<string[]>(app.gmail_threads, []);
  const mails = data.emails
    .filter((e) => e.app_id === app.id || (e.thread_id && threads.includes(e.thread_id)))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const history = data.activity.filter((a) => a.ref_id === app.id).slice(0, 12);
  const archived = JT.parseBool(app.archived);
  const stages = JT.STAGES.filter((s) => JT.STAGE_TO_PRIMARY[s] === app.status || s === app.stage);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!dirty) return;
    if (changes.company === '') { notify('Company cannot be empty.'); return; }
    setSaving(true);
    const ok = await change([{ id: app.id, changes }], 'Saved ' + (changes.company || app.company) + '.');
    setSaving(false);
    if (ok) { // keep only what was typed while saving
      const later = drafts.get(app.id) ?? {};
      put(Object.fromEntries(Object.entries(later).filter(([k, v]) => v !== draft[k as keyof Draft])));
    }
  }
  async function archive() {
    const ok = await change([{ id: app.id, changes: { archived: !archived } }], app.company + (archived ? ' is back in the list.' : ' archived.'));
    if (ok && !archived) location.hash = backTo;
  }

  return (
    <Panel backTo={backTo} title={<>{app.company}<small>{app.title || 'No job title yet'}</small></>}>
      <div className="detail-sec first">
        <div className="status-line">
          <StatusSelect status={app.status} label="Status" onChange={(status) => change([{ id: app.id, changes: { status } }], `${app.company} marked ${shortStatus(status)}.`)} />
          {stages.length > 1 && (
            <select className="select-sm" aria-label="Stage" value={app.stage} onChange={(e) => change([{ id: app.id, changes: { stage: e.target.value } }], 'Stage saved.')}>
              {!app.stage && <option value="">No stage</option>}
              {stages.map((s) => <option key={s}>{s}</option>)}
            </select>
          )}
        </div>
        <p className="by-line">
          {locked ? <span className="by"><Icon name="person" size={14} />You set this status. Emails will not change it.</span>
            : lastMove?.source === 'auto' ? <span className="by"><Icon name="clock" size={14} />Marked after {JT.GHOST_DAYS} days of silence. A reply reopens it.</span>
            : proof ? <>Set by this <ProofLink email={proof} label="email" /></>
            : <span className="by"><Icon name="mail" size={14} />Emails update this status.</span>}
        </p>
        <div className="grid2">
          <FollowUpField key={app.follow_up_date} app={app} />
          <TagsField app={app} />
        </div>
      </div>

      <Events app={app} />

      <form className="detail-sec detail-form" onSubmit={save}>
        <Field label="Next step"><input {...text('next_action')} maxLength={300} placeholder="What do you need to do next?" /></Field>
        <Field label="Notes"><textarea rows={4} {...text('notes')} maxLength={5000} /></Field>

        <details className="more" open={!!edit || undefined}>
          <summary><Icon name="chevron" size={16} />Job details</summary>
          <div className="grid2">
            <Field label="Company"><input {...text('company')} ref={edit === 'company' ? editRef : undefined} required maxLength={300} /></Field>
            <Field label="Job title"><input {...text('title')} ref={edit === 'title' ? editRef : undefined} maxLength={300} /></Field>
            <Field label="Location"><input {...text('location')} maxLength={300} /></Field>
            <Field label="Work setup">
              <select {...text('work_arrangement')}>
                <option value="">Not set</option>{JT.ARRANGEMENTS.map((a) => <option key={a}>{a}</option>)}
              </select>
            </Field>
            <Field label="Employment">
              <select {...text('employment_type')}>
                <option value="">Not set</option>{JT.EMPLOYMENT.map((a) => <option key={a}>{a}</option>)}
              </select>
            </Field>
            <Field label="Salary"><input {...text('salary')} maxLength={300} /></Field>
            <Field label="Job post link"><input type="url" {...text('job_url')} placeholder="https://" /></Field>
            <Field label="Apply link"><input type="url" {...text('apply_url')} placeholder="https://" /></Field>
            <Field label="Recruiter"><input {...text('recruiter_name')} maxLength={300} /></Field>
            <Field label="Recruiter contact"><input {...text('recruiter_contact')} maxLength={300} /></Field>
            <Field label="Description" wide><textarea rows={5} {...text('description')} maxLength={5000} /></Field>
          </div>
        </details>

        {dirty && (
          <div className="save-bar" role="region" aria-label="Unsaved changes">
            <span>Not saved yet</span>
            <button type="button" className="btn" onClick={() => put({})} disabled={saving}>Discard</button>
            <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </div>
        )}
      </form>

      <section className="detail-sec" aria-labelledby="mails">
        <h3 id="mails">Emails{mails.length > 0 && <em>{mails.length}</em>}</h3>
        {mails.length === 0 ? <p className="empty">No emails linked yet.</p> : (
          <ol className="timeline">
            {mails.map((m) => {
              const d = JT.parseDate(m.date);
              return (
                <li key={m.message_id}>
                  <span>{emailUrl(m, data.account) ? <a href={emailUrl(m, data.account)} target="_blank" rel="noreferrer" title="Open in Gmail">{m.subject || '(no subject)'}</a> : m.subject}</span>
                  <small>{[d && stamp(d, now), m.kind, m.from].filter(Boolean).join(' · ')}</small>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="detail-sec" aria-labelledby="hist">
        <h3 id="hist">History</h3>
        {history.length === 0 ? <p className="empty">No history yet.</p> : (
          <ol className="timeline">
            {history.map((a) => {
              const d = JT.parseDate(a.ts);
              return <li key={a.id}><span>{a.summary}</span><small>{d ? stamp(d, now) : ''}<ProofLink email={proofEmail(a, data.emails)} /></small></li>;
            })}
          </ol>
        )}
      </section>

      <div className="detail-foot">
        {(app.job_url || app.apply_url) && <a className="btn" href={app.job_url || app.apply_url} target="_blank" rel="noreferrer"><Icon name="external" size={16} />Job post</a>}
        <button className="btn" onClick={archive}><Icon name="archive" size={16} />{archived ? 'Unarchive' : 'Archive'}</button>
      </div>
    </Panel>
  );
}

const EVENT_TYPES = [{ v: 'interview', l: 'Interview' }, { v: 'call', l: 'Call' }, { v: 'deadline', l: 'Deadline' }, { v: 'other', l: 'Other' }];

function Events({ app }: { app: App }) {
  const { now } = useDesk();
  const change = useChange();
  const events = JT.parseJSON<AppEvent[]>(app.events, []);
  const [type, setType] = useState('interview');
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState('');

  const save = (next: AppEvent[], done: string) => change([{ id: app.id, changes: { events: next } }], done);
  async function add(e: FormEvent) {
    e.preventDefault();
    if (!when) return;
    const at = when + ':00+07:00'; // the picker shows Jakarta wall time
    const label = title.trim() || EVENT_TYPES.find((t) => t.v === type)!.l;
    const ev: AppEvent = type === 'deadline' ? { type, title: label, deadline: at } : { type, title: label, start: at };
    if (await save([...events, ev], label + ' added.')) { setTitle(''); setWhen(''); }
  }

  return (
    <section className="detail-sec" aria-labelledby="events">
      <h3 id="events">Dates</h3>
      {events.length > 0 && (
        <ul className="timeline events">
          {events.map((ev, i) => {
            const d = JT.parseDate(ev.start || ev.deadline);
            return (
              <li key={i}>
                <span>{ev.title}</span>
                <small>{d ? stamp(d, now) : 'No date'}{d && d < now ? ' · past' : ''}</small>
                <button className="btn btn-quiet icon-btn" onClick={() => save(events.filter((_, j) => j !== i), ev.title + ' removed.')}
                  aria-label={'Remove ' + ev.title + (d ? ' on ' + dayLabel(d, now) : '')}><Icon name="close" size={16} /></button>
              </li>
            );
          })}
        </ul>
      )}
      <details className="more">
        <summary><Icon name="chevron" size={16} />Add a date</summary>
        <form className="grid2" onSubmit={add}>
          <Field label="Type"><select value={type} onChange={(e) => setType(e.target.value)}>{EVENT_TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select></Field>
          <Field label="When (WIB)"><input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required /></Field>
          <Field label="What" wide><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Technical interview" maxLength={200} /></Field>
          <button className="btn" disabled={!when}><Icon name="plus" size={16} />Add date</button>
        </form>
      </details>
    </section>
  );
}

export function NewApplication({ backTo }: { backTo: string }) {
  const { data, run, notify } = useDesk();
  const [f, setF] = useState({ company: '', title: '', status: 'Active', location: '', work_arrangement: '', job_url: '', next_action: '', notes: '' });
  const [dup, setDup] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setDup(''); setF((x) => ({ ...x, [k]: e.target.value })); };

  async function submit(e: FormEvent | null, force = false) {
    e?.preventDefault();
    const fields = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
    if (!fields.company) return;
    const before = new Set(data.apps.map((a) => a.id));
    setSaving(true);
    const res = await run({ action: 'createApplication', fields, force }, { local: true });
    setSaving(false);
    if (res instanceof ApiError) {
      if (res.code === 'duplicate') setDup(res.message);
      else notify(res.message);
      return;
    }
    notify('Added ' + fields.company + '.');
    const added = res.apps.find((a) => !before.has(a.id));
    if (added) go('applications/' + added.id); else location.hash = backTo;
  }

  return (
    <Panel backTo={backTo} title="Add an application">
      <form className="detail-sec first detail-form" onSubmit={(e) => submit(e)}>
        <div className="grid2">
          <Field label="Company (required)"><input value={f.company} onChange={set('company')} required maxLength={300} autoComplete="off" /></Field>
          <Field label="Job title"><input value={f.title} onChange={set('title')} maxLength={300} /></Field>
          <Field label="Status">
            <select value={f.status} onChange={set('status')}>{JT.PRIMARY.map((s) => <option key={s} value={s}>{shortStatus(s)}</option>)}</select>
          </Field>
          <Field label="Work setup">
            <select value={f.work_arrangement} onChange={set('work_arrangement')}>
              <option value="">Not set</option>{JT.ARRANGEMENTS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </Field>
          <Field label="Location"><input value={f.location} onChange={set('location')} maxLength={300} /></Field>
          <Field label="Job post link"><input type="url" value={f.job_url} onChange={set('job_url')} placeholder="https://" /></Field>
          <Field label="Next step" wide><input value={f.next_action} onChange={set('next_action')} maxLength={300} /></Field>
          <Field label="Notes" wide><textarea rows={4} value={f.notes} onChange={set('notes')} maxLength={5000} /></Field>
        </div>
        {dup && (
          <div className="notice" role="alert">
            <p>{dup}</p>
            <button type="button" className="btn" onClick={() => submit(null, true)} disabled={saving}>Add it anyway</button>
          </div>
        )}
        <div className="save-bar">
          <a className="btn" href={backTo}>Cancel</a>
          <button className="btn btn-primary" disabled={saving || !f.company.trim()}>{saving ? 'Adding…' : 'Add application'}</button>
        </div>
      </form>
    </Panel>
  );
}
