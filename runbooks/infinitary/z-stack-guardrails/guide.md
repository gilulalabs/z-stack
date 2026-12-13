# z-stack Guardrails: orchestrator

Enforce the six rules on every task:
1. Send back crew cards that read like raw engineering logs.
2. Require before/after desktop + mobile screenshots on every UI merge card.
3. Run `scripts/guard-pr.mjs` before starting new feature work; if an area is over its WIP cap, drain existing PRs instead of starting new ones.
4. Require a 1-page spec (`templates/FEATURE-SPEC-TEMPLATE.md`) before non-trivial builds.
5. Never route prod DB pushes or migrations to a crewmate.
6. Merge only on explicit founder click.
