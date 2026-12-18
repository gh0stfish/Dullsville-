// Copies the PULSE NPC library into lib/pulse/, from GitHub (default) or from
// a folder on your computer. Run it whenever PULSE changes:
//
//   npm run pulse                       # latest PULSE from github.com/gh0stfish/PULSE
//   npm run pulse -- ../PULSE           # or from a local checkout (to test unpushed work)
//
// Why a copy instead of a package: the game has no build step. The browser
// loads lib/pulse/pulse-index.mjs directly (see the import map in index.html,
// which maps `import ... from 'pulse'` to it). Only the library files are
// copied (pulse-*.mjs, no tests); lib/pulse/VERSION.txt says which commit.

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const REPO = 'https://github.com/gh0stfish/PULSE';
const OUT = resolve('lib/pulse');
let source = process.argv[2] ? resolve(process.argv[2]) : null;
let temp = null;
if (!source) {
  temp = mkdtempSync(join(tmpdir(), 'pulse-'));
  source = join(temp, 'pulse');
  execFileSync('git', ['clone', '--quiet', '--depth', '1', REPO, source], { stdio: 'inherit' });
}
if (!existsSync(join(source, 'pulse-index.mjs'))) throw new Error(`${source} doesn't look like PULSE (no pulse-index.mjs).`);
let commit = 'local copy';
try { commit = execFileSync('git', ['-C', source, 'log', '-1', '--format=%h %s (%cs)'], { encoding: 'utf8' }).trim(); } catch {}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const files = readdirSync(source).filter((f) => /^pulse-.*\.mjs$/.test(f) && !f.startsWith('pulse-test'));
for (const f of files) cpSync(join(source, f), join(OUT, f));
writeFileSync(join(OUT, 'VERSION.txt'), `PULSE ${commit}\nfrom ${process.argv[2] ? source : REPO}\nfiles: ${files.length}\n`);
if (temp) rmSync(temp, { recursive: true, force: true });
console.log(`lib/pulse: ${files.length} files, PULSE ${commit}`);
