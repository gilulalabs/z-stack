#!/usr/bin/env node
/**
 * z-stack: 50-Commit Boundary Test (USER / ENABLER / PROCESS)
 *
 * Usage:
 *   node scripts/boundary-test.mjs [repo-path] [--count=50] [--include-merges] [--json]
 *
 * Zero external dependencies. Reads recent git commit subjects and classifies
 * each commit into USER, ENABLER, or PROCESS using transparent, inspectable rules.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const HELP_TEXT = `z-stack boundary-test: 50-Commit Boundary Test (USER / ENABLER / PROCESS)

Usage:
  node scripts/boundary-test.mjs [repo-path] [--count=50] [--include-merges] [--json]

Options:
  repo-path          Path to a local git repository (default: current directory)
  --count=N          Number of recent commits to analyze (default: 50)
  --include-merges   Include merge commits (default: excluded via --no-merges)
  --json             Output machine-readable JSON instead of ASCII tables
  -h, --help         Show this help text

Verdict Thresholds:
  GREEN            USER >= 70% and PROCESS <= 15%
  WATCH            USER 60-69% (or USER >= 70% with PROCESS > 15%)
  CIRCUIT BREAKER  USER < 60% (freeze non-critical process/tooling PRs)
`;

/**
 * Inspectable classification rules, evaluated top-to-bottom.
 * Edit or extend these rules if your repo uses custom commit prefixes.
 */
const PROCESS_RULES = [
  {
    name: "prefix:ci/meta",
    test: /^(ci|meta|workflow|agent|agents|ops-doc)(\([^)]+\))?!?\s*:/i,
  },
  {
    name: "prefix:chore-process",
    test: /^chore\((ci|ops|docs|doc|agent|agents|workflow|workflows|meta|process|release|repo|prompts?|skills?|hooks?|lint|rules?)\)!?\s*:/i,
  },
  {
    name: "prefix:docs-process",
    test: /^docs(\((agent|agents|ops|process|workflow|meta|playbook|rules?|skills?|readme|governance)\))?!?\s*:/i,
  },
  {
    name: "keyword:agent-or-ops-doc",
    test: /\b(AGENTS\.md|CLAUDE\.md|GEMINI\.md|CODEX\.md|SKILL\.md|AGENT-ALIGNMENT|AGENT-LESSONS|handoffs?\.md|truth[\s-]bus|circuit[\s-]breaker|memory note|prompt tuning|agent fleet|multi-agent|orchestrat|worktree|greptile|\.github\/workflows|github actions|self-hosted runner|runner slot|ratchet|cron job|crontab|weekly gc|garbage collection|boundary test)\b/i,
  },
  {
    name: "prefix:fix-ci-or-workflow",
    test: /^fix\((ci|workflow|workflows|actions|runner|hooks?|lint|agent|agents|ops|docs)\)!?\s*:/i,
  },
];

const ENABLER_RULES = [
  {
    name: "prefix:enabler",
    test: /^(test|tests|perf|refactor|build|sec|security|db|schema|migration|migrations|infra|types|typing)(\([^)]+\))?!?\s*:/i,
  },
  {
    name: "prefix:chore-enabler",
    test: /^chore(\((deps|deps-dev|build|test|tests|db|schema|infra|perf|security|types|lint|config|docker|deploy)\))?!?\s*:/i,
  },
  {
    name: "prefix:fix-enabler",
    test: /^fix\((db|sql|rls|schema|migration|migrations|test|tests|e2e|playwright|vitest|jest|flaky|perf|bundle|cache|query|build|types|typecheck|security|auth-config|infra|docker|deploy)\)!?\s*:/i,
  },
  {
    name: "keyword:backend-enabler",
    test: /\b(migration|rls|row level security|postgres|supabase|sql|schema|index|playwright|vitest|jest|e2e|unit test|test fixture|flaky test|bundle size|tree[\s-]shak|cache|query optim|telemetry|observability|sentry|opentelemetry|docker|dockerfile|typecheck|typescript|types|refactor|dead code|upgrade deps|bump |lockfile|csrf|csp|rate[\s-]limit|secret scan|security audit)\b/i,
  },
];

const USER_RULES = [
  {
    name: "prefix:user",
    test: /^(feat|feature|fix|ui|ux|design|style|a11y|copy|content|product)(\([^)]+\))?!?\s*:/i,
  },
];

function parseArgs(argv) {
  const args = {
    repoPath: process.cwd(),
    count: 50,
    includeMerges: false,
    json: false,
    help: false,
  };

  let positionalSet = false;
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "-h" || token === "--help") {
      args.help = true;
    } else if (token === "--json") {
      args.json = true;
    } else if (token === "--include-merges") {
      args.includeMerges = true;
    } else if (token.startsWith("--count=")) {
      const val = Number.parseInt(token.slice("--count=".length), 10);
      if (!Number.isFinite(val) || val <= 0) {
        throw new Error(`Invalid --count value: ${token}`);
      }
      args.count = val;
    } else if (token === "--count") {
      const next = argv[i + 1];
      const val = Number.parseInt(next, 10);
      if (!Number.isFinite(val) || val <= 0) {
        throw new Error(`Invalid --count value: ${next ?? "(missing)"}`);
      }
      args.count = val;
      i += 1;
    } else if (token.startsWith("-")) {
      throw new Error(`Unknown option: ${token}`);
    } else if (!positionalSet) {
      args.repoPath = path.resolve(token);
      positionalSet = true;
    } else {
      throw new Error(`Unexpected extra argument: ${token}`);
    }
  }
  return args;
}

function runGit(repoPath, gitArgs) {
  return execFileSync("git", ["-C", repoPath, ...gitArgs], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trimEnd();
}

function classifyCommit(subject) {
  for (const rule of PROCESS_RULES) {
    if (rule.test.test(subject)) {
      return { bucket: "PROCESS", reason: rule.name };
    }
  }
  for (const rule of ENABLER_RULES) {
    if (rule.test.test(subject)) {
      return { bucket: "ENABLER", reason: rule.name };
    }
  }
  for (const rule of USER_RULES) {
    if (rule.test.test(subject)) {
      return { bucket: "USER", reason: rule.name };
    }
  }
  return { bucket: "USER", reason: "default:product" };
}

function computeVerdict(userPct, processPct) {
  if (userPct < 60) {
    return {
      verdict: "CIRCUIT BREAKER",
      summary:
        "USER share fell below 60%. Freeze non-critical PROCESS and tooling PRs until USER share recovers >= 70%.",
    };
  }
  if (userPct < 70) {
    return {
      verdict: "WATCH",
      summary:
        "USER share is in the 60-69% watch band. Audit ENABLER/PROCESS spend and refocus lanes on user-facing work.",
    };
  }
  if (processPct > 15) {
    return {
      verdict: "WATCH",
      summary:
        "USER share is >= 70%, but PROCESS exceeds the 15% ceiling. Demote recurring process rules into code checks.",
    };
  }
  return {
    verdict: "GREEN",
    summary:
      "Healthy fleet output (USER >= 70%, PROCESS <= 15%). Keep shipping user value and resist adding new process.",
  };
}

function padRight(str, width) {
  const s = String(str);
  return s.length >= width ? s.slice(0, width) : s + " ".repeat(width - s.length);
}

function padLeft(str, width) {
  const s = String(str);
  return s.length >= width ? s : " ".repeat(width - s.length) + s;
}

function truncate(str, maxLen) {
  const s = String(str);
  if (s.length <= maxLen) return s;
  return `${s.slice(0, Math.max(0, maxLen - 3))}...`;
}

function formatTable(rows) {
  const lines = [];
  const border = "+----------+------------+---------+----------------------+------------------------------------------------+";
  lines.push(border);
  lines.push(
    `| ${padRight("HASH", 8)} | ${padRight("DATE", 10)} | ${padRight("BUCKET", 7)} | ${padRight("RULE", 20)} | ${padRight("SUBJECT", 46)} |`
  );
  lines.push(border);
  for (const r of rows) {
    lines.push(
      `| ${padRight(r.shortHash, 8)} | ${padRight(r.date, 10)} | ${padRight(r.bucket, 7)} | ${padRight(truncate(r.reason, 20), 20)} | ${padRight(truncate(r.subject, 46), 46)} |`
    );
  }
  lines.push(border);
  return lines.join("\n");
}

function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err.message}\n`);
    console.error(HELP_TEXT);
    process.exit(1);
  }

  if (args.help) {
    console.log(HELP_TEXT);
    process.exit(0);
  }

  if (!fs.existsSync(args.repoPath)) {
    console.error(`Error: Repository path does not exist: ${args.repoPath}`);
    process.exit(1);
  }

  let repoRoot;
  let branch;
  try {
    repoRoot = runGit(args.repoPath, ["rev-parse", "--show-toplevel"]);
    branch = runGit(repoRoot, ["rev-parse", "--abbrev-ref", "HEAD"]);
  } catch (err) {
    console.error(`Error: Not a git repository (or no commits yet): ${args.repoPath}`);
    process.exit(1);
  }

  const logArgs = [
    "log",
    "-n",
    String(args.count),
    ...(args.includeMerges ? [] : ["--no-merges"]),
    "--date=short",
    "--format=%H%x1f%h%x1f%ad%x1f%s",
  ];

  let rawLog = "";
  try {
    rawLog = runGit(repoRoot, logArgs);
  } catch (err) {
    console.error(`Error reading git log: ${err.message}`);
    process.exit(1);
  }

  const lines = rawLog ? rawLog.split("\n").filter(Boolean) : [];
  if (lines.length === 0) {
    const emptyResult = {
      repo: repoRoot,
      branch,
      requestedCount: args.count,
      analyzedCount: 0,
      counts: { USER: 0, ENABLER: 0, PROCESS: 0 },
      percentages: { USER: 0, ENABLER: 0, PROCESS: 0 },
      verdict: "NO_COMMITS",
      summary: "No matching commits found in repository.",
      commits: [],
    };
    if (args.json) {
      console.log(JSON.stringify(emptyResult, null, 2));
    } else {
      console.log(`No commits found in ${repoRoot} (${branch}).`);
    }
    process.exit(0);
  }

  const commits = lines.map((line) => {
    const [hash, shortHash, date, ...subjectParts] = line.split("\x1f");
    const subject = subjectParts.join(" ").trim();
    const { bucket, reason } = classifyCommit(subject);
    return { hash, shortHash, date, subject, bucket, reason };
  });

  const counts = { USER: 0, ENABLER: 0, PROCESS: 0 };
  for (const c of commits) {
    counts[c.bucket] += 1;
  }

  const total = commits.length;
  const pct = {
    USER: Number(((counts.USER / total) * 100).toFixed(1)),
    ENABLER: Number(((counts.ENABLER / total) * 100).toFixed(1)),
    PROCESS: Number(((counts.PROCESS / total) * 100).toFixed(1)),
  };

  const { verdict, summary } = computeVerdict(pct.USER, pct.PROCESS);

  const report = {
    schemaVersion: "1.0.0",
    generatedAt: new Date().toISOString(),
    repo: repoRoot,
    branch,
    requestedCount: args.count,
    analyzedCount: total,
    includeMerges: args.includeMerges,
    counts,
    percentages: pct,
    thresholds: {
      green: "USER >= 70% and PROCESS <= 15%",
      watch: "USER 60-69% or PROCESS > 15%",
      circuitBreaker: "USER < 60%",
    },
    verdict,
    summary,
    commits,
  };

  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
    process.exit(0);
  }

  console.log(`z-stack Boundary Test | Repo: ${path.basename(repoRoot)} (${branch}) | Commits: ${total}/${args.count}`);
  console.log("");
  console.log(formatTable(commits));
  console.log("");
  console.log("+----------+---------+---------+-------------------+");
  console.log("| BUCKET   | COMMITS |   SHARE | HEALTHY BAND      |");
  console.log("+----------+---------+---------+-------------------+");
  console.log(`| USER     | ${padLeft(counts.USER, 7)} | ${padLeft(`${pct.USER.toFixed(1)}%`, 7)} | >= 70.0%          |`);
  console.log(`| ENABLER  | ${padLeft(counts.ENABLER, 7)} | ${padLeft(`${pct.ENABLER.toFixed(1)}%`, 7)} | 15.0% - 25.0%     |`);
  console.log(`| PROCESS  | ${padLeft(counts.PROCESS, 7)} | ${padLeft(`${pct.PROCESS.toFixed(1)}%`, 7)} | <= 15.0%          |`);
  console.log("+----------+---------+---------+-------------------+");
  console.log("");
  console.log(`VERDICT: ${verdict}`);
  console.log(`ACTION:  ${summary}`);
}

main();
