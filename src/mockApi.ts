// Demo mode (VITE_MOCK=1): runs the real apps-script/Code.js in the browser against in-memory synthetic data.
import codeSrc from '../apps-script/Code.js?raw';
import { makeFixtures } from '../core/fixtures.js';
import { createFakeAppsScript } from '../core/fake-apps-script.js';
import { JT } from './core';
import type { Action, Result } from './api';

type Backend = { doPost(e: unknown): { text: string } };
let backend: Backend | null = null;
let token = '';

function boot(): Backend {
  const fake = createFakeAppsScript(JT, makeFixtures(new Date()), demoInbox());
  token = fake.token;
  const names = Object.keys(fake.globals);
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const factory = new Function(...names, codeSrc + '\nreturn { doPost };') as (...g: unknown[]) => Backend;
  return factory(...names.map((n) => (fake.globals as Record<string, unknown>)[n]));
}

/* One unread confirmation for a discovery, so "Sync now" visibly does something in the demo. */
function demoInbox() {
  const now = Date.now();
  return [{ id: 'thr_demo_sync', messages: [{
    id: 'g_demo1', threadId: 'thr_demo_sync', labelIds: ['INBOX'], internalDate: String(now - 3600000),
    snippet: 'We have received your application for the React Native Engineer role.',
    payload: { headers: [{ name: 'From', value: 'Pinecrest Learning <no-reply@ashbyhq.com>' }, { name: 'Subject', value: 'Thank you for applying to Pinecrest Learning' }] }
  }] }];
}

export async function mockCall(body: Action): Promise<Result> {
  backend ??= boot();
  await new Promise((r) => setTimeout(r, body.action === 'load' ? 250 : 450));
  const res = JSON.parse(backend.doPost({ postData: { contents: JSON.stringify({ ...body, token }) } }).text);
  if (!res.ok) throw Object.assign(new Error(res.message), { code: res.error });
  return res.data as Result; // readEmail answers with another shape; call() casts it back
}
