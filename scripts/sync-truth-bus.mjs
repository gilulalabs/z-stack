#!/usr/bin/env node
/**
 * z-stack: Deterministic $0-Token Truth Bus Generator
 *
 * Usage:
 *   node scripts/sync-truth-bus.mjs --out-dir <dir> [--repo <path>] [--lessons <path>] [--alignment <path>] [--handoffs <path>]
 *
 * Zero external dependencies, $0 LLM tokens. Deterministically compiles repo
 * state, AGENT-ALIGNMENT.md, AGENT-LESSONS.md, and handoffs.md into:
 *   - brief.json
 *   - alignment.json
 *   - lessons.json
 * so every AI model, CLI session, and dashboard reads identical live truth.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const HELP_TEXT = `z-stack sync-truth-bus: Deterministic $0-Token Truth Bus Generator

Usage:
  node scripts/sync-truth-bus.mjs --out-dir <dir> [options]

Options:
  --out-dir <dir>        Output directory for brief.json, alignment.json, lessons.json (required)
  --repo <path>          Path to git repository (default: current directory)
  --alignment <path>     Path to AGENT-ALIGNMENT.md (auto-discovered if omitted)
  --lessons <path>       Path to AGENT-LESSONS.md (auto-discovered if omitted)
  --handoffs <path>      Path to handoffs.md (auto-discovered if omitted)
  -h, --help             Show this help text
`;

function parseArgs(argv) {
  const args = {
    outDir: null,
    repoPath: process.cwd(),
    alignmentPath: null,
    lessonsPath: null,
    handoffsPath: null,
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
    } else if (token === "--out-dir" || token.startsWith("--out-dir=")) {
      args.outDir = path.resolve(readValue("--out-dir"));
    } else if (token === "--repo" || token.startsWith("--repo=")) {
      args.repoPath = path.resolve(readValue("--repo"));
    } else if (token === "--alignment" || token.startsWith("--alignment=")) {
      args.alignmentPath = path.resolve(readValue("--alignment"));
    } else if (token === "--lessons" || token.startsWith("--lessons=")) {
      args.lessonsPath = path.resolve(readValue("--lessons"));
    } else if (token === "--handoffs" || token.startsWith("--handoffs=")) {
      args.handoffsPath = path.resolve(readValue("--handoffs"));
    } else {
      throw new Error(`Unknown option: ${token}`);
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
  } catch {
    return { ok: false, out: "" };
  }
}

function discoverFile(explicitPath, candidates) {
  if (explicitPath) {
    return fs.existsSync(explicitPath) ? explicitPath : null;
  }
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

function stripMarkdown(text) {
  return text
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .trim();
}

function parseMarkdownTableAfterHeading(content, headingRegex) {
  const lines = content.split("\n");
  let inSection = false;
  const tableLines = [];

  for (const line of lines) {
    if (/^##+\s+/.test(line)) {
      if (inSection) break;
      if (headingRegex.test(line)) {
        inSection = true;
      }
      continue;
    }
    if (!inSection) continue;
    if (line.trim().startsWith("|")) {
      tableLines.push(line.trim());
    } else if (tableLines.length > 0 && line.trim() === "") {
      break;
    }
  }

  if (tableLines.length < 3) return [];

  const splitRow = (row) =>
    row
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => stripMarkdown(cell));

  const headers = splitRow(tableLines[0]);
  const rows = [];
  for (let i = 2; i < tableLines.length; i += 1) {
    const cells = splitRow(tableLines[i]);
    if (cells.length === 0 || cells.every((c) => c === "")) continue;
    const obj = {};
    for (let j = 0; j < headers.length; j += 1) {
      obj[headers[j]] = cells[j] ?? "";
    }
    rows.push(obj);
  }
  return rows;
}

function parseBulletsAfterHeading(content, headingRegex) {
  const lines = content.split("\n");
  let inSection = false;
  const bullets = [];

  for (const line of lines) {
    if (/^##+\s+/.test(line)) {
      if (inSection) break;
      if (headingRegex.test(line)) {
        inSection = true;
      }
      continue;
    }
    if (!inSection) continue;
    const match = line.match(/^\s*[-*]\s+(.+)$/);
    if (match) {
      bullets.push(stripMarkdown(match[1]));
    }
  }
  return bullets;
}

function parseAlignment(alignmentPath) {
  if (!alignmentPath) {
    return {
      sourcePath: null,
      gates: [],
      lanes: [],
      invariants: [],
    };
  }
  const content = fs.readFileSync(alignmentPath, "utf8");
  const rawGates = parseMarkdownTableAfterHeading(content, /Active Gates/i);
  const rawLanes = parseMarkdownTableAfterHeading(content, /Lane Ownership/i);
  const invariants = parseBulletsAfterHeading(content, /Hard Invariants/i);

  const gates = rawGates.map((row) => ({
    gate: row.Gate || Object.values(row)[0] || "",
    goal: row.Goal || Object.values(row)[1] || "",
    state: row["Current Verified State"] || row.State || Object.values(row)[2] || "",
    blockers: row["Active Open Stacks / Blockers"] || row.Blockers || Object.values(row)[3] || "",
  }));

  const lanes = rawLanes.map((row) => ({
    agent: row["Agent / Pod"] || row.Agent || Object.values(row)[0] || "",
    owns: row["Owns (Autonomous Authority)"] || row.Owns || Object.values(row)[1] || "",
    mustNeverTouch: row["Must NEVER Touch Without Handoff"] || Object.values(row)[2] || "",
    readsFrom: row["Reads From"] || Object.values(row)[3] || "",
    writesTo: row["Writes To"] || Object.values(row)[4] || "",
  }));

  return {
    sourcePath: alignmentPath,
    gates,
    lanes,
    invariants,
  };
}

function isDateStale(dateStr, nowMs) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = Date.parse(`${dateStr}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  const ageDays = (nowMs - parsed) / (1000 * 60 * 60 * 24);
  return ageDays > 14;
}

function parseLessons(lessonsPath, nowMs) {
  if (!lessonsPath) {
    return {
      sourcePath: null,
      counts: { active: 0, staleOver14d: 0, retired: 0 },
      active: [],
      retired: [],
    };
  }

  const content = fs.readFileSync(lessonsPath, "utf8");
  const lines = content.split("\n");
  let currentSection = "General";
  const active = [];

  for (const line of lines) {
    const headingMatch = line.match(/^##\s+(.+)$/);
    if (headingMatch) {
      currentSection = stripMarkdown(headingMatch[1]);
      continue;
    }
    const lessonMatch = line.match(
      /^\s*[-*]\s+\*\*\[(L\d+)\s*\|\s*([^|\]]+?)\s*\|\s*([^\]]+?)\]\*\*\s*(.+)$/
    );
    if (lessonMatch) {
      const id = lessonMatch[1].trim();
      const date = lessonMatch[2].trim();
      const category = lessonMatch[3].trim();
      const rawBody = lessonMatch[4].trim();
      const titleMatch = rawBody.match(/^\*([^*]+?)\*:?\s*(.*)$/);
      const title = titleMatch ? titleMatch[1].replace(/:$/, "").trim() : "";
      const rule = stripMarkdown(titleMatch ? titleMatch[2] : rawBody);
      active.push({
        id,
        date,
        category,
        section: currentSection,
        title,
        rule,
        stale: isDateStale(date, nowMs),
      });
    }
  }

  const rawRetired = parseMarkdownTableAfterHeading(content, /Retirement Ledger/i);
  const retired = rawRetired.map((row) => ({
    id: row["Lesson ID"] || Object.values(row)[0] || "",
    bugClass: row["Bug Class"] || Object.values(row)[1] || "",
    enforcer: row["Enforcer (Lint / Hook / Test)"] || Object.values(row)[2] || "",
    dateRetired: row["Date Retired"] || Object.values(row)[3] || "",
  }));

  const staleOver14d = active.filter((l) => l.stale).length;

  return {
    sourcePath: lessonsPath,
    counts: {
      active: active.length,
      staleOver14d,
      retired: retired.length,
    },
    active,
    retired,
  };
}

function parseHandoffs(handoffsPath) {
  if (!handoffsPath) {
    return { sourcePath: null, totalEntries: 0, recent: [] };
  }
  const content = fs.readFileSync(handoffsPath, "utf8");
  const entries = [];
  for (const rawLine of content.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith(">") || line.startsWith("---")) continue;
    const parts = line.split("|").map((p) => p.trim());
    if (parts.length >= 5) {
      entries.push({
        timestamp: parts[0],
        pr: parts[1],
        sha: parts[2],
        ticket: parts[3],
        status: parts[4],
        summary: parts.slice(5).join(" | "),
      });
    }
  }
  return {
    sourcePath: handoffsPath,
    totalEntries: entries.length,
    recent: entries.slice(-20).reverse(),
  };
}

function readRepoState(repoPath) {
  const rootRes = tryExec("git", ["-C", repoPath, "rev-parse", "--show-toplevel"]);
  if (!rootRes.ok) {
    return {
      isGitRepo: false,
      path: repoPath,
      branch: null,
      headSha: null,
      headShortSha: null,
      headSubject: null,
      dirtyFilesCount: 0,
      worktreeCount: 0,
      recentCommits: [],
    };
  }
  const repoRoot = rootRes.out;
  const branch = tryExec("git", ["-C", repoRoot, "rev-parse", "--abbrev-ref", "HEAD"]).out || null;
  const headSha = tryExec("git", ["-C", repoRoot, "rev-parse", "HEAD"]).out || null;
  const headShortSha = tryExec("git", ["-C", repoRoot, "rev-parse", "--short", "HEAD"]).out || null;
  const headSubject = tryExec("git", ["-C", repoRoot, "log", "-1", "--format=%s"]).out || null;

  const statusOut = tryExec("git", ["-C", repoRoot, "status", "--porcelain"]).out;
  const dirtyFilesCount = statusOut ? statusOut.split("\n").filter(Boolean).length : 0;

  const wtOut = tryExec("git", ["-C", repoRoot, "worktree", "list", "--porcelain"]).out;
  const worktreeCount = wtOut
    ? wtOut.split("\n").filter((l) => l.startsWith("worktree ")).length
    : 0;

  const logOut = tryExec("git", [
    "-C",
    repoRoot,
    "log",
    "-n",
    "10",
    "--date=short",
    "--format=%h%x1f%ad%x1f%s",
  ]).out;

  const recentCommits = logOut
    ? logOut
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const [shortSha, date, ...subjectParts] = line.split("\x1f");
          return { shortSha, date, subject: subjectParts.join(" ").trim() };
        })
    : [];

  return {
    isGitRepo: true,
    path: repoRoot,
    branch,
    headSha,
    headShortSha,
    headSubject,
    dirtyFilesCount,
    worktreeCount,
    recentCommits,
  };
}

function writeJson(filePath, payload) {
  const serialized = `${JSON.stringify(payload, null, 2)}\n`;
  fs.writeFileSync(filePath, serialized, "utf8");
  return Buffer.byteLength(serialized, "utf8");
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

  if (!args.outDir) {
    console.error("Error: --out-dir <dir> is required.\n");
    console.error(HELP_TEXT);
    process.exit(1);
  }

  const now = new Date();
  const generatedAt = now.toISOString();
  const repoState = readRepoState(args.repoPath);
  const baseDir = repoState.isGitRepo ? repoState.path : args.repoPath;

  const alignmentPath = discoverFile(args.alignmentPath, [
    path.join(baseDir, "ops", "AGENT-ALIGNMENT.md"),
    path.join(baseDir, ".zstack", "AGENT-ALIGNMENT.md"),
    path.join(baseDir, "AGENT-ALIGNMENT.md"),
    path.join(baseDir, "templates", "AGENT-ALIGNMENT.template.md"),
  ]);

  const lessonsPath = discoverFile(args.lessonsPath, [
    path.join(baseDir, "ops", "AGENT-LESSONS.md"),
    path.join(baseDir, ".zstack", "AGENT-LESSONS.md"),
    path.join(baseDir, "AGENT-LESSONS.md"),
    path.join(baseDir, "templates", "AGENT-LESSONS.template.md"),
  ]);

  const handoffsPath = discoverFile(args.handoffsPath, [
    path.join(baseDir, "ops", "handoffs.md"),
    path.join(baseDir, ".zstack", "handoffs.md"),
    path.join(baseDir, "handoffs.md"),
  ]);

  const alignmentData = parseAlignment(alignmentPath);
  const lessonsData = parseLessons(lessonsPath, now.getTime());
  const handoffsData = parseHandoffs(handoffsPath);

  fs.mkdirSync(args.outDir, { recursive: true });

  const alignmentJson = {
    schemaVersion: "1.0.0",
    generatedAt,
    tokenCostUsd: 0,
    ...alignmentData,
  };

  const lessonsJson = {
    schemaVersion: "1.0.0",
    generatedAt,
    tokenCostUsd: 0,
    ...lessonsData,
  };

  const briefJson = {
    schemaVersion: "1.0.0",
    generatedAt,
    tokenCostUsd: 0,
    repo: repoState,
    handoffs: handoffsData,
    summary: {
      activeGates: alignmentData.gates.length,
      definedLanes: alignmentData.lanes.length,
      hardInvariants: alignmentData.invariants.length,
      activeLessons: lessonsData.counts.active,
      staleLessonsOver14d: lessonsData.counts.staleOver14d,
      retiredLessons: lessonsData.counts.retired,
    },
  };

  const briefFile = path.join(args.outDir, "brief.json");
  const alignmentFile = path.join(args.outDir, "alignment.json");
  const lessonsFile = path.join(args.outDir, "lessons.json");

  const briefBytes = writeJson(briefFile, briefJson);
  const alignmentBytes = writeJson(alignmentFile, alignmentJson);
  const lessonsBytes = writeJson(lessonsFile, lessonsJson);

  console.log("z-stack Truth Bus Sync ($0 LLM tokens)");
  console.log(`  brief.json     -> ${briefFile} (${briefBytes} bytes, ${repoState.recentCommits.length} commits, ${handoffsData.totalEntries} handoffs)`);
  console.log(`  alignment.json -> ${alignmentFile} (${alignmentBytes} bytes, ${alignmentData.gates.length} gates, ${alignmentData.lanes.length} lanes)`);
  console.log(`  lessons.json   -> ${lessonsFile} (${lessonsBytes} bytes, ${lessonsData.counts.active} active, ${lessonsData.counts.staleOver14d} stale >14d, ${lessonsData.counts.retired} retired)`);
}

main();
