---
name: z-proof-checks
description: Make a test, check or script tell the truth. Open before you claim a test proves a fix, break code on purpose to prove a test, run a check across many branches or pull requests, write a shell loop that reports pass or fail, or trust a watcher's silence.
---

# z-proof-checks: Checks That Tell the Truth

Each rule below comes from a false claim or lost hours in a multi-agent repo (October to November 2026).

## A test proves a fix only after you have seen it fail

- **Break the product line the test guards and watch the test go red.** Or run the new test on the parent commit, where the fix is absent, and see it fail there. A test that passes on both proves nothing.
- **Type-only edits never change what runs.** In TypeScript, `!`, `as` and type annotations are erased at build time. Treat a claim that a test catches a bug because of one as false until a red run shows it. Case: a review said `n + f.bytes!` turns a null sum into `NaN`; in JavaScript `n + null` is `n`, so the test guarded nothing.
- **A file you broke on purpose stays broken until the run ends.** While it is broken, commit nothing from that worktree: stage by path, never `git commit -a`, and check `git diff --stat` shows only your files. Case: `git commit -am` during a slow mutant run committed the broken line.
- **Restore a broken file from a copy you made, never with `git checkout --`.** Checkout also wipes your uncommitted fix. Copy the file aside first, restore by copy and compare checksums.
- **Gate a commit on the test's exit code, never on a `grep` of its output.** A matching line once let a red run commit.

## Make sure the test ran, on the code you think

- **Fetch is not checkout.** After fetching a pull request, check it out and print `git rev-parse HEAD`. Compare it with the pull request's head before any test. If your deliberate break shows nothing in `git diff --stat`, the edit missed: stop. Case: tests and mutants ran on the previous pull request's tree.
- **"Fails on main too" may mean nothing ran.** When a whole test file fails on both the branch and main, read its first error. `ERR_MODULE_NOT_FOUND` means no test in that file ran, the new ones included.
- **A file list that matches nothing can run everything.** Rewriting an empty list into `tests/` hands the runner the whole suite. Build lists with one path per line, print the count, and compare it with the number of test files the runner says it ran.
- **A guard that cannot fail is worse than none.** Check that the set a check scans is not empty, and treat `command not found` in a case's output as a failure. Case: after a refactor moved code into a new helper, a test that copied the old function out by `sed` passed for the wrong reason.
- **A stale `*.tsbuildinfo` after a big merge can pass code a clean run fails, and can grow `tsc` to tens of gigabytes.** Delete build info older than `HEAD`, or pass `--incremental false`, and run it under a memory limit.

## Shell status that tells the truth

- **Capture `rc=$?` on its own line, straight after the command.** Any `$(...)`, pipe or `echo` in between replaces `$?`. Never pipe a gate into `tail` under `set -e`. Case: a conflict sweep printed `rc=0` for 15 branches while 3 of them conflicted.
- **Read a gate's output in one call, then act in the next.** A gate printed beside the action it gates stops nothing. Chain them only when the gate exits non-zero on failure.
- **`git merge-tree --write-tree <main> <head>` takes two commits.** Exit `0` is clean and `1` is conflicts. Anything else is an error, never a conflict (`129` usage, `128` missing object). Before a loop over many heads, run `git cat-file -e <main>^{commit} || exit`. If every head comes back the same, debug one by hand before you report any.
- **Declare `local` for every variable in a shell helper, and never reuse a loop variable's name for a path you restore later.** A reused `$f` once copied a source file over another session's lock file.
- **`cp -r` keeps symbolic links, and writing into the copy writes through to the original.** Copy with `cp -rL`, and check `find <dir> -type l | wc -l` prints `0` before you write.
- **Replacing a script file does not change copies already running.** Bash has already read the loop it is in. Count the processes still running the old copy and say they keep the old rule until they restart.

## Read the thing, never a status

- **"Done", "passed" and "running" are claims until the pull request, file, row or picture shows it now.** Open the source.
- **Check the live head before acting on a list, a ledger or an evidence folder** (`git ls-remote origin refs/pull/<n>/head`). Evidence made on an older head proves nothing about the new one.
- **A watcher's silence is not "nothing happened".** After a restart, a resume or a context compaction, check the ground truth yourself. Test a check that prints nothing on its first run against a known positive before you trust it.
