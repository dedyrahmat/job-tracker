# Job Desk

A personal job-application tracker. A Google Sheet holds the data, a small Apps Script bound to that sheet serves it as a JSON API and reads Gmail once a day, and this React app (hosted on GitHub Pages) is the screen you work in.

- **Today**: the next interview or deadline, what changed since you last looked, and a queue of decisions (unmatched emails, flagged rows, applications quiet for 30 days).
- **Applications**: a board by status (drag a card to change it), a table, and a detail panel with notes, dates, linked emails and history.
- **Discoveries**: jobs found by a scheduled search, with save, dismiss and "I applied".
- **Activity**: every change, with a link to the email behind each automatic one.

Statuses change by hand or from email (confirmation, interview, assessment, offer, rejection). A field you edit by hand is locked: email sync never overwrites it.

## How it fits together

```
GitHub Pages (this app) ──POST text/plain {token, action}──▶ Apps Script web app (bound to your sheet)
                                                             ├─ doPost: load, update, create, review, sync
                                                             ├─ syncGmail(): daily trigger, 07:00–08:00 in the script's time zone
                                                             └─ 0_Core.js: the same logic module the app and tests use
```

`core/jobdesk-core.js` holds the classifier, matcher and reducer. It runs in the browser, in Node tests, and in Apps Script.

## Set up your own

You need Node 22 or newer and a Google Sheet with the tabs `Applications`, `Discoveries`, `Activity`, `Emails` and `Settings` (headers as in `core/jobdesk-core.js`, `L.SCHEMA`).

1. Turn on the Apps Script API at https://script.google.com/home/usersettings.
2. `npm install`, then `npx clasp login`.
3. Create a script bound to your sheet. Pass only `--parentId`; adding `--type` makes clasp create a new spreadsheet instead.
   ```
   npx clasp create-script --title "Job Desk" --parentId <your-sheet-id> --rootDir apps-script
   ```
   clasp overwrites `apps-script/appsscript.json`; restore it with `git checkout apps-script/appsscript.json`.
4. `npm run push:script` uploads the code.
5. In the Apps Script editor, pick `setup` in the function list and run it. It creates the API token (printed in the execution log) and the daily trigger.
6. `npm run deploy:script` creates the web app and prints its `/exec` URL. Run it again after code changes to update the same deployment.
7. Open the site, paste the URL and the token. Each browser asks once.

The token, the web-app URL, `.clasp.json` and the deployment ID stay on your machine and in your browser; none of them are committed.

## Develop

```
npm run demo     # the app on synthetic data, running the real Apps Script code in the browser
npm run dev      # the app against your real script
npm test         # core logic and the Apps Script backend (run in a sandbox with fake Google services)
npm run build
```

Pushing to `main` builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`).

All times use one fixed time zone (UTC+7, `Asia/Jakarta`), set in `apps-script/appsscript.json` and `core/jobdesk-core.js`.
