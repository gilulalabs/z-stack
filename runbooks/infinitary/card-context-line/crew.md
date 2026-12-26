# Card Context Line

Founders read cards fast and need to know, without opening logs, what they are deciding, where the work fits and whether it can collide with other open PRs.

## Attention tag
Start the title of every decision card and note with the attention it needs from the founder. Judge by the founder's minutes, not the size of the work, and take the longer when torn. Merge cards carry no tag.
- `Quick`: one click or one sentence in under a minute, without reading code; at most one required question.
- `Review`: finished work or an answer to look at, 2 to 10 minutes.
- `Grill`: a conversation or product call, 10 minutes or more, which the founder batches.

## Decision cards
1. **Why:** at most 2 plain-English sentences on what is happening and why it matters.
2. **Options:** 2 or 3 real choices, each with one line on what it gets and what it costs. Mark one **(Recommended)** and say why in one sentence.
3. Always include an **Explain simpler** button beside the action buttons, giving a 3-sentence plain-English breakdown without choosing.
4. On a complex card, remind the founder they can press `R` or click `Chat` to question an option first.
5. When offering follow-ups, ask **when**, not whether: keep every worthwhile finding, give each a recommended time with a one-line reason, make that whole order one click, and name any finding you would drop.

## The last two lines of every card
`Fits: Area · Moves: number (this week's value) · Goal: ... · Step X of Y · Unblocks: ...`
`Project · Model (exact name + effort) · Touched: ... · Overlap: ...`

- Take the area, number and value from your planning board. An area with no number writes `Moves: none (reason)`.
- If the work cannot be tied to a planned goal, write `Fits: Off-plan · <short reason>`. Never invent a goal.
- If the board cannot be read, write `Fits: board unreadable (<error>)` and still write the second line.
- **Project:** the project and the computer it runs on.
- **Model:** the exact model name and effort that reached these conclusions.
- **Touched:** at most 3 plain-English items, or `nothing (read-only)`.
- **Overlap:** the result of `scripts/guard-pr.mjs` or `gh pr list --state open`. Never write `Overlap: none` without running one.
- Plain words only. No commit hashes or raw branch names on these two lines.
