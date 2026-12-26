# Contract: `<what the parts add up to>`

Fill this in before any builder starts. It is the one file parallel agents share (Failure Mode 10 in [`CIRCUIT-BREAKERS.md`](../CIRCUIT-BREAKERS.md)). Pattern from [Meng To's Andon build video](https://youtu.be/aSYzO2FGMpU).

## Parts and owners

One owner per file. Two agents editing one file overwrite or block each other.

| Part | Owner (agent or branch) | Files it owns |
|---|---|---|
| `<part A>` | `<agent>` | `<paths>` |
| `<part B>` | `<agent>` | `<paths>` |

## Messages between parts

List every call, event and shared record that crosses from one part to another, by its exact name. A name left out gets invented twice.

| Name | From | To | Fields (type, unit) | Reply | If it fails |
|---|---|---|---|---|---|
| `lamp.set` | screen | device bridge | `id` string, `level` integer 0-100 | `lamp.state` with `id`, `level` | screen keeps the last confirmed level |

Replace the example row. Give each message one example payload that the sender's and the receiver's tests both load, so the two sides cannot each pass against their own idea of it.

```json
{ "name": "lamp.set", "id": "desk", "level": 40 }
```

## Changing the contract

Edit this file first, then the code. A message changed only in code breaks the other side while each side's tests stay green.

## Requests between owners

A part that needs something from another writes it here and does not edit the other's files.

| Date | From | Asks | Needs | Answer |
|---|---|---|---|---|

## Done

- [ ] Every message above has its example payload loaded by both sides' tests
- [ ] One pass over the whole journey with all parts together
