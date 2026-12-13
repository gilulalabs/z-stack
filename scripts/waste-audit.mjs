#!/usr/bin/env node
/**
 * z-stack: Forensic Waste Audit Scanner
 *
 * Usage:
 *   node scripts/waste-audit.mjs [repo-path] [--json]
 *
 * Zero external dependencies. Inspects a local git repository for concrete
 * multi-agent & CI waste leaks: worktree pileups, halted .git/gc.log,
 * unpruned remote branches, scheduled GitHub Actions crons, unfiltered AI
 * code-review configs, bloated root context files, serverless crons, and disk headroom.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const HELP_TEXT = `z-stack waste-audit: Forensic Waste Audit Scanner

Usage:
  node scripts/waste-audit.mjs [repo-path] [--json]

Options:
  repo-path    Path to a local git repository (default: current directory)
  --json       Output machine-readable JSON instead of ASCII scorecard
  -h, --help   Show this help text
`;

const CONTEXT_FILES = [
  "CLAUDE.md",
  "AGENTS.md",
  "GEMINI.md",
  "CODEX.md",
  ".cursorrules",
  ".github/copilot-instructions.md",
];

function parseArgs(argv) {
  const args = { repoPath: process.cwd(), json: false, help: false };
  let positionalSet = false;
  for (const token of argv) {
    if (token === "-h" || token === "--help") {
      args.help = true;
    } else if (token === "--json") {
      args.json = true;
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

function tryExec(cmd, cmdArgs) {
  try {
    return {
      ok: true,
      out: execFileSync(cmd, cmdArgs, {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }).trimEnd(),
    };
  } catch (err) {
    return { ok: false, out: "", error: err.message };
  }
}

// A 30-day month keeps the published simple-schedule counts. Month is read only so an
// unreadable field still falls back to 30; it does not scale the count, because this model has no year.
// Day-of-week 7 is Sunday, the same day as 0. When both day fields are set, cron fires on the union,
// capped at 30, rather than a real calendar.
function countCronField(field, min, max, mapSevenToSunday) {
  const values = new Set();
  const limit = mapSevenToSunday ? 7 : max;
  for (const raw of field.split(",")) {
    const part = raw.trim();
    if (part === "") return null;
    const slashParts = part.split("/");
    if (slashParts.length > 2) return null;
    const range = slashParts[0];
    const stepText = slashParts.length === 2 ? slashParts[1] : undefined;
    if (range === "") return null;
    if (stepText !== undefined && !/^[0-9]+$/.test(stepText)) return null;
    const step = stepText === undefined ? 1 : Number.parseInt(stepText, 10);
    if (!(step > 0)) return null;

    let lo = min;
    let hi = max;
    if (range !== "*") {
      const bounds = range.split("-");
      if (bounds.length > 2 || bounds.some((bound) => !/^[0-9]+$/.test(bound))) return null;
      lo = Number.parseInt(bounds[0], 10);
      if (bounds.length === 2) hi = Number.parseInt(bounds[1], 10);
      else if (stepText === undefined) hi = lo;
    }
    if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo > hi || lo < min || hi > limit) return null;
    for (let value = lo; value <= hi; value += step) {
      const stored = mapSevenToSunday && value === 7 ? 0 : value;
      if (stored < min || stored > max) return null;
      values.add(stored);
    }
  }
  return values.size === 0 ? null : values.size;
}

export function estimateMonthlyCronRuns(cronExpr) {
  const parts = cronExpr.trim().split(/\s+/);
  if (parts.length < 5) return 30;
  const [min, hour, dom, month, dow] = parts;
  const perHour = countCronField(min, 0, 59, false);
  const hoursPerDay = countCronField(hour, 0, 23, false);
  const domCount = countCronField(dom, 1, 31, false);
  const monthCount = countCronField(month, 1, 12, false);
  const dowCount = countCronField(dow, 0, 7, true);
  if ([perHour, hoursPerDay, domCount, monthCount, dowCount].includes(null)) return 30;

  let daysPerMonth = 30;
  if (dom === "*" && dow !== "*") daysPerMonth = (dowCount * 30) / 7;
  else if (dom !== "*" && dow === "*") daysPerMonth = domCount;
  else if (dom !== "*" && dow !== "*") daysPerMonth = Math.min(30, domCount + (dowCount * 30) / 7);
  return Math.round(perHour * hoursPerDay * daysPerMonth);
}

function auditWorktrees(repoRoot) {
  const res = tryExec("git", ["-C", repoRoot, "worktree", "list", "--porcelain"]);
  if (!res.ok) {
    return {
      id: "worktrees",
      label: "Active Git Worktrees",
      status: "INFO",
      measured: "unavailable",
      threshold: "<= 8 standing, 0 temp",
      action: "Unable to query git worktree list.",
      details: {},
    };
  }
  const paths = [];
  for (const line of res.out.split("\n")) {
    if (line.startsWith("worktree ")) {
      paths.push(line.slice("worktree ".length).trim());
    }
  }
  const tempWorktrees = paths.filter((p) => p.includes("/tmp/wt-") || p.includes("\\wt-"));
  const standingCount = paths.length - tempWorktrees.length;

  let status = "PASS";
  let action = "Clean. Keep detached temp builds removed immediately after push.";
  if (paths.length > 15) {
    status = "FAIL";
    action = "Prune stale worktrees (`git worktree prune` and remove unused lanes) to <= 8.";
  } else if (paths.length > 8 || tempWorktrees.length > 0) {
    status = "WARN";
    action = "Remove lingering /tmp/wt-* directories and keep standing worktrees <= 8.";
  }

  return {
    id: "worktrees",
    label: "Active Git Worktrees",
    status,
    measured: `${paths.length} total (${standingCount} standing, ${tempWorktrees.length} temp)`,
    threshold: "<= 8 standing, 0 temp",
    action,
    details: { total: paths.length, standing: standingCount, temp: tempWorktrees.length, tempPaths: tempWorktrees },
  };
}

function auditGitGcLog(repoRoot) {
  const commonRes = tryExec("git", ["-C", repoRoot, "rev-parse", "--git-common-dir"]);
  if (!commonRes.ok) {
    return {
      id: "gc-log",
      label: "Git Auto-GC (.git/gc.log)",
      status: "INFO",
      measured: "unavailable",
      threshold: "absent",
      action: "Unable to resolve git common dir.",
      details: {},
    };
  }
  const commonDir = path.resolve(repoRoot, commonRes.out);
  const gcLogPath = path.join(commonDir, "gc.log");
  if (fs.existsSync(gcLogPath)) {
    const stat = fs.statSync(gcLogPath);
    return {
      id: "gc-log",
      label: "Git Auto-GC (.git/gc.log)",
      status: "FAIL",
      measured: `PRESENT (${stat.size} bytes)`,
      threshold: "absent",
      action: "Auto-GC is halted. Remove .git/gc.log after inspecting and run `git gc --prune=now`.",
      details: { present: true, path: gcLogPath, bytes: stat.size },
    };
  }
  return {
    id: "gc-log",
    label: "Git Auto-GC (.git/gc.log)",
    status: "PASS",
    measured: "absent",
    threshold: "absent",
    action: "Healthy. Git auto-GC is unblocked.",
    details: { present: false, path: gcLogPath },
  };
}

function auditRemoteBranches(repoRoot) {
  const res = tryExec("git", ["-C", repoRoot, "branch", "-r"]);
  if (!res.ok) {
    return {
      id: "remote-branches",
      label: "Remote Git Branches",
      status: "INFO",
      measured: "unavailable",
      threshold: "<= 50",
      action: "Unable to list remote branches.",
      details: {},
    };
  }
  const branches = res.out
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.includes("->"));
  const count = branches.length;
  let status = "PASS";
  let action = "Healthy remote branch hygiene.";
  if (count > 150) {
    status = "FAIL";
    action = "Prune merged remote branches and enable auto-delete head branches on merge.";
  } else if (count > 50) {
    status = "WARN";
    action = "Trim stale remote branches back below 50.";
  }
  return {
    id: "remote-branches",
    label: "Remote Git Branches",
    status,
    measured: `${count} branches`,
    threshold: "<= 50",
    action,
    details: { count },
  };
}

function auditWorkflows(repoRoot) {
  const wfDir = path.join(repoRoot, ".github", "workflows");
  if (!fs.existsSync(wfDir)) {
    return {
      id: "ci-workflows",
      label: "GitHub Actions Crons & Config",
      status: "INFO",
      measured: "no .github/workflows dir",
      threshold: "<= 300 cron boots/mo",
      action: "No GitHub Actions workflows detected in this repo.",
      details: { workflowCount: 0, crons: [], fullHistoryClones: [], premiumRunners: [] },
    };
  }

  const files = fs
    .readdirSync(wfDir)
    .filter((f) => f.endsWith(".yml") || f.endsWith(".yaml"))
    .sort();

  const crons = [];
  const fullHistoryClones = [];
  const premiumRunners = [];
  let totalMonthlyBoots = 0;

  for (const file of files) {
    const fullPath = path.join(wfDir, file);
    const content = fs.readFileSync(fullPath, "utf8");
    const lines = content.split("\n");

    let inSchedule = false;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (/^\s*schedule\s*:/.test(line)) {
        inSchedule = true;
      } else if (/^\S/.test(line) && !/^\s*#/.test(line)) {
        inSchedule = false;
      }
      const cronMatch = line.match(/cron\s*:\s*['"]?([^'"#]+)['"]?/);
      if (cronMatch && (inSchedule || /cron\s*:/.test(line))) {
        const expr = cronMatch[1].trim();
        const monthlyBoots = estimateMonthlyCronRuns(expr);
        totalMonthlyBoots += monthlyBoots;
        crons.push({ file, expr, estMonthlyBoots: monthlyBoots });
      }
    }

    if (/fetch-depth\s*:\s*0/.test(content)) {
      fullHistoryClones.push(file);
    }
    if (/runs-on\s*:.*(8core|16core|8-core|16-core|32-core|xlarge|2xlarge|macos-)/i.test(content)) {
      premiumRunners.push(file);
    }
  }

  let status = "PASS";
  let action = "CI schedules and workflow triggers look lean.";
  if (totalMonthlyBoots >= 720 || (crons.length > 0 && totalMonthlyBoots > 500)) {
    status = "FAIL";
    action = "Move high-frequency scheduled crons off hosted VMs to $0 local timers or edge monitors.";
  } else if (totalMonthlyBoots > 120 || fullHistoryClones.length > 0 || premiumRunners.length > 0) {
    status = "WARN";
    action = "Review scheduled crons, fetch-depth: 0 clones on PRs, and paid multi-core runner labels.";
  }

  const flags = [];
  if (fullHistoryClones.length > 0) flags.push(`${fullHistoryClones.length} fetch-depth:0`);
  if (premiumRunners.length > 0) flags.push(`${premiumRunners.length} premium-runner`);
  const extra = flags.length > 0 ? `, ${flags.join(", ")}` : "";

  return {
    id: "ci-workflows",
    label: "GitHub Actions Crons & Config",
    status,
    measured: `${files.length} files, ${crons.length} crons (~${totalMonthlyBoots}/mo)${extra}`,
    threshold: "<= 120 cron boots/mo",
    action,
    details: {
      workflowCount: files.length,
      crons,
      estMonthlyCronBoots: totalMonthlyBoots,
      fullHistoryClones,
      premiumRunners,
    },
  };
}

function auditAiReviewConfig(repoRoot) {
  const greptilePath = path.join(repoRoot, "greptile.json");
  const coderabbitPaths = [".coderabbit.yaml", ".coderabbit.yml"].map((p) => path.join(repoRoot, p));

  if (fs.existsSync(greptilePath)) {
    try {
      const data = JSON.parse(fs.readFileSync(greptilePath, "utf8"));
      const rawPatterns = data.ignorePatterns ?? data.ignore ?? [];
      const patterns = Array.isArray(rawPatterns)
        ? rawPatterns
        : typeof rawPatterns === "string"
        ? rawPatterns.split("\n").map((s) => s.trim()).filter(Boolean)
        : [];
      if (patterns.length === 0) {
        return {
          id: "ai-review-filter",
          label: "AI Code-Review Filter",
          status: "FAIL",
          measured: "greptile.json has 0 ignorePatterns",
          threshold: "exclude docs, *.md, tests/**",
          action: "Add ignorePatterns for docs, *.md, tests, and scripts to stop reviewing non-app churn.",
          details: { config: "greptile.json", patternCount: 0 },
        };
      }
      return {
        id: "ai-review-filter",
        label: "AI Code-Review Filter",
        status: "PASS",
        measured: `greptile.json (${patterns.length} ignorePatterns)`,
        threshold: "exclude docs, *.md, tests/**",
        action: "Verify ignorePatterns cover *.md, docs/**, tests/**, and scripts/**.",
        details: { config: "greptile.json", patternCount: patterns.length },
      };
    } catch (err) {
      return {
        id: "ai-review-filter",
        label: "AI Code-Review Filter",
        status: "WARN",
        measured: "greptile.json invalid JSON",
        threshold: "valid JSON with ignorePatterns",
        action: `Fix JSON syntax in greptile.json (${err.message}).`,
        details: { config: "greptile.json", error: err.message },
      };
    }
  }

  for (const crPath of coderabbitPaths) {
    if (fs.existsSync(crPath)) {
      const content = fs.readFileSync(crPath, "utf8");
      const hasFilters = /path_filters\s*:/.test(content);
      return {
        id: "ai-review-filter",
        label: "AI Code-Review Filter",
        status: hasFilters ? "PASS" : "FAIL",
        measured: hasFilters ? `${path.basename(crPath)} has path_filters` : `${path.basename(crPath)} missing path_filters`,
        threshold: "exclude docs, *.md, tests/**",
        action: hasFilters
          ? "Verify path_filters exclude docs, markdown, and generated files."
          : "Add path_filters excluding !**/*.md, !docs/**, and !tests/**.",
        details: { config: path.basename(crPath), hasFilters },
      };
    }
  }

  return {
    id: "ai-review-filter",
    label: "AI Code-Review Filter",
    status: "INFO",
    measured: "no greptile/coderabbit config",
    threshold: "exclude docs, *.md, tests/**",
    action: "If using a hosted AI reviewer, add an explicit ignore config before spend scales.",
    details: { config: null },
  };
}

function auditContextDocs(repoRoot) {
  const found = [];
  let totalBytes = 0;

  for (const rel of CONTEXT_FILES) {
    const full = path.join(repoRoot, rel);
    if (fs.existsSync(full) && fs.statSync(full).isFile()) {
      const bytes = fs.statSync(full).size;
      totalBytes += bytes;
      found.push({ file: rel, bytes, kb: Number((bytes / 1024).toFixed(1)) });
    }
  }

  const totalKb = Number((totalBytes / 1024).toFixed(1));
  const estTokens = Math.round(totalBytes / 4);

  let status = "PASS";
  let action = "Always-loaded context stays within the 40 KB ratchet.";
  if (totalBytes > 80 * 1024) {
    status = "FAIL";
    action = "Context exceeds 80 KB. Promote mechanical prose rules to lints/hooks and cut below 40 KB.";
  } else if (totalBytes > 40 * 1024) {
    status = "WARN";
    action = "Context exceeds 40 KB target. Trim redundant rules and move procedures into on-demand skills.";
  }

  const fileList = found.length > 0 ? found.map((f) => `${f.file}:${f.kb}KB`).join(", ") : "none";

  return {
    id: "context-docs",
    label: "Root Context-Doc Weight",
    status,
    measured: `${totalKb} KB (~${estTokens} tok) [${fileList}]`,
    threshold: "<= 40.0 KB total",
    action,
    details: { totalBytes, totalKb, estTokens, files: found },
  };
}

function auditVercelCrons(repoRoot) {
  const vercelPath = path.join(repoRoot, "vercel.json");
  if (!fs.existsSync(vercelPath)) {
    return {
      id: "serverless-crons",
      label: "Serverless Crons (vercel.json)",
      status: "INFO",
      measured: "no vercel.json",
      threshold: "<= 5000 wakeups/mo",
      action: "No vercel.json detected.",
      details: { cronCount: 0, estMonthlyWakeups: 0 },
    };
  }
  try {
    const data = JSON.parse(fs.readFileSync(vercelPath, "utf8"));
    const crons = Array.isArray(data.crons) ? data.crons : [];
    const totalWakeups = crons.reduce((acc, c) => acc + estimateMonthlyCronRuns(c.schedule || "0 0 * * *"), 0);
    let status = "PASS";
    let action = "Serverless cron cadence looks reasonable.";
    if (totalWakeups > 10000) {
      status = "FAIL";
      action = "High-frequency serverless polling detected. Switch state checks to event-driven hooks.";
    } else if (totalWakeups > 5000) {
      status = "WARN";
      action = "Review serverless cron intervals against real product traffic.";
    }
    return {
      id: "serverless-crons",
      label: "Serverless Crons (vercel.json)",
      status,
      measured: `${crons.length} crons (~${totalWakeups} wakeups/mo)`,
      threshold: "<= 5000 wakeups/mo",
      action,
      details: { cronCount: crons.length, estMonthlyWakeups: totalWakeups },
    };
  } catch (err) {
    return {
      id: "serverless-crons",
      label: "Serverless Crons (vercel.json)",
      status: "WARN",
      measured: "invalid vercel.json",
      threshold: "valid JSON",
      action: `Fix JSON syntax in vercel.json (${err.message}).`,
      details: { error: err.message },
    };
  }
}

function auditDiskHeadroom(repoRoot) {
  const res = tryExec("df", ["-Pk", repoRoot]);
  if (!res.ok) {
    return {
      id: "disk-headroom",
      label: "Local Disk Headroom",
      status: "INFO",
      measured: "unavailable",
      threshold: "< 75% used",
      action: "Run `df -h` manually on this platform.",
      details: {},
    };
  }
  const lines = res.out.split("\n").filter(Boolean);
  if (lines.length < 2) {
    return {
      id: "disk-headroom",
      label: "Local Disk Headroom",
      status: "INFO",
      measured: "unavailable",
      threshold: "< 75% used",
      action: "Unable to parse df output.",
      details: {},
    };
  }
  const cols = lines[lines.length - 1].trim().split(/\s+/);
  const availKb = Number.parseInt(cols[3], 10);
  const pctStr = cols[4] || "0%";
  const usedPct = Number.parseInt(pctStr.replace("%", ""), 10);
  const availGb = Number.isFinite(availKb) ? (availKb / (1024 * 1024)).toFixed(1) : "?";

  let status = "PASS";
  let action = "Healthy disk headroom.";
  if (usedPct >= 85) {
    status = "FAIL";
    action = "Disk >= 85% full! Prune worktrees, Docker caches, and rotate old agent transcripts immediately.";
  } else if (usedPct >= 75) {
    status = "WARN";
    action = "Disk passed 75% alarm threshold. Schedule cleanup in your Monday GC sweep.";
  }

  return {
    id: "disk-headroom",
    label: "Local Disk Headroom",
    status,
    measured: `${usedPct}% used (${availGb} GB free)`,
    threshold: "< 75% used",
    action,
    details: { usedPct, availGb: Number(availGb) },
  };
}

function padRight(str, width) {
  const s = String(str);
  return s.length >= width ? s.slice(0, width) : s + " ".repeat(width - s.length);
}

function truncate(str, maxLen) {
  const s = String(str);
  if (s.length <= maxLen) return s;
  return `${s.slice(0, Math.max(0, maxLen - 3))}...`;
}

function printScorecard(repoRoot, checks) {
  const counts = { PASS: 0, WARN: 0, FAIL: 0, INFO: 0 };
  for (const c of checks) counts[c.status] = (counts[c.status] || 0) + 1;

  console.log(`z-stack Forensic Waste Audit | Repo: ${path.basename(repoRoot)}`);
  console.log(`Path: ${repoRoot}`);
  console.log("");

  const border = "+-------------------------------+--------+----------------------------------------+-------------------------+";
  console.log(border);
  console.log(
    `| ${padRight("CHECK", 29)} | ${padRight("STATUS", 6)} | ${padRight("MEASURED", 38)} | ${padRight("THRESHOLD", 23)} |`
  );
  console.log(border);
  for (const c of checks) {
    console.log(
      `| ${padRight(truncate(c.label, 29), 29)} | ${padRight(c.status, 6)} | ${padRight(truncate(c.measured, 38), 38)} | ${padRight(truncate(c.threshold, 23), 23)} |`
    );
  }
  console.log(border);
  console.log("");
  console.log(`SUMMARY: ${counts.PASS} PASS | ${counts.WARN} WARN | ${counts.FAIL} FAIL | ${counts.INFO} INFO`);

  const actionable = checks.filter((c) => c.status === "FAIL" || c.status === "WARN");
  if (actionable.length > 0) {
    console.log("");
    console.log("PRIORITIZED FIXES:");
    for (const c of actionable) {
      console.log(`  [${c.status}] ${c.label}: ${c.action}`);
    }
  } else {
    console.log("");
    console.log("PRIORITIZED FIXES: None. Zero high-priority waste leaks detected in this repo.");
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

  if (!fs.existsSync(args.repoPath)) {
    console.error(`Error: Repository path does not exist: ${args.repoPath}`);
    process.exit(1);
  }

  const rootRes = tryExec("git", ["-C", args.repoPath, "rev-parse", "--show-toplevel"]);
  if (!rootRes.ok) {
    console.error(`Error: Not a git repository: ${args.repoPath}`);
    process.exit(1);
  }
  const repoRoot = rootRes.out;

  const checks = [
    auditWorktrees(repoRoot),
    auditGitGcLog(repoRoot),
    auditRemoteBranches(repoRoot),
    auditWorkflows(repoRoot),
    auditAiReviewConfig(repoRoot),
    auditContextDocs(repoRoot),
    auditVercelCrons(repoRoot),
    auditDiskHeadroom(repoRoot),
  ];

  const counts = { PASS: 0, WARN: 0, FAIL: 0, INFO: 0 };
  for (const c of checks) counts[c.status] = (counts[c.status] || 0) + 1;

  if (args.json) {
    console.log(
      JSON.stringify(
        {
          schemaVersion: "1.0.0",
          generatedAt: new Date().toISOString(),
          repo: repoRoot,
          summary: counts,
          checks,
        },
        null,
        2
      )
    );
    process.exit(0);
  }

  printScorecard(repoRoot, checks);
}

function invokedAsCli() {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(path.resolve(entry)).href;
}

if (invokedAsCli()) {
  main();
}
