# Unified Multi-Agent Alignment Contract (`AGENT-ALIGNMENT.md`)

Last updated: `YYYY-MM-DD HH:MM UTC` | Live JSON feed: `<path-or-url-to-alignment.json>` | Memory mirror: `<optional-mirror-slug>`

> **Purpose:** One zero-drift alignment contract so every coding agent, CLI worker, IDE assistant, marketing bot, and human lead works toward the exact same gates, specs, and non-overlapping lanes with zero manual copy-paste and zero collisions.

---

## 1. Single Source of Truth (4-Bucket Law: Never Duplicate Strategy Docs)

1. **Bucket 1 - Git Repo (`origin/main`, SOLE BINDING LAW):** Product law (`AGENTS.md`, architectural decision log, design standard, CSS tokens, and live code). Always read from `origin/main`, never from a stale local worktree.
2. **Bucket 2 - Living Core Docs (Drive / Notion / Wiki):** Exactly ONE living document per strategic topic (Vision, Strategy, Marketing, Pricing, Finance, Engineering OS). Edit in place; never spawn parallel copies. Where a doc differs from repo law, the repo wins.
3. **Bucket 3 - Execution Tracker (Linear / GitHub Issues):** Agent-maintained execution database anchored to one Master Plan index ticket. Never force a founder or tech lead to dig through raw tickets; surface plain-English summaries on a zero-token status board.
4. **Bucket 4 - Operational Bus (`ops/` or `.zstack/`) & Mirrors (TELEMETRY / INPUT ONLY - NEVER LAW):** Live coordination files (`handoffs.md`, `AGENT-LESSONS.md`, `MIGRATION-PREFIXES.md`, `SCREEN-LEDGER.md`, `brief.json`, `alignment.json`, `lessons.json`) plus optional 1:1 automated mirrors. Never let an out-of-repo file claim to override repo law, and never trust a cron-refreshed ledger's file timestamp without checking `measured_at_sha` against `origin/main`.

---

## 2. Active Gates & End Goals

| Gate | Goal | Current Verified State | Active Open Stacks / Blockers |
|---|---|---|---|
| **G0 - Core Walk** | End-to-end cold user journey passes on mobile & desktop | `done` (signup open, rate latch active) | Keep live rock-solid |
| **G1 - Lean Floor** | Infra burn under target, disk `< 70%`, fast CI (`< 5 min`) | `in_progress` (self-hosted runners live, AI review filtered) | Finish remaining worktree & cron cleanup |
| **G2 - Revenue & Core Product** | Billing, self-serve settings, admin triage, core features | `in_progress` (billing seeded, UI PRs in review) | PR stack #101 -> #102 -> #103 |
| **G3 - Public Launch Wave** | Load drill green, mobile build approved, organic launch | `queued` (load harness staged) | Complete 500-VU local drill + store review |

---

## 3. Non-Overlapping Multi-Agent Lane Ownership Matrix

Every agent checks this table AND runs the 15-second pre-flight before starting work.

| Agent / Pod | Owns (Autonomous Authority) | Must NEVER Touch Without Handoff | Reads From | Writes To |
|---|---|---|---|---|
| **Orchestrator & Release Pod** (e.g., Claude) | Merge queue & release trains, security/auth/money cold reads, design walks, production DB push sheets, urgent safety fixes | Does not duplicate active feature-pod branches | `ops/handoffs.md`, open GitHub PRs, `ops/MIGRATION-PREFIXES.md` | Merge trains, PR reviews, release notes, `ops/SCREEN-LEDGER.md` |
| **Product Feature Pod** (e.g., Gemini / IDE Agents) | Stacked feature PRs, UI prototypes, CI cures, PR size diet | Never touches active orchestrator worktrees, frozen release branches, mission-control server code, or prod DB/env writes | `origin/main`, `ops/areas/*.md`, `ops/SCREEN-LEDGER.md`, `ops/MIGRATION-PREFIXES.md`, `gh pr list` | Feature PRs (built in detached `/tmp/wt-*`, removed immediately), `ops/handoffs.md`, deterministic JSON feeds |
| **Infra & Ops Pod** (Sibling Session) | Preview deploys, CI runner maintenance, env-var parity audits, human-assisted dashboard config | Never edits feature PR branches or product handoff rows without checking first | `ops/alignment.json`, `ops/brief.json` | Infra scripts, audit sheets, appends completion receipts to `ops/handoffs.md` |
| **Marketing / Comms Agent** | Launch copy, changelog drafts, social threads, visual concepts | Never publishes unapproved drafts; never invents metrics, billing months, or claims unmerged PRs are live | `ops/brief.json`, `ops/alignment.json` (verified receipts only) | Draft copy & concepts queued for human approval |
| **Founder / Tech Lead** | Product rulings, final merge approvals on nuclear paths, production DB pushes, production env switches, live user walks | - | Deterministic mission control dashboard, concise decision boxes | Prod pushes, rulings, approvals |

---

## 4. Mandatory 15-Second Pre-Flight & Handoff Protocol

### Before Starting Work
1. **Read live truth & shared lessons:** Inspect `AGENT-ALIGNMENT.md`, `AGENT-LESSONS.md`, and `alignment.json`.
2. **Check active claims & open PRs:**
   - Run `git worktree list` (never touch a branch checked out in another worktree).
   - Run `gh pr list --state open --limit 60` and grep `ops/handoffs.md` (never duplicate an open PR or ticket).
   - Before writing any database migration: claim the next unused timestamp in `ops/MIGRATION-PREFIXES.md`.
3. **Check design ground truth (for any UI change):** Inspect `ops/SCREEN-LEDGER.md`, area notes, latest signed screenshots, and your canonical CSS tokens before writing a line of UI code.

### On Completion (Zero Human Copy-Paste)
1. **Capture new lessons once:** If a human corrected a decision or CI caught a subtle invariant, append 1 crisp `[L<n>]` row to `AGENT-LESSONS.md`.
2. **Write a 1-line handoff receipt:** Append `<UTC> | #<PR> | <sha8> | <ticket> | opened|cured|closed | <1-line summary>` to `ops/handoffs.md`.
3. **Refresh deterministic feeds at `$0` tokens:** Run your local sync script (e.g., `node ops/bin/sync-brief.mjs`) to regenerate `brief.json`, `alignment.json`, and `lessons.json`.
4. **Leave zero temp worktrees:** Remove `/tmp/wt-<slug>` immediately (`git worktree remove --force /tmp/wt-<slug>`) so temporary worktree count stays `0`.

---

## 5. Non-Negotiable Hard Invariants

- **Production Database Boundary:** Production DB is strictly read-only for all autonomous agents. Never run production migrations unattended; always generate a verified push sheet for a human hand.
- **Production Environment Boundary:** Never mutate production secrets, billing plans, or cloud env vars autonomously; verify parity read-only and hand the human lead exact key-value changes.
- **Shared-Host Destructive Ops Guard:** Never run `docker image prune -a`, `docker system prune -a`, diff-based `docker rmi`, or broad `rm -rf` on a shared build machine. Agents may only delete resources carrying their own explicit prefix/tag.
- **Git & PR Discipline:** Never force-push shared PR branches; never auto-resolve human or security review threads; keep counted non-test PR diff under `400` lines; fail closed on secret scanning; enforce WIP caps and pause net-new PR creation when the review queue backs up.
- **Migration PR Discipline:** Every migration PR declares `Deploy order: migration-first` (or `code-first`), claims a collision-free timestamp prefix, classifies new columns for privacy/RLS, and updates any security-definer ledger.
- **Two-Tier Velocity Gates:** Apply full nuclear verification to migrations, RLS, auth, tokens, billing math, and safety copy. Never hold a nuclear PR hostage over fast-tier cosmetic pixels; split cosmetic polish into a follow-up PR and enforce the 2-Head / 90-Minute Hard Stop.
- **North Star Priority:** Keep the rolling 50-commit Boundary Test at `>= 70% USER` and `<= 15% PROCESS`. Prioritize work real users feel (design cohesion, real functionality, felt speed, frictionless seams) ahead of internal busywork.
