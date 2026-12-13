# Fleet Bridge (read-only): crewmate

Inspect external sessions running on the host without modifying them.

## Allowed read-only commands
- `herdr agent list` (live working/blocked/idle/done state across all panes)
- `herdr agent read <pane_id>` (last screen of a session)
- `gh pr list --state open --limit 150 --json number,title,headRefName,isDraft,files`
- `node scripts/guard-pr.mjs --ttl` (48h PR drain list)

## Forbidden in Stage 1
Never run `herdr agent prompt`, `send-keys`, `start`, `rename`, `focus`, or `attach`. Summarize findings in plain English without dumping raw terminal logs.
