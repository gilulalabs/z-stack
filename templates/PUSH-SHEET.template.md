# Push Sheet: <short name of the change>

A production database change that a person runs by hand. Agents prepare this sheet and never run it.

- **Migration file:** `<path/to/migration.sql>`
- **Production target:** `<project or host name, exactly as the dry run prints it>`
- **Order:** `migration first` or `code first`. The migration goes first when new code reads what it adds. Code goes first when the migration removes something old code still reads.
- **Proven on:** `<local or throwaway database, and the result>`

Before writing the steps, compare the repo's migration list with the list production has applied (read-only). Stop if they differ in any way you cannot explain.

Each step does one thing and has four parts. Never put a key, password or token on this sheet, or ask for one back.

## Step 1: Dry run

- **WHERE:** <app or window, and folder; full `https://` link if it is a website>
- **COPY:**
  ```bash
  <exact dry-run command>
  ```
- **LOOK FOR:** the output names the production target above and lists only this migration. If it names another target, or none, stop.
- **SHARE BACK:** <the exact output lines to paste>

## Step 2: Apply

- **WHERE:** <app or window, and folder; full link if a website>
- **COPY:**
  ```bash
  <exact apply command>
  ```
- **LOOK FOR:** <what success shows, and what means stop>
- **SHARE BACK:** <exact lines, or "nothing">

## Step 3: Check it worked

- **WHERE:** <app or window, and folder; full link if a website>
- **COPY:**
  ```bash
  <exact read-only check>
  ```
- **LOOK FOR:** <the value or row that proves the change, and what means stop>
- **SHARE BACK:** <exact lines, or "nothing">

## Undo (only if something goes wrong)

- **WHERE:** <app or window, and folder; full link if a website>
- **COPY:**
  ```bash
  <exact undo command>
  ```
- **LOOK FOR:** <what a restored state shows>
- **SHARE BACK:** <exact lines>
