# z-stack Guardrails

1. **Plain-English founder cards:** Lead with customer outcome or decision stakes in everyday words. Fold paths, commands, and logs into `<details>`. Give each hand step for the founder one action and four labelled parts:
   - **WHERE:** the app, window or website and the folder, with the full `https://` link to the exact page for a website.
   - **COPY:** one exact command or value, alone on its line.
   - **LOOK FOR:** what success shows, and what means stop.
   - **SHARE BACK:** exactly what to paste back, or "nothing".

   Put undo steps last, marked "only if something goes wrong". Never ask for a key, password or token.
2. **Before/after visual proof on UI changes:** Real desktop (`1440px`) and mobile (`390px`) screenshots from the running app alongside the approved prototype. When the founder names one thing to change, change only that and list anything else that moved.
3. **Mechanical pre-edit guard:** Before editing files, run `node scripts/guard-pr.mjs --files path/a,path/b` (`--pr <N>` or `--drain` when finishing existing PRs). Stop if it exits non-zero on a file overlap, held ruling, area WIP cap or, when `releaseLimits` is set, a release limit; with `releaseLimits.mainChecks` it also warns while a named check fails on `main`. A build waits only for an open PR editing the same file; `wipCaps.perArea` is the backstop, and the bundled default is `6`. Files listed in `overlapIgnore` (generated and index files) are exempt, and a renamed file counts under both its old and new path. This copy exits non-zero on `--step`, `--journey-task` and `--repair`; a journey project runs its own guard with those flags.
4. **1-page Spec gate:** Non-trivial features require a filled `templates/FEATURE-SPEC-TEMPLATE.md` (user metric, prototype link, non-goals, 3-5 acceptance criteria, pivot signal) before code.
5. **Never push to production databases:** Production DB is read-only for agents; prepare a human-run push sheet instead (`templates/PUSH-SHEET.template.md`): migration file, exact command, migration-first or code-first, a dry run that names production, a check and an undo.
6. **Never merge without human approval:** Every merge goes through an explicit merge card.
