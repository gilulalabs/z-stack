---
name: z-weekly-gc
description: Run the weekly Monday Garbage-Collection routine: track three targets (unused code, slowest tenth of PR checks, page weight), verify last week's predictions, drain approved removals, fix one slow-check root cause, score one blind-tested review check, take one human-click tidy job, triage ~100 unjudged pieces, and warn when a run does no real work.
---

# z-weekly-gc: The Weekly Monday Garbage-Collection Routine

Agents are additive by default, never subtractive. The mechanism is a fixed weekly loop that reads a project's own readings script and approved removal list, proves every change against real host state, and raises an alarm whenever a run produces no real opened or merged change — so dead code, slow checks, heavy pages, and silent broken jobs never creep back unnoticed.

Name no project-specific paths inside this routine: each repository supplies its own readings script, approved removal list (with any "never remove" exclusions), and merge-trial rules.

## Run Order

Execute these steps in order every Monday.

### Step 1: Read the Three Targets, Last Week's Numbers, and Repo Health

**Read the default branch as it is on the host, never a standing local checkout.** A long-lived clone drifts: it can sit on an old feature branch with a local `main` months behind, so its commit log, greps and audits describe code that no longer exists. Fetch first and read from a throwaway detached worktree at `origin/main` (or the project's up-to-date checkout of it), and remove the worktree when the run ends:

```bash
git -C <project-clone> fetch origin main
git -C <project-clone> worktree add --detach /tmp/gc-main origin/main
# ... run every Step 1 and Step 3 read inside /tmp/gc-main ...
git -C <project-clone> worktree remove /tmp/gc-main
```

Run the project's own readings script and read its removal list alongside last week's recorded numbers:

1. **Unused code:** lines remaining on the approved removal list (target: `0`).
2. **Slowest tenth (`p90`) of pull request checks:** start-to-finish duration of passing first-attempt PR check runs over the last `7` days, alongside the median (`p50`).
3. **Page weight:** compressed code and style weight of tracked pages or bundles from the latest passing build log, compared against warning limits.

Also run the two bundled `$0`-token CLI tools (or `~/.z-stack/scripts/*` if installed globally via `./install.sh`):

```bash
node scripts/boundary-test.mjs /tmp/gc-main --count=50
node scripts/waste-audit.mjs /tmp/gc-main
```

If a GitHub call in the readings script is refused because the shared rate count is under a floor, wait for the reset time the refusal names and read again; record the wait, never a failed reading. A readings script that does this wait itself can sleep for up to 65 minutes, so give each of its commands (the reading and the real-work check) a time limit over 65 minutes, or run it in the background and read its output when it ends; a shell's default limit of a few minutes would cut it off mid-wait.

And check the operational hygiene signals:
- **Top 5 CI workflows by weekly run count:** `gh run list --limit 100 --json workflowName,conclusion,createdAt`
- **PRs with `>= 3` heads in the past `7` days:** identify the single root cause of drag (flaky test, missing carry-over check, oversized diff, or Fast-tier polish blocking a Nuclear PR).
- **Month-to-date burn:** verify API extra-usage overage is `$0`, AI review spend is flat or falling, and CI minutes are within budget.
- **Disk, Git GC & Worktrees:** confirm disk `< 75%`, `.git/gc.log` absent, standing worktrees `<= 8`, temp worktrees `0`, and remote branches `< 50`.
- **Context Byte Ratchet & Stale Lessons:** confirm combined root instruction files (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`) stay `<= 40 KB` and flag `lessons.json` entries `> 14d` unreviewed.

### Step 2: Count Last Week's Tasks and Answers in One Query, and Check Predictions

- Run **1 query** against the task record to count last week's tasks and human answers or corrections (avoid multi-call log trawls, which waste tokens and drift). Read the answers where the record keeps them, not from paged conversation output. On Infinitary, `infinitary-task-axi sql` reads three views in one query: `v_tasks_v1` (tasks, `created_at` in epoch milliseconds), `v_captain_messages_v1` (the human's own written messages and replies, `at`) and `v_cards_v1` (cards, `resolved_at` and the `chosen_action` the human clicked):

```bash
SINCE=$(( ($(date +%s) - 7*86400) * 1000 ))
infinitary-task-axi sql --query "select
  (select count(*) from v_tasks_v1 where created_at >= $SINCE) as tasks_created,
  (select count(*) from v_captain_messages_v1 where at >= $SINCE) as human_messages,
  (select count(*) from v_cards_v1 where resolved_at >= $SINCE and chosen_action is not null
     and chosen_action not in ('close', 'closed') and chosen_action not like 'script:%'
     and chosen_action not like 'This %') as cards_answered"
```

  The filter leaves out cards closed by the crew, settled by a script or expired, which no human answered. The record stops a query after 2 seconds; if it refuses this one, run its three counts as three one-line queries and say so.
- Check every written prediction from last Monday's summary against what actually happened this week (hit, miss, or still in flight). Without checking predictions, ineffective changes repeat every week.

### Step 3: Check Approved Removals and Take the Next Clear One

- Check that already-started removals on the project's approved removal list are moving.
- Take the next approved removal that has **no open task** — **1 change (PR) per removal**.
- **Search again the same day:** before deleting any file or symbol, search the current default branch as fetched from the host (`git grep <name> origin/main` or the Step 1 worktree; imports, names, routes, scheduled jobs, tests, workflows) to confirm nothing uses each piece. Lists go stale; if something now uses a piece, keep it and report why.
- **Pass over blocked removals:** if a removal must wait (failing gate, prerequisite PR not yet merged, open-PR overlap, or an entry marked "never remove"), skip it, record the exact reason it waited, and move to the next clear row.
- **Destructive-command confirmation:** always confirm destructive commands (`git branch -D`, `git push --delete`, deleting files, or pruning volumes) with a human before running them. **An approved removal list counts as that confirmation for its listed rows only** — never for unlisted files, excluded entries, or unrelated deletions.

### Step 4: Find the Biggest Cause of Slow Checks and Start One Fix If Unowned

- Inspect recent runs in the slowest tenth (`p90`) of passing first-attempt PR checks to separate machine/queue wait from the slowest job or test shard.
- Start **at most 1 fix**, and **only if no open task or PR already owns that root cause**. Duplicate speed work creates merge conflicts without lowering `p90`.

### Step 5: Name What Added Page Weight (Warning Only)

- Identify the recent merges or changes that added the most weight to tracked pages or bundles.
- **Warning only:** report what grew and offer an optional fix. Do not turn page-weight budgets into hard merge blockers unless the project explicitly opts in.

### Step 6: Turn One Repeated Review Comment Into a Check (Blind-Scored)

- Pick **at most 1** recurring review comment pattern from recent pull requests.
- Write it as an `ast-grep` rule where the code shape allows (once the project has `ast-grep` configured; otherwise a small static check).
- **Blind holdout scoring:** score the candidate check on past merged fixes **hidden from the check's writer**. A hit counts **only** if the check flags the broken version at the exact fixed place and stays quiet on the fixed version. Scoring on fixes the writer saw inflates hit rates and ships useless checks.
- **Quality hurdle:** keep the check only if all three hold:
  1. Catches real hidden fixes (non-zero verified catches).
  2. At least **2 of 3 warnings** on current `main` are real (low false-positive noise).
  3. Runs fast (`<= 1` minute added to PR checks, or overnight).
- Expect most weeks to add **0** new checks. Discard any candidate that misses the hurdle instead of shipping noisy gates.

### Step 7: Do One Job That Needs a Human Click

Take **at most 1** bounded job per week that waits for a human click, choosing one of:

1. **Reviewer eval cases:** add newly confirmed reviewer misses into the review test's case list (skip any batch already owned by an open task).
2. **One folder of old comments:** audit and clean stale comments in **1** folder.
3. **One debt count over its limit:** reduce **1** tracked debt count that exceeds its limit (kept as a warning, never a hard blocker).

**Mandatory old-comment rule:** before deleting or editing any old comment, compare the code beside it with today's ruling first:
- If the **code is wrong**, report the code as a fault (file or start a fix) and **keep the comment in place**. Deleting the comment hides the bug.
- If only the **comment is wrong**, **correct the comment** when its reason still matters. Deleting a needed invariant causes agents to break it again.

### Step 8: Read About 100 Unjudged Pieces (Scripts First)

- Read and classify roughly **100** unjudged candidate pieces from the project's unused-code backlog — **small and unsettled scripts first**, then product code.
- Mark each piece as candidate for the approval list, keep (with reason), or needs-check.

### Step 9: Refresh the Truth Bus and Publish the 1-Page Summary

If the project uses the deterministic truth bus, refresh it at `$0` tokens:

```bash
node scripts/sync-truth-bus.mjs --repo . --out-dir ops
```

Publish one concise 1-page **Monday Summary** containing:

1. **Three Targets & Operational Gauge:**

| Signal | Last Week | This Week | Target / Ceiling | Status |
|---|---|---|---|---|
| **Unused code (approved list)** | `N lines` | `N lines` | `0` | `DOWN / FLAT / UP` |
| **PR checks slowest tenth (`p90` / `p50`)** | `X / Y min` | `X / Y min` | `< target` | `GREEN / WARN` |
| **Page weight (heaviest tracked page)** | `X KB` | `X KB` | `<= limit (warn)` | `OK / WARN` |
| **50-Commit Boundary Test** | `X% / Y% / Z%` | `X% / Y% / Z%` | `>= 70% USER`, `<= 15% PROCESS` | `GREEN / WATCH / CB` |
| **Always-Loaded Context** | `X KB` | `X KB` | `<= 40 KB` | `PASS / FAIL` |
| **Disk / Worktrees / `gc.log`** | `X% / N wt` | `X% / N wt` | `< 75% / <= 8 wt / 0 temp` | `PASS / FAIL` |
| **Last week's tasks / human answers** | — | `N tasks / M answers` | `1 query` | `RECORDED` |
| **Last week's predictions** | — | `H hits / M misses` | Checked | `SCORED` |

2. **What moved:** every PR opened or merged, verified on the code host (plus any mandatory sediment deletion completed).
3. **What waited and why:** every skipped removal, blocked task, or unowned issue with its blocker or owner.
4. **Predictions:** one concrete, falsifiable prediction for each change made this week, to be checked next Monday.

## Suggestion Filter

Before proposing any new rule, check, or automation from a Monday run, apply this three-part filter and **drop anything that fails any part**:
1. **Needs no human time** to maintain or triage.
2. **Stays fast** (does not slow the PR loop).
3. **Blocks something real** (verified against real failures, not hypotheticals).

## Did-Nothing Warning

Silent broken jobs hide drift for weeks. Enforce two proof-based alarms:
- **Host-verified work:** real work counts **only** when the code host confirms a change was opened or merged since the last run — never on the run's own claim.
- **Empty-run warning:** a run that produced no host-verified change must say so explicitly in its report and send a warning (e.g., an inbox note to the coordinator) that same day with the reason.
- **Missed-run alarm:** pair the schedule with a stale-file monitor (e.g., `192` hours / next day) on the host-verified work file so a Monday run that never started alarms on Tuesday.

## Merge-Trial Classification

State on each opened change whether it may merge alone under the project's merge trial or must wait for a human click:

- **May merge alone** (only while the project's merge trial is active, every risk rating is `low`, an independent review passed at that exact version, and the card carries no visual/UI change): changes strictly inside the project's trial-eligible paths — typically approved one-time scripts in the trial folder, new test files, new check scripts, and documentation.
- **Always waits for a human click:** everything else — product or app code removals, edits to comments inside app code, edits to existing checks or warning limits, review-eval case files, and changes to crew tooling or workflow rules. If the merge trial is paused or ended, every change waits for a human click.
