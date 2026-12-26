#!/usr/bin/env node
// z-stack guard-pr.mjs - Fast (<2s) mechanical pre-edit & pre-PR guard ($0 tokens, zero deps).
// Checks:
//   1. Held-path rulings (e.g. features parked until a milestone clears)
//   2. File overlaps against all open non-draft PRs on your GitHub repo, counting a renamed file's
//      old path too, except files matched by config overlapIgnore (generated and index files)
//   3. Per-area & global WIP caps and, with config releaseLimits, a main that has run too far ahead
//      of release or a release hold that has lasted too long (both block NEW feature starts only;
//      finishing an existing PR via --pr <N> or --drain always passes them)
//   4. With releaseLimits.mainChecks, a warning while main is failing: only the repair merges
//   5. --ttl mode: lists every open non-draft PR waiting >= ttlHours for draining
//
// Usage:
//   node scripts/guard-pr.mjs --files a.ts,b.ts [--config held-paths.json] [--repo owner/repo] [--area core] [--pr 42] [--draft] [--drain] [--json]
//   node scripts/guard-pr.mjs --git-diff origin/main [--repo-dir .] [--pr 42] [--draft]
//   node scripts/guard-pr.mjs --ttl [--config held-paths.json] [--repo owner/repo] [--json]

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const CACHE_TTL_MS = 3 * 60 * 1000;
const FAILED_CONCLUSIONS = new Set(['failure', 'timed_out', 'startup_failure']);
const RELEASE_DEFAULTS = { mainBranch: 'main', releaseBranch: 'release', maxAheadOfRelease: 40, holdMaxHours: 6, holdFile: '', mainChecks: [] };
const DEFAULT_CONFIG = { wipCaps: { perArea: 6, global: 20, ttlHours: 48 }, holds: [], areaRules: [] };

export function inferArea(files, areaRules = []) {
  for (const f of files) {
    for (const rule of areaRules) {
      if ((rule.prefixes || []).some((p) => f.startsWith(p))) return rule.area;
      if ((rule.includes || []).some((s) => f.includes(s))) return rule.area;
    }
  }
  return 'default';
}

export function evaluateGuard({
  files = [],
  config = {},
  openPrs = [],
  release = {},
  area = '',
  prNumber = null,
  draft = false,
  drain = false,
  nowMs = Date.now(),
}) {
  const normFiles = [...new Set(files.map((f) => String(f).replace(/^\.?\//, '')).filter(Boolean))];
  const blocks = [];
  const warnings = [];

  // 1. Held-path rulings
  for (const hold of config.holds || []) {
    for (const file of normFiles) {
      const hit = (hold.patterns || []).find((pat) => file === pat || file.includes(pat));
      if (!hit) continue;
      if (hold.allowDraft && draft) {
        warnings.push({ kind: 'held-path-draft-ok', ruling: hold.ruling || hold.id, file, reason: hold.reason });
      } else {
        blocks.push({
          kind: 'held-path',
          ruling: hold.ruling || hold.id,
          file,
          reason: hold.reason,
          fix: hold.allowDraft ? 'Park as --draft or wait until the hold lifts.' : 'Wait until the hold is lifted.',
        });
      }
    }
  }

  // 2. Open-PR file overlaps
  const overlapIgnore = config.overlapIgnore || [];
  const isExempt = (f) => overlapIgnore.some((pat) => f === pat || f.includes(pat));
  for (const pr of openPrs) {
    if (prNumber && pr.number === prNumber) continue;
    if (pr.unreadFiles) {
      warnings.push({ kind: 'pr-files-unread', pr: pr.number, note: `Could not read every file and renamed path of #${pr.number}: compare your files with its page before editing.` });
    }
    const renames = pr.renames || [];
    const prFileSet = new Set([...(pr.files || []), ...renames.map((r) => r.from)]);
    const shared = normFiles.filter((f) => prFileSet.has(f) && !isExempt(f));
    if (shared.length === 0) continue;
    const renamed = renames.filter((r) => shared.includes(r.from));
    if (pr.isDraft) {
      warnings.push({ kind: 'draft-overlap', pr: pr.number, branch: pr.branch || '', title: pr.title || '', files: shared, renames: renamed });
    } else {
      blocks.push({
        kind: 'file-overlap',
        pr: pr.number,
        branch: pr.branch || '',
        title: pr.title || '',
        files: shared,
        renames: renamed,
        fix: `Coordinate with #${pr.number} (${pr.branch || 'open PR'}) or wait for it to merge before editing these files.`,
      });
    }
  }

  // 3. Release limits and WIP caps (apply only to NEW non-draft starts)
  const targetArea = area || inferArea(normFiles, config.areaRules || []);
  const isExistingOrDrain = Boolean(prNumber || drain || draft);
  const perAreaCap = config.wipCaps?.perArea ?? DEFAULT_CONFIG.wipCaps.perArea;
  const globalCap = config.wipCaps?.global ?? DEFAULT_CONFIG.wipCaps.global;

  const activeNonDraftPrs = openPrs.filter((p) => !p.isDraft);
  if (!isExistingOrDrain && activeNonDraftPrs.length > 0) {
    const areaPrs = activeNonDraftPrs.filter((p) => (p.area || inferArea(p.files || [], config.areaRules || [])) === targetArea);
    if (areaPrs.length >= perAreaCap) {
      blocks.push({
        kind: 'wip-cap-area',
        area: targetArea,
        active: areaPrs.length,
        cap: perAreaCap,
        fix: `Stop starting, start finishing: drain existing PRs in ${targetArea} below ${perAreaCap} (or pass --pr <N> / --drain if curing an existing PR).`,
      });
    } else if (activeNonDraftPrs.length >= globalCap) {
      warnings.push({
        kind: 'wip-cap-global',
        active: activeNonDraftPrs.length,
        cap: globalCap,
        note: `Global active PRs (${activeNonDraftPrs.length}) exceed target cap (${globalCap}). Prefer draining over new starts.`,
      });
    }
  }

  if (config.releaseLimits) {
    const limits = { ...RELEASE_DEFAULTS, ...config.releaseLimits };
    if (!isExistingOrDrain && release.ahead > limits.maxAheadOfRelease) {
      blocks.push({
        kind: 'release-gap',
        ahead: release.ahead,
        limit: limits.maxAheadOfRelease,
        fix: `${limits.mainBranch} is ${release.ahead} commits ahead of ${limits.releaseBranch} (limit ${limits.maxAheadOfRelease}): wait for the release to catch up.`,
      });
    }
    if (!isExistingOrDrain && release.holdHours > limits.holdMaxHours) {
      blocks.push({
        kind: 'release-hold',
        hours: Math.round(release.holdHours * 10) / 10,
        limit: limits.holdMaxHours,
        fix: `A release hold has lasted ${Math.round(release.holdHours)}h (limit ${limits.holdMaxHours}h): wait until it lifts.`,
      });
    }
    // Never a block: builds keep starting on a red main, and the repair itself has to get through.
    if (release.failing?.length) {
      warnings.push({
        kind: 'main-failing',
        checks: release.failing,
        note: `${limits.mainBranch} is failing ${release.failing.join(', ')}. Builds can start, but only the repair merges until it passes. Start the repair first (--drain takes it past release limits and WIP caps).`,
      });
    }
    for (const note of release.unread || []) warnings.push({ kind: 'release-unread', note });
  }

  // 4. Migration reminder (always warn, never silent)
  const migrationPatterns = config.migrationPatterns || ['migrations/'];
  const migrationFiles = normFiles.filter((f) => migrationPatterns.some((pat) => f.includes(pat)));
  if (migrationFiles.length > 0) {
    warnings.push({
      kind: 'prod-db-migration',
      files: migrationFiles,
      note: 'Touches database migrations: requires rollback plan, local proof, and human-executed prod push.',
    });
  }

  return {
    ok: blocks.length === 0,
    targetArea,
    checkedOpenPrs: openPrs.length,
    filesCount: normFiles.length,
    blocks,
    warnings,
    evaluatedAt: new Date(nowMs).toISOString(),
  };
}

export function buildTtlList({ openPrs = [], config = {}, nowMs = Date.now() }) {
  const ttlHours = config.wipCaps?.ttlHours ?? 48;
  const rows = [];
  for (const pr of openPrs) {
    if (pr.isDraft) continue;
    const refMs = Date.parse(pr.updatedAt || pr.createdAt || '');
    if (!Number.isFinite(refMs)) continue;
    const waitHours = (nowMs - refMs) / 3600000;
    if (waitHours >= ttlHours) {
      rows.push({
        pr: pr.number,
        area: pr.area || inferArea(pr.files || [], config.areaRules || []),
        waitHours: Math.round(waitHours),
        days: Number((waitHours / 24).toFixed(1)),
        branch: pr.branch || '',
        title: pr.title || '',
      });
    }
  }
  rows.sort((a, b) => b.waitHours - a.waitHours);
  return { ttlHours, count: rows.length, rows };
}

// gh's own reason is the last line of its stderr; the error message repeats the whole command above it.
const reasonOf = (err) => String(err.stderr || err.message).trim().split('\n').pop();

// Release numbers come from the host: a local clone's release ref can be stale and report a gap that is not there.
export function readRelease({ config, ghApi, repoDir = process.cwd(), nowMs = Date.now() }) {
  if (!config.releaseLimits) return {};
  const limits = { ...RELEASE_DEFAULTS, ...config.releaseLimits };
  const release = { failing: [], unread: [] };

  try {
    release.ahead = ghApi(`compare/${limits.releaseBranch}...${limits.mainBranch}`).ahead_by;
  } catch (err) {
    release.unread.push(`Release gap unknown: could not compare ${limits.releaseBranch} with ${limits.mainBranch} (${reasonOf(err)}).`);
  }

  if (limits.mainChecks.length) {
    try {
      // A fork's pull request from its own main branch is listed under this branch too, and says nothing about it.
      const runs = (ghApi(`actions/runs?branch=${encodeURIComponent(limits.mainBranch)}&status=completed&per_page=100`).workflow_runs || [])
        .filter((r) => !String(r.event).startsWith('pull_request') && r.conclusion !== 'cancelled' && r.conclusion !== 'skipped')
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
      for (const name of limits.mainChecks) {
        const latest = runs.find((r) => r.name === name);
        if (!latest) release.unread.push(`${name} on ${limits.mainBranch} unknown: no finished run among the latest 100.`);
        else if (FAILED_CONCLUSIONS.has(latest.conclusion)) release.failing.push(name);
      }
    } catch (err) {
      release.unread.push(`Checks on ${limits.mainBranch} unknown: could not read its runs (${reasonOf(err)}).`);
    }
  }

  if (limits.holdFile) {
    try {
      release.holdHours = (nowMs - fs.statSync(path.resolve(repoDir, limits.holdFile)).mtimeMs) / 3600000;
    } catch (err) {
      if (err.code !== 'ENOENT') release.unread.push(`Release hold unknown: could not read ${limits.holdFile} (${err.code}).`);
    }
  }
  return release;
}

// Journey flags belong to a journey project's own guard. This copy refuses them so a build never gets a silent pass.
const JOURNEY_FLAGS = new Set(['--step', '--journey-task', '--repair']);

function parseArgs(argv) {
  const out = {
    files: [],
    configPath: '',
    repo: '',
    repoDir: process.cwd(),
    area: '',
    pr: null,
    draft: false,
    drain: false,
    ttl: false,
    json: false,
    fresh: false,
    gitDiff: '',
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--files' && argv[i + 1]) out.files.push(...argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    else if (a === '--config' && argv[i + 1]) out.configPath = argv[++i];
    else if (a === '--repo' && argv[i + 1]) out.repo = argv[++i];
    else if (a === '--repo-dir' && argv[i + 1]) out.repoDir = argv[++i];
    else if (a === '--area' && argv[i + 1]) out.area = argv[++i].trim();
    else if (a === '--pr' && argv[i + 1]) out.pr = Number(argv[++i]);
    else if (a === '--git-diff' && argv[i + 1]) out.gitDiff = argv[++i];
    else if (a === '--draft') out.draft = true;
    else if (a === '--drain') out.drain = true;
    else if (a === '--ttl') out.ttl = true;
    else if (a === '--json') out.json = true;
    else if (a === '--fresh') out.fresh = true;
    else if (JOURNEY_FLAGS.has(a)) {
      console.error(`guard-pr: ${a} is not supported by this copy of the guard. Journey projects run their own guard, which accepts --step, --journey-task and --repair. Nothing was checked.`);
      process.exit(2);
    }
    else if (a === '--help' || a === '-h') {
      console.log(
        'z-stack guard-pr: Mechanical Pre-Edit & Pre-PR Guard\n\n' +
        'Usage:\n' +
        '  node scripts/guard-pr.mjs --files a.ts,b.ts [--config held-paths.json] [--repo owner/repo] [--area core] [--pr N] [--draft] [--drain] [--json]\n' +
        '  node scripts/guard-pr.mjs --git-diff origin/main [--repo-dir .] [--pr N] [--draft]\n' +
        '  node scripts/guard-pr.mjs --ttl [--config held-paths.json] [--repo owner/repo] [--json]',
      );
      process.exit(0);
    }
  }
  return out;
}

function readJson(p, fallback = null) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; }
}

function detectRepoSlug(repoDir) {
  try {
    const url = execFileSync('git', ['-C', repoDir, 'remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();
    const m = url.match(/github\.com[:/]([^/]+\/[^/.]+)(?:\.git)?$/i);
    return m ? m[1] : '';
  } catch {
    return '';
  }
}

// `gh pr list` stops at 100 files per PR without saying so and names a renamed file only by its new path.
// The REST list pages further and gives the old path, so it is read for just the PRs that need it.
function readPrFiles(repoSlug, pr) {
  const files = (pr.files || []).map((f) => f.path);
  const incomplete = pr.changedFiles > files.length || (pr.files || []).some((f) => f.changeType === 'RENAMED');
  if (!incomplete) return { files, renames: [] };
  try {
    const out = execFileSync(
      'gh',
      ['api', `repos/${repoSlug || '{owner}/{repo}'}/pulls/${pr.number}/files?per_page=100`, '--paginate', '--jq', '.[] | [.filename, .previous_filename]'],
      { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 15000 },
    );
    const rows = out.split('\n').filter(Boolean).map((line) => JSON.parse(line));
    return {
      files: rows.map(([to]) => to),
      renames: rows.filter(([, from]) => from).map(([to, from]) => ({ from, to })),
    };
  } catch {
    return { files, renames: [], unreadFiles: true };
  }
}

function loadOpenPrsFromGh(repoSlug, forceFresh) {
  const safeSlug = repoSlug.replace(/[^a-z0-9_-]/gi, '_');
  const cachePath = path.join('/tmp', `zstack-guard-prs-${safeSlug}.json`);
  if (!forceFresh) {
    const cached = readJson(cachePath, null);
    if (cached && cached.at && Date.now() - cached.at < CACHE_TTL_MS && Array.isArray(cached.prs)) {
      return cached.prs;
    }
  }
  const ghArgs = ['pr', 'list', '--state', 'open', '--limit', '150', '--json', 'number,title,headRefName,isDraft,createdAt,updatedAt,changedFiles,files'];
  if (repoSlug) ghArgs.splice(2, 0, '-R', repoSlug);
  const raw = execFileSync('gh', ghArgs, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 15000 });
  const prs = JSON.parse(raw).map((p) => ({
    number: p.number,
    title: p.title,
    branch: p.headRefName,
    isDraft: Boolean(p.isDraft),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    ...readPrFiles(repoSlug, p),
  }));
  try { fs.writeFileSync(cachePath, JSON.stringify({ at: Date.now(), prs }), 'utf8'); } catch {}
  return prs;
}

const withRenames = ({ files, renames = [] }) => files
  .map((f) => { const r = renames.find((x) => x.from === f); return r ? `${f} (renamed to ${r.to})` : f; })
  .join(', ');

function main() {
  const args = parseArgs(process.argv.slice(2));
  const defaultCfg = path.join(args.repoDir, '.zstack', 'held-paths.json');
  const config = readJson(args.configPath || defaultCfg, DEFAULT_CONFIG);
  const repoSlug = args.repo || detectRepoSlug(args.repoDir);
  const openPrs = loadOpenPrsFromGh(repoSlug, args.fresh);

  if (args.ttl) {
    const report = buildTtlList({ openPrs, config });
    if (args.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`PR TTL Drain List (${report.count} open non-draft PRs untouched >= ${report.ttlHours}h):`);
      for (const r of report.rows) {
        console.log(`  #${r.pr}  [${r.area}]  ${r.waitHours}h (${r.days}d)  ${r.title.slice(0, 72)}`);
      }
    }
    process.exit(0);
  }

  if (args.gitDiff) {
    // With rename detection on, git names a moved file only by its new path, hiding an overlap on the old one.
    const diffOut = execFileSync('git', ['-C', args.repoDir, 'diff', '--name-only', '--no-renames', `${args.gitDiff}...HEAD`], { encoding: 'utf8' });
    args.files.push(...diffOut.split('\n').map((s) => s.trim()).filter(Boolean));
  }

  if (args.files.length === 0) {
    console.error('guard-pr: pass --files path1,path2 or --git-diff origin/main (or --ttl).');
    process.exit(2);
  }

  const ghApi = (apiPath) => JSON.parse(execFileSync(
    'gh',
    ['api', `repos/${repoSlug || '{owner}/{repo}'}/${apiPath}`],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'] },
  ));
  const result = evaluateGuard({
    files: args.files,
    config,
    openPrs,
    release: readRelease({ config, ghApi, repoDir: args.repoDir }),
    area: args.area,
    prNumber: args.pr,
    draft: args.draft,
    drain: args.drain,
  });

  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
  } else if (result.ok) {
    console.log(`GUARD PASS · area=${result.targetArea} · checked ${result.checkedOpenPrs} open PRs · 0 blocks, ${result.warnings.length} warning(s)`);
  } else {
    console.log(`GUARD BLOCKED (${result.blocks.length} blocker${result.blocks.length === 1 ? '' : 's'}) · area=${result.targetArea} · checked ${result.checkedOpenPrs} open PRs`);
    for (const b of result.blocks) {
      if (b.kind === 'held-path') console.log(`  [HELD ${b.ruling}] ${b.file} - ${b.reason} (${b.fix})`);
      else if (b.kind === 'file-overlap') console.log(`  [OVERLAP #${b.pr}] ${withRenames(b)} (${b.branch}) - ${b.fix}`);
      else if (b.kind === 'release-gap' || b.kind === 'release-hold') console.log(`  [RELEASE LIMIT ${b.kind}] ${b.fix}`);
      else if (b.kind === 'wip-cap-area') console.log(`  [WIP CAP ${b.area}] ${b.active} active PRs (cap ${b.cap}) - ${b.fix}`);
    }
  }
  if (!args.json) {
    for (const w of result.warnings) {
      console.log(`  [WARN ${w.kind}] ${w.note || w.reason || (w.pr ? `draft #${w.pr}: ${withRenames(w)}` : w.file)}`);
    }
  }

  process.exit(result.ok ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
