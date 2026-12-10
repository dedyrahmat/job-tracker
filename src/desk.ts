import { createContext, useContext } from 'react';
import { ApiError, type Edit } from './api';
import { JT, type App, type Data, type Email } from './core';
import type { Run } from './useData';

export interface Desk {
  data: Data;
  run: Run;
  now: Date;
  /** Short message at the bottom of the screen, with an Undo button when undo is given. */
  notify: (message: string, undo?: () => void) => void;
  /** When the person last left the app; null on a first visit. */
  lastSeen: Date | null;
  /** Opens an email's text in a dialog over the page. */
  openEmail: (email: Email) => void;
}

export const DeskContext = createContext<Desk | null>(null);
export function useDesk(): Desk {
  const d = useContext(DeskContext);
  if (!d) throw new Error('useDesk outside DeskContext');
  return d;
}

export const GHOSTED = 'No Response / Ghosted';
export const live = (apps: App[]) => apps.filter((a) => !JT.parseBool(a.archived));
export const isOpen = (a: App) => JT.OPEN_STATUSES.includes(a.status);
export function tagsOf(a: App): string[] {
  const j = JT.parseJSON<unknown>(a.tags, null);
  return Array.isArray(j) ? j.map(String) : JT.parseList(a.tags);
}
export const settingOf = (d: Data, key: string) => d.settings.find((s) => s.key === key)?.value || '';

// ------------------------------------------------------------------ changing applications, with Undo
const cell = (v: unknown) => (typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : Array.isArray(v) ? JSON.stringify(v) : String(v ?? ''));

/** The edit applied to a row in memory, the same way the script will apply it to the sheet. */
function preview(a: App, e: Edit): App {
  const next: App = { ...a };
  for (const [k, v] of Object.entries(e.changes)) next[k] = cell(v);
  if ('status' in e.changes && !('stage' in e.changes)) next.stage = JT.defaultStageFor(next.status, a.stage);
  if (next.status !== a.status) Object.assign(next, { status_source: 'manual', needs_review: 'FALSE', review_reason: '' });
  if (e.restore) Object.assign(next, { status_source: e.restore.status_source, review_reason: e.restore.review_reason, needs_review: cell(!!e.restore.review_reason) });
  return next;
}

function reverse(a: App, e: Edit): Edit {
  const changes: Record<string, unknown> = {};
  const keys = new Set(Object.keys(e.changes));
  if (keys.has('status')) keys.add('stage');
  for (const k of keys) {
    if (k === 'archived') changes.archived = JT.parseBool(a.archived);
    else if (k === 'tags') changes.tags = tagsOf(a);
    else if (k === 'events') changes.events = JT.parseJSON(a.events, []);
    else if (k !== 'stage' || JT.STAGES.includes(a.stage)) changes[k] = a[k] ?? '';
  }
  return { id: a.id, changes, restore: {
    manual_fields: JT.parseJSON<string[]>(a.manual_fields, []), status_source: a.status_source,
    last_status_update: a.last_status_update, review_reason: JT.parseBool(a.needs_review) ? a.review_reason : '' } };
}

/** Saves edits at once and offers Undo. Resolves to false when the sheet refused them. */
export function useChange() {
  const { data, run, notify } = useDesk();
  const send = (edits: Edit[]) => run({ action: 'updateApplications', items: edits }, {
    optimistic: (d) => ({ apps: d.apps.map((a) => { const e = edits.find((x) => x.id === a.id); return e ? preview(a, e) : a; }) }),
  });
  return async (edits: Edit[], done: string): Promise<boolean> => {
    const back = edits.flatMap((e) => { const a = data.apps.find((x) => x.id === e.id); return a ? [reverse(a, e)] : []; });
    if (await send(edits) instanceof ApiError) return false;
    notify(done, () => { send(back).then((r) => { if (!(r instanceof ApiError)) notify('Undone.'); }); });
    return true;
  };
}
