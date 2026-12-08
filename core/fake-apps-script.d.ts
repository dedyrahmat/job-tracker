import type { Core, Data } from './jobdesk-core';
export function createFakeAppsScript(JT: Core, data: Data, gmailThreads?: unknown[]): {
  globals: Record<string, unknown>;
  sheets: Record<string, { values: string[][] }>;
  token: string;
};
