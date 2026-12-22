# Rule Command: One Door to a Shared Model

When several agents edit one shared file (a floor plan, a layout, a schedule), hand edits collide, a bad edit lands silently, and nobody can say afterwards who broke what. This template puts the file behind one command: Rung 1 of the enforcement ladder (a single data door) for state that agents share.

Agents change the model only through [`scripts/rule-command.mjs`](../../scripts/rule-command.mjs):

| Verb | What it does |
|---|---|
| `info` | Rules, owners, items, runs and length per system, who is done, and each agent's tries and refusals counted from the log. `{"id": "..."}` shows one object and its clashes. |
| `list` | Items and runs, all or `{"system": "gas"}`. |
| `place` | Puts an item at a point, with optional connection ports per system. |
| `route` | Lays a run: a path of points from one item's port to another's. |
| `remove` | Takes out an item or run the agent owns. |
| `check` | Re-checks every rule and lists clashes and loose ends. Exits 1 while anything is open. |
| `done` | Marks the agent's systems finished. Refused while any problem of its own is open. |

## The Contract

- **A rule break is refused and changes nothing.** The call exits `1` with `{"ok":false,"rule":"...","reason":"..."}` and the model file stays byte-for-byte as it was. The reason names the fix.
- **Every try is logged.** Each call, reads, refusals and malformed calls included, appends one line to `run_log.jsonl`: `ts`, `agent`, `verb`, `args`, `ok`, plus `rule` and `reason` when refused. Accepted writes appear in the order they landed, so the log replays the run.
- **Parallel agents never lose each other's writes.** A write holds `model.json.lock` and replaces the model with an atomic rename. A lock left by a writer that exited is cleared on the next write.
- **Exit codes:** `0` accepted or clean, `1` refused or problems found, `2` bad call (unknown verb, missing `--agent`, malformed JSON).
- **Proof:** `node --test test/rule-command.test.mjs` lays a deliberate clash and five deliberate rule breaks against the example house.

## Rules (`rules.json`)

- `systems.<name>.owner`: the only agent that may change that system (its lane). `minSlope`: every segment must fall at least this fraction toward the run's `to` item (`0.02` is 2%).
- `priority`: highest first. In a clash, the lower system's run is the one that moves.
- `clearance.defaultMm`: runs of different systems closer than this are a clash, which `check` reports. `pairs` override it per pair; `"*"` matches any system and an exact pair wins. `"refuse": true` turns a pair's clearance into a rule break that `route` refuses. Clearance is measured between runs, so an item set too close to another system's run is caught when the run to it is routed.
- `keepOut`: zone kinds a system may not enter (`"systems": "*"` for every system).

## Model (`model.json`)

- Set `bounds` and `zones` (boxes with `id`, `kind`, `min`, `max`) by hand once, before agents start. After that only the command writes the file.
- An item is `{"id", "system", "at": [x, y, z], "ports": {"gas": [x, y, z]}, "needs": ["power"]}`. It needs a run of its own system, of each port's system and of each `needs` entry; `check` lists a missing one as a loose end for that system's owner.
- A run is `{"id", "system", "from", "to", "path": [[x, y, z], ...]}`. The path starts at `from`'s port for that system (its `at` when it has none) and ends at `to`'s.
- Running along a zone's face does not count as entering it, so runs may hug a wall or a door frame.

## Start

```bash
mkdir -p ops/model
cp templates/rule-command/model.example.json ops/model/model.json
cp templates/rule-command/rules.example.json ops/model/rules.json
node scripts/rule-command.mjs info --agent setup --model ops/model/model.json
```

`rules.json` and `run_log.jsonl` default to the model's folder; `--rules` and `--log` move them.

## Brief to Paste for Each Agent

```text
You are <agent>. You own <systems>. The shared model is ops/model/model.json.
Never open or edit the model, its rules or its log by hand. Change the model only with:
  node scripts/rule-command.mjs <verb> --agent <agent> --model ops/model/model.json '<one JSON object>'
Verbs: info, list, place, route, remove, check, done.
A refusal names the rule and the reason: change your call, never the files.
Round 0: place your items only. Round 1: route your systems; list shows what the others placed.
Later rounds: run check and fix only the clashes where you are the mover and the loose ends you own.
When check shows nothing of yours, run done.
```

## Running the Rounds

Round 0 places, round 1 routes, then each round runs `check` and sends every agent only its own problems. Stop when `check` exits `0`, or after 6 rounds. If anything is still open after the last round, report it rather than hiding it. Every number in a report comes from the log: `info` counts tries and refusals per agent, and lengths per system.

## The Example

`model.example.json` is the shell of a one-room 10 x 8 m house and `rules.example.json` sets four agents (plumbing, gas, hvac, electrical) to lay its pipes, ducts and cables: gas stays out of the floor and ceiling voids and 100 mm from power, sewer falls 2%, and nothing crosses a door, a window or the open air of the room. The numbers are illustrative, adapted from a public concept prompt, and are not a building code: a licensed engineer checks any real design.
