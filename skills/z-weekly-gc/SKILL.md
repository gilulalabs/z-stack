---
name: z-weekly-gc
description: Run the 15-minute Monday Garbage-Collection ritual covering worktree and disk cleanup, CI run-count audit, context-file byte ratchet, and stale-lesson retirement.
---

# z-weekly-gc: The 15-Minute Monday Garbage-Collection Ritual

Agents are additive by default, never subtractive. Run this 15-minute sweep every Monday morning so bureaucracy, stale worktrees, runaway CI crons, and dead lessons never grow back.

## Step 1: Collect The Five Live Numbers (Minutes 0-5)

Run the two bundled `$0`-token CLI tools against the repository:

```bash
node scripts/boundary-test.mjs . --count=50
node scripts/waste-audit.mjs .
```

If installed globally via `./install.sh`, use `~/.z-stack/scripts/boundary-test.mjs` and `~/.z-stack/scripts/waste-audit.mjs`.

Then gather the remaining operational readings:

1. **Top 5 GitHub Actions workflows by weekly run count:**
   ```bash
   gh run list --limit 100 --json workflowName,conclusion,createdAt
   ```
2. **PRs with `>= 3` heads in the past 7 days:** Inspect which PRs tripped Circuit Breaker 1 and identify the single root cause of drag (flaky test, missing carry-over check, oversized diff, or Fast-tier polish blocking a Nuclear PR).
3. **Month-to-date burn & extra usage:** Verify API extra-usage overage is `$0`, AI code-review spend is flat/falling, and hosted CI minutes are within budget.
4. **Disk, Git GC & Worktrees:** Confirm disk `< 75%`, `.git/gc.log` absent, standing worktrees `<= 8`, `/tmp/wt-*` temp worktrees `0`, and remote branches `< 50`.
5. **Context Byte Ratchet & Stale Lessons:** Confirm combined root instruction files (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`) stay `<= 40 KB` and check `lessons.json` for lessons `> 14d` unreviewed.

## Step 2: Enforce the Mandatory Weekly Deletion Quota (Minutes 5-12)

A Monday sweep is NOT complete until you **delete at least ONE** real piece of sediment:
- Delete an obsolete CI workflow or legacy unsharded test job.
- Delete a batch of merged remote branches (`> 50`).
- Remove orphaned `/tmp/wt-*` worktrees or stale local build caches.
- Promote a recurring `[L<n>]` prose lesson into a lint/hook and delete its prose line.
- Delete a dead helper, unused script, or redundant markdown section from `AGENTS.md` / `CLAUDE.md`.

Always confirm with the human before running destructive commands (`git branch -D`, `git push --delete`, deleting files, or pruning Docker volumes).

## Step 3: Refresh the Truth Bus & Publish The Gauge (Minutes 12-15)

Regenerate deterministic JSON state at `$0` tokens:

```bash
node scripts/sync-truth-bus.mjs --repo . --out-dir ops
```

Output a concise 1-page **Monday Gauge Scorecard**:

| Gauge Signal | Measured This Week | Target / Ceiling | Status |
|---|---|---|---|
| **50-Commit Boundary Test** | `X% USER / Y% ENABLER / Z% PROCESS` | `>= 70% USER`, `<= 15% PROCESS` | `GREEN / WATCH / CB` |
| **Always-Loaded Context** | `X KB` | `<= 40 KB` | `PASS / FAIL` |
| **Disk / Worktrees / `gc.log`** | `X% / N wt / absent` | `< 75% / <= 8 wt / 0 temp` | `PASS / FAIL` |
| **>= 3-Head Drag PRs (7d)** | `N` | `0` | `PASS / WARN` |
| **Stale Lessons (`> 14d`)** | `N` | `0` | `PASS / WARN` |
| **Mandatory Deletion Completed** | `<exact item deleted>` | `>= 1 deletion / week` | `DONE` |
