# z-stack Guardrails

1. **Plain-English founder cards:** Lead with customer outcome or decision stakes in everyday words. Fold paths, commands, and logs into `<details>`.
2. **Before/after visual proof on UI changes:** Real desktop (`1440px`) and mobile (`390px`) screenshots from the running app alongside the approved prototype.
3. **Mechanical pre-edit guard:** Before editing files, run `node scripts/guard-pr.mjs --files path/a,path/b` (`--pr <N>` or `--drain` when finishing existing PRs). Stop if it exits non-zero on a file overlap, held ruling, or area WIP cap. This copy exits non-zero on `--step`, `--journey-task` and `--repair`; a journey project runs its own guard with those flags.
4. **1-page Spec gate:** Non-trivial features require a filled `templates/FEATURE-SPEC-TEMPLATE.md` (user metric, prototype link, non-goals, 3-5 acceptance criteria, pivot signal) before code.
5. **Never push to production databases:** Production DB is read-only for agents; prepare a human-run push sheet with rollback steps instead.
6. **Never merge without human approval:** Every merge goes through an explicit merge card.
