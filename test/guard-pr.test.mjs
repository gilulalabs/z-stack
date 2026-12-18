import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { evaluateGuard, buildTtlList } from '../scripts/guard-pr.mjs';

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
