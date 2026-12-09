// Builds the cPanel package and publishes it as a commit on the `hosting` branch, without
// touching the working tree or the current branch. cPanel's Git Version Control pulls it.
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';

const git = (args: string[], env: NodeJS.ProcessEnv = process.env) =>
  execFileSync('git', args, { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'inherit'] }).trim();

const source = git(['rev-parse', '--short', 'HEAD']);
const dirty = git(['status', '--porcelain']) !== '';
if (dirty) console.warn('PERINGATAN: ada perubahan yang belum di-commit; build memakai file saat ini.');

execFileSync(process.execPath, ['--import', 'tsx', 'scripts/build-hosting.ts'], { stdio: 'inherit' });

const out = resolve('deploy/tripplanner-hosting');
const index = resolve('deploy/.hosting-index');
rmSync(index, { force: true });
const env = { ...process.env, GIT_INDEX_FILE: index };
try {
  git(['--work-tree', out, 'add', '-A', '.'], env);
  const tree = git(['write-tree'], env);
  let parent = '';
  try {
    git(['fetch', '-q', 'origin', 'hosting']);
    parent = git(['rev-parse', '--verify', '-q', 'FETCH_HEAD']);
  } catch {
    // First publish: the hosting branch does not exist yet.
  }
  if (parent && git(['rev-parse', parent + '^{tree}']) === tree) {
    console.log('Tidak ada perubahan untuk hosting.');
    process.exit(0);
  }
  const message = `hosting build from ${source}${dirty ? ' (+uncommitted)' : ''}`;
  const commit = git(['commit-tree', tree, ...(parent ? ['-p', parent] : []), '-m', message]);
  git(['push', 'origin', commit + ':refs/heads/hosting']);
  console.log(`HOSTING_PUSHED ${commit.slice(0, 7)} (${message})`);
  console.log('Lanjut di cPanel: Git Version Control > Update from Remote, lalu Restart aplikasi Node.');
} finally {
  rmSync(index, { force: true });
}
