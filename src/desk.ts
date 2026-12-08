import { createContext, useContext } from 'react';
import { JT, type App, type Data } from './core';
import type { Run } from './useData';

export interface Desk {
  data: Data;
  run: Run;
  now: Date;
  notify: (message: string) => void;
  /** When the person last left the app; null on a first visit. */
  lastSeen: Date | null;
}

export const DeskContext = createContext<Desk | null>(null);
export function useDesk(): Desk {
  const d = useContext(DeskContext);
  if (!d) throw new Error('useDesk outside DeskContext');
  return d;
}

export const live = (apps: App[]) => apps.filter((a) => !JT.parseBool(a.archived));
export function tagsOf(a: App): string[] {
  const j = JT.parseJSON<unknown>(a.tags, null);
  return Array.isArray(j) ? j.map(String) : JT.parseList(a.tags);
}
export const settingOf = (d: Data, key: string) => d.settings.find((s) => s.key === key)?.value || '';
