---
name: z-lesson-capture
description: Maintain a cross-agent continual-learning ledger ([L<n>] rules) with strict retirement criteria so prose rules shrink whenever root causes are promoted to code checks. Also open before writing or changing a skill.
---

# z-lesson-capture: Continual Learning With Mandatory Deletion

Most agent setups only append memory notes until instruction files hit hundreds of kilobytes and silently truncate. **z-stack** treats every prose lesson as temporary scaffolding destined to be promoted into code and deleted.

## The Compounding Loop

> **Miss -> Bug Class -> Deterministic Check (proven red on the miss, green on the fix) -> Log in Retirement Ledger -> Delete the prose rule.**

## When to Invoke

- Right after a human corrects an agent decision or design direction.
- Right after CI, a security cold read, or production catches a subtle invariant.
- Whenever you notice a mistake happening a **second time** (automatic promotion trigger).
- During the weekly Monday GC sweep to retire closed or stale (`> 14d`) lessons.
- Before writing or changing a skill (see **Writing a Skill**).

## Step 1: Decide Capture vs. Promote

Ask one question before writing prose:

- **Is this a mechanical rule that already happened twice (or can be checked in `< 30` lines of lint/hook/SQL/test)?**
  - **YES:** Do NOT add a new prose rule. Promote it down the 7-Rung Enforcement Ladder (Structure -> DB/Types -> Check/Lint/Hook -> Real-Backend Test).
  - **NO (taste, architectural judgment, or first-time subtle trap):** Append one concise entry to `AGENT-LESSONS.md`.

## Step 2: Entry Format (Strict 1-Line Budget)

Append exactly one bullet under the matching category in `AGENT-LESSONS.md`:

```markdown
- **[L<n> | YYYY-MM-DD | Category]** *Short Imperative Title:* 1 crisp actionable rule + exact file, command, or test that verifies it.
```

Rules for every entry:
- **Increment `<n>` monotonically** (never reuse a retired ID).
- **Include today's exact UTC date (`YYYY-MM-DD`)** so staleness (`> 14d`) can be computed deterministically.
- **Name the exact verification artifact** (file path, test command, or lint script).
- **Zero essays:** Maximum 2 sentences per lesson.

## Step 3: Retire & Delete When Root Cause Closes

The moment a lint, hook, database constraint, or test enforces lesson `L<n>`:

1. Verify the new check fails **red** on the historical mistake and passes **green** on the fix.
2. Add a row to the `Retirement Ledger` table at the bottom of `AGENT-LESSONS.md`:
   ```markdown
   | `L14` | Bare `<button>` bypassing design kit | `scripts/check-bare-press.mjs` in CI | `2026-04-15` |
   ```
3. **Delete the active `[L14 | ...]` bullet from the active sections above.** Do not leave it struck-through or commented out.

## Step 4: Refresh `lessons.json` at `$0` Tokens

Run the deterministic sync script so every other agent and model (Claude, Antigravity/Gemini, Codex) sees the updated ledger immediately:

```bash
node scripts/sync-truth-bus.mjs --repo . --out-dir ops
```

Check `lessons.json` -> `counts.staleOver14d`. Any lesson older than 14 days must either be:
1. Promoted to an automated check and retired,
2. Re-validated with today's date if it is a pure taste invariant, or
3. Deleted if the underlying feature or pattern no longer exists.

## Writing a Skill

Turn a lesson into a skill only when it is a procedure an agent loads by name (rung 6). Each rule below names what goes wrong without it.

1. **Write the mechanism in one sentence first:** the one thing that, if removed, makes the skill stop working. Without that sentence you have a topic, and the skill changes nothing an agent does.
2. **Tie every rule to the failure it prevents:** state the wrong result. A rule with no named failure cannot be tested or retired, so it stays forever.
3. **Use numbers, not adjectives:** "`2` failed tries" and "under `400` lines", never "a few" or "small". Each model reads an adjective differently.
4. **Ship a short demo:** one made-up input and the output the skill should produce, in the skill's `demo/` folder, with a check that fails when a skill has none. Without them a skill that only reads well ships unnoticed.

Rules 1 to 3 borrow from [`web-technique-to-skill`](https://github.com/MengTo/Skills/blob/main/agent-skills/codex/web-technique-to-skill/SKILL.md) in MengTo/Skills (MIT, Copyright (c) 2026 Meng To). Rule 4 borrows from its [`scripts/validate-skill-demos.mjs`](https://github.com/MengTo/Skills/blob/main/scripts/validate-skill-demos.mjs), which checks the demos that exist; demos are optional there, and rule 4 asks for one on every skill. The skills bundled with z-stack do not ship demos yet, and z-stack has no demo check yet.
