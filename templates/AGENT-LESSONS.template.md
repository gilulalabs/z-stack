# Cross-Agent Continual-Learning Ledger (`AGENT-LESSONS.md`)

Last updated: `YYYY-MM-DD HH:MM UTC` | Live JSON: `<path-or-url-to-lessons.json>` | Active rules: `<N>` | Stale (`> 14d` unreviewed): `0`

> **Why this file exists:** When a human corrects ONE agent, or ONE agent hits a subtle repo, CI, database, or design trap, that lesson is distilled once here so **every agent across every model and IDE** inherits it immediately without spending tokens rediscovering the same bug twice.
>
> **The Deletion Rule ("Close a class, delete the note"):** A mistake seen twice is a bug class. Promote mechanical lessons down the enforcement ladder into a lint rule, database constraint, git hook, or CI test proven red on the past mistake and green on its fix. **The moment a check enforces a lesson, delete its prose line here and log it in the Retirement Ledger below.** Prose is temporary scaffolding, not permanent law.
>
> **Entry format:** `[L<n> | YYYY-MM-DD | Category]` - 1 crisp actionable rule + exact file, test, or command that verifies it.

---

## 1. Visual & Design Ground Truth (Taste & UI Invariants)

- **[L01 | YYYY-MM-DD | Design]** *Baseline Before Elevation:* Before designing, prototyping, or critiquing any UI screen, inspect `ops/SCREEN-LEDGER.md`, the latest signed screenshots, and canonical design tokens on `origin/main`. Never invent off-system styles from memory; name the current baseline before proposing an elevation.
- **[L02 | YYYY-MM-DD | CSS/Type]** *Minimum Font-Size & Touch-Target Floor:* Keep all UI typography at `>= 13px` and mobile interactive targets at `>= 44px`. Any horizontal bar with 4+ controls must wrap cleanly at `320px-374px` with zero horizontal clipping.
- **[L03 | YYYY-MM-DD | Copy]** *Honest Glass Copy:* Never promise a discount, capability, or guarantee in UI copy that the backend does not enforce. Keep internal architecture jargon off end-user screens.

---

## 2. Database, Migrations & Security

- **[L04 | YYYY-MM-DD | Migrations]** *Claim Prefix & Declare Deploy Order:* Claim the next unused timestamp in `ops/MIGRATION-PREFIXES.md` before creating a SQL migration file, and include `Deploy order: migration-first` (or `code-first`) in the PR body.
- **[L05 | YYYY-MM-DD | Secrets]** *Zero Static Fake Tokens or PEMs in Tests:* Never hardcode realistic token prefixes or static PEM key blocks in unit tests (secret scanners inspect full commit history). Generate test keys dynamically at runtime (e.g., `crypto.generateKeyPairSync` and `randomBytes`).
- **[L06 | YYYY-MM-DD | Auth]** *Validate Local Config Before Burning Single-Use Codes:* Always verify local signing keys and env config before exchanging single-use OAuth/auth codes with an external provider, and return `cache-control: no-store` on token endpoints.

---

## 3. Application, API & LLM Boundaries

- **[L07 | YYYY-MM-DD | Error Handling]** *No Silent Read Swallowing:* Avoid `.catch(() => null)` on database or JSON reads. Use explicit `try/catch` blocks that return typed errors so degraded reads are visible rather than silently masquerading as empty state.
- **[L08 | YYYY-MM-DD | LLM Safety]** *Strict Prompt Fence & Truncation Hygiene:* Keep LLM prompt builders decoupled from direct DB clients; pass plain sanitized strings inside explicit delimiter tags. When truncating strings before regex PII scrubbing, trim back to the last whitespace boundary so a split email or Bearer token cannot dodge redaction.
- **[L09 | YYYY-MM-DD | Routing]** *Register Every New Route Once:* Whenever adding a new static page route, update both the end-to-end route census and analytics screen registry in the same PR.

---

## 4. Multi-Agent Ops, Hygiene & Safety

- **[L10 | YYYY-MM-DD | Worktrees]** *Detached Builds & Zero Residue:* Build automated PRs in isolated detached temp worktrees (`/tmp/wt-<slug>`), push `HEAD:refs/heads/<branch>`, and remove the worktree immediately (`0` temp worktrees left on disk). Never modify a branch checked out by another active agent.
- **[L11 | YYYY-MM-DD | Sync]** *Zero-Token Handoff Bus:* After opening, curing, or closing a PR, append a 1-line receipt to `ops/handoffs.md` and run the local deterministic sync script (`$0` LLM tokens) so all other agents and dashboards see the update immediately.
- **[L12 | YYYY-MM-DD | Prod Boundary]** *Production Mutations Are Human-Hand-Only:* Never modify production environment variables or run production database migrations autonomously. Produce an exact copy-paste verification sheet for the human lead.
- **[L13 | YYYY-MM-DD | Context]** *Send Independent Reads Together:* Every turn sends the whole session again, so send reads that do not need each other's answer in one turn. Check: count turns that make exactly one read-only call (Read, `grep`, `cat`, `ls`), week over week; the count should fall.

---

## Retirement Ledger (Closed Classes Promoted to Code)

Move any mechanical rule here the day its lint, hook, or test lands on `main`, then remove it from the active sections above.

| Lesson ID | Bug Class | Enforcer (Lint / Hook / Test) | Date Retired |
|---|---|---|---|
| `L00` | Example: bare `<button>` elements bypassing design kit | `scripts/check-bare-press.mjs` in CI | `YYYY-MM-DD` |
