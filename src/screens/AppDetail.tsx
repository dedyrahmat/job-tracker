import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ApiError } from '../api';
import { JT, type App, type AppEvent } from '../core';
import { tagsOf, useDesk } from '../desk';
import { dayLabel, Icon, proofEmail, ProofLink, SignTitle, stamp, Status } from '../ui';
import { go } from '../useData';

const FIELDS = ['status', 'stage', 'next_action', 'follow_up_date', 'notes', 'company', 'title', 'location', 'work_arrangement',
  'employment_type', 'salary', 'job_url', 'apply_url', 'recruiter_name', 'recruiter_contact', 'tags', 'description'] as const;
type Form = Record<(typeof FIELDS)[number], string>;

const formOf = (a: App): Form =>
  Object.fromEntries(FIELDS.map((k) => [k, k === 'tags' ? tagsOf(a).join(', ') : a[k] || ''])) as Form;

function changesOf(a: App, f: Form): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of FIELDS) {
    if (k === 'tags') {
      const next = JT.parseList(f.tags);
      if (next.join('\n') !== tagsOf(a).join('\n')) out.tags = next;
    } else if (f[k].trim() !== (a[k] || '').trim()) out[k] = f[k].trim();
  }
  return out;
}

/** Side panel on wide screens, a full page on phones. Escape or Back returns to the list. */
function Panel({ backTo, title, children }: { backTo: string; title: ReactNode; children: ReactNode }) {
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, []);
  return (
    <aside className="detail" aria-labelledby="detail-title" onKeyDown={(e) => { if (e.key === 'Escape') location.hash = backTo; }}>
      <div className="detail-head">
        <a className="btn btn-quiet back" href={backTo}><Icon name="back" size={16} />Back to the list</a>
        <h2 id="detail-title" ref={head} tabIndex={-1}>{title}</h2>
      </div>
      {children}
    </aside>
  );
}

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={'field' + (wide ? ' wide' : '')}><span>{label}</span>{children}</label>;
}

export function AppDetail({ app, backTo }: { app: App; backTo: string }) {
  const { data, run, now, notify } = useDesk();
  const [form, setForm] = useState(() => formOf(app));
  const [saving, setSaving] = useState(false);
  const changes = changesOf(app, form);
  const dirty = Object.keys(changes).length > 0;
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const manual = app.status_source === 'manual' || JT.parseJSON<string[]>(app.manual_fields, []).includes('status');
  const lastMove = data.activity.find((a) => a.ref_id === app.id && a.type === 'status_changed');
  const proof = lastMove ? proofEmail(lastMove, data.emails) : null;
  const threads = JT.parseJSON<string[]>(app.gmail_threads, []);
  const mails = data.emails
    .filter((e) => e.app_id === app.id || (e.thread_id && threads.includes(e.thread_id)))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const history = data.activity.filter((a) => a.ref_id === app.id).slice(0, 12);
  const archived = JT.parseBool(app.archived);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!dirty) return;
    if (form.company.trim() === '') { notify('Company cannot be empty.'); return; }
    setSaving(true);
    const res = await run({ action: 'updateApplication', id: app.id, changes });
    setSaving(false);
    if (!(res instanceof ApiError)) notify('Saved ' + (form.company || app.company) + '.');
  }
  async function archive() {
    const res = await run({ action: 'updateApplication', id: app.id, changes: { archived: !archived } });
    if (res instanceof ApiError) return;
    notify(archived ? app.company + ' is back on the board.' : app.company + ' archived. Find it under Archived: Shown.');
    if (!archived) location.hash = backTo;
  }

  return (
    <Panel backTo={backTo} title={<>{app.company}<small>{app.title}</small></>}>
      <form className="detail-form" onSubmit={save}>
        <div className="status-block">
          <Field label="Status">
            <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value, stage: JT.defaultStageFor(e.target.value, f.stage) }))}>
              {JT.PRIMARY.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Stage">
            <select value={form.stage} onChange={set('stage')}>
              {!JT.STAGES.includes(form.stage) && <option value={form.stage}>{form.stage || 'No stage'}</option>}
              {JT.STAGES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <p className="provenance">
            {manual
              ? <><Icon name="person" size={14} />You set this status. Email sync will not change it.</>
              : proof ? <>Set from email · <ProofLink email={proof} /></> : <><Icon name="mail" size={14} />Set from email</>}
          </p>
        </div>

        <div className="grid2">
          <Field label="Next action" wide><input value={form.next_action} onChange={set('next_action')} maxLength={300} placeholder="What do you need to do next?" /></Field>
          <Field label="Follow up on"><input type="date" value={form.follow_up_date} onChange={set('follow_up_date')} /></Field>
          <Field label="Tags"><input value={form.tags} onChange={set('tags')} placeholder="remote, referral" /></Field>
          <Field label="Notes" wide><textarea rows={4} value={form.notes} onChange={set('notes')} maxLength={5000} /></Field>
        </div>

        <details className="more">
          <summary><Icon name="plus" size={14} />Job details</summary>
          <div className="grid2">
            <Field label="Company"><input value={form.company} onChange={set('company')} required maxLength={300} /></Field>
            <Field label="Role"><input value={form.title} onChange={set('title')} maxLength={300} /></Field>
            <Field label="Location"><input value={form.location} onChange={set('location')} maxLength={300} /></Field>
            <Field label="Setup">
              <select value={form.work_arrangement} onChange={set('work_arrangement')}>
                <option value="">Not set</option>{JT.ARRANGEMENTS.map((a) => <option key={a}>{a}</option>)}
              </select>
            </Field>
            <Field label="Employment">
              <select value={form.employment_type} onChange={set('employment_type')}>
                <option value="">Not set</option>{JT.EMPLOYMENT.map((a) => <option key={a}>{a}</option>)}
              </select>
            </Field>
            <Field label="Salary"><input value={form.salary} onChange={set('salary')} maxLength={300} /></Field>
            <Field label="Job post"><input type="url" value={form.job_url} onChange={set('job_url')} placeholder="https://" /></Field>
            <Field label="Apply link"><input type="url" value={form.apply_url} onChange={set('apply_url')} placeholder="https://" /></Field>
            <Field label="Recruiter"><input value={form.recruiter_name} onChange={set('recruiter_name')} maxLength={300} /></Field>
            <Field label="Recruiter contact"><input value={form.recruiter_contact} onChange={set('recruiter_contact')} maxLength={300} /></Field>
            <Field label="Description" wide><textarea rows={5} value={form.description} onChange={set('description')} maxLength={5000} /></Field>
          </div>
        </details>

        {dirty && (
          <div className="save-bar" role="region" aria-label="Unsaved changes">
            <span>Unsaved changes</span>
            <button type="button" className="btn" onClick={() => setForm(formOf(app))} disabled={saving}>Discard</button>
            <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
          </div>
        )}
      </form>

      <Events app={app} />

      <section className="detail-sec" aria-labelledby="mails">
        <SignTitle icon="mail" id="mails">Emails · {mails.length}</SignTitle>
        {mails.length === 0 ? <p className="empty">No emails linked yet.</p> : (
          <ol className="timeline">
            {mails.map((m) => {
              const d = JT.parseDate(m.date);
              return (
                <li key={m.message_id}>
                  <span className="n">{d ? stamp(d, now) : ''}</span>
                  <span className="tl-main">
                    {m.view_url ? <a href={m.view_url} target="_blank" rel="noreferrer">{m.subject || '(no subject)'}</a> : m.subject}
                    <small>{m.from}</small>
                  </span>
                  <span className="kind">{m.kind || 'email'}</span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="detail-sec" aria-labelledby="hist">
        <SignTitle icon="list" id="hist">History</SignTitle>
        {history.length === 0 ? <p className="empty">No history yet.</p> : (
          <ol className="timeline">
            {history.map((a) => {
              const d = JT.parseDate(a.ts);
              return (
                <li key={a.id}>
                  <span className="n">{d ? stamp(d, now) : ''}</span>
                  <span>{a.summary}</span>
                  <ProofLink email={proofEmail(a, data.emails)} />
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <div className="detail-foot">
        <Status status={app.status} />
        {(app.job_url || app.apply_url) && <a className="btn btn-quiet" href={app.job_url || app.apply_url} target="_blank" rel="noreferrer"><Icon name="external" size={14} />Job post</a>}
        <button className="btn" onClick={archive}><Icon name="archive" size={14} />{archived ? 'Unarchive' : 'Archive'}</button>
      </div>
    </Panel>
  );
}

const EVENT_TYPES = [{ v: 'interview', l: 'Interview' }, { v: 'call', l: 'Call' }, { v: 'deadline', l: 'Deadline' }, { v: 'other', l: 'Other' }];

function Events({ app }: { app: App }) {
  const { run, now, notify } = useDesk();
  const events = JT.parseJSON<AppEvent[]>(app.events, []);
  const [type, setType] = useState('interview');
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(next: AppEvent[], done: string) {
    setBusy(true);
    const res = await run({ action: 'updateApplication', id: app.id, changes: { events: next } });
    setBusy(false);
    if (!(res instanceof ApiError)) { notify(done); return true; }
    return false;
  }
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
      <SignTitle icon="calendar" id="events">Dates</SignTitle>
      {events.length > 0 && (
        <ul className="timeline">
          {events.map((ev, i) => {
            const d = JT.parseDate(ev.start || ev.deadline);
            return (
              <li key={i}>
                <span className="n">{d ? stamp(d, now) : 'No date'}</span>
                <span>{ev.title}{d && d < now ? ' · past' : ''}</span>
                <button className="btn btn-quiet" disabled={busy} onClick={() => save(events.filter((_, j) => j !== i), ev.title + ' removed.')}
                  aria-label={'Remove ' + ev.title + (d ? ' on ' + dayLabel(d, now) : '')}><Icon name="close" size={14} />Remove</button>
              </li>
            );
          })}
        </ul>
      )}
      <form className="event-form" onSubmit={add}>
        <label className="field"><span>Type</span>
          <select value={type} onChange={(e) => setType(e.target.value)}>{EVENT_TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select>
        </label>
        <label className="field"><span>What</span><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Technical interview" maxLength={200} /></label>
        <label className="field"><span>When (WIB)</span><input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required /></label>
        <button className="btn" disabled={busy || !when}><Icon name="plus" size={14} />Add date</button>
      </form>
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
      <form className="detail-form" onSubmit={(e) => submit(e)}>
        <div className="grid2">
          <Field label="Company (required)"><input value={f.company} onChange={set('company')} required maxLength={300} autoComplete="off" /></Field>
          <Field label="Role"><input value={f.title} onChange={set('title')} maxLength={300} /></Field>
          <Field label="Status">
            <select value={f.status} onChange={set('status')}>{JT.PRIMARY.map((s) => <option key={s}>{s}</option>)}</select>
          </Field>
          <Field label="Setup">
            <select value={f.work_arrangement} onChange={set('work_arrangement')}>
              <option value="">Not set</option>{JT.ARRANGEMENTS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </Field>
          <Field label="Location"><input value={f.location} onChange={set('location')} maxLength={300} /></Field>
          <Field label="Job post"><input type="url" value={f.job_url} onChange={set('job_url')} placeholder="https://" /></Field>
          <Field label="Next action" wide><input value={f.next_action} onChange={set('next_action')} maxLength={300} /></Field>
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
