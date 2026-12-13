# Card Context Line

Founders read cards fast and need to know, without opening logs, where the work fits, whether it had the right context, and whether it can collide with other open PRs. End every card with two lines, as the last two lines:

`Fits: Area (N%) · Goal: ... · Step X of Y · Unblocks: ...`
`Project · Model · Touched: ... · Overlap: ...`

## Rules
- If the work cannot be tied to a planned goal, write `Fits: Off-plan · <short reason>`. Never invent a goal.
- Never write `Overlap: none` without actually running `scripts/guard-pr.mjs` or checking `gh pr list --state open`.
- Plain words only. No commit hashes or raw branch names on these two lines.
