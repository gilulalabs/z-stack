---
name: z-boundary-test
description: Run the 50-Commit Boundary Test (USER / ENABLER / PROCESS), diagnose process drift (<60% USER), and trigger the Kill-the-Drag circuit breaker.
---

# z-boundary-test: The 50-Commit Boundary Test

Measure whether your agent fleet is shipping value real users feel or quietly building internal process plumbing.

## When to Run

- Every Monday morning as part of the weekly z-stack Gauge check.
- Whenever velocity feels high on paper (lots of merged PRs) while user-facing progress feels slow.
- Before approving any new orchestration script, agent workflow, or internal tooling epic.

## Step 1: Run the Deterministic Classifier (`$0` Tokens)

Execute the bundled zero-dependency CLI script against the target repository:

```bash
node scripts/boundary-test.mjs . --count=50
```

If installed globally via `./install.sh`, you can also run:

```bash
node ~/.z-stack/scripts/boundary-test.mjs . --count=50
```

Add `--json` when piping results into a weekly scorecard or dashboard.

## Step 2: Review Bucket Definitions & Edge Cases

The script classifies the last 50 non-merge commits on the current branch into exactly one bucket using inspectable heuristics:

| Bucket | Definition | Healthy Band |
|---|---|---|
| **`USER`** | Directly seen, clicked, tapped, read, or felt by end users (features, UX polish, user-facing bug fixes, felt speed). | **`>= 70%`** |
| **`ENABLER`** | Directly unlocks user outcomes (DB migrations, security/RLS hardening, real-backend tests, bundle/query speedups). | **`15% - 25%`** |
| **`PROCESS`** | Internal orchestration, agent prompts, memory/instruction docs, meta-CI plumbing, internal ops scripts. | **`<= 15%`** |

Spot-check any ambiguous commit subjects (such as vague `chore:` or `fix:` messages) against `git show --stat <hash>` and adjust the final judgment if a commit's diff contradicts its subject line.

## Step 3: Evaluate the Verdict

| Verdict | Threshold | Required Action |
|---|---|---|
| **`GREEN`** | `USER >= 70%` and `PROCESS <= 15%` | Healthy. Keep shipping product; do not invent new process. |
| **`WATCH`** | `USER 60% - 69%` OR `PROCESS > 15%` | Warning. Audit why `ENABLER` or `PROCESS` spiked and cut low-leverage tooling work this week. |
| **`CIRCUIT BREAKER`** | **`USER < 60%`** (or two consecutive weeks of `PROCESS > 15%`) | **Trigger Kill-the-Drag immediately.** |

## Step 4: Execute the Kill-the-Drag Response (On `CIRCUIT BREAKER`)

When `USER < 60%`:

1. **Freeze all non-critical `PROCESS` PRs** (prompt tuning, new docs, meta-workflows, agent-harness refactors) until the rolling 50-commit `USER` share recovers above `70%`.
2. **Allow only two non-USER exceptions:** critical production security fixes and direct burn-cut / CI-unblock fixes (Circuit Breaker 4).
3. **List the top 3 `PROCESS` commits from the window** and ask one question for each: *Can this rule live as a 10-line deterministic lint/hook instead of ongoing process maintenance, or should we delete it?*
4. **Refocus all active agent lanes** onto the highest-impact user-visible gaps (broken flows, felt latency, UI polish, core product features).

## Output Format

Report back to the user with:
1. Exact counts and percentages (`USER / ENABLER / PROCESS`) and verdict (`GREEN` / `WATCH` / `CIRCUIT BREAKER`).
2. Any misclassified commits corrected after inspecting diffs.
3. The top 3 sources of `PROCESS` drag (if `PROCESS > 10%`).
4. Concrete next-week lane allocation to hold `USER >= 70%`.
