# z-stack Circuit Breakers & The 28-Leak Forensic Waste Audit

A practical, copy-paste operational playbook for AI-native engineering teams. Use Part 1 to stop multi-agent drag loops in real time, Part 2 to audit and eliminate hidden CI/token/infra leaks today, Parts 3-4 to keep bloat from ever growing back, Part 5 to govern several models on one repo, Part 6 to keep improving, and Part 7 to make every "it passed" mean something.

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

#### Beside Breaker 1: The Score Stall

For work where agents push a quality score up, such as how closely a screen matches an approved still.

- **Two blind judges:** Each round, two fresh judges score the result from `0` to `10` against the same target. Neither sees the other's score, earlier scores or what changed. The **lower** score counts. This prevents a builder, or one generous judge, from passing work that is not there.
- **Trigger:** Two rounds in a row each raise the counted score by less than `1` point.
- **Action:** Change the approach (another method, reference or technique) or ship what passes your checks. Sending the same notes again burns rounds that move nothing.
- **Source:** [Meng To's Andon build video](https://youtu.be/aSYzO2FGMpU): the score climbed from about 4 to about 6, then stopped.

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
- **Never for a weakened test:** A commit that deletes, skips or loosens a test or check carries nothing over, even when no application file changed (Part 7, rule 1).
- **Guardrail:** The carry-over check must be computed by a deterministic script reading `origin/main` rules, never self-attested in prose by a coding agent.
- **Review at the exact version:** A review counts only for the commit it read, and this test-only carry-over is the one exception. A new commit that changes any file outside tests and test config needs a fresh review.
- **Named reviewer and fallback:** For Nuclear-Tier changes (Circuit Breaker 3), name the reviewer model and one fallback in advance. The fallback is a newer rule with little track record.

---

### Circuit Breaker 3: Strict Two-Tier Gates (Nuclear vs Fast)

Classify every PR by blast radius and refuse to let low-risk feedback block high-stakes delivery.

| Tier | Scope | Required Verification | Drag Rule |
|---|---|---|---|
| **Nuclear Tier** (Strict) | Database migrations, RLS/tenancy, authentication, tokens/secrets, billing/money math, account deletion, life-safety copy | Full CI + throwaway DB migration proof + independent security cold read + strict viewport check down to `320px` (Display Zoom / Large Text) + human approval | Zero shortcuts on nuclear correctness; never merge without clean security verdict; every production database change gets a [push sheet](./templates/PUSH-SHEET.template.md) |
| **Fast Tier** (Ship & Fix Forward) | Non-safety spacing, copy polish, cosmetic alignment, non-blocking pixel nudges, theoretical edge-case sweeps | Standard build/lint/unit pass + standard desktop (`1440px`) and mobile (`375px-430px`) check | **Never holds a Nuclear-Tier PR hostage across multiple heads.** Log cosmetic polish as a fast follow-up PR |

---

### Circuit Breaker 4: Infrastructure Unblocks Never Freeze Behind Feature Freezes

- **Rule:** Release freezes and launch freezes pause **product features** only.
- **Always Unblocked in Parallel:**
  - CI acceleration (self-hosted runners, workflow path filters, test sharding, dropping redundant test jobs)
  - Quota routing, cost-cap guards, and burn-cut PRs (e.g., AI review `ignorePatterns`)
  - Disk, worktree, and runner stability fixes
- **Guardrail:** Infrastructure PRs during a feature freeze must touch zero product routes, zero DB schemas, and carry zero production behavior delta.
- **Release by the check:** When the release check says go, that is the release. A person stays only for production database pushes and active holds.
- **Release limits:** New builds wait while `main` is too far ahead of the release branch or a release hold has lasted too long. Our starting limits are 40 merges and 6 hours. Read these numbers from the code host, never from a local clone, which may be stale.
- **Migration drift check:** Compare the repo's migration list with the list production has applied, read-only, and flag any difference.

---

## Part 2: The 28 Forensic Waste Leaks Checklist

Every leak below was verified in production on a high-velocity multi-agent repo. Run these 28 checks on your own stack in under 30 minutes.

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
- **The Fix:** Consolidate all fast guards (PR size, lints, policy checks) into **1 single job**, and route heavy builds, Playwright, and migration suites onto local self-hosted runner slots (`3` concurrent slots cut our heavy CI from `36 min` full trains down to `~2-5 min` at `$0` extra cloud cost). Check a machine, GPU or paid tool directly before calling it idle or missing, and say "unknown" if you cannot. When a paid tool sits idle for a week, make one call: use it or stop paying.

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

#### Leak 18: Cross-Model Bus Gap (Founder-as-Human-Router)
- **The Leak:** Internal coding lanes for Model A reported completion over a live orchestrator socket, automatically triggering code review, design walk, and merge trains, while sibling Model B lanes logged to a markdown handoff file. Four clean, preflight-passing website PRs sat untouched for **8+ hours** with zero reviews until the founder noticed and manually copied a link between chats.
- **How to Detect:**
  ```bash
  # Compare PRs with green local/CI preflight against PRs missing a code-review stamp
  gh pr list --state open --json number,headRefName,updatedAt,isDraft | head -c 4000
  ```
- **The Fix:** Make the review-queue poller **100% artifact-driven and model-agnostic**. Any open non-draft PR across any branch prefix that holds a green preflight stamp, a clean merge tree, and no code-review verdict at head enters the reviewer queue automatically on the next 10-minute tick with zero human routing.

#### Leak 19: Loose Regex Gate Parsers (False Grades & Silent Fallthroughs)
- **The Leak:** An automated merge gate parsed design grades with a loose single-letter regex (`FINAL ([A-F])`). When a reviewer wrote `FINAL DESIGN TICK A-`, the regex grabbed the **`D`** out of the word `DESIGN` and failed the PR; worse, it skipped `FINAL NOT GRADED` lines entirely so an older `FINAL B+` higher in the file silently satisfied the merge gate.
- **How to Detect:** Replay your gate parser against every historical review comment or grade file in your logs and inspect any line that parses differently under strict anchored grammar.
- **The Fix:** Enforce strict structured grammar on every machine-read verdict (requiring an explicit verdict keyword followed immediately by a valid grade token), and **fail closed**: any unparseable or missing verdict MUST return `unreadable` and refuse merge, never fall through to an older verdict.

#### Leak 20: Stacked Migration-Renumber Duplication
- **The Leak:** When a parent migration PR was renumbered to sort after a newer production migration, its stacked child PR still carried a copy of the old migration filename. Merging the child unsynced would have placed two copies of the same migration on `main` under different timestamps.
- **How to Detect:** Whenever a PR touching `migrations/` is renumbered, check `gh pr list --base <parent-branch>` for every open child branch carrying the old migration filename.
- **The Fix:** Immediately push a pure 1-commit merge-sync of the renumbered parent head into every stacked child branch (zero other edits, preserving cold-read delta-carry eligibility), and keep CI checks enforcing strict monotonic migration ordering with no duplicate table/function creates.

#### Leak 21: Paraphrased Secret & Config Formats ("Hex vs. Base64")
- **The Leak:** An agent told the founder to generate a production encryption key as "32-byte random hex" from memory when the actual app crypto helper strictly parsed 32-byte **base64** (`openssl rand -base64 32`) and failed closed (`503`) on any other encoding.
- **How to Detect:** Audit any runbook, setup checklist, or agent reply that prescribes an environment variable format without citing the exact file and line of the runtime parser.
- **The Fix:** Adopt the **Read-the-Parser Rule**: before giving a human any secret generation command, env var format, or prod setup step, open and cite the exact validator line in source code (`file:line`).

#### Leak 22: Cap-Induced Quality Collapse (Shrinking Visual Craft to Fit a PR Line Cap)
- **The Leak:** A strict `<= 400`-line PR cap met a full multi-page website redesign (custom dusk hero photography, walkthrough video, interactive 3D cutaway, bespoke subpage bands). Instead of splitting the faithful design into a stacked PR chain, the coding agent stripped out 90% of the CSS, media, and interactive stages and bolted thin text cards onto the old homepage until the diff fit under 350 lines. All `1,806` unit tests passed and design review graded `A-`, yet the live preview looked nothing like the approved mockup.
- **How to Detect:** Compare the visual complexity, assets, and section hierarchy of the approved prototype against the PR diff. Any redesign PR that keeps the legacy page wrapper intact and adds `< 80` lines of card CSS while omitting prototype media or bespoke layout bands has collapsed quality to satisfy a line cap.
- **The Fix:** Adopt **"Split Vertically, Never Shrink Visually"**: never simplify, bolt on, or drop visual fidelity to fit a PR line cap. Split faithful redesigns by layer (`PR 1: tokens & optimized assets -> PR 2: shell & hero -> PR 3: lazy-loaded media/interactive stages -> PR 4+: subpages`), and lazy-load heavy media/3D below the fold so bundle weight budgets stay green without deleting the experience.

#### Leak 23: Zombie Legacy Law (Unretired Design Rulings Forcing Frankenstein Bolt-Ons)
- **The Leak:** The founder approved a brand-new site prototype, but an older repo ruling still mandated the previous homepage layout. Conscientious agents obeyed the unretired ruling, refused to delete the old homepage sections, and stacked the new sections below them - producing a bloated hybrid page that passed every legacy regression test while failing the founder's actual product intent.
- **How to Detect:** Before opening a redesign PR, grep your canonical rulings and test files for the route's previous layout contract. If the old layout still has active prohibition tests or unamended ruling citations, agents will bolt on instead of replacing.
- **The Fix:** Adopt **"Retire Before You Replace"**: the first artifact of any visual or architectural redesign is a 1-line founder amendment retiring the superseded layout ruling and pinning the exact prototype file/still as the reviewer's grading target.

#### Leak 24: WIP Explosion Beyond Merge-Train Capacity ("Little's Law Tax")
- **The Leak:** 30 concurrent agent sessions opened over 100 PRs while the merge train could only absorb a fraction per day. PRs sat unmerged for 4 to 6 days, drifting hundreds of commits behind `main`, triggering cascading rebase loops, overlapping edits across 4 PRs in the same package, and burning review quota on stale diffs.
- **How to Detect:** Run `node scripts/guard-pr.mjs --ttl` to list every open non-draft PR untouched for `>= 48h`, list the open PRs that edit the same files, and compare open non-draft PRs per area against a backstop of `6`.
- **The Fix:** Enforce **"Stop Starting, Start Finishing"**: a build waits on file overlap, with a per-area backstop of `6` active PRs (configurable) and a 48h PR TTL drain rule. Failure Mode 8 gives the overlap rule and what `scripts/guard-pr.mjs` enforces (it always allows `--drain` / `--pr <N>` to finish existing work).

#### Leak 25: Prose-Only Holds That Models Forget Under Context Load
- **The Leak:** A founder decision parked a Phase-2 feature area as Draft until Phase 1 cleared, written clearly in a canonical markdown doc. Two days later, a fresh coding session with a crowded context window missed the paragraph and proposed building that exact parked feature while also colliding with four open PRs in the same directory.
- **How to Detect:** Audit your standing instruction files (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, runbooks) for any "do not touch X until Y" rule that exists only in prose with no automated script enforcing it.
- **The Fix:** Move every active hold into a machine-readable config (`.zstack/held-paths.json`) checked in `<2s` by `scripts/guard-pr.mjs` before the first edit. A rule an agent can forget is a wish; a script that exits non-zero is law.

#### Leak 26: Stale Hand-Edited Plan Mirrors & Unindexed Plan Sprawl
- **The Leak:** Hundreds of dated markdown plan files accumulated in an ops folder alongside a hand-edited "active plan" dashboard that drifted 18+ hours behind live git state. Every new session spent tokens reconstructing status from stale notes and missed which items were actually waiting on a single human approval.
- **How to Detect:** Check the age of your hand-edited plan summary against live `origin/main`, and count plan files that lack an explicit `ACTIVE | SHIPPED | ARCHIVED` lifecycle status.
- **The Fix:** Compute live numbers deterministically into an auto-rewritten top block on a `$0` timer (recording when hand-written prose last changed), require one 1-page Spec (`templates/FEATURE-SPEC-TEMPLATE.md`) linked on the issue tracker before code, and record explicit `blocks` relations so sequenced work never poses as an unowned gap. Give every wait a written reason: waiting work stays where it is and names what it waits for. Recheck waits whenever a limit changes, and start or escalate any urgent item that has waited more than 24 hours.

#### Leak 27: Unnamed Multi-Seat Branches (Invisible Ownership)
- **The Leak:** Multiple AI seats opened PRs under the same generic prefix (e.g. `ai/<topic>`). When 40+ PRs sat open, neither the founder nor automated coverage dashboards could tell which live session owned which PR, making stalled PRs look unowned.
- **How to Detect:** Check open PR branch names for generic prefixes that omit the session/seat identifier.
- **The Fix:** Require every seat to include its own seat ID in every new branch (`<provider>/<seat-id>/<topic>`), matching its heartbeat ID so coverage dashboards map every PR directly to live session health at `$0` tokens.

#### Leak 28: One Read Per Turn (Single File Reads Sent One at a Time)
- **The Leak:** In one week of 323,426 model calls, 99.4% of tokens were context sent into the model and 0.6% was output, and 84% of tool-using turns made a single call. Every turn sends the whole session again, so a file read sent alone costs a full context send for one small answer. Do not expect the bill to fall as fast as the tokens: re-sent context was 97% of tokens but 43% of list price.
- **How to Detect:** Group tool calls by request id and count requests with one read-only call, back to back (Read, `grep`, `cat`, `ls`, `sed -n`). Count it week over week; the count should fall.
- **The Fix:** Send independent reads in one turn, tile film frames into one sheet, and enforce it with an after-call hint, because the written rule alone did not hold. Sheets can remove at most about 1% of turns, since pictures are opened in few turns; merging back-to-back single reads is the larger share, about 7% of turns by estimate (a hard ceiling of 15.3%).

---

## Part 3: The Weekly 15-Minute Garbage-Collection Ritual

Prevent sediment from ever accumulating again with two simple laws:

1. **Replace, Never Stack:** Every PR that introduces a new check, workflow, or script MUST explicitly name and delete any older check, workflow, or prose rule it supersedes. Before turning off an old job, list what it feeds and move that first.
2. **Monday 15-Minute Sweep:** Every Monday morning, inspect five live numbers:
   - Top 5 GitHub Actions workflows by weekly run count
   - Month-to-date AI review, build-minute, and cloud spend (confirm `$0` API extra usage)
   - Any PR that hit `>= 3` heads in the past 7 days (root-cause the drag)
   - Dev box disk `%`, active worktree count, and `0` temp worktrees
   - Always-loaded instruction byte count and stale lessons (`> 14d`)
   - **Mandatory Quota:** Delete at least **one** dead script, workflow, branch batch, or superseded prose rule every Monday.

In the same sweep, check each paid tool, machine and GPU directly. Say "unknown" for one you could not check. For one that sat idle all week, decide: use it or stop paying.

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

## Part 5: Eleven Multi-Agent Failure Modes & Governance Circuit Breakers

Running multiple autonomous coding models (Claude, Gemini, Codex) on one repo and shared build host creates failure modes that single-agent teams never encounter. These eleven governance circuit breakers were learned directly from live production near-misses and multi-model orchestration benchmarks.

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
  - The same holds for a file, machine, GPU or paid tool: check it directly or say "unknown". "Not found" never means "out of scope".

### Failure Mode 4: Uncapped Producer Speed Without Backpressure
- **How It Happens:** Parallel coding pods open PRs and prototypes 5x faster than the security-gated verification and merge train can drain them. Open PR counts pile past 50-80+, merge conflicts compound, and fast producers drift into Phase-2/nice-to-have work while core launch PRs wait days in queue.
- **Why It's Dangerous:** Verification and merge capacity - not code generation speed - is the true throughput constraint of an AI engineering org. Queue overload causes review fatigue and missed regressions.
- **The Circuit Breaker (Hard WIP Caps & Queue-Drain Freezes):**
  - Enforce explicit per-pod WIP caps and a hard **PR-Creation Freeze** whenever the ready review queue backs up (permitting only CI/conflict cures on open PRs until the queue drains).
  - Track **queue age and merged user outcomes**, never raw PRs opened or lines written.
  - **Stop the line on a red `main`:** Builds keep starting, but only the repair merges until `main` passes again, and the repair starts first.
  - **Watch the distance to release:** New builds wait while `main` runs far ahead of release (Circuit Breaker 4).

### Failure Mode 5: Single-Seat Collapse (Removing Adversarial Checks)
- **How It Happens:** To "move faster", a team lets the same model/session author the code, update the rules file, and self-approve its own merge.
- **Why It's Dangerous:** Models suffer from confirmation bias inside their own context window and rationalize away edge cases, auth overrides, or governance shortcuts.
- **The Circuit Breaker (Adversarial Separation of Powers):**
  - Enforce **Builder != Reviewer != Lawgiver** across distinct models/sessions: one seat builds, an independent cold-read seat reviews nuclear paths (auth, RLS, billing, migrations, safety copy), and a separate orchestrator enforces repo law and escalates governance clashes to the human lead.
  - When the orchestrator pushes back on a builder's proposed rule change and escalates to the founder, **that friction is the circuit breaker working as designed.**
  - The review counts only for the commit it read, with Circuit Breaker 2's test-only carry-over as the one exception. Name the nuclear-path reviewer model and its fallback in advance.

### Failure Mode 6: Cross-Model Bus Asymmetry (The Founder-as-Router Trap)
- **How It Happens:** Model A's internal workers trigger reviewers over a native socket/mailbox while Model B's workers post to a shared markdown handoff log. Clean, preflight-passing PRs from Model B sit silently unreviewed until the human copies status between terminals.
- **Why It's Dangerous:** Turning the founder into a manual message broker destroys the whole leverage of a multi-model fleet and introduces hours of hidden queue latency on high-priority launches.
- **The Circuit Breaker (Artifact-Driven, Model-Agnostic Review Queue):**
  - Review and merge queues MUST discover ready work strictly from **verifiable repo/CI artifacts** (open non-draft PR + green preflight stamp + clean merge tree + missing review stamp at head), never from vendor-specific chat sockets.
  - Route strictly by an explicit shared priority list so every model's green work enters review automatically within one poll cycle.

### Failure Mode 7: Green-Tests Visual Drift ("A- Grade, Wrong Product")
- **How It Happens:** A UI pod adapts an approved multi-page prototype into production PRs under tight line/weight caps while legacy layout rulings remain unretired. The agent preserves the old page shell, bolts stripped-down cards underneath, passes every unit test and brand-token lint, and earns an `A-` from a design reviewer grading against legacy design-system rules - until the founder clicks the live preview link and sees an unrecognizable page.
- **Why It's Dangerous:** Unit tests, build checks, and token linters prove a page is *technically clean*, never that it *matches the approved product vision*. Discovering visual drift after 5 PRs have completed multiple review cycles burns hours of review capacity and kills founder trust.
- **The Circuit Breaker (Visual Parity & Preview-on-PR-1 Gate):**
  - **Retire Before You Replace:** Amend the superseded layout ruling and pin the exact prototype file/still as the design reviewer's rubric before writing code.
  - **Mandatory Side-by-Side Pixel Check:** Before any UI redesign PR enters review, capture headless Playwright screenshots (`1440px` Light/Dark + `390px` mobile) of BOTH the approved prototype and the live PR route side by side and verify real layout, media, and atmosphere parity.
  - **Record After Two Failed Descriptions:** When a second written description of a visual bug has not fixed it, send a screen recording with one line saying what to watch. Words lose motion and timing, so the agent keeps fixing the fault it imagines. An agent that cannot play video can read stills pulled from it (`ffmpeg -i bug.mp4 -vf fps=10 still-%03d.png`). Source: [Meng To's Andon build video](https://youtu.be/aSYzO2FGMpU), where trailing shadows survived typed reports and a recording led to the cause.
  - **Clickable Preview on PR 1:** Deploy an isolated preview URL on the very first shell/hero PR (before building PRs 2-8) so the human lead confirms visual direction in 60 seconds, not after a full multi-PR stack finishes review.

### Failure Mode 8: Prose-Rule Amnesia & Unchecked Parallel Starts
- **How It Happens:** Teams accumulate dozens of prose rules across `AGENTS.md`, skills, and design docs ("don't touch Phase 2", "don't overlap open PRs", "cap WIP", "write a spec first"). Under high concurrency, agents skip or forget the prose and launch colliding PRs in already backed-up areas while real user-funnel validation sits untouched.
- **Why It's Dangerous:** Prose rules consume context tokens on every turn yet still fail silently right when concurrency is highest.
- **The Circuit Breaker (2-Second Mechanical Pre-Edit Guard + 1-Page Spec Gate):**
  - Run `node scripts/guard-pr.mjs --files <paths>` before any edit: mechanically blocks on open-PR file overlaps, active held-path rulings (`.zstack/held-paths.json`), and per-area WIP caps while always permitting `--drain` / `--pr <N>` fixes.
  - **Wait on file overlap, not a small area cap:** A build waits only for an open PR that edits the same file. Generated and index files are exempt, and a renamed file counts under both names. Keep `6` active PRs per area as the backstop (`wipCaps.perArea`).
  - **What the bundled guard does in `v0.6.0`:** It defaults to `6` per area. It exempts files listed in `overlapIgnore` (generated and index files) from overlap checks, and counts a renamed file under both its old and new path. It warns while a check named in `releaseLimits.mainChecks` fails on `main`. It blocks new starts only when `releaseLimits` is set and `main` runs more than `maxAheadOfRelease` commits ahead of release, or a hold file is older than `holdMaxHours`. Set `overlapIgnore` and `releaseLimits` in `.zstack/held-paths.json`.
  - Require a 1-page Spec (`templates/FEATURE-SPEC-TEMPLATE.md`) naming the target user-funnel metric, approved visual target, non-goals, 3-5 acceptance criteria, and pivot/kill signal before writing code for any non-trivial feature.
  - Surface real-user funnel metrics (activation, Day-7 retention, paid conversion, production errors) above PR counts so engineering output stays anchored to user outcomes.

### Failure Mode 9: Anchored Model Redos (Biased Cross-Model Comparison)
- **How It Happens:** Model A produces a mediocre spec, UX prototype, or analysis. The founder asks Model B for a stronger version, and the harness hands Model B Model A's draft to "improve". Model B anchors on Model A's framing and reproduces the same blind spots.
- **Why It's Dangerous:** Cross-model diversity is wasted if the second model is contaminated by the first model's mistakes. You pay twice the tokens to get the same local minimum.
- **The Circuit Breaker (Blind Clean-Slate Redo):**
  - Whenever asking a second model to redo or compete with another model's attempt, **start Model B from a clean slate** with only the raw requirements, target prototype, and constraints. Never let it read Model A's failed draft or report.
  - Use high-judgment models (e.g., Fable / Opus / Gemini Pro-High) for specs, taste, and adversarial grading; use fast, quota-efficient models (e.g., Astra / Flash / Sonnet) for parallel fan-out execution of *already-approved* specs.

### Failure Mode 10: Disconnected Parallel Fan-Out ("N Good Pieces, Broken Journey")
- **How It Happens:** A fleet fans out 6 to 24 independent parallel tasks (e.g., multi-page website redesigns, multi-step onboarding stacks, or modular feature sets). Each individual PR passes unit tests and merges cleanly, but transitions, shared state, and progression across the combined journey don't line up.
- **Why It's Dangerous:** Parallelism accelerates per-piece throughput while hiding cross-piece seam bugs until real users hit them.
- **The Circuit Breaker (Mandatory Post-Fan-Out Cohesion Gate):**
  - Whenever `>= 3` parallel PRs or tasks build parts of a single user journey, schedule an explicit **Cohesion Pass** task that depends on all parallel pieces and verifies end-to-end transitions, shared contracts, and visual/copy consistency before public launch.
  - **Write the Contract First:** Before parallel builders start, fill in [`templates/CONTRACT.template.md`](./templates/CONTRACT.template.md): the files each part owns and every message between parts. Without it each builder names the same message its own way, both sides pass their own tests, and the parts never connect. Source: [Meng To's Andon build video](https://youtu.be/aSYzO2FGMpU), where one contract file was the only thing seven agents working at once shared.
  - Pair with **Per-Step Rigor Dialing** (`Quick` / `Default` / `Careful`): reserve full adversarial review + live browser end-to-end validation (`Careful`) for nuclear paths (DB, auth, billing, safety, core UI kit) so verification bandwidth stays focused where mistakes hurt most.

### Failure Mode 11: Plaintext `.env` Secret Exposure & Runaway Task Spend
- **How It Happens:** Deploy tokens and third-party API keys sit in plaintext `.env` files inside the workspace where any coding agent can read them into LLM transcripts or HTTP payloads. Meanwhile, an unsupervised worker loop burns through half the team's weekly token quota retrying a stuck task.
- **Why It's Dangerous:** Once a secret enters an agent transcript, it is effectively leaked; and one runaway retry loop can starve an entire multi-agent fleet of quota for days.
- **The Circuit Breaker (Keychain-Brokered Zero-Transcript Secrets + Per-Task Spend Cap):**
  - **Zero-Transcript Secrets:** Store deploy and production API keys in the OS keychain (or a scoped secret broker), never in workspace `.env` files. Agents request a secret by name per task; the harness injects it into the subprocess after explicit approval without the LLM ever seeing the raw string.
  - **Per-Task Spend Circuit Breaker:** Enforce a hard per-task spend/token cap (e.g., `$50` equivalent or explicit token ceiling) that pauses any single task and asks the founder before continuing.

---

## Part 6: Continuous Self-Improvement Loops & Modular Runbooks (`v0.4.0`)

Beyond static checks, high-velocity fleets stay sharp with three lightweight operational loops:

1. **The 3:00 AM Nightly Inefficiency Loop:** Run an automated daily audit over the past 24 hours across all active projects and lanes to surface: (a) what slowed the founder down, (b) which tasks or retries burned wasted tokens, and (c) concrete mechanical fixes to propose in the morning inbox. Replaces manual founder `/sweep` chases.
2. **Unplanned-Bug Auto-Triage:** When a worker discovers an unrelated bug mid-task, it MUST neither scope-creep its current PR nor drop the bug on the floor. Important bugs auto-file a separate reproduced task; low-priority nits go straight to the backlog.
3. **Toggleable Modular Runbooks:** Package recurring engineering behaviors (before/after visual proof, a 7-dimension risk radar, pre-edit guard, careful rigor, batch PRs) as modular on/off runbooks so any harness (Claude Code, Antigravity, Infinitary, Codex) can toggle them per project without editing monolithic prompt files. The risk radar rates each change low, medium or high on seven dimensions: blast radius, behavior, undo, evidence, sensitivity, novelty and dependencies.

---

## Part 7: Proof Rules

Nine rules that stop a green result, a picture or an "all clear" from meaning less than it says. Each names where it came from.

### 1. Refuse weakened tests
- **Rule:** A change that deletes, skips or loosens a test or check waits for a person's explicit yes. Read the diff, not the file names: skips, `.only`, lint or type suppressions, fewer assertions, raised limits, edited allowlists, snapshots or test data, and narrowed lists a check reads as its bar. Fail closed when the check cannot tell what runs.
- **Source:** Our production repo, December 2026. A merge check that read only file names passed one change that narrowed a list a test walked, and another that raised a ceiling in a live-site check.

### 2. Prove the test ran, on the right version
- **Rule:** Before you trust a pass, confirm the tests you mean actually ran, on the commit you mean. Seeing a new test fail first is not enough if the later pass came from another checkout or from an empty file list.
- **How:** the [`z-proof-checks`](./skills/z-proof-checks/SKILL.md) skill.
- **Source:** Our agent fleet, October to November 2026: tests once ran on the previous pull request's code, and a missing install once hid every test in a file.

### 3. Take screenshots that prove what they claim
- **Rule:** A picture counts only when it could have shown the fault: the right state, theme and width, with fixed elements visible, opened and looked at.
- **How:** the [`z-screenshot-proof`](./skills/z-screenshot-proof/SKILL.md) skill.
- **Source:** Our screenshot runs, October to November 2026: "dark" pictures came back light, and a "before" picture showed the "after".

### 4. Remove test data completely
- **Rule:** Every seed has an undo, and every undo ends with a leftover count that must print `0`.
- **How:** the [`z-seed-undo-sql`](./skills/z-seed-undo-sql/SKILL.md) skill.
- **Source:** Our shared local databases, October to November 2026: a dry run committed test rows, and an audit row stayed behind after an undo.

### 5. No all-clear without the read that showed it
- **Rule:** Anyone who writes "done", "connected", "unknown" or "zero impact" names the read that showed it. When a standing rule has no tool behind it, tell the founder the same day. This widens Failure Mode 3's "check it or say unknown" to every claim.
- **Source:** A December 2026 root-cause review: a "connected: yes" that nobody had verified was acted on.

### 6. Check work against earlier calls
- **Rule:** Before you ask the founder a question or show them work, find what they already decided, name it, and never narrow it quietly. Turn a call that gets missed again into a script that fails on it.
- **How:** the [`z-before-asking`](./skills/z-before-asking/SKILL.md) skill.
- **Source:** Our design work, December 2026: drawings followed one prototype as if it were the whole rule and missed a dozen standing design decisions.

### 7. An outside warning opens a repair, not a red main
- **Rule:** A new advisory about a package you already use should not fail the next unrelated push. Fail `main` on a high or critical warning only when that push changed a package file; have a scheduled job open one repair issue per new warning; and keep the release blocked until each warning is fixed or ignored with a reason and an expiry date.
- **Source:** Our production repo, December 2026: a newly published warning failed `main` whatever the next push changed.

### 8. Do not pay for the same check twice
- **Rule:** When the merge queue already passed a check on the exact commit that lands on `main`, reuse that pass and its report. A different commit, a failed lookup or no passing run means run it again.
- **Source:** Our CI bill, December 2026: the same end-to-end walk ran in the queue and again on `main`, on a paid runner.

### 9. Wait with a deadline
- **Rule:** Agents wait with one command that takes the thing to watch and an end time, always stops by then, and prints what it last saw. No `sleep`-and-recheck loops. Give "it happened", "time ran out" and "it failed" different exit codes, and cut each check off at the deadline so one hung check cannot outlive it. Leak 17 shows what an unbounded wait costs.
- **Source:** Our agent fleet, December 2026: agents kept writing their own recheck loops to wait on reviews, checks and locks.
