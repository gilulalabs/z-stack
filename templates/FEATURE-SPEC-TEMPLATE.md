# Feature Spec (1-Page Gate - Required Before Code)

> Keep this under 1 page. If it takes 5 pages, split it into two specs. Link this spec on the issue/ticket before any agent writes code.

- **Status:** `DRAFT` | `APPROVED` | `IN PROGRESS` | `SHIPPED` | `ARCHIVED`
- **Area / Domain:** `____`
- **Issue / Milestone:** `____`
- **Owner / Agent Seat:** `____`

## 1. User Problem & Target Metric
- **Who is stuck today and why:** *(2 plain sentences, no engineering jargon.)*
- **Which user-funnel number this moves:** `Onboarding / activation` · `Day-7 retention` · `Paid conversion` · `Reliability (0 errors)`

## 2. Approved Visual Target (Required for Any UI Change)
- **Prototype / Mockup Link:** `____` *(or `Non-UI change`)*
- **Before/after screenshots required at:** `1440px` desktop + `390px` mobile

## 3. Non-Goals (Out of Scope)
- Explicitly list 2-3 things this PR must **NOT** touch (prevents scope creep and multi-agent file collisions):
  - Does not touch: `____`
  - Does not change DB schema / prod migrations: `yes / no` *(if migration needed, attach rollback plan + local proof; human executes prod push)*

## 4. Acceptance Criteria (3-5 Plain User Journeys)
1. **Given** `...`, **when** the user `...`, **then** `...`
2. **Given** `...`, **when** the user `...`, **then** `...`
3. **Given** `...`, **when** the user `...`, **then** `...`

## 5. Pivot / Kill Signal
- **How we verify it worked with real users (within 7 days of launch):** `____`
- **What signal tells us to change direction or cut it:** `____`

## 6. Mechanical Pre-Edit Check (Run Before First Edit)
```bash
node scripts/guard-pr.mjs --files <comma-separated-paths> --area <area>
```
- Open-PR overlap check passed (`0` blocks)
- Held-path ruling check passed (`0` blocks)
- Area WIP cap check passed (or `--drain` / `--pr <N>` for finishing existing work)
