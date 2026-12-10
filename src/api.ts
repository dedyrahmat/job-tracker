import type { Data } from './core';

// The Apps Script web app URL and token live only in this browser (localStorage), never in the bundle.
const URL_KEY = 'jobdesk.apiUrl';
const TOKEN_KEY = 'jobdesk.token';
export const MOCK = import.meta.env.VITE_MOCK === '1';

export interface Connection { url: string; token: string }

export function getConnection(): Connection | null {
  if (MOCK) return { url: 'mock', token: 'mock' };
  const url = localStorage.getItem(URL_KEY), token = localStorage.getItem(TOKEN_KEY);
  return url && token ? { url, token } : null;
}
export function saveConnection(c: Connection) { localStorage.setItem(URL_KEY, c.url.trim()); localStorage.setItem(TOKEN_KEY, c.token.trim()); }
export function clearConnection() { localStorage.removeItem(URL_KEY); localStorage.removeItem(TOKEN_KEY); }

export class ApiError extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}

/** One change to one application. restore is for Undo: it also puts back who set the status and when. */
export interface Edit {
  id: string; changes: Record<string, unknown>;
  restore?: { manual_fields: string[]; status_source: string; last_status_update: string; review_reason: string };
}

export type Action =
  | { action: 'load' }
  | { action: 'sync' }
  | { action: 'readEmail'; messageId: string }
  | { action: 'updateApplications'; items: Edit[] }
  | { action: 'createApplication'; fields: Record<string, unknown>; force?: boolean }
  | { action: 'discovery'; id: string; op: 'save' | 'dismiss' | 'restore' | 'apply'; linkTo?: string }
  | { action: 'review'; op: 'clear' | 'stillActive'; appId: string }
  | { action: 'review'; op: 'ignoreEmail'; messageId: string }
  | { action: 'review'; op: 'attachEmail'; messageId: string; appId: string };

export type Result = Data & { syncSummary?: string };

/** One email's text, read from Gmail when opened. */
export interface EmailText { message_id: string; subject: string; from: string; to: string[]; date: string; text: string }

const CHECK_URL = 'Could not reach your Job Desk script. Check the web-app URL and that its access is set to "Anyone".';

export async function call<T = Result>(body: Action, conn = getConnection()): Promise<T> {
  if (!conn) throw new ApiError('not_connected', 'Connect Job Desk to your Google Sheet first.');
  if (MOCK) return (await import('./mockApi')).mockCall(body) as Promise<T>; // dead code in production builds
  let res: Response;
  try {
    // text/plain keeps this a "simple" request: Apps Script cannot answer a CORS preflight.
    res = await fetch(conn.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, token: conn.token }) });
  } catch {
    throw new ApiError('network', navigator.onLine ? CHECK_URL : 'You are offline. Changes were not saved.');
  }
  let json: { ok: boolean; data?: T; error?: string; message?: string };
  try { json = await res.json(); } catch { throw new ApiError('bad_response', CHECK_URL); }
  if (!json.ok || !json.data) throw new ApiError(json.error || 'error', json.message || 'Something went wrong.');
  return json.data;
}

export const readEmail = (messageId: string) => call<{ email: EmailText }>({ action: 'readEmail', messageId }).then((r) => r.email);
