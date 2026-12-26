---
name: z-circuit-breakers
description: Apply the 4 Permanent Anti-Drag Circuit Breakers and 7-Rung Enforcement Ladder before approving any new doc, CI gate, workflow rule, or multi-head PR iteration.
---

# z-circuit-breakers: Anti-Drag & Enforcement Gatekeeper

Quality brakes without waste brakes create infinite drag loops. Run this checklist before adding any new prose rule, CI check, workflow, or pushing another commit onto a stalled PR.

## Pre-Check: The 7-Rung Enforcement Ladder & Replace-Never-Stack Law

Before adding ANY new doc, memory note, CI gate, or workflow rule, answer two questions:

1. **What is the lowest rung that can enforce this?**
   - **Rung 1 - Structure:** Make the wrong thing impossible by architecture or single UI/data door.
   - **Rung 2 - Database & Types:** Postgres constraints, RLS policies, strict compile-time types.
   - **Rung 3 - Check, Lint, or Hook:** Fail-closed pre-tool hook or fast lint naming the exact fix.
   - **Rung 4 - Real-Backend Test:** Seeded E2E test against a real DB (no mocks as sole proof). For a source with no official API or sandbox, dated recordings of its real replies count; hand-written replies do not.
   - **Rung 5 - Deterministic Script:** Single-command `$0`-token state reader or JSON generator.
   - **Rung 6 - On-Demand Skill:** Named procedure loaded only when needed.
   - **Rung 7 - Prose (Last Resort):** Taste and judgment only, under a strict `<= 40 KB` always-loaded cap.
   - *Rule:* Reject any proposal to add a mechanical rule to prose (`CLAUDE.md` / `AGENTS.md` / `GEMINI.md`) if Rungs 1-5 can hold it.
2. **What gets deleted?** (*Replace, Never Stack*)
   - Every new check, workflow, script, or doc section MUST name what older check, workflow, or prose paragraph it replaces and deletes in the same PR.

## The 4 Permanent Anti-Drag Circuit Breakers

### Circuit Breaker 1: 2-Head / 90-Minute Hard Stop
- **Trigger:** Any PR reaches **Head #3** (third push/iteration cycle) OR waits **90 cumulative minutes** across CI and review gates.
- **Mandatory Action:** Stop autonomous re-iteration immediately. Do NOT silently push Heads #4 through #9.
- **Escalate with a 3-option Kill-the-Drag decision box:**
  1. **Split:** Move the edge case or cosmetic failure to a P2 follow-up PR and merge the core change.
  2. **Simplify:** Replace brittle dynamic JS/layout logic with plain CSS or simpler deterministic code.
  3. **Carry:** If the failure is unrelated or cosmetic, carry unchanged approvals and proceed.

#### Beside Breaker 1: Score Stall
- **Judging:** Two fresh judges score each round from `0` to `10` against the same target, blind to each other, to earlier scores and to what changed. The **lower** score counts, so one generous judge cannot pass the work.
- **Trigger:** Two rounds in a row each raise the counted score by less than `1` point.
- **Mandatory Action:** Change the approach or ship what passes its checks. The same notes again move nothing.

### Circuit Breaker 2: Automatic Test-Only / Non-App Carry-Over
- **Trigger:** A new commit on an already-reviewed PR only touches tests, fixtures, or test config.
- **Deterministic Proof (Never Self-Attest in Prose):**
  ```bash
  git diff --name-only <approved-sha>..<new-head-sha> -- \
    ':!*.test.*' ':!*.spec.*' ':!**/tests/**' ':!**/__tests__/**' ':!playwright*' ':!vitest*'
  ```
- **Action:** When the command prints **zero lines**, all prior approvals carry over automatically (code review, design stills, security cold read, human merge approval). Run one fast CI pass and merge. A commit that deletes, skips or loosens a test or check is the exception: it carries nothing over.

### Circuit Breaker 3: Strict Two-Tier Gates (Nuclear vs Fast)
- **Nuclear Tier (Zero Shortcuts):** DB migrations, RLS/tenancy, auth, tokens/secrets, billing/money math, account deletion, life-safety copy. Requires full CI + throwaway DB proof + independent security read + strict `320px` viewport check + human approval.
- **Fast Tier (Ship & Fix Forward):** Non-safety spacing, copy polish, cosmetic alignment, non-blocking pixel nudges. Standard build/lint/unit + desktop (`1440px`) and mobile (`375px-430px`) check.
- **Hard Rule:** Fast-tier polish NEVER blocks a Nuclear-tier PR across multiple heads. Split polish into a fast follow-up PR.

### Circuit Breaker 4: Infra Unblocks Never Freeze Behind Feature Freezes
- Release freezes pause **product features** only.
- CI acceleration, self-hosted runner fixes, cost/burn cuts (like AI review `ignorePatterns`), and disk/worktree stability PRs remain unblocked in parallel, provided they touch zero product routes, zero DB schemas, and carry zero production behavior delta.

## The 11 Multi-Agent Governance Circuit Breakers (Shared Repo & Shared Host)
1. **Git Is Sole Law (Zero Shadow Overrides):** Never create an out-of-repo local file claiming to outrank `AGENTS.md`, `CLAUDE.md`, or repo rulings. Dashboards and ops files are telemetry/INPUT only; refresh stale law via a PR in git.
2. **Explicit-Namespace-Only Destructive Ops:** Never run `docker image prune -a`, `docker system prune -a`, diff-based `docker rmi`, or broad `rm -rf` on a shared host. Only delete explicitly tagged resources owned by your lane.
3. **Stamp Measurement SHA, Not Write Time:** Never trust a cron-refreshed ledger's file timestamp; always verify `measured_at_sha` and actual `origin/main` code before claiming anything is missing.
4. **Hard WIP Caps & Drain Freezes:** Pause net-new PR creation whenever the verification/merge queue backs up; only CI/conflict cures on open PRs run during drain.
5. **Adversarial Separation of Powers (`Builder != Reviewer != Lawgiver`):** Never let one session write code, rewrite governance law, and approve its own merge.
6. **Artifact-Driven, Model-Agnostic Review Queue:** Discover ready PRs strictly from verifiable repo/CI artifacts (green preflight + clean merge tree + missing review stamp at head), never vendor-specific chat sockets, and parse all verdicts fail-closed.
7. **Visual Parity & Preview-on-PR-1 Gate:** Retire superseded layout rulings before coding; split visual redesigns vertically instead of shrinking craft to fit a PR cap; require side-by-side prototype vs. PR Playwright screenshots before review; deploy a clickable isolated preview on PR 1 before building PRs 2-8. After a second written description fails to fix a visual bug, send a screen recording.
8. **Mechanical Pre-Edit Guard + 1-Page Spec Gate:** Run `scripts/guard-pr.mjs` before the first edit and write a 1-page spec before any non-trivial feature.
9. **Blind Clean-Slate Redo:** Give a second model only the requirements, never the first model's failed attempt.
10. **Post-Fan-Out Cohesion Gate:** When `>= 3` parallel pieces make one user journey, verify the whole journey before launch. Before those builders start, write down each part's files and the messages between parts (`templates/CONTRACT.template.md` in the z-stack repo).
11. **Zero-Transcript Secrets + Per-Task Spend Cap:** Agents request secrets by name without reading values, and a runaway task pauses at its cap.

## Output Format

When evaluating a proposal or stalled PR, return:
- **Verdict:** `APPROVE`, `DEMOTE TO LOWER RUNG`, `SPLIT / SIMPLIFY`, or `BLOCK (STACKED BLOAT)`.
- **Target Rung:** Exact rung (1-7) and what existing rule/check will be deleted.
- **Triggered Circuit Breaker(s):** Which of CB1-CB4 applies and the exact 3-option decision box if CB1 fired.
