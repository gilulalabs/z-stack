---
name: z-seed-undo-sql
description: Write seed and undo SQL for a local or throwaway database that leaves nothing behind. Open before you write or run seed or undo SQL for tests or screenshots - one transaction, dry runs that really roll back, columns and foreign keys checked first, undo order with audit triggers, Supabase storage rows, and seeding the value a page gates on.
---

# z-seed-undo-sql: Seed and Undo SQL That Leaves Nothing Behind

**Local or throwaway databases only.** Never run a seed or an undo against production. These rules come from shared local databases (October to November 2026).

- **Run a seed as one transaction** (`begin;` ... `commit;`), so a failure leaves nothing behind. Give rows fresh ids with a prefix of your own on every re-run.
- **A dry run only rolls back if nothing inside it commits.** `begin; <seed>; <undo>; rollback;` breaks when a file carries its own `begin;` or `commit;`: the inner `commit` commits everything before it. Count them first with `grep -ciE '^\s*(begin|commit)\s*;' <file>` and strip them when you combine files. A "there is no transaction in progress" warning means a commit happened: look for leftovers.
- **Check every column and foreign-key value before the first run.** Read each column from the migrations on the current main branch, not from memory. Run `explain <statement>` for each statement on a local database. Then query each foreign-key value, because `explain` does not check values.
- **With an audit trigger, delete the audited rows first, then their audit rows.** The delete writes a new audit row, so deleting audit rows first leaves one behind. Match rows a trigger created under ids you did not choose by another column, such as the owner.
- **End every undo with a leftover count that must print `0`.**
- **Seeds and undos carry rows only:** no new tables, no schema changes.
- **On Supabase, never delete from `storage.objects` in SQL.** A storage trigger refuses it, the undo stops halfway and the seed rows stay. Insert the storage row with `on conflict do nothing` and leave it, or remove files through the storage API.
- **Seed the value the page gates on.** Find the condition the page checks, such as a role, a grant or a flag, then query that value on your seeded rows. A user who signs in fine but sees an empty page usually lacks it.
