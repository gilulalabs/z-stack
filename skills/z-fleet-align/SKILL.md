---
name: z-fleet-align
description: Set up and operate a zero-collision multi-model agent fleet (Claude, Gemini/Antigravity, Codex) over a $0-token deterministic truth bus (AGENT-ALIGNMENT.md, AGENT-LESSONS.md, append-only handoffs.md).
---

# z-fleet-align: Zero-Collision Multi-Model Fleet Alignment

Coordinate Claude Code, Google Antigravity / Gemini CLI, and Codex across parallel lanes with zero manual copy-paste, zero branch collisions, and `$0`-token state synchronization.

## Step 1: Bootstrap the Truth Bus (First-Time Setup)

Create a single operational bus directory (`ops/` or `.zstack/`) in the repo or workspace with four small files:

1. `AGENT-ALIGNMENT.md` - Active gates, non-overlapping lane ownership matrix, hard invariants (copy from `templates/AGENT-ALIGNMENT.template.md`).
2. `AGENT-LESSONS.md` - Cross-agent continual-learning ledger + Retirement Ledger (copy from `templates/AGENT-LESSONS.template.md`).
3. `handoffs.md` - Append-only 1-line PR receipt log (`<UTC> | #<PR> | <sha8> | <ticket> | opened|cured|closed | <1-line summary>`).
4. `MIGRATION-PREFIXES.md` - Collision-free database migration timestamp registry (if the repo has SQL migrations).

Generate the deterministic `$0`-token JSON feeds immediately:

```bash
node scripts/sync-truth-bus.mjs --repo . --out-dir ops
```

Or if installed globally via `./install.sh`:

```bash
node ~/.z-stack/scripts/sync-truth-bus.mjs --repo . --out-dir ops
```

This writes three verified, machine-readable files at `$0` LLM cost:
- `ops/brief.json` - Live repo HEAD, dirty state, worktree count, recent commits, and recent handoffs.
- `ops/alignment.json` - Parsed active gates, non-overlapping lane ownership, and hard invariants.
- `ops/lessons.json` - Parsed active `[L<n>]` rules, staleness flags (`> 14d`), and retired bug classes.

Pair it with the `$0`-token PR stall & conflict watchdog on a 15-minute timer so stalled PRs never sit silently overnight:

```bash
node scripts/pr-watchdog.mjs --out ops/watchdog.json --stale-hours 8
```

If your founder regularly shares external articles, posts, or repos across sessions, add a lightweight `$0`-token URL-canonicalized Signal Inbox (`signals-ledger.json` + append-only queue) that strips tracking parameters and deduplicates incoming URLs in `<20ms` before any LLM spends tokens re-reading an already-evaluated link.

## Step 2: Assign Non-Overlapping Lanes by Model Strength

Never point two agents at the same branch, worktree, or feature slice. Partition authority cleanly:

| Lane | Typical Model / Harness | Autonomous Authority | Hard Boundary |
|---|---|---|---|
| **Orchestrator & Release** | Claude Code | Merge queue, security/auth/money cold reads, release trains | Never edits active feature-pod worktrees |
| **Product & UI Pods** | Antigravity / Gemini CLI | Stacked feature PRs, UI prototypes, CI cures, PR size diet | Detached `/tmp/wt-*` only; never mutates prod DB/env |
| **Parallel Implementation / Tests** | Codex | Isolated backend/test modules, mechanical refactors, lint checks | Claims branch & migration prefix before writing |
| **Comms / Changelog** | Any read-only model | Drafts grounded strictly in `brief.json` & `alignment.json` | Never invents metrics or claims unmerged PRs are live |

## Step 3: Mandatory 15-Second Pre-Flight (Every Agent, Every Task)

Before editing a single file:

1. Read `ops/alignment.json` and `ops/lessons.json` (or their markdown sources).
2. Run `git worktree list` and never touch any branch checked out in another active worktree.
3. Run `gh pr list --state open --limit 60` and check `ops/handoffs.md` so you never duplicate an open PR.
4. If creating a SQL migration, claim the next unused timestamp in `ops/MIGRATION-PREFIXES.md` first.

## Step 4: Mandatory 1-Line Handoff & `$0` Sync (On Completion)

After opening, curing, or closing a PR:

1. Append one line to `ops/handoffs.md`:
   ```text
   2026-04-15T18:30Z | #412 | a1b2c3d4 | T-88 | opened | Add greptile ignorePatterns for docs and tests
   ```
2. Run `node scripts/sync-truth-bus.mjs --repo . --out-dir ops` (or `~/.z-stack/scripts/sync-truth-bus.mjs`).
3. Delete your temporary worktree (`git worktree remove --force /tmp/wt-<slug>`).

## Guardrails

- **Never duplicate strategy docs inside `ops/`.** Keep strategy in your single living doc; `ops/` holds coordination state only.
- **Production DB and prod env vars are read-only for all agents.** Generate a verified push sheet for human execution.
- **Hard `$0` extra-usage cap across providers.** Route excess workload across flat-cap seats rather than paying unbounded overages.
