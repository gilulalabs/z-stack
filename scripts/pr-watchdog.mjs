#!/usr/bin/env node
/**
 * z-stack: Zero-Token PR Stall & Merge-Conflict Watchdog
 *
 * Usage:
 *   node scripts/pr-watchdog.mjs [options]
 *
 * Zero external dependencies, $0 LLM tokens. Separates REAL actionable blockers
 * (merge conflicts + unanswered cross-agent handoffs) from clean PRs merely
 * waiting in a review queue past a configurable age threshold.
 *
 * Uses `gh pr list` + REST `gh api repos/<owner>/<repo>/pulls/<n>` so it works
 * cleanly even with restricted GitHub tokens that lack GraphQL checks:read scope.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const HELP_TEXT = `z-stack pr-watchdog: Zero-Token PR Stall & Conflict Watchdog

Usage:
  node scripts/pr-watchdog.mjs [options]

Options:
  --repo <owner/name>        GitHub repo slug (auto-detected from git remote if omitted)
  --repo-path <path>         Local git repository path for remote auto-detection (default: cwd)
  --branch-prefix <prefix>   Only watch PRs whose head branch starts with this prefix (repeatable)
  --stale-hours <n>          Hours before a clean untouched PR is flagged as queue-waiting (default: 8)
  --limit <n>                Max open PRs to fetch (default: 100)
  --handoffs <path>          Optional markdown handoffs log to scan for unanswered entries
  --from <tag>               Sender tag in handoffs log requiring a reply (used with --handoffs)
  --out <path>               Write JSON report atomically to this file
  --json                     Print machine-readable JSON report to stdout
  --fail-on-actionable       Exit with code 2 if conflicts or unanswered handoffs are found
  -h, --help                 Show this help text

Examples:
  node scripts/pr-watchdog.mjs --branch-prefix agent/
  node scripts/pr-watchdog.mjs --repo acme/app --stale-hours 6 --out ops/watchdog.json
  node scripts/pr-watchdog.mjs --handoffs ops/handoffs.md --from orchestrator --json
`;

function parseArgs(argv) {
  const args = {
    repo: null,
    repoPath: process.cwd(),
    branchPrefixes: [],
    staleHours: 8,
    limit: 100,
    handoffsPath: null,
    fromTag: null,
    outPath: null,
    json: false,
    failOnActionable: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    const readValue = (flag) => {
      if (token.includes("=")) return token.slice(token.indexOf("=") + 1);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        throw new Error(`Missing value for ${flag}`);
      }
      i += 1;
      return next;
    };

    if (token === "-h" || token === "--help") {
      args.help = true;
    } else if (token === "--repo" || token.startsWith("--repo=")) {
      args.repo = readValue("--repo").trim();
    } else if (token === "--repo-path" || token.startsWith("--repo-path=")) {
      args.repoPath = path.resolve(readValue("--repo-path"));
    } else if (token === "--branch-prefix" || token.startsWith("--branch-prefix=")) {
      args.branchPrefixes.push(readValue("--branch-prefix").trim());
    } else if (token === "--stale-hours" || token.startsWith("--stale-hours=")) {
      const val = Number.parseFloat(readValue("--stale-hours"));
      if (!Number.isFinite(val) || val < 0) {
        throw new Error("--stale-hours must be a non-negative number");
      }
      args.staleHours = val;
    } else if (token === "--limit" || token.startsWith("--limit=")) {
      const val = Number.parseInt(readValue("--limit"), 10);
      if (!Number.isInteger(val) || val < 1 || val > 500) {
        throw new Error("--limit must be an integer between 1 and 500");
      }
      args.limit = val;
    } else if (token === "--handoffs" || token.startsWith("--handoffs=")) {
      args.handoffsPath = path.resolve(readValue("--handoffs"));
    } else if (token === "--from" || token.startsWith("--from=")) {
      args.fromTag = readValue("--from").trim();
    } else if (token === "--out" || token.startsWith("--out=")) {
      args.outPath = path.resolve(readValue("--out"));
    } else if (token === "--json") {
      args.json = true;
    } else if (token === "--fail-on-actionable") {
      args.failOnActionable = true;
    } else {
      throw new Error(`Unknown option: ${token}`);
    }
  }

  return args;
}

function tryExec(cmd, cmdArgs, timeoutMs = 15000) {
  try {
    return {
      ok: true,
      out: execFileSync(cmd, cmdArgs, {
        encoding: "utf8",
        timeout: timeoutMs,
        stdio: ["ignore", "pipe", "pipe"],
      }).trimEnd(),
    };
  } catch (err) {
    return { ok: false, out: "", error: err.message };
  }
}

function detectGitHubRepo(repoPath) {
  const res = tryExec("git", ["-C", repoPath, "remote", "get-url", "origin"], 5000);
  if (!res.ok || !res.out) return null;
  const raw = res.out.trim();
  const sshMatch = raw.match(/github\.com[:/]([^/\s]+\/[^/\s]+?)(?:\.git)?$/i);
  if (sshMatch) return sshMatch[1];
  return null;
}

function runGhJson(ghArgs) {
  const res = tryExec("gh", ghArgs, 20000);
  if (!res.ok) return { ok: false, data: null, error: res.error };
  try {
    return { ok: true, data: JSON.parse(res.out), error: null };
  } catch (err) {
    return { ok: false, data: null, error: err.message };
  }
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findUnansweredHandoffs(handoffsPath, fromTag) {
  if (!handoffsPath || !fromTag || !fs.existsSync(handoffsPath)) return [];
  const lines = fs.readFileSync(handoffsPath, "utf8").split("\n");
  const tail = lines.slice(-150);
  const fromRx = new RegExp(`\\b${escapeRegExp(fromTag)}\\b`, "i");
  const pending = [];

  for (let i = 0; i < tail.length; i += 1) {
    const line = tail[i].trim();
    if (!line || !fromRx.test(line)) continue;
    const refs = [...new Set([...line.matchAll(/#\d{1,6}/g)].map((m) => m[0]))];
    if (refs.length === 0) continue;

    const subsequent = tail.slice(i + 1).filter((l) => l.trim() && !fromRx.test(l)).join("\n");
    const answered = refs.some((ref) => new RegExp(`${escapeRegExp(ref)}\\b`).test(subsequent));
    if (!answered) {
      pending.push({
        refs,
        summary: line.slice(0, 220),
      });
    }
  }
  return pending;
}

function writeAtomicJson(outPath, payload) {
  const dir = path.dirname(outPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${outPath}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  fs.renameSync(tmpPath, outPath);
}

function truncate(str, maxLen) {
  const s = String(str ?? "");
  return s.length <= maxLen ? s : `${s.slice(0, Math.max(0, maxLen - 3))}...`;
}

function padRight(str, width) {
  const s = String(str ?? "");
  return s.length >= width ? s.slice(0, width) : s + " ".repeat(width - s.length);
}

function printReport(report) {
  console.log(`z-stack PR Watchdog | Repo: ${report.repo} | Watched Open PRs: ${report.watchedOpenPrs}`);
  console.log(
    `Actionable Blockers: ${report.actionableCount} (Conflicts: ${report.conflicted.length}, Unanswered Handoffs: ${report.unansweredHandoffs.length}) | Queue Waiters (>=${report.staleHours}h): ${report.queueWaitCount}`
  );
  console.log("");

  if (report.conflicted.length > 0) {
    console.log("REAL BLOCKERS - MERGE CONFLICTS (FIX IMMEDIATELY):");
    for (const pr of report.conflicted) {
      console.log(`  [DIRTY] #${pr.number} (${pr.ageHours}h) ${pr.branch} - ${truncate(pr.title, 72)}`);
    }
    console.log("");
  }

  if (report.unansweredHandoffs.length > 0) {
    console.log("REAL BLOCKERS - UNANSWERED HANDOFFS:");
    for (const item of report.unansweredHandoffs) {
      console.log(`  [OPEN]  ${item.refs.join(", ")} - ${truncate(item.summary, 88)}`);
    }
    console.log("");
  }

  if (report.queueWait.length > 0) {
    console.log(`CLEAN PRS WAITING IN REVIEW QUEUE (>= ${report.staleHours}h):`);
    const border = "+--------+--------+----------+--------------------------------------------------------+";
    console.log(border);
    console.log(
      `| ${padRight("PR", 6)} | ${padRight("AGE", 6)} | ${padRight("STATE", 8)} | ${padRight("TITLE", 54)} |`
    );
    console.log(border);
    for (const pr of report.queueWait.slice(0, 20)) {
      console.log(
        `| ${padRight(`#${pr.number}`, 6)} | ${padRight(`${pr.ageHours}h`, 6)} | ${padRight(pr.mergeableState, 8)} | ${padRight(truncate(pr.title, 54), 54)} |`
      );
    }
    console.log(border);
    if (report.queueWait.length > 20) {
      console.log(`  ... and ${report.queueWait.length - 20} more (use --json for full list).`);
    }
  } else if (report.actionableCount === 0) {
    console.log("ALL CLEAR: 0 merge conflicts, 0 unanswered handoffs, 0 stale queue waiters.");
  }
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

  const repo = args.repo || detectGitHubRepo(args.repoPath);
  if (!repo || !/^[^/\s]+\/[^/\s]+$/.test(repo)) {
    console.error("Error: Could not detect GitHub repo. Pass --repo <owner/name> explicitly.");
    process.exit(1);
  }

  const listRes = runGhJson([
    "pr",
    "list",
    "--repo",
    repo,
    "--state",
    "open",
    "--limit",
    String(args.limit),
    "--json",
    "number,title,headRefName,isDraft,updatedAt,url",
  ]);
  if (!listRes.ok || !Array.isArray(listRes.data)) {
    console.error(`Error: Failed to list open PRs via gh CLI: ${listRes.error}`);
    process.exit(1);
  }

  const watched = listRes.data.filter((pr) => {
    if (pr.isDraft) return false;
    if (args.branchPrefixes.length === 0) return true;
    const branch = pr.headRefName || "";
    return args.branchPrefixes.some((prefix) => branch.startsWith(prefix));
  });

  const nowMs = Date.now();
  const conflicted = [];
  const queueWait = [];

  for (const pr of watched) {
    const ageHours = Math.round(((nowMs - Date.parse(pr.updatedAt)) / 3600000) * 10) / 10;
    const detRes = runGhJson(["api", `repos/${repo}/pulls/${pr.number}`]);
    let mergeableState = "unknown";
    if (detRes.ok && detRes.data) {
      mergeableState =
        detRes.data.mergeable_state ||
        (detRes.data.mergeable === false ? "dirty" : detRes.data.mergeable === true ? "clean" : "unknown");
    }

    const row = {
      number: pr.number,
      title: pr.title,
      branch: pr.headRefName,
      ageHours: Math.round(ageHours),
      mergeableState,
      url: pr.url,
    };

    if (mergeableState === "dirty") {
      conflicted.push(row);
    } else if (ageHours >= args.staleHours) {
      queueWait.push(row);
    }
  }

  conflicted.sort((a, b) => b.ageHours - a.ageHours);
  queueWait.sort((a, b) => b.ageHours - a.ageHours);
  const unansweredHandoffs = findUnansweredHandoffs(args.handoffsPath, args.fromTag);

  const report = {
    schemaVersion: "1.0.0",
    generatedAt: new Date().toISOString(),
    repo,
    branchPrefixes: args.branchPrefixes,
    staleHours: args.staleHours,
    watchedOpenPrs: watched.length,
    actionableCount: conflicted.length + unansweredHandoffs.length,
    queueWaitCount: queueWait.length,
    conflicted,
    unansweredHandoffs,
    queueWait,
  };

  if (args.outPath) {
    writeAtomicJson(args.outPath, report);
  }

  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printReport(report);
  }

  if (args.failOnActionable && report.actionableCount > 0) {
    process.exit(2);
  }
}

main();
