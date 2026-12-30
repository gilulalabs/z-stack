# z-stack

**The zero-drag operating system for small founders running high-velocity multi-agent engineering fleets.**

> **The Rule:** Scripts own the mechanics. Checks own the rules. Models own judgment. You own taste.

Coding agents are additive by default, never subtractive. Every bug spawns a new prose rule, a new workflow, a new cron, or a new reviewer, and nobody deletes the old one. Left unchecked, a multi-agent engineering org quietly converges toward invisible bureaucracy, runaway cloud bills, and a founder spending half the week chasing stalled or broken output.

**z-stack** is the lightweight, runnable, battle-tested agent toolkit we built in production at [Homaic](https://homaic.io) (building the Open Home Ontology) to coordinate **Claude Code**, **Google Antigravity**, **Gemini CLI**, **Codex**, local **self-hosted CI runners**, and a deterministic **`$0`-token truth bus** without drowning in process bloat.

---

## Quick Install (Claude Code, Antigravity, Gemini CLI & Codex)

Clone the repo and install all **12 skills + 6 zero-dependency Node.js CLI scripts** in one command (plain local file copy, zero hidden hooks, zero network calls):

```bash
git clone https://github.com/gilulalabs/z-stack.git
cd z-stack
./install.sh --all --dry-run   # preview exact paths first
./install.sh --claude          # or --antigravity, --gemini, --codex, or --all
```

Re-running the installer or `--uninstall` never deletes your edits: a skill folder or script that changed after the installer copied it, or that it cannot prove it copied, is left as it is and named in a `kept` line. Move it aside and re-run to get the shipped version. The installer records what it copied in a `.z-stack-manifest` file in each skill folder and in the scripts folder.

### Run in 10 Seconds (Zero Dependencies)

No `npm install`, no API keys, and `$0` LLM tokens. Point the bundled scripts at any local git repo right now:

```bash
# 1. Measure whether your last 50 commits shipped for users or fed internal process
node scripts/boundary-test.mjs /path/to/your-repo --count=50

# 2. Scan for worktree pileups, halted .git/gc.log, CI cron waste, and bloated context docs
node scripts/waste-audit.mjs /path/to/your-repo

# 3. Compile repo state + alignment + lessons into $0-token JSON feeds for your whole fleet
node scripts/sync-truth-bus.mjs --repo /path/to/your-repo --out-dir /path/to/your-repo/ops

# 4. Separate real PR merge conflicts from clean PRs waiting in review ($0 tokens, works on any GitHub repo)
node scripts/pr-watchdog.mjs --repo owner/name --stale-hours 8
```

---

## How `z-stack` Complements `gstack` & `pstack`

Great agent toolkits solve different layers of the engineering stack. **`z-stack` is not a replacement for `gstack` or `pstack`; it sits directly above them** once you scale from one coding session to a parallel multi-model fleet:

| Dimension | `gstack` (Garry Tan) | `pstack` (Lauren Tan / `@poteto`) | `z-stack` (Homaic) |
|---|---|---|---|
| **Primary Layer** | Single-agent startup shipping pipeline | Engineering craft & fearless subagent rigor | Multi-model, multi-lane fleet operations & anti-drag OS |
| **Core Problem Solved** | Turning one coding agent into a full founder-grade product team | Eliminating AI slop via high-craft standards, paved roads, and deep verification | Preventing process bloat, branch/worktree collisions, silent memory truncation, and runaway cloud/API burn across parallel agents |
| **Signature Primitives** | `/office-hours`, `/review`, `/qa`, `/gstack-ship` | `/poteto-mode`, anti-slop craft rules, strict subagent review loops | **50-Commit Boundary Test**, **4 Anti-Drag + 11 Governance Circuit Breakers**, **28-Leak Waste Audit**, **3:00 AM Nightly Inefficiency Loop**, **Keychain Zero-Transcript Secrets**, **`$0`-Token Truth Bus & PR Watchdog**, **7-Rung Enforcement Ladder** |
| **Multi-Model Coordination** | Single-harness workflow focus | Single-session / subagent craft focus | Zero-collision lanes across **Claude Code + Antigravity/Gemini + Codex** via `AGENT-ALIGNMENT.md`, `AGENT-LESSONS.md`, and `handoffs.md` |
| **Cost & Infra Hygiene** | Out of scope | Out of scope | Hard `$0` API extra-usage caps, filtered AI review configs, local runner routing, `.git/gc.log` & worktree hygiene, `<= 40 KB` context byte ratchets |
| **How They Stack Together** | Use `gstack` to shape, QA, and ship a feature cleanly | Use `pstack` so every diff meets high-craft engineering standards | Use `z-stack` to coordinate 4-6 parallel lanes across models, kill multi-head drag loops, and audit weekly user share & spend |

---

## Core Principle: The 7-Rung Enforcement Ladder

Every rule, invariant, and workflow step belongs at the **lowest rung** that can enforce it. Text is the one place a rule can be skipped with nothing failing.

| Rung | Mechanism | What Belongs Here |
|---|---|---|
| **1. Structure** | Architecture, single data door, one UI kit | Make the wrong thing impossible to write by construction. |
| **2. Database & Types** | Postgres constraints, RLS policies, strict types | Enforce tenancy, privacy, and invariants across every client at once. |
| **3. Check, Lint, or Hook** | Fail-closed pre-tool hooks, AST/CSS lints, CI ratchets | Fail fast with an error message that names the exact fix. |
| **4. Real-Backend Test** | Seeded end-to-end matrix (roles x tenants x viewports) | Verify real user journeys against a real DB; mocks do not count as proof. Dated recordings of an unofficial source's real replies do (below). |
| **5. Deterministic Script** | Single-command state readers & `$0`-token JSON generators | Zero model turns spent grepping logs, tickets, or status files. |
| **6. On-Demand Skill** | Named procedure loaded only when invoked | Shrinks continuously as scripts absorb its steps. |
| **7. Prose (Last Resort)** | Judgment and taste only, under a strict byte ratchet | Any prose line stating a mechanical rule is a defect to close and delete. |

**Recorded replies on rung 4:** Some sources have no official API or sandbox, such as a device's unofficial protocol or a web page you read. Save their real replies, each with the date you recorded it, and replay them in tests: that counts as real-backend evidence for that source. A hand-written reply does not, because it can pass for a shape the source never sent. The date matters because a replay proves your code reads what the source sent that day and cannot notice a later change, so record again when a live read fails or disagrees. Strip keys and personal data before you commit a recording. Pattern from [Meng To's Andon build video](https://youtu.be/aSYzO2FGMpU).

**The compounding loop:** *Miss -> Bug Class -> Deterministic Check proven red on the past miss and green on the fix -> Delete the prose note.*

---

## System Architecture

```mermaid
flowchart LR
  subgraph FLEET["Multi-Provider Agent Fleet (Hard $0 Extra-Usage Cap)"]
    direction TB
    C["Orchestrator & Release Pod\n(Claude: merge trains, security cold reads)"]
    G["Product & Infra Pods\n(Google Antigravity / Gemini Ultra:\nstacked features, prototypes, infra parity)"]
    M["Marketing / Comms Agent\n(Grok: drafts from verified JSON only)"]
  end

  subgraph BUS["Deterministic $0-Token Truth Bus (ops/)"]
    direction TB
    AA["AGENT-ALIGNMENT.md\n(gates, lane ownership, invariants)"]
    AL["AGENT-LESSONS.md\n(cross-agent continual learning)"]
    JSON["brief.json | alignment.json | lessons.json\n(regenerated by script on every handoff)"]
  end

  subgraph BRAKES["Repo, CI & Anti-Drag Brakes"]
    direction TB
    CB["4 Anti-Drag Circuit Breakers\n(2-head/90m stop, test-only carry-over,\nNuclear vs Fast gates, infra unblocks)"]
    CI["3-Slot Local Self-Hosted Runners\n(path-filtered CI + filtered AI review)"]
    RT["Ratchets & Fail-Closed Hooks\n(PR size, secrets, migrations, bundle caps)"]
  end

  subgraph FOUNDER["Founder Command Plane"]
    direction TB
    HQ["Zero-Token Mission Control\n(calm 1-page status & drift radar)"]
    TASTE["Human Taste & Nuclear Approvals\n(prod DB pushes, prod env, product walks)"]
  end

  FLEET <-->|"15-sec pre-flight & 1-line handoff"| BUS
  FLEET -->|"Detached /tmp/wt-* PRs (0 residue)"| BRAKES
  BUS -->|"Verified receipts ($0 tokens)"| FOUNDER
  BRAKES -->|"Merge trains & drift alerts"| FOUNDER
  FOUNDER -->|"Rulings & approvals"| BUS
```

### Terminal / ASCII View

```text
+-------------------------------------------------------------------+
|               FOUNDER COMMAND PLANE (Taste & Approvals)           |
|   Zero-Token Mission Control  |  Prod DB & Env (Human Hand Only)  |
+-------------------+---------------------------+-------------------+
                    ^                           |
        verified    | $0-token JSON feeds       | rulings & nuclear
        receipts    | & 2-strike drift radar    | merge approvals
                    |                           v
+-------------------+---------------------------+-------------------+
|               DETERMINISTIC $0-TOKEN TRUTH BUS (ops/)             |
|  AGENT-ALIGNMENT.md  |  AGENT-LESSONS.md  |  brief/alignment.json |
+-------------------+---------------------------+-------------------+
                    ^                           ^
       pre-flight   | 1-line handoff receipts   | pre-flight
                    v                           v
+---------------------------------------+---------------------------+
|     MULTI-PROVIDER AGENT FLEET        |   REPO & CI BRAKES        |
|  - Orchestrator / Release (Claude)    |  - 4 Circuit Breakers     |
|  - Product / Infra Pods (Gemini/IDE)  |  - 3-Slot Local CI Runner |
|  - Marketing Bot (Grok -> JSON only)  |  - Filtered AI Review     |
|  - Hard $0 Extra-Usage Cap            |  - Fail-Closed Hooks      |
+---------------------------------------+---------------------------+
```

---

## The Six Parts & One Gauge

Every part replaces prose with something that runs, and every part reports a real number into one weekly scorecard (**The Gauge**):

| Part | Job | What It Replaces | Primary Measure |
|---|---|---|---|
| **1. The Law** | Rulings as structured data with named enforcers | Megabyte indexes & stale duplicated docs | Always-loaded bytes (`<= 40 KB`), rules with enforcers |
| **2. The Brakes** | Fail-closed hooks, lints, DB guards, class ledger | Repeated memory notes & prose-only warnings | Bug classes closed per week, recurrence (`0`) |
| **3. The Proof** | Seeded real-backend matrix (roles x tenants x devices) | Founder acting as the sole whole-product tester | Walk faults catchable by checks (`0`) |
| **4. The Line** | One check per fact, two-tier gates, 15-second revert | Redundant 36-min trains & 9-head drag loops | Median open-to-merge time, `>= 3`-head PR count |
| **5. The Ledger** | Script-written obligations closed only by receipts | Stalled lanes, manual greps, copy-paste handoffs | Idle work rows, daily token burn |
| **6. The Road** | One paved way in design and code, held by ratchets | Parallel UI systems, dead code, duplicate helpers | Exceptions outside the paved road (monotonically falling) |
| **The Gauge** | Weekly script-generated scorecard | Gut feel and vanity PR counts | **Founder Chase Rate** + **50-Commit Boundary Test** + **Monthly Spend** |

---

## Real Verified Receipts (Measured in Production)

No synthetic benchmarks. The figures below come from our live engineering repo, CI workflows, and local build infrastructure. Figures marked **projected** or **target** are estimates or goals, not measured results:

| Metric | Before z-stack Audit | Verified Live State / After Action |
|---|---|---|
| **50-Commit Boundary Test** | Unmeasured (risk of invisible process bloat) | **`72% USER` (36) / `22% ENABLER` (11) / `6% PROCESS` (3)** |
| **Founder Chase Rate** (14-day audit) | `39%` (`136 / 345` first-hand founder lines chasing or correcting) | Tracked weekly as The Gauge's top-line metric (target `< 20%`, then `< 10%`) |
| **Always-Loaded Session Context** | `121.6 KB` (`~30K` tokens re-paid per session/worktree) | Main instructions cut `32.9 KB -> 14.8 KB`; lane cards `23 KB -> 8.5 KB` (target `<= 40 KB`) |
| **AI Code-Review Spend** | `$2,347/mo` unfiltered (reviewing docs, `.md`, tests, scripts) | Added `ignorePatterns` to `greptile.json` (**`~$1.9K/mo` projected cut**) |
| **Hosted CI Cron Waste** | `4,320` uptime VM boots/mo + `720` duplicate hourly VM boots/mo | Moved to `$0` local timers / lightweight health checks |
| **Heavy CI Build & Test Runs** | Paid 8-core hosted VMs (4x billing), `36 min` full trains, `90 min` hung unsharded runs (18 of 20) | **3-slot self-hosted 32-core runner** (`~2%` prior CPU, `$0` extra cloud cost); runs down to **`~2-5 min`** |
| **Dev Box Disk & Git Hygiene** | `91%` full (`761 / 842 GB`), `.git/gc.log` halted, `241` worktrees | **`69%` full (`581 / 842 GB`, `180+ GB` freed on first pass)**, `.git/gc.log` cleared, `0` temp worktrees left on disk by rule |
| **API Overages** | Unbounded overages contributing to `$20K-$40K/mo` peak burn | **Hard `$0` Extra Usage cap** + flat-cap multi-provider offload (target `$2K-$3.5K/mo` all-in) |
| **Multi-Agent Alignment Bus** | Manual human copy-paste across models & sessions | **`$0`-token deterministic JSON sync + 15-min PR Watchdog + Artifact-Driven Review Queue** (`brief.json`, `alignment.json`, `lessons.json`, `watchdog.json`); `42` active cross-agent lessons, `0` stale `> 14d`; single overnight shift drained **`104 -> 90` open PRs (`23+` merges, `0` dirty)** |

---

## What's Inside This Repo

### 12 Installable Agent Skills (`skills/`)

Install into Claude Code, Google Antigravity, Gemini CLI, or Codex with [`./install.sh`](./install.sh):

| Skill | Purpose |
|---|---|
| [`z-boundary-test`](./skills/z-boundary-test/SKILL.md) | Run the 50-Commit Boundary Test (`USER / ENABLER / PROCESS`), diagnose process drift (`< 60% USER`), and trigger the Kill-the-Drag circuit breaker. |
| [`z-waste-audit`](./skills/z-waste-audit/SKILL.md) | Run the 28-Leak Forensic Waste Audit (worktrees, `.git/gc.log`, scheduled CI crons, AI review filters, bloated context docs, disk hogs, silent `flock` hangs, cross-model bus gaps, loose gate regexes, cap-induced visual collapse, zombie legacy rulings, WIP explosion, prose-only holds, stale plan mirrors, unnamed seat branches) and generate a prioritized savings sheet. |
| [`z-circuit-breakers`](./skills/z-circuit-breakers/SKILL.md) | Apply the 4 Anti-Drag Circuit Breakers and 7-Rung Enforcement Ladder before approving any new doc, CI gate, workflow rule, or multi-head PR iteration. |
| [`z-fleet-align`](./skills/z-fleet-align/SKILL.md) | Set up and operate a zero-collision multi-model fleet (Claude + Antigravity/Gemini + Codex) over a `$0`-token deterministic truth bus. |
| [`z-lesson-capture`](./skills/z-lesson-capture/SKILL.md) | Maintain a cross-agent continual-learning ledger (`[L<n>]`) with mandatory retirement criteria so prose shrinks whenever root causes are promoted to code checks. Also the standard for writing a skill: a one-sentence mechanism, a named failure per rule, numbers and a short demo. |
| [`z-weekly-gc`](./skills/z-weekly-gc/SKILL.md) | Run the weekly Monday Garbage-Collection routine (three targets: unused code, slowest tenth of PR checks, and page weight; one-query task/answer count; prediction review; approved removals; blind-scored checks; one click job; ~100-piece triage; did-nothing warning; and worktree/disk/context hygiene). |
| [`z-ship-clean`](./skills/z-ship-clean/SKILL.md) | Execute disciplined PR hygiene (isolated detached `/tmp/wt-*` worktree, `< 400L` non-test diff ceiling, revert-verified tests, zero temp-dir residue). |
| [`z-proof-checks`](./skills/z-proof-checks/SKILL.md) | Make a test, check or shell loop tell the truth: see it fail, confirm it ran on the right commit, and read the thing instead of a status. |
| [`z-screenshot-proof`](./skills/z-screenshot-proof/SKILL.md) | Take and read screenshots that could have shown the fault: fixed elements, tall pages, mocks, saved clicks and dark themes. |
| [`z-seed-undo-sql`](./skills/z-seed-undo-sql/SKILL.md) | Write seed and undo SQL for a local or throwaway database that leaves nothing behind. |
| [`z-before-asking`](./skills/z-before-asking/SKILL.md) | Find the founder's earlier decisions before asking them a question or showing them work. |
| [`z-link-claim-check`](./skills/z-link-claim-check/SKILL.md) | Check a shared link's model, account, cost and license claims before acting on it. |

### 6 Runnable Zero-Dependency CLI Scripts (`scripts/`)

| Script | Usage | What It Does |
|---|---|---|
| [`scripts/guard-pr.mjs`](./scripts/guard-pr.mjs) | `node scripts/guard-pr.mjs --files a.ts,b.ts [--config .zstack/held-paths.json] [--ttl]` | Fast (`<2s`) mechanical pre-edit guard: blocks on open-PR file overlaps (exempting `overlapIgnore` files and counting renames under both names), held rulings, and per-area WIP caps (default `6`). With `releaseLimits` it also blocks new starts past a release limit, and with `mainChecks` it warns on a red `main`. Always allows `--drain` / `--pr <N>`, plus `--ttl` 48h PR drain report. |
| [`scripts/boundary-test.mjs`](./scripts/boundary-test.mjs) | `node scripts/boundary-test.mjs [repo-path] [--count=50] [--json]` | Classifies recent non-merge commits into `USER / ENABLER / PROCESS` with inspectable rules and prints a verdict (`GREEN >=70%`, `WATCH 60-69%`, `CIRCUIT BREAKER <60%`). |
| [`scripts/waste-audit.mjs`](./scripts/waste-audit.mjs) | `node scripts/waste-audit.mjs [repo-path] [--json]` | Audits any local git repo for worktree pileups, `.git/gc.log`, remote branches, `.github/workflows` crons, AI review filter configs, context-doc byte weight, serverless crons, and disk headroom. |
| [`scripts/sync-truth-bus.mjs`](./scripts/sync-truth-bus.mjs) | `node scripts/sync-truth-bus.mjs --out-dir <dir> [--repo <path>]` | Deterministically compiles repo state, `AGENT-ALIGNMENT.md`, `AGENT-LESSONS.md`, and `handoffs.md` into `brief.json`, `alignment.json`, and `lessons.json` at `$0` LLM tokens. |
| [`scripts/pr-watchdog.mjs`](./scripts/pr-watchdog.mjs) | `node scripts/pr-watchdog.mjs [--repo owner/name] [--branch-prefix p/] [--out file]` | Runs on a `$0`-token timer to separate real actionable blockers (merge conflicts + unanswered cross-agent handoffs) from clean PRs waiting in a review queue (`--stale-hours 8`). |
| [`scripts/rule-command.mjs`](./scripts/rule-command.mjs) | `node scripts/rule-command.mjs <info\|list\|place\|route\|remove\|check\|done> --agent <name> --model model.json '<json>'` | The one door to a model several agents share: refuses a rule break with the rule and a reason and changes nothing, reports clashes with the lower-priority run as the mover, and logs every try to `run_log.jsonl`. |

### Installer, Playbooks & Templates

- [`install.sh`](./install.sh) - 1-command installer supporting `--claude`, `--antigravity`, `--gemini`, `--codex`, `--all`, `--dry-run`, and `--uninstall`; it keeps any skill folder or script you edited.
- [`ESSAY.md`](./ESSAY.md) - **Flagship Essay:** *"How One Founder Runs a Multi-Agent Engineering Org Without Drowning in Process Bloat"* (the 50-commit Boundary Test, the 4 Anti-Drag Circuit Breakers, the Inverse Trust Pyramid, and cutting waste while shipping faster).
- [`CIRCUIT-BREAKERS.md`](./CIRCUIT-BREAKERS.md) - **Practical Playbook:** Full operational specs for the 4 Anti-Drag Circuit Breakers, the complete **28 Forensic Waste Leaks Checklist**, **Part 5: Eleven Multi-Agent Failure Modes & Governance Circuit Breakers** (Shadow Law Bypass, Shared-Host Collateral Damage, Stale-Cache Poisoning, Producer Backpressure, Adversarial Separation of Powers, Cross-Model Bus Asymmetry, Green-Tests Visual Drift, Mechanical Pre-Edit Guard + 1-Page Spec Gate, Blind Clean-Slate Redo, Post-Fan-Out Cohesion Gate, and Keychain Zero-Transcript Secrets + Per-Task Spend Cap), **Part 6: Continuous Self-Improvement Loops & Modular Runbooks** (3:00 AM Nightly Inefficiency Loop, Unplanned-Bug Auto-Triage, Toggleable Runbooks), and **Part 7: Proof Rules** (nine rules for tests, screenshots, test data, all-clears, earlier calls, package warnings, repeated checks and waits).
- [`templates/CONTRACT.template.md`](./templates/CONTRACT.template.md) - Contract for agents building parts of one thing in parallel: who owns which files, and every message between the parts.
- [`templates/FEATURE-SPEC-TEMPLATE.md`](./templates/FEATURE-SPEC-TEMPLATE.md) - 1-page Spec + Prototype + Acceptance Criteria + Pivot Signal gate required before non-trivial builds.
- [`templates/PUSH-SHEET.template.md`](./templates/PUSH-SHEET.template.md) - Copy-paste sheet for a production database change a person runs by hand: migration, order, dry run, check and undo.
- [`templates/held-paths.example.json`](./templates/held-paths.example.json) - Copy-paste held-path rulings, area rules, and WIP/TTL caps config for `scripts/guard-pr.mjs`.
- [`templates/rule-command/`](./templates/rule-command/README.md) - Rule command template for agents sharing one model: the contract, example rules and model (a house's pipes, ducts and cables), and the brief to paste for each agent, for `scripts/rule-command.mjs`.
- [`runbooks/infinitary/`](./runbooks/infinitary/) - Plug-and-play founder runbooks (`z-stack-guardrails`, `card-context-line`, `fleet-bridge`) for pairing Infinitary with multi-agent CLI fleets (`herdr`).
- [`templates/AGENT-ALIGNMENT.template.md`](./templates/AGENT-ALIGNMENT.template.md) - Copy-paste multi-agent alignment contract (4-Bucket Law, Gate Table, Non-Overlapping Lane Matrix, 15-Second Pre-Flight, Hard Invariants).
- [`templates/AGENT-LESSONS.template.md`](./templates/AGENT-LESSONS.template.md) - Copy-paste cross-agent continual-learning ledger with a built-in Retirement Ledger for closing bug classes.
- [`LICENSE`](./LICENSE) - MIT License.

---

## 15-Minute Quick Start

You can adopt z-stack piecemeal or install all 12 skills at once:

1. **Install the skills & scripts:**
   ```bash
   ./install.sh --all --dry-run && ./install.sh --claude
   ```
2. **Drop in the two alignment files:**
   Copy [`templates/AGENT-ALIGNMENT.template.md`](./templates/AGENT-ALIGNMENT.template.md) and [`templates/AGENT-LESSONS.template.md`](./templates/AGENT-LESSONS.template.md) into `ops/` (or `.zstack/`) and fill in your active gates and non-overlapping agent lanes.
3. **Run your first 50-Commit Boundary Test:**
   ```bash
   node scripts/boundary-test.mjs . --count=50
   ```
   If `USER < 60%` (or `PROCESS > 15%` for two consecutive weeks), pause new tooling and ship product.
4. **Generate the `$0`-token truth bus:**
   ```bash
   node scripts/sync-truth-bus.mjs --repo . --out-dir ops
   ```
   Point every downstream agent (and any changelog/status bot) at `ops/brief.json`, `ops/alignment.json`, and `ops/lessons.json` instead of letting models re-read megabytes of history.
5. **Run the Forensic Waste Audit:**
   ```bash
   node scripts/waste-audit.mjs .
   ```
   Walk through the full 28 checks in [`CIRCUIT-BREAKERS.md`](./CIRCUIT-BREAKERS.md) this afternoon. Most teams reclaim hundreds of dollars a month and dozens of gigabytes on day one.

---

## What z-stack Explicitly Refuses

- **Answering a mechanical mistake with another paragraph of prose.** If a rule failed twice, promote it to code, a lint, or a hook, then delete the note.
- **Shadow-law override files outside git.** Repo (`origin/main`) stays sole binding law; dashboards, wikis, and ops handoff files are telemetry/INPUT only.
- **Wildcard or diff-based destructive cleanup on shared boxes.** Never run `docker image prune -a`, `docker system prune -a`, or image-ID diff deletes where sibling agents share infrastructure; only remove explicitly tagged resources owned by your lane.
- **Autonomous self-merges on nuclear paths.** Migrations, RLS/tenancy, auth, billing math, production data, and life-safety copy always require human-grade verification and explicit approval.
- **Installing opaque third-party agent packs wholesale.** Never pipe `curl | sh` or unpinned harnesses that silently rewrite settings, run global hooks, or phone home. Borrow patterns; own your knives.
- **Unbounded API overages.** Hard `$0` extra-usage caps force architectural efficiency instead of masking runaway loops with a credit card.
- **Shrinking visual craft to fit a PR line cap or grading redesigns without side-by-side prototype parity.** Retire superseded layout rulings first, split big visual redesigns vertically into stacked PRs, compare Playwright screenshots directly against the approved prototype, and deploy a clickable preview on PR 1.
- **Vanity metrics.** Merged PR volume means nothing if your founder chase rate is `39%` and half your commits are process plumbing.

---

## License

MIT License. Copyright (c) 2026 Homaic. See [`LICENSE`](./LICENSE).
