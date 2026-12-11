---
name: z-ship-clean
description: Execute disciplined PR hygiene with isolated detached /tmp/wt-* worktrees, a <400L non-test diff ceiling, revert-verified tests, and zero temp-dir residue.
---

# z-ship-clean: Disciplined Zero-Residue PR Shipping

Ship small, collision-free, revert-verified pull requests without dirtying the main working tree, colliding with sibling agents, or leaving temp worktrees behind.

## Step 1: 15-Second Pre-Flight (Before Touching Code)

1. Fetch fresh remote truth: `git fetch origin main`
2. Check active claims so you never duplicate or collide:
   - `git worktree list` (never touch a branch checked out in another worktree)
   - `gh pr list --state open --limit 60`
   - Read `ops/handoffs.md` and `ops/alignment.json` if present.
3. If your change includes a SQL migration, claim the next unused timestamp in `ops/MIGRATION-PREFIXES.md` first.

## Step 2: Build in an Isolated Detached Temp Worktree

Never edit on `main` or inside another agent's standing worktree. Spin up a detached temp worktree under `/tmp/wt-<slug>`:

```bash
SLUG="short-feature-slug"
git worktree add --detach "/tmp/wt-${SLUG}" origin/main
cd "/tmp/wt-${SLUG}"
```

## Step 3: Enforce the `< 400L` Non-Test Diff Ceiling

Keep every PR small, reviewable, and fast to revert:

- Check your non-test diff line count before pushing:
  ```bash
  git diff --stat origin/main -- ':!*.test.*' ':!*.spec.*' ':!**/tests/**' ':!**/__tests__/**' ':!*lock*'
  ```
- **Hard Ceiling:** Keep non-test additions + deletions under **`400` lines**.
- If the feature is naturally larger, split it into a clean stacked PR sequence (e.g., schema/types PR -> backend logic PR -> UI wiring PR) so each slice merges independently in minutes.

## Step 4: Verify With Revert-Proof Tests & Tiered Gates

Classify your PR under Circuit Breaker 3:

- **Nuclear Tier** (migrations, RLS/tenancy, auth, tokens/secrets, billing/money math, account deletion, life-safety copy):
  - Run full build, lint, typecheck, and real-backend / DB tests.
  - Declare `Deploy order: migration-first` (or `code-first`) in the PR body for migrations.
  - Never hardcode realistic secret prefixes or static PEM blocks in tests (generate dynamically at runtime).
  - Never self-merge nuclear paths; prepare a clean verification summary for human review.
- **Fast Tier** (non-safety UI, copy, layout polish, docs, scripts):
  - Run build, lint, and targeted tests.
- **Revert Verification:** For every bug-fix PR, prove your regression test fails **red** without your fix and passes **green** with your fix. Mocks alone do not prove backend or tenancy behavior.

## Step 5: Push, Open PR & Update the `$0`-Token Truth Bus

1. Commit cleanly with a descriptive conventional commit message (`feat:`, `fix:`, `perf:`, `test:`, `refactor:`, `chore:`) so the 50-Commit Boundary Test classifies it accurately.
2. Push from the detached HEAD to your feature branch (never force-push a shared branch):
   ```bash
   git push origin HEAD:refs/heads/<branch-name>
   ```
3. Open the PR with a crisp summary, tier classification (`Nuclear` or `Fast`), diff size, and exact test commands run.
4. If the repo uses a z-stack truth bus (`ops/`), append a 1-line receipt to `ops/handoffs.md` and regenerate JSON feeds at `$0` tokens:
   ```bash
   node scripts/sync-truth-bus.mjs --repo . --out-dir ops
   ```

## Step 6: Mandatory Zero-Residue Cleanup

Leave the machine cleaner than you found it. Immediately delete your temp worktree after pushing:

```bash
cd /
git -C <main-repo-path> worktree remove --force "/tmp/wt-${SLUG}"
git -C <main-repo-path> worktree list
```

Verify that **zero** `/tmp/wt-*` directories remain on disk before reporting done.
