import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateGuard, buildTtlList, readRelease } from '../scripts/guard-pr.mjs';

const guardPath = fileURLToPath(new URL('../scripts/guard-pr.mjs', import.meta.url));

for (const flag of ['--step', '--journey-task', '--repair']) {
  test(`refuses ${flag} loudly instead of passing silently`, () => {
    const args = flag === '--repair' ? [guardPath, '--files', 'a.md', flag] : [guardPath, '--files', 'a.md', flag, 'J1:4'];
    const res = spawnSync(process.execPath, args, { encoding: 'utf8' });
    assert.equal(res.status, 2);
    assert.match(res.stderr, new RegExp(`${flag} is not supported`));
    assert.equal(res.stdout, '');
  });
}

const sampleConfig = {
  wipCaps: { perArea: 3, global: 6, ttlHours: 48 },
  areaRules: [
    { area: 'marketing', prefixes: ['apps/marketing/'] },
    { area: '3d', prefixes: ['packages/scene/'] },
  ],
  holds: [
    {
      id: 'phase-2-hold',
      ruling: 'Decision #42',
      reason: 'Phase 2 overlay stays parked as Draft until Phase 1 clears.',
      allowDraft: true,
      patterns: ['packages/scene/overlay.ts'],
    },
  ],
};

test('blocks non-draft edits to held paths', () => {
  const res = evaluateGuard({
    files: ['packages/scene/overlay.ts'],
    config: sampleConfig,
    openPrs: [],
  });
  assert.equal(res.ok, false);
  assert.equal(res.blocks[0].kind, 'held-path');
  assert.equal(res.blocks[0].ruling, 'Decision #42');
});

test('allows held paths when --draft is set and records warning', () => {
  const res = evaluateGuard({
    files: ['packages/scene/overlay.ts'],
    config: sampleConfig,
    openPrs: [],
    draft: true,
  });
  assert.equal(res.ok, true);
  assert.equal(res.warnings[0].kind, 'held-path-draft-ok');
});

test('blocks file overlap with open non-draft PR and warns on draft overlap', () => {
  const openPrs = [
    { number: 101, branch: 'seat-a/ground', title: 'Ground fix', isDraft: false, files: ['packages/scene/ground.ts'] },
    { number: 102, branch: 'seat-b/draft', title: 'Draft', isDraft: true, files: ['packages/scene/ground.ts'] },
  ];
  const res = evaluateGuard({
    files: ['packages/scene/ground.ts'],
    config: sampleConfig,
    openPrs,
    drain: true,
  });
  assert.equal(res.ok, false);
  assert.equal(res.blocks.length, 1);
  assert.equal(res.blocks[0].kind, 'file-overlap');
  assert.equal(res.blocks[0].pr, 101);
  assert.equal(res.warnings[0].kind, 'draft-overlap');
  assert.equal(res.warnings[0].pr, 102);
});

test('excludes self PR number from overlap check', () => {
  const openPrs = [
    { number: 101, branch: 'seat-a/ground', title: 'Ground fix', isDraft: false, files: ['packages/scene/ground.ts'] },
  ];
  const res = evaluateGuard({
    files: ['packages/scene/ground.ts'],
    config: sampleConfig,
    openPrs,
    prNumber: 101,
  });
  assert.equal(res.ok, true);
});

test('enforces per-area WIP cap on new starts but allows --drain', () => {
  const openPrs = [
    { number: 1, isDraft: false, files: ['apps/marketing/a.tsx'] },
    { number: 2, isDraft: false, files: ['apps/marketing/b.tsx'] },
    { number: 3, isDraft: false, files: ['apps/marketing/c.tsx'] },
  ];
  const blocked = evaluateGuard({
    files: ['apps/marketing/new-page.tsx'],
    config: sampleConfig,
    openPrs,
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.blocks[0].kind, 'wip-cap-area');
  assert.equal(blocked.blocks[0].area, 'marketing');

  const allowed = evaluateGuard({
    files: ['apps/marketing/new-page.tsx'],
    config: sampleConfig,
    openPrs,
    drain: true,
  });
  assert.equal(allowed.ok, true);
});

test('warns on migration edits', () => {
  const res = evaluateGuard({
    files: ['db/migrations/20261213_add_index.sql'],
    config: sampleConfig,
    openPrs: [],
  });
  assert.equal(res.ok, true);
  assert.equal(res.warnings[0].kind, 'prod-db-migration');
});

test('buildTtlList returns non-draft PRs past ttlHours sorted oldest first', () => {
  const now = Date.parse('2026-12-13T20:00:00Z');
  const openPrs = [
    { number: 10, isDraft: false, updatedAt: '2026-12-13T10:00:00Z', title: 'Fresh PR', files: ['a.ts'] },
    { number: 11, isDraft: true, updatedAt: '2026-12-01T10:00:00Z', title: 'Old Draft', files: ['b.ts'] },
    { number: 12, isDraft: false, updatedAt: '2026-12-10T20:00:00Z', title: '72h PR', files: ['apps/marketing/p.tsx'] },
    { number: 13, isDraft: false, updatedAt: '2026-12-08T20:00:00Z', title: '120h PR', files: ['packages/scene/x.ts'] },
  ];
  const report = buildTtlList({ openPrs, config: sampleConfig, nowMs: now });
  assert.equal(report.count, 2);
  assert.equal(report.rows[0].pr, 13);
  assert.equal(report.rows[0].waitHours, 120);
  assert.equal(report.rows[1].pr, 12);
  assert.equal(report.rows[1].waitHours, 72);
});

// Intent for the tests below: the approved z-stack updates card (items 3 to 5): overlap exemptions,
// renamed files, a red-main warning, release limits read from the host, and an area backstop of 6.
const exampleConfig = JSON.parse(fs.readFileSync(new URL('../templates/held-paths.example.json', import.meta.url), 'utf8'));

// Readings of cli/cli, a public repository: pull request 14116 and workflow runs on its trunk branch.
const renamePr = {
  number: 14116,
  title: 'Rename cli-code-reviewer skill to code-review',
  headRefName: 'bagtoad/rename-cli-code-reviewer-skill',
  isDraft: false,
  createdAt: '2026-08-10T04:11:20Z',
  updatedAt: '2026-08-10T11:50:36Z',
  changedFiles: 2,
  files: [
    { path: '.github/skills/code-review/SKILL.md', additions: 1, deletions: 1, changeType: 'RENAMED' },
    { path: 'AGENTS.md', additions: 1, deletions: 1, changeType: 'MODIFIED' },
  ],
};
const renamePrRows = '[".github/skills/code-review/SKILL.md",".github/skills/cli-code-reviewer/SKILL.md"]\n["AGENTS.md",null]\n';
const oldPath = '.github/skills/cli-code-reviewer/SKILL.md';
const run = (name, event, conclusion, created_at) => ({ name, event, conclusion, created_at, status: 'completed' });
const trunkRuns = [
  run('Lint', 'push', 'success', '2026-12-23T17:26:46Z'),
  run('Issue Triage (skills-driven)', 'issues', 'failure', '2026-12-21T04:13:29Z'),
  run('Unit and Integration Tests', 'pull_request', 'failure', '2026-12-13T19:25:34Z'),
  run('Unit and Integration Tests', 'push', 'success', '2026-12-10T17:45:31Z'),
];

test('the example config exempts index files from the overlap wait and nothing else', () => {
  const files = ['package-lock.json', 'scripts/guard-pr.mjs'];
  const res = evaluateGuard({ files, config: exampleConfig, openPrs: [{ number: 7, files }], drain: true });
  assert.deepEqual(res.blocks.map((b) => b.files), [['scripts/guard-pr.mjs']]);
});

test('an area takes 6 active PRs before it blocks a new start, with or without a configured cap', () => {
  const prs = (n) => Array.from({ length: n }, (_, i) => ({ number: i + 1, files: [`apps/marketing/${i}.tsx`] }));
  for (const config of [{}, exampleConfig]) {
    const files = ['apps/marketing/new.tsx'];
    assert.equal(evaluateGuard({ files, config, openPrs: prs(5) }).ok, true);
    assert.equal(evaluateGuard({ files, config, openPrs: prs(6) }).blocks[0].kind, 'wip-cap-area');
  }
});

test('release gap and long hold block new starts only; finishing an open PR passes', () => {
  // 42 is GitHub's ahead_by for cli/cli v2.80.0...v2.81.0; the example limits are 40 ahead and 6 hours.
  const release = { ahead: 42, holdHours: 7 };
  const start = { files: ['a.ts'], config: exampleConfig, release };
  assert.deepEqual(evaluateGuard(start).blocks.map((b) => b.kind), ['release-gap', 'release-hold']);
  for (const finishing of [{ drain: true }, { prNumber: 9 }, { draft: true }]) {
    assert.equal(evaluateGuard({ ...start, ...finishing }).ok, true);
  }
  assert.equal(evaluateGuard({ ...start, release: { ahead: 40, holdHours: 6 } }).ok, true);
});

test('a failing main warns and never blocks', () => {
  const res = evaluateGuard({ files: ['a.ts'], config: exampleConfig, release: { failing: ['CI'] } });
  assert.equal(res.ok, true);
  assert.deepEqual(res.warnings.map((w) => [w.kind, w.checks]), [['main-failing', ['CI']]]);
});

test('reads each check from its latest run on main, ignoring pull request runs, and says what it could not read', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zstack-guard-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const holdFile = path.join(dir, 'release.hold');
  fs.writeFileSync(holdFile, '');
  const nowMs = fs.statSync(holdFile).mtimeMs + 8 * 3600000;
  const config = { releaseLimits: {
    mainBranch: 'trunk',
    holdFile: 'release.hold',
    mainChecks: ['Lint', 'Unit and Integration Tests', 'Issue Triage (skills-driven)', 'CI'],
  } };
  const ghApi = (apiPath) => {
    if (apiPath.startsWith('compare/')) throw new Error('HTTP 404');
    return { workflow_runs: trunkRuns };
  };
  const release = readRelease({ config, ghApi, repoDir: dir, nowMs });
  assert.deepEqual(release.failing, ['Issue Triage (skills-driven)']);
  assert.equal(release.holdHours, 8);
  assert.equal(release.ahead, undefined);
  assert.equal(release.unread.length, 2);
  assert.match(release.unread[0], /Release gap unknown/);
  assert.match(release.unread[1], /^CI on trunk unknown/);
});

test('a build editing a file an open PR renamed is blocked, from --files or a git diff', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zstack-guard-'));
  const slug = `zstack-test/rename-${process.pid}`;
  t.after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(`/tmp/zstack-guard-prs-${slug.replace('/', '_')}.json`, { force: true });
  });
  // Stands in for the GitHub CLI, answering with the readings above.
  const answers = {
    list: JSON.stringify([renamePr]),
    'pulls/14116/files': renamePrRows,
    'compare/release...trunk': JSON.stringify({ ahead_by: 42 }),
    'actions/runs': JSON.stringify({ workflow_runs: trunkRuns }),
  };
  fs.writeFileSync(path.join(dir, 'gh'), `#!${process.execPath}
const args = process.argv.slice(2);
const answers = ${JSON.stringify(answers)};
const key = Object.keys(answers).find((k) => args.some((a) => k === a || a.includes('/' + k)));
if (!key) process.exit(1);
process.stdout.write(answers[key]);
`, { mode: 0o755 });
  const configPath = path.join(dir, 'held-paths.json');
  fs.writeFileSync(configPath, JSON.stringify({ releaseLimits: { mainBranch: 'trunk', mainChecks: ['Issue Triage (skills-driven)'] } }));

  const git = (...args) => assert.equal(spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args]).status, 0);
  git('init', '-q');
  fs.mkdirSync(path.join(dir, path.dirname(oldPath)), { recursive: true });
  fs.writeFileSync(path.join(dir, oldPath), '# Code review\n');
  git('add', oldPath);
  git('commit', '-qm', 'base');
  git('tag', 'base');
  git('mv', oldPath, 'moved.md');
  git('commit', '-qm', 'move');

  const guard = (...args) => spawnSync(
    process.execPath,
    [guardPath, '--repo', slug, '--repo-dir', dir, '--config', configPath, '--fresh', ...args],
    { encoding: 'utf8', env: { ...process.env, PATH: `${dir}${path.delimiter}${process.env.PATH}` } },
  );
  for (const input of [['--files', oldPath], ['--git-diff', 'base']]) {
    const res = guard(...input);
    assert.equal(res.status, 1, res.stderr);
    assert.ok(res.stdout.includes(`[OVERLAP #14116] ${oldPath} (renamed to .github/skills/code-review/SKILL.md)`), res.stdout);
    assert.match(res.stdout, /\[RELEASE LIMIT release-gap\] trunk is 42 commits ahead of release/);
    assert.match(res.stdout, /\[WARN main-failing\] trunk is failing Issue Triage/);
  }
});
