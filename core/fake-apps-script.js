// In-memory stand-ins for the Apps Script services Code.js uses. Shared by the Node tests and the
// browser demo mode (VITE_MOCK=1), so both run the real backend code against synthetic data.
function makeSheet(values) {
  return {
    values,
    getDataRange: () => ({ getDisplayValues: () => values.map((r) => r.map((c) => (c == null ? '' : String(c)))) }),
    getRange: (r, c) => ({
      getDisplayValue: () => String(values[r - 1]?.[c - 1] ?? ''),
      setValue: (v) => { while (values.length < r) values.push([]); values[r - 1][c - 1] = v; }
    }),
    appendRow: (row) => { values.push(row.slice()); }
  };
}

export function createFakeAppsScript(JT, data, gmailThreads = []) {
  const toTable = (tab, rows) => [JT.SCHEMA[tab].slice()].concat(rows.map((o) => JT.mergeRow(JT.SCHEMA[tab], [], o)));
  const sheets = {
    Applications: makeSheet(toTable('Applications', data.apps)), Discoveries: makeSheet(toTable('Discoveries', data.discs)),
    Activity: makeSheet(toTable('Activity', data.activity)), Emails: makeSheet(toTable('Emails', data.emails)),
    Settings: makeSheet(toTable('Settings', data.settings))
  };
  const props = { API_TOKEN: 'secret-token-123', GMAIL_ADDRESS: 'me@example.com' };
  const globals = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => sheets[n] || null, getId: () => 'sheet' }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ text: s, setMimeType() { return this; } }) },
    Utilities: {
      getUuid: () => 'uuid',
      base64DecodeWebSafe: (s) => { if (typeof s !== 'string') throw new Error('Could not decode string.'); return Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)); },
      newBlob: (bytes) => ({ getDataAsString: () => new TextDecoder().decode(Uint8Array.from(bytes)) })
    },
    ScriptApp: { getProjectTriggers: () => [], deleteTrigger: () => {}, newTrigger: () => ({}) },
    Gmail: { Users: {
      getProfile: () => ({ emailAddress: 'me@example.com' }),
      Messages: { get: (_me, id) => {
        const known = gmailThreads.flatMap((t) => t.messages).find((m) => m.id === id);
        if (known) return known;
        const e = data.emails.find((x) => x.message_id === id);
        if (!e) throw new Error('Not found');
        const text = 'Hello,\n\n' + e.snippet + '\n\nBest regards,\n' + (e.company_guess || 'The hiring team');
        return { id, threadId: e.thread_id, snippet: e.snippet, labelIds: ['INBOX'], internalDate: String(Date.parse(e.date)),
          payload: { mimeType: 'text/plain', body: { data: btoa(text).replace(/\+/g, '-').replace(/\//g, '_') },
            headers: [{ name: 'From', value: e.from }, { name: 'To', value: 'me@example.com' }, { name: 'Subject', value: e.subject }] } };
      } },
      Threads: {
        list: () => ({ threads: gmailThreads.map((t) => ({ id: t.id })) }),
        get: (_me, id) => ({ messages: gmailThreads.find((t) => t.id === id).messages })
      }
    } }
  };
  return { globals, sheets, token: props.API_TOKEN };
}
