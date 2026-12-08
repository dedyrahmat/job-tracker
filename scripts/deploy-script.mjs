// Copies the shared core into the Apps Script project, pushes it, and updates the web-app deployment in place
// (same URL every time). The deployment ID lives in apps-script/.deployment, which is gitignored.
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const clasp = (args) => execSync('npx clasp ' + args, { stdio: ['inherit', 'pipe', 'inherit'] }).toString();
const idFile = 'apps-script/.deployment';

copyFileSync('core/jobdesk-core.js', 'apps-script/0_Core.js');
process.stdout.write(clasp('push --force'));
if (process.argv.includes('--push-only')) process.exit(0);

if (existsSync(idFile)) {
  const id = readFileSync(idFile, 'utf8').trim();
  process.stdout.write(clasp('update-deployment ' + id + ' --description "Job Desk API"'));
  console.log('Updated web app deployment ' + id);
} else {
  const out = clasp('create-deployment --description "Job Desk API"');
  const id = (out.match(/AKfy[\w-]+/) || [])[0];
  if (!id) throw new Error('Could not read the deployment ID from clasp output:\n' + out);
  writeFileSync(idFile, id + '\n');
  console.log('Created web app deployment. URL: https://script.google.com/macros/s/' + id + '/exec');
}
