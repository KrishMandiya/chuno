/*
 * Puts the finished app online: tests everything, checks for keys, then updates the gh-pages branch.
 *   node scripts/publish.mjs --check   does everything except changing or sending anything
 *   node scripts/publish.mjs           publishes
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const onlyCheck = process.argv.includes('--check');
const LOOKS_LIKE_A_KEY = /AIza[\w-]{30,}/;
const git = (args, options = {}) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28, ...options }).trim();
const stop = (why) => { console.error(`Not published: ${why}`); process.exit(1); };

if (git(['status', '--porcelain'])) stop('some changes are not committed.');
if (!onlyCheck && git(['branch', '--show-current']) !== 'main') stop('switch to the main branch first.');

// One build. Everything below checks exactly these files, and only reads them.
const run = (what) => new Promise((done) => {
  const start = Date.now(), p = spawn(`npm run ${what}`, { shell: true, env: { ...process.env, PUBLISHING: '1' } });
  let said = '';
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { said += d; });
  p.on('close', (code) => { console.log(`\n> npm run ${what} (${Math.round((Date.now() - start) / 1000)} s)\n${said}`); done({ what, code }); });
});
const check = (results) => { for (const { what, code } of results) if (code !== 0) stop(`${what} failed.`); };
check([await run('build')]);
check(await Promise.all([run('test'), run('test:files')]));
check([await run('e2e')]); // on its own: next to the other tests the computer is so busy that good screens seem too slow

if (LOOKS_LIKE_A_KEY.test(git(['log', '-p', '--all']))) stop('the Git history contains something that looks like a key.');
for (const f of readdirSync('dist', { recursive: true, withFileTypes: true })) {
  if (f.isFile() && LOOKS_LIKE_A_KEY.test(readFileSync(join(f.parentPath, f.name), 'latin1'))) stop(`${f.name} contains something that looks like a key.`);
}
console.log('\nNo keys found.');
if (onlyCheck) { console.log('Ready to publish. Nothing was changed or sent.'); process.exit(0); }

// Build the commit in a separate index, so the working folder is never touched.
const folder = mkdtempSync(join(tmpdir(), 'publish-'));
try {
  const env = { ...process.env, GIT_INDEX_FILE: join(folder, 'index') };
  git(['--work-tree=dist', 'add', '--all', '--force', '.'], { env });
  const tree = git(['write-tree'], { env });
  const old = spawnSync('git', ['rev-parse', '--verify', '--quiet', 'refs/heads/gh-pages'], { encoding: 'utf8' }).stdout.trim();
  const commit = git(['commit-tree', tree, ...(old ? ['-p', old] : []), '-m', `Publish ${git(['rev-parse', '--short', 'HEAD'])}`]);
  git(['update-ref', 'refs/heads/gh-pages', commit]);
} finally {
  rmSync(folder, { recursive: true, force: true });
}
execFileSync('git', ['push', 'origin', 'gh-pages'], { stdio: 'inherit' });
console.log('Published. It can take a minute before the website changes.');
