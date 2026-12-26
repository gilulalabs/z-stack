---
name: z-waste-audit
description: Run the 28-Leak Forensic Waste Audit across git worktrees, .git/gc.log, scheduled CI crons, AI code-review filters, context files, local disk hogs, silent flock lock hangs, cross-model bus gaps, loose gate regexes, cap-induced visual drift, WIP explosion, prose-only holds, stale plan mirrors, and unnamed seat branches, then generate a prioritized savings sheet.
---

# z-waste-audit: The 28-Leak Forensic Waste Audit

Expose invisible CI burn, AI review waste, bloated always-loaded context files, stalled git garbage collection, and local machine resource leaks in under 15 minutes.

## Step 1: Run the Automated Repo & Machine Scanner

Run the bundled zero-dependency audit script first:

```bash
node scripts/waste-audit.mjs .
```

Or if installed globally via `./install.sh`:

```bash
node ~/.z-stack/scripts/waste-audit.mjs .
```

Use `--json` to capture a machine-readable baseline before cleanup.

## Step 2: Inspect All 4 Leak Categories (28 Checks)

Combine the script scorecard with targeted checks across any systems outside the git repo (cloud crons, Docker, local crontabs, billing invoices):

### Category A: CI & GitHub Actions Leaks (Leaks 1-7)
1. **High-frequency uptime crons:** `grep -rn "cron:" .github/workflows/` -> Move 5-15 min health pings off hosted VMs to `$0` local timers or edge monitors.
2. **Duplicate synthetic checks:** Remove hourly hosted smoke runs that duplicate local or external monitors.
3. **Fragmented guard VMs & paid multi-core runners:** Consolidate tiny 2-second lint/policy jobs into 1 guard job; route heavy builds onto self-hosted runner slots if local CPU sits idle.
4. **Hung or redundant unsharded test suites:** Run `gh run list --limit 50 --json workflowName,conclusion,createdAt,updatedAt` and delete legacy unsharded jobs superseded by sharded suites.
5. **Paid sharded matrices on every `main` merge:** Add `paths-ignore` for docs/markdown so 1-line doc edits never boot 7 VMs.
6. **Unfiltered `push: main` cascades:** Scope migration, E2E, and security workflows strictly to relevant `paths:`.
7. **Unpruned remote branches & full-history PR secret scans:** Check `git branch -r | wc -l` (prune merged remotes to `< 50`) and check `fetch-depth: 0` on PR triggers (scope PR secret scans to `base..head`; keep full-history scans weekly).

### Category B: AI Review, Serverless & Token Burn (Leaks 8-11)
8. **Unfiltered AI code-review config:** Inspect `greptile.json` or `.coderabbit.yaml` for `ignorePatterns` excluding `docs/**`, `*.md`, `tests/**`, `*.test.*`, `*.spec.*`, `scripts/**`, and generated files.
9. **Unaudited local LLM crons:** Check `crontab -l` and `systemctl --user list-timers --all`. Convert deterministic jobs to `$0` scripts; enforce a hard `$0` API extra-usage cap.
10. **Looping or oversized cron payloads:** Check recent cron logs for repeated failure codes, identical item counts, or prompts exceeding `25K` characters.
11. **High-frequency serverless crons:** Inspect `vercel.json` (or cloud scheduler configs) and calculate monthly invocations (`43,200 / interval_minutes`).

### Category C: Local Dev Box, Git & Containers (Leaks 12-14)
12. **Root disk `>= 85%` or `.git/gc.log` present:** Run `df -h /` and check `.git/gc.log`. Clear stale `gc.log` and run `git gc --prune=now` after pruning worktrees.
13. **Worktree pileups & unrotated transcripts:** Check `git worktree list | wc -l` (target `<= 8` standing, `0` `/tmp/wt-*` temp) and inspect `du -sh ~/.claude* ~/.gemini* /tmp/wt-* 2>/dev/null`.
14. **Orphaned Docker stacks, MCP servers & swap saturation:** Check `docker ps -q | wc -l`, `free -h`, and orphaned headless browser or MCP processes.

### Category D: Codebase, Harness, Fleet & Visual Parity Hygiene (Leaks 15-28)
15. **Global layout CSS & bundle creep:** Check root layout imports for feature-specific CSS or blocking server queries.
16. **Always-loaded context bloat:** Keep combined root instruction files (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`) at `<= 40 KB` total. Move mechanical rules down into lints and hooks.
17. **Silent `flock` lock-file hangs:** Check for stale lock files (`find /tmp /run/user/$(id -u) -maxdepth 2 -name '*.lock' -mmin +60 2>/dev/null`). Ensure every `flock -n` timer wraps its payload in an explicit `timeout --kill-after=30s <limit>` and reports to a dead-man's-switch heartbeat.
18. **Cross-model bus gap (founder-as-router):** Verify review queues discover ready PRs across every branch prefix from verifiable preflight + clean merge-tree artifacts, never vendor-specific chat sockets.
19. **Loose regex gate parsers:** Enforce strict anchored verdict grammar and fail closed (`unreadable`) whenever a review grade is missing or malformed; never fall through to older grades.
20. **Stacked migration-renumber duplication:** Immediately push a pure 1-commit merge-sync into every child PR whenever a parent migration file is renumbered.
21. **Paraphrased secret & config formats:** Always cite exact parser `file:line` before prescribing any prod key or env var generation command (e.g., hex vs. base64).
22. **Cap-induced quality collapse:** Never strip visual craft, media, or bespoke layout down to bolt-on text cards to satisfy a PR line cap; split faithfully into stacked PR layers and lazy-load heavy media/3D.
23. **Zombie legacy law:** Retire superseded layout rulings and pin the approved prototype as the design reviewer's grading rubric before writing redesign code; require side-by-side Playwright parity screenshots and a clickable preview on PR 1.
24. **WIP explosion beyond merge capacity:** Run `node scripts/guard-pr.mjs --ttl` for PRs untouched `>= 48h`, list PRs editing the same files, and keep open PRs per area at `6` or fewer.
25. **Prose-only holds:** Move every "do not touch X until Y" rule from instruction files into `.zstack/held-paths.json`, where the guard enforces it.
26. **Stale plan mirrors:** Compare hand-edited plan summaries with `origin/main`, and give every plan a status and every wait a written reason.
27. **Unnamed seat branches:** Require each agent seat's ID in its branch names (`<provider>/<seat-id>/<topic>`).
28. **One read per turn:** Group tool calls by request id and count requests with one read-only call (Read, `grep`, `cat`, `ls`, `sed -n`), back to back. Send independent reads in one turn, and tile film frames into one sheet.

## Step 3: Output a Prioritized Savings Sheet

Present findings as a single ranked table sorted by impact (highest savings / risk reduction first):

| Priority | Leak # | Finding (Measured) | Est. Savings ($/mo, GB, or CI min) | 1-Step Fix |
|---|---|---|---|---|
| **P0** | ... | ... | ... | ... |

Always ask before running destructive cleanup commands (`git branch -D`, `docker system prune`, deleting transcripts, or modifying CI workflows).
