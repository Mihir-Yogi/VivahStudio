/* Makes a scrypt hash of the admin password, for ADMIN_PASSWORD_HASH.
   Run:  npm run hash-password -w server
   Then put the printed line in Vercel → Settings → Environment Variables as ADMIN_PASSWORD_HASH
   (and remove ADMIN_KEY). The password itself is never stored anywhere. */
import readline from 'node:readline';
import {hashPassword} from './src/routes.js';

const rl = readline.createInterface({input:process.stdin, output:process.stdout, terminal:true});
const ask = q => new Promise(ok => {
  rl.stdoutMuted = false; rl.question(q, a => ok(a)); rl.stdoutMuted = true;
});
rl._writeToOutput = s => { if (!rl.stdoutMuted || s.includes('\n')) process.stdout.write(rl.stdoutMuted ? '\n' : s); };

const pw = await ask('New admin password: ');
const again = await ask('Type it again: ');
rl.close();
if (pw !== again) { console.error('\nThe two passwords are different — nothing was made.'); process.exit(1); }
if (pw.length < 12) { console.error('\nPlease use at least 12 characters (a few random words work well).'); process.exit(1); }
const hash = await hashPassword(pw);
console.log('\nIn Vercel → Settings → Environment Variables:');
console.log('  Name:   ADMIN_PASSWORD_HASH');
console.log('  Value:  ' + hash);
console.log('\nPaste only the value (it starts with scrypt$), then redeploy.');
