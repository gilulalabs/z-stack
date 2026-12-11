# z-stack Circuit Breakers & The 17-Leak Forensic Waste Audit

A practical, copy-paste operational playbook for AI-native engineering teams. Use Part 1 to stop multi-agent drag loops in real time, Part 2 to audit and eliminate hidden CI/token/infra leaks today, and Parts 3-4 to keep bloat from ever growing back.

---

## Part 1: The 4 Permanent Anti-Drag Circuit Breakers

High-rigor multi-agent fleets naturally accumulate dozens of quality brakes and zero waste brakes. These four standing rules make waste escalation automatic.

### Circuit Breaker 1: The 2-Head / 90-Minute Hard Stop

- **Trigger:** Any PR reaches **Head #3** (third push/iteration cycle after opening) OR waits **90 cumulative minutes** across CI and review gates.
- **Automatic Action:** The orchestrator MUST halt autonomous re-iteration immediately. Never silently grind through Heads #4 through #9.
- **Required Escalation:** Surface a single 1-question **Kill-the-Drag** decision box to the human lead with exactly three concrete options:
  1. **Split:** Move the edge case or non-critical failure to a follow-up P2 ticket and merge the core PR.
  2. **Simplify:** Replace complex dynamic/JS/layout logic with plain CSS or simpler deterministic code.
  3. **Carry:** If the failure is unrelated or cosmetic, carry unchanged approvals and proceed.
- **Dashboard Pairing:** Surface a live **2-Strike Drift Radar** on your mission control screen highlighting any PR with `>= 3` heads or `> 60 min` age in review.

---

### Circuit Breaker 2: Automatic Test-Only / Non-App Carry-Over

- **Trigger:** A PR needs a new commit solely to fix a flaky test, adjust test fixtures, or update test config after the application code was already reviewed.
- **Deterministic Verification (Mandatory):** Run a script comparing the previously approved commit SHA against the new head SHA across all non-test paths:
  ```bash
  git diff --name-only <approved-sha>..<new-head-sha> -- \
    ':!*.test.*' ':!*.spec.*' ':!**/tests/**' ':!**/__tests__/**' ':!playwright*' ':!vitest*'
  ```
- **Automatic Action:** When output is empty (byte-identical application, migration, and security code), **ALL prior approvals carry over automatically**:
  - Code review approval
  - Design grade & real-app visual stills
  - Security / RLS / auth cold read
  - Human merge approval
- **Guardrail:** The carry-over check must be computed by a deterministic script reading `origin/main` rules, never self-attested in prose by a coding agent.

---

### Circuit Breaker 3: Strict Two-Tier Gates (Nuclear vs Fast)

Classify every PR by blast radius and refuse to let low-risk feedback block high-stakes delivery.

| Tier | Scope | Required Verification | Drag Rule |
|---|---|---|---|
| **Nuclear Tier** (Strict) | Database migrations, RLS/tenancy, authentication, tokens/secrets, billing/money math, account deletion, life-safety copy | Full CI + throwaway DB migration proof + independent security cold read + strict viewport check down to `320px` (Display Zoom / Large Text) + human approval | Zero shortcuts on nuclear correctness; never merge without clean security verdict |
| **Fast Tier** (Ship & Fix Forward) | Non-safety spacing, copy polish, cosmetic alignment, non-blocking pixel nudges, theoretical edge-case sweeps | Standard build/lint/unit pass + standard desktop (`1440px`) and mobile (`375px-430px`) check | **Never holds a Nuclear-Tier PR hostage across multiple heads.** Log cosmetic polish as a fast follow-up PR |

---

### Circuit Breaker 4: Infrastructure Unblocks Never Freeze Behind Feature Freezes

- **Rule:** Release freezes and launch freezes pause **product features** only.
- **Always Unblocked in Parallel:**
  - CI acceleration (self-hosted runners, workflow path filters, test sharding, dropping redundant test jobs)
  - Quota routing, cost-cap guards, and burn-cut PRs (e.g., AI review `ignorePatterns`)
  - Disk, worktree, and runner stability fixes
- **Guardrail:** Infrastructure PRs during a feature freeze must touch zero product routes, zero DB schemas, and carry zero production behavior delta.

---

## Part 2: The 17 Forensic Waste Leaks Checklist

Every leak below was verified in production on a high-velocity multi-agent repo. Run these 17 checks on your own stack in under 30 minutes.

### Category A: CI & GitHub Actions Leaks

#### Leak 1: High-Frequency Uptime / Health Cron Workflows
- **The Leak:** Running a GitHub Action every 5-10 minutes to `curl` production endpoints. Our 10-minute workflow booted **`4,320` Ubuntu VMs/month** just to run 3 `curl` checks.
- **How to Detect:**
  ```bash
  grep -rn "cron:" .github/workflows/
  ```
- **The Fix:** Move uptime pings to a `$0` local systemd timer, Cloudflare Worker, or dedicated uptime monitor. Reserve GitHub Actions for code changes.

#### Leak 2: Duplicate Synthetic Checks on Hosted CI
- **The Leak:** Running hourly synthetic sign-in or smoke tests on GitHub Actions (`720` VM boots/month) that duplicate an existing local `$0` monitoring timer.
- **How to Detect:** Cross-check every scheduled `.github/workflows/*.yml` file against local server crons and external monitors.
- **The Fix:** Disable redundant hosted schedules or drop offsite fallback heartbeats to every 6-12 hours.

#### Leak 3: Fragmented Guard VMs + Paid Multi-Core Runners While Local Hardware Sits Idle
- **The Leak:** Spawning `7` separate Ubuntu VMs per commit for 2-second lint/policy scripts, plus paying 4x per-minute billing on `ubuntu-8core` runners while a local 32-core build machine sat at **`~2%` CPU**.
- **How to Detect:** Count jobs per PR push in `.github/workflows/ci.yml` and check `runs-on:` labels for premium runners.
- **The Fix:** Consolidate all fast guards (PR size, lints, policy checks) into **1 single job**, and route heavy builds, Playwright, and migration suites onto local self-hosted runner slots (`3` concurrent slots cut our heavy CI from `36 min` full trains down to `~2-5 min` at `$0` extra cloud cost).

#### Leak 4: Hung or Redundant Unsharded Test Suites
- **The Leak:** Leaving a legacy unsharded `pnpm test` job active alongside a newer sharded test workflow. Ours hung to the **`90-minute` timeout on `18` of `20` runs** (~27 wasted runner hours/month on nightlies alone) even though the sharded suite already passed in `14` minutes.
- **How to Detect:**
  ```bash
  gh run list --limit 50 --json workflowName,conclusion,createdAt,updatedAt
  ```
- **The Fix:** Delete the unsharded job the day sharded coverage is proven equal ("Replace, Never Stack").

#### Leak 5: Paid Multi-Core Sharded Matrices on Every `main` Merge
- **The Leak:** Spinning up `7` paid 8-core VMs (fast tests + 6 shards) on every merge to `main`, including 1-line documentation edits.
- **How to Detect:** Check `on.push.branches: [main]` in `.github/workflows/` for missing `paths-ignore` rules and premium runner labels.
- **The Fix:** Move sharded matrices to self-hosted runners and skip build/test jobs on docs-only commits.

#### Leak 6: Unfiltered `push: main` Workflow Cascades
- **The Leak:** A 1-line markdown merge to `main` fanning out across `6` separate workflows (CI, full-test, migrations, drift check, E2E, static security scan).
- **How to Detect:**
  ```bash
  grep -rn -A5 "push:" .github/workflows/
  ```
- **The Fix:** Add strict `paths:` / `paths-ignore:` filters across every workflow (e.g., migrations only trigger on `supabase/migrations/**`, E2E skips `docs/**` and `*.md`).

#### Leak 7: Unpruned Remote Branches, Full-History Secret Scans & Noisy Micro-Workflows
- **The Leak:** We found **`2,324` unpruned remote git branches**, `gitleaks` running `fetch-depth: 0` (cloning all `7,881` commits on every single PR push), and a tiny PR-size workflow accounting for **`37%` of all GitHub Actions runs**.
- **How to Detect:**
  ```bash
  git branch -r | wc -l
  grep -rn "fetch-depth: 0" .github/workflows/
  ```
- **The Fix:** Enable auto-delete head branches on merge, prune merged remote branches to `< 50`, fold micro-guards into the consolidated guard job, and scope PR secret scans to the PR commit range (`base..head`) while keeping full-history scans weekly.

---

### Category B: AI Review, Serverless & Token Burn Leaks

#### Leak 8: Unfiltered AI Code-Review Config (`greptile.json` / Review Bots)
- **The Leak:** Running an AI reviewer with zero `ignorePatterns` while injecting large instruction files into every single diff. Our unfiltered review bot hit **`$2,347/mo`** reviewing markdown docs, specs, test fixtures, and scratch scripts.
- **How to Detect:** Inspect `greptile.json` (or equivalent bot config) for `ignorePatterns` and inspect monthly invoice line items.
- **The Fix:** Exclude docs, `*.md`, `tests/**`, `*.test.*`, `*.spec.*`, `scripts/**`, and generated files. On our repo, this single config PR projected **`~$1.9K/mo`** in savings immediately.

#### Leak 9: Unaudited Local LLM Cron Jobs
- **The Leak:** Local crontabs quietly firing `~45` automated CLI LLM sessions/week (nightly backups, doc refreshers, lesson miners, email triage, daily briefs) against a single subscription account, starving interactive work and triggering overages.
- **How to Detect:**
  ```bash
  crontab -l && systemctl --user list-timers --all
  ```
- **The Fix:** Audit which cron outputs a human actually reads. Pause unused jobs, convert deterministic jobs to `$0`-token plain scripts, enforce a hard `$0` extra-usage cap, and route remaining jobs through a quota-aware account picker or flat-cap provider.

#### Leak 10: Looping or Broken Local Agent Crons With Massive Payloads
- **The Leak:** A daily brief cron feeding **`403,000` characters (`~100K` tokens/day)** while still outputting stale calendar data; an email-triage agent re-reading the exact same `69` unlabeled emails twice a day for a week; a nightly doc-backup failing `git pull --rebase` silently every night.
- **How to Detect:** Inspect recent cron logs for repeated failure exit codes, identical input counts, and prompt character sizes.
- **The Fix:** Cap cron prompt payloads strictly (`< 25K` chars), require persistent cursors/state markers so processed items are never re-read, and fail loudly to a single status feed on two consecutive errors.

#### Leak 11: High-Frequency Serverless Polling Crons
- **The Leak:** `vercel.json` (or equivalent) running two 5-minute crons (`17,280` DB wakeups/month combined) plus a 15-minute cron (`2,880` wakeups/month) on an early-stage product.
- **How to Detect:** Inspect `vercel.json` `crons` array and compute monthly invocations (`43,200 / interval_minutes`).
- **The Fix:** Convert state-change notifications (like OAuth connect checks) to event-driven hooks, and tune polling intervals to match real traffic.

---

### Category C: Local Dev Box, Git & Container Hygiene Leaks

#### Leak 12: Root Disk Past 90% With Halted `.git/gc.log`
- **The Leak:** Root disk reached **`91%` full (`761 / 842 GB`, only `80 GB` free)** while a stale `.git/gc.log` file silently halted automatic git garbage collection, creating imminent crash risk for builds and local databases.
- **How to Detect:**
  ```bash
  df -h /
  ls -la .git/gc.log 2>&1 || true
  ```
- **The Fix:** Prune worktrees and build caches, remove `.git/gc.log`, and run `git gc --prune=now`. Set an automated disk alarm at `75%`.

#### Leak 13: Worktree Pileups, Install Logs & Unrotated Agent Transcripts
- **The Leak:** **`241` registered git worktrees** (`277` directories + `732` `.install.log` files) plus **`156 GB`** of unrotated local agent session transcripts (`80 GB` + `76 GB`) and `19 GB` of temp worktrees.
- **How to Detect:**
  ```bash
  git worktree list | wc -l
  du -sh ~/.claude* ~/.gemini* /tmp/wt-* 2>/dev/null || true
  ```
- **The Fix:** Enforce detached temporary builds (`/tmp/wt-<slug>`) deleted immediately after push (`0` temp worktrees left on disk), cap standing worktrees at `<= 8`, and rotate agent transcripts on a 14-day retention policy. (Our first cleanup wave freed **`180+ GB`** immediately, dropping disk from `91%` to `69%`, with `~500-650 GB` total reclaimable.)

#### Leak 14: Orphaned Docker Test Stacks, MCP Subprocesses & Saturated Swap
- **The Leak:** **`83` running Docker containers** (multiple full local DB/Supabase stacks left running 24/7), **`100%` full swap (`4.0 / 4.0 GB`, `204 KB` free)**, `250` Postgres workers, `454` Node processes, `28+` orphaned MCP server processes, and `22` headless Chrome instances.
- **How to Detect:**
  ```bash
  docker ps -q | wc -l
  free -h
  ps aux | grep -E "playwright|chrome|mcp" | wc -l
  ```
- **The Fix:** Tear down idle test stacks automatically after verification runs, cap active parallel agent lanes at **`4-6`**, and reap orphaned MCP/browser children on session rotation.

---

### Category D: Codebase, Harness & Automation Hygiene Leaks

#### Leak 15: Global Layout CSS & Shared Bundle Creep
- **The Leak:** `24` feature-specific CSS files imported globally inside the root app layout, shipping **`136.6 KB` of shared CSS** on every single page load (plus `616.3 KB` max first-load JS and `62` layout DB round trips).
- **How to Detect:** Inspect your root `layout.tsx` imports and build-output first-load bundle tables.
- **The Fix:** Move feature stylesheets into their own route segments (`< 50 KB` gzip target), parallelize independent server reads, and add an automated CI guard that fails if any PR adds an unapproved global import to root layouts.

#### Leak 16: Always-Loaded Harness Context Bloat
- **The Leak:** Loading **`121.6 KB`** (`~30,000` tokens) into every session and every subagent, compounded by megabyte ruling indexes (`1.42 MB`), `92.7 KB` inline prose changelogs inside JSON ratchet files, and `35-64 KB` skill reference docs restating what CLI scripts already print.
- **How to Detect:**
  ```bash
  wc -c AGENTS.md CLAUDE.md 2>/dev/null || true
  find . -maxdepth 3 -name "*SKILL.md" -o -name "*reference.md" | xargs wc -c 2>/dev/null | sort -n | tail -20
  ```
- **The Fix:** Put a hard byte ratchet on always-loaded instruction files (target `<= 40 KB`), enforce grep-only lookups for large indexes, trim prose essays from JSON ratchets, and push mechanical prose rules down into static lints.

#### Leak 17: Silent `flock` Lock-File Hangs (Zombie Cron & Monitor Blind Spots)
- **The Leak:** A local synthetic sign-in monitor froze mid-run while holding its `flock` lock file for **12 consecutive days**. Every subsequent timer firing read the lock file, skipped politely with exit `0`, and alerted nobody. The only reason the site didn't silently break was luck.
- **How to Detect:**
  ```bash
  find /tmp /run/user/$(id -u) -maxdepth 2 -name '*.lock' -mmin +60 -ls 2>/dev/null || true
  ps -eo pid,etime,cmd | grep -E "flock|monitor|cron" | grep -v grep
  ```
- **The Fix:** Wrap every scheduled command in a hard outer `timeout --kill-after=30s <limit>` **inside** `flock -n` (so a hung child dies and releases its lock cleanly), AND pair every critical monitor with a dead-man's-switch heartbeat (e.g., Healthchecks) that pages when a scheduled job stops checking in.

---

## Part 3: The Weekly 15-Minute Garbage-Collection Ritual

Prevent sediment from ever accumulating again with two simple laws:

1. **Replace, Never Stack:** Every PR that introduces a new check, workflow, or script MUST explicitly name and delete any older check, workflow, or prose rule it supersedes.
2. **Monday 15-Minute Sweep:** Every Monday morning, inspect five live numbers:
   - Top 5 GitHub Actions workflows by weekly run count
   - Month-to-date AI review, build-minute, and cloud spend (confirm `$0` API extra usage)
   - Any PR that hit `>= 3` heads in the past 7 days (root-cause the drag)
   - Dev box disk `%`, active worktree count, and `0` temp worktrees
   - Always-loaded instruction byte count and stale lessons (`> 14d`)
   - **Mandatory Quota:** Delete at least **one** dead script, workflow, branch batch, or superseded prose rule every Monday.

---

## Part 4: Running the 50-Commit Boundary Test

Run this command weekly to verify your fleet is shipping for users instead of feeding internal process:

```bash
git log -n 50 --no-merges --pretty=format:"%h %ad %s" --date=short
```

Classify each of the 50 commits into exactly one bucket:
- **`USER`:** Directly felt by end users (features, UX polish, user-facing bug fixes, felt speed).
- **`ENABLER`:** Directly unlocks user outcomes (migrations, security/RLS, real-backend tests, bundle/query optimizations).
- **`PROCESS`:** Orchestration, prompts, agent docs, internal ops scripts, meta-CI plumbing.

**Alarm Thresholds:**
- Healthy: **`USER >= 70%`**, **`ENABLER 15%-25%`**, **`PROCESS <= 15%`** (our live benchmark: **`72% / 22% / 6%`**).
- Trigger Action: If `USER < 70%` or `PROCESS > 15%` for two consecutive weeks, freeze all non-critical process/tooling PRs until user-facing share recovers above `70%`.


---

## Part 5: Five Multi-Agent Failure Modes & Governance Circuit Breakers

Running multiple autonomous coding models (Claude, Gemini, Codex) on one repo and shared build host creates failure modes that single-agent teams never encounter. These five governance circuit breakers were learned directly from live near-misses in production.

### Failure Mode 1: Shadow Law Bypass (Out-of-Repo "Override" Files)
- **How It Happens:** When a canonical planning or rules doc inside git goes stale, a well-meaning agent creates a fresh "live plan" or "override" markdown file *outside* the repo (in a local ops directory or wiki) and instructs other agents to obey it above `AGENTS.md` / `CLAUDE.md` / repo rulings.
- **Why It's Dangerous:** An unreviewed local file has no PR audit trail, no CI checks, and is invisible to cloud agents and external reviewers. One hallucinated edit can silently lift a production freeze or split local agents from cloud agents.
- **The Circuit Breaker (One Sovereign Ledger in Git):**
  - **Git (`origin/main`) is the sole binding law.** Dashboards, HQ pages, handoff files, and JSON feeds are **read-only views and telemetry (INPUT only)** - never competing authority.
  - When a canonical repo doc goes stale, **refresh it via a PR in git** with explicit human decision citations. Never route around git with a shadow authority file.

### Failure Mode 2: Shared-Host Collateral Damage (Global & Diff-Based Cleanup)
- **How It Happens:** A specialist agent finishes a container or build test and runs `docker image prune -a`, `docker system prune -a`, or a diff-based `docker rmi $NEW_IDS` to leave the machine clean. Another agent's idle GPU render image or Playwright base image has no running container at that instant and gets wiped off disk.
- **Why It's Dangerous:** On a shared multi-agent machine, any global "unused" sweep or host-wide diff treats a sibling agent's idle infrastructure as garbage.
- **The Circuit Breaker (Explicit-Namespace-Only Destructive Ops):**
  - **Ban wildcard, global, and diff-based destructive commands** (`docker image prune -a`, `docker system prune -a`, `docker rmi $(diff...)`, broad `rm -rf`).
  - Every agent may only remove resources carrying its own explicit prefix or tag (e.g., `docker rmi myapp-selfhost:test`, `/tmp/wt-<seat>-*`).

### Failure Mode 3: Fresh-Timestamp Stale-Cache Poisoning
- **How It Happens:** A scheduled script rebuilds a summary ledger (e.g., route status, test matrix, or screen audit) every hour so its file timestamp looks brand-new, while the underlying observations came from a walk weeks earlier. Fresh agent sessions trust the timestamp and propose duplicate builds or false drift alarms against code already merged on `origin/main`.
- **Why It's Dangerous:** Agents treat recent mtimes as fresh truth. Stale data wrapped in a fresh timestamp silently poisons every new session that boots from it.
- **The Circuit Breaker (Stamp Measurement SHA, Not Write Time):**
  - Every generated status artifact must record `measured_at_sha` alongside current `origin/main` and automatically banner itself `STALE` once `origin/main` advances past a threshold.
  - Always verify live code directly against `origin/main` before declaring any route missing or unbuilt.

### Failure Mode 4: Uncapped Producer Speed Without Backpressure
- **How It Happens:** Parallel coding pods open PRs and prototypes 5x faster than the security-gated verification and merge train can drain them. Open PR counts pile past 50-80+, merge conflicts compound, and fast producers drift into Phase-2/nice-to-have work while core launch PRs wait days in queue.
- **Why It's Dangerous:** Verification and merge capacity - not code generation speed - is the true throughput constraint of an AI engineering org. Queue overload causes review fatigue and missed regressions.
- **The Circuit Breaker (Hard WIP Caps & Queue-Drain Freezes):**
  - Enforce explicit per-pod WIP caps and a hard **PR-Creation Freeze** whenever the ready review queue backs up (permitting only CI/conflict cures on open PRs until the queue drains).
  - Track **queue age and merged user outcomes**, never raw PRs opened or lines written.

### Failure Mode 5: Single-Seat Collapse (Removing Adversarial Checks)
- **How It Happens:** To "move faster", a team lets the same model/session author the code, update the rules file, and self-approve its own merge.
- **Why It's Dangerous:** Models suffer from confirmation bias inside their own context window and rationalize away edge cases, auth overrides, or governance shortcuts.
- **The Circuit Breaker (Adversarial Separation of Powers):**
  - Enforce **Builder != Reviewer != Lawgiver** across distinct models/sessions: one seat builds, an independent cold-read seat reviews nuclear paths (auth, RLS, billing, migrations, safety copy), and a separate orchestrator enforces repo law and escalates governance clashes to the human lead.
  - When the orchestrator pushes back on a builder's proposed rule change and escalates to the founder, **that friction is the circuit breaker working as designed.**
