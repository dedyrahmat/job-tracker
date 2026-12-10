import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, call, type Action, type Result } from './api';
import type { Data } from './core';

export interface RunOptions {
  /** Applied at once and undone if the request fails. */
  optimistic?: (d: Data) => Partial<Data>;
  /** The caller shows the error itself instead of the global notice. */
  local?: boolean;
}
export type Run = (action: Action, opts?: RunOptions) => Promise<Result | ApiError>;

const toApiError = (e: unknown) =>
  e instanceof ApiError ? e : new ApiError((e as { code?: string })?.code || 'error', (e as Error)?.message || 'Something went wrong.');

/**
 * Every action returns a full snapshot of the sheet, so requests run one at a time:
 * answers then arrive in order and a slow early write can never overwrite a later one.
 */
export function useData(connected: boolean, onError: (e: ApiError) => void) {
  const [data, setData] = useState<Result | null>(null);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const server = useRef<Result | null>(null);
  const guesses = useRef<((d: Data) => Partial<Data>)[]>([]);
  const loadedAt = useRef(0);
  const errorRef = useRef(onError);
  useEffect(() => { errorRef.current = onError; }, [onError]);

  /** What the sheet says, plus every change still on its way to it. */
  const show = useCallback(() => {
    setData(server.current && guesses.current.reduce<Result>((d, f) => ({ ...d, ...f(d) }), server.current));
  }, []);

  const run: Run = useCallback((action, opts = {}) => {
    const { optimistic, local } = opts;
    if (optimistic) { guesses.current.push(optimistic); show(); }
    setPending((n) => n + 1);
    const settle = () => { guesses.current = guesses.current.filter((f) => f !== optimistic); show(); };
    const p = queue.current.then(() => call(action)).then(
      (res) => { server.current = res; loadedAt.current = Date.now(); settle(); setLoadError(null); return res; },
      (e: unknown) => {
        const err = toApiError(e);
        settle(); // drop the guess
        if (err.code === 'unauthorized') errorRef.current(err);
        else if (action.action === 'load' && !server.current) setLoadError(err);
        else if (!local) errorRef.current(err);
        return err;
      },
    ).finally(() => setPending((n) => n - 1));
    queue.current = p;
    return p;
  }, [show]);

  useEffect(() => {
    if (!connected) return;
    run({ action: 'load' });
    const refresh = () => {
      if (document.visibilityState === 'visible' && Date.now() - loadedAt.current > 60_000) run({ action: 'load' });
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [connected, run]);

  return { data, loadError, busy: pending > 0, run, retry: () => { setLoadError(null); run({ action: 'load' }); } };
}

// ------------------------------------------------------------------ hash routes: #/dashboard, #/applications/app_x, #/applications?status=Offer
export interface Route { parts: string[]; query: URLSearchParams }

function parse(hash: string): Route {
  const [path, q = ''] = hash.replace(/^#\/?/, '').split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { parts: parts.length ? parts : ['dashboard'], query: new URLSearchParams(q) };
}

export function useRoute(): Route {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const f = () => setHash(location.hash);
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return parse(hash);
}

export const href = (path: string, query?: Record<string, string>) => {
  const q = query ? new URLSearchParams(Object.entries(query).filter(([, v]) => v)).toString() : '';
  return '#/' + path + (q ? '?' + q : '');
};
export const go = (path: string, query?: Record<string, string>) => { location.hash = href(path, query); };
