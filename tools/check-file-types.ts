// The site's own code is TypeScript, so the type check sees all of it. Oxlint can't enforce this: it never opens
// some JavaScript files, such as *.min.js.
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const NOT_OURS = ['site/vendor/', 'test/fixtures/', '.claude/worktrees/'];
const JAVASCRIPT = /\.(c|m)?jsx?$/i;

const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
  cwd: path.resolve(import.meta.dirname, '..'),
  encoding: 'utf8',
}).split('\0');
const javascript = files.filter((file) => JAVASCRIPT.test(file) && !NOT_OURS.some((folder) => file.startsWith(folder)));

for (const file of javascript) console.error(`${file}: JavaScript in the site's own code; write it in TypeScript`);
if (javascript.length > 0) process.exit(1);
console.log("File types: the site's own code is all TypeScript.");
