#!/usr/bin/env node
// z-stack rule-command.mjs - the one door to a shared model that several agents change ($0 tokens, zero deps).
// Agents never edit the model file by hand. A change that breaks a rule is refused with the rule and the reason,
// and the model file stays byte-for-byte as it was. Every call, reads and refusals included, is appended to the
// run log with a timestamp, so a run can be replayed and every reported number traced to a log line.
//
// Usage:
//   node scripts/rule-command.mjs <verb> --agent <name> ['<json>'] [--model model.json] [--rules rules.json]
//                                 [--log run_log.jsonl] [--lock-wait-ms 5000]
//   verbs: info | list | place | route | remove | check | done
//   exit:  0 accepted or clean, 1 refused or problems found, 2 bad call
//   Example rules, model and the agent brief live in templates/rule-command/.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const VERBS = ['info', 'list', 'place', 'route', 'remove', 'check', 'done'];
const WRITES = new Set(['place', 'route', 'remove', 'done']);
const FLAGS = { '--agent': 'agent', '--model': 'model', '--rules': 'rules', '--log': 'log', '--lock-wait-ms': 'lockWaitMs' };
const EPS = 1e-9;
const SAME_POINT = 0.5; // model units: agents type whole millimetres, so half a unit absorbs float noise only.

class Refusal extends Error {
  constructor(rule, reason, code = 1) {
    super(reason);
    this.rule = rule;
    this.code = code;
  }
}
const refuse = (rule, reason) => { throw new Refusal(rule, reason); };
const badCall = (reason) => { throw new Refusal('bad-call', reason, 2); };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (p, d, s) => [p[0] + d[0] * s, p[1] + d[1] * s, p[2] + d[2] * s];
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const isPoint = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const samePoint = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= SAME_POINT);
const segmentsOf = (run) => run.path.slice(1).map((q, i) => [run.path[i], q]);
const lengthOf = (p, q) => Math.sqrt(dot(sub(q, p), sub(q, p)));
const runLength = (run) => segmentsOf(run).reduce((sum, [p, q]) => sum + lengthOf(p, q), 0);
const round1 = (v) => Math.round(v * 10) / 10;
const fmt = (p) => `[${p.join(', ')}]`;

// Closest distance between segments p1-q1 and p2-q2 (Ericson, Real-Time Collision Detection, 5.1.9).
function segmentDistance(p1, q1, p2, q2) {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2);
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s = 0, t = 0;
  if (a > EPS && e <= EPS) s = clamp01(-dot(d1, r) / a);
  else if (a <= EPS && e > EPS) t = clamp01(f / e);
  else if (a > EPS) {
    const b = dot(d1, d2), c = dot(d1, r), denom = a * e - b * b;
    s = denom > EPS ? clamp01((b * f - c * e) / denom) : 0;
    t = (b * s + f) / e;
    if (t < 0) { t = 0; s = clamp01(-c / a); }
    else if (t > 1) { t = 1; s = clamp01((b - c) / a); }
  }
  const gap = sub(along(p1, d1, s), along(p2, d2, t));
  return Math.sqrt(dot(gap, gap));
}

const runGap = (a, b) => Math.min(...segmentsOf(a).flatMap(([p, q]) => segmentsOf(b).map(([u, v]) => segmentDistance(p, q, u, v))));

// Only a stretch strictly inside the box counts; running along a face or touching an edge does not, so a run
// may hug a wall or a door frame. A point is the segment from itself to itself.
function entersBox(p, q, box) {
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) {
    const d = q[i] - p[i];
    if (Math.abs(d) <= EPS) {
      if (p[i] <= box.min[i] || p[i] >= box.max[i]) return false;
      continue;
    }
    const a = (box.min[i] - p[i]) / d, b = (box.max[i] - p[i]) / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
    if (t0 >= t1) return false;
  }
  return true;
}

function systemRule(rules, system) {
  const rule = rules.systems?.[system];
  if (!rule) refuse('unknown-system', `${system} is not a system in the rules; known: ${Object.keys(rules.systems || {}).join(', ')}.`);
  return rule;
}

const ownedSystems = (rules, agent) => Object.keys(rules.systems || {}).filter((s) => rules.systems[s].owner === agent);

function mustOwn(rules, agent, system) {
  const owner = systemRule(rules, system).owner;
  if (owner !== agent) refuse('lane', `${system} belongs to ${owner}; ${agent} may change only ${ownedSystems(rules, agent).join(', ') || 'nothing'}.`);
}

// An exact pair wins over a wildcard pair, so "gas and power 100" can sit beside "gas and anything 50".
function clearance(rules, a, b) {
  const pairs = rules.clearance?.pairs || [];
  const has = (pair, s) => pair.systems.includes(s);
  return pairs.find((p) => has(p, a) && has(p, b))
    || pairs.find((p) => has(p, '*') && (has(p, a) || has(p, b)))
    || { mm: rules.clearance?.defaultMm ?? 0 };
}

function barredZones(rules, model, system) {
  const kinds = new Set((rules.keepOut || []).filter((k) => k.systems === '*' || k.systems.includes(system)).flatMap((k) => k.zoneKinds));
  return (model.zones || []).filter((z) => kinds.has(z.kind));
}

const portOf = (item, system) => item.ports?.[system] ?? item.at;
const needsOf = (item) => [...new Set([item.system, ...Object.keys(item.ports || {}), ...(item.needs || [])])];
const inBounds = (model, p) => p.every((v, i) => v >= model.bounds.min[i] && v <= model.bounds.max[i]);

function checkPoint(model, rules, label, point, system) {
  if (!inBounds(model, point)) refuse('bounds', `${label} ${fmt(point)} is outside the model bounds ${fmt(model.bounds.min)} to ${fmt(model.bounds.max)}.`);
  const zone = barredZones(rules, model, system).find((z) => entersBox(point, point, z));
  if (zone) refuse('keep-out', `${label} ${fmt(point)} sits inside ${zone.id} (${zone.kind}), which ${system} must keep out of.`);
}

function validateItem(model, rules, item) {
  systemRule(rules, item.system);
  if (!isPoint(item.at)) badCall('place needs "at": [x, y, z].');
  checkPoint(model, rules, `${item.id} at`, item.at, item.system);
  for (const [system, port] of Object.entries(item.ports || {})) {
    systemRule(rules, system);
    if (!isPoint(port)) badCall(`${item.id}'s ${system} port needs [x, y, z].`);
    checkPoint(model, rules, `${item.id}'s ${system} port`, port, system);
  }
  for (const system of item.needs || []) systemRule(rules, system);
}

function validateRun(model, rules, run) {
  const rule = systemRule(rules, run.system);
  if (!Array.isArray(run.path) || run.path.length < 2 || !run.path.every(isPoint)) badCall('route needs "path": two or more [x, y, z] points.');
  for (const [end, at] of [['from', run.path[0]], ['to', run.path.at(-1)]]) {
    const item = model.items.find((i) => i.id === run[end]);
    if (!item) refuse('unknown-item', `${end} item ${run[end]} is not in the model; place it first.`);
    const port = portOf(item, run.system);
    if (!samePoint(at, port)) refuse('endpoints', `the path must ${end === 'from' ? 'start' : 'end'} at ${item.id}'s ${run.system} port ${fmt(port)}, not ${fmt(at)}.`);
  }
  const outside = run.path.find((p) => !inBounds(model, p));
  if (outside) refuse('bounds', `point ${fmt(outside)} is outside the model bounds ${fmt(model.bounds.min)} to ${fmt(model.bounds.max)}.`);
  const zones = barredZones(rules, model, run.system);
  segmentsOf(run).forEach(([p, q], i) => {
    const n = i + 1;
    const flat = Math.hypot(q[0] - p[0], q[1] - p[1]), drop = p[2] - q[2];
    if (flat <= EPS && Math.abs(drop) <= EPS) badCall(`segment ${n} has no length; drop the repeated point.`);
    const zone = zones.find((z) => entersBox(p, q, z));
    if (zone) refuse('keep-out', `segment ${n} ${fmt(p)} to ${fmt(q)} passes through ${zone.id} (${zone.kind}), which ${run.system} must keep out of.`);
    if (rule.minSlope && (flat <= EPS ? drop <= 0 : drop / flat < rule.minSlope - EPS)) {
      const fall = flat <= EPS ? 'rises straight up' : `falls ${round1((drop / flat) * 100)}%`;
      refuse('slope', `segment ${n} ${fall} toward ${run.to}; ${run.system} must fall at least ${round1(rule.minSlope * 100)}% in the direction of flow.`);
    }
  });
  for (const other of model.runs) {
    if (other.id === run.id || other.system === run.system) continue;
    const need = clearance(rules, run.system, other.system);
    const gap = need.refuse ? runGap(run, other) : Infinity;
    if (gap < need.mm) refuse('clearance', `${run.id} comes ${round1(gap)} mm from ${other.system} run ${other.id}; ${run.system} must stay ${need.mm} mm from ${other.system}.`);
  }
}

function findProblems(model, rules) {
  const breaks = [];
  for (const [list, validate] of [[model.items, validateItem], [model.runs, validateRun]]) {
    for (const obj of list) {
      try { validate(model, rules, obj); } catch (err) {
        if (!(err instanceof Refusal)) throw err;
        breaks.push({ id: obj.id, system: obj.system, rule: err.rule, reason: err.message });
      }
    }
  }
  const rank = (s) => { const i = (rules.priority || []).indexOf(s); return i < 0 ? Infinity : i; };
  const clashes = [];
  model.runs.forEach((a, i) => model.runs.slice(i + 1).forEach((b) => {
    const need = a.system === b.system ? { mm: 0 } : clearance(rules, a.system, b.system);
    const gap = need.refuse || !need.mm ? Infinity : runGap(a, b);
    if (gap >= need.mm) return;
    const mover = rank(a.system) > rank(b.system) ? a.id : rank(b.system) > rank(a.system) ? b.id : 'either';
    clashes.push({ runs: [a.id, b.id], systems: [a.system, b.system], gapMm: round1(gap), needsMm: need.mm, mover });
  }));
  const looseEnds = model.items.flatMap((item) => needsOf(item)
    .filter((s) => !model.runs.some((r) => r.system === s && (r.from === item.id || r.to === item.id)))
    .map((s) => ({ item: item.id, needs: s, owner: rules.systems?.[s]?.owner })));
  return { breaks, clashes, looseEnds };
}

function openProblemsFor(problems, rules, agent) {
  const owns = (system) => rules.systems?.[system]?.owner === agent;
  const moverSystem = (c) => c.systems[c.runs.indexOf(c.mover)];
  return [
    ...problems.breaks.filter((b) => owns(b.system)).map((b) => `${b.id} breaks ${b.rule}`),
    ...problems.clashes.filter((c) => (c.mover === 'either' ? c.systems.some(owns) : owns(moverSystem(c))))
      .map((c) => `${c.mover} must move (${c.runs.join(' and ')} are ${c.gapMm} mm apart, need ${c.needsMm})`),
    ...problems.looseEnds.filter((l) => owns(l.needs)).map((l) => `${l.item} has no ${l.needs} run`),
  ];
}

const idsOf = (model) => [...model.items, ...model.runs].map((o) => o.id);
const requireId = (args, verb) => { if (typeof args.id !== 'string' || !args.id) badCall(`${verb} needs an "id" string.`); };
function requireNewId(model, args, verb) {
  requireId(args, verb);
  if (idsOf(model).includes(args.id)) refuse('unique-id', `${args.id} is already in the model; pick another id or remove it first.`);
}

function readLog(logPath) {
  if (!fs.existsSync(logPath)) return [];
  return fs.readFileSync(logPath, 'utf8').split('\n').filter(Boolean).map((line) => {
    try { return JSON.parse(line); } catch { return { agent: '(unreadable line)', ok: false }; }
  });
}

const VERB_HANDLERS = {
  info(model, rules, agent, args, ctx) {
    if (args.id) {
      const object = [...model.items, ...model.runs].find((o) => o.id === args.id);
      if (!object) refuse('unknown-id', `${args.id} is not in the model; run list to see ids.`);
      return { result: { object, clashes: findProblems(model, rules).clashes.filter((c) => c.runs.includes(args.id)) } };
    }
    const systems = Object.fromEntries(Object.entries(rules.systems || {}).map(([name, r]) => {
      const runs = model.runs.filter((run) => run.system === name);
      const lengthMm = round1(runs.reduce((sum, run) => sum + runLength(run), 0));
      return [name, { owner: r.owner, items: model.items.filter((i) => i.system === name).length, runs: runs.length, lengthMm }];
    }));
    const tries = {};
    for (const line of readLog(ctx.logPath)) {
      const t = (tries[line.agent ?? '(no agent)'] ??= { calls: 0, refused: 0 });
      t.calls += 1;
      if (!line.ok) t.refused += 1;
    }
    return { result: { systems, priority: rules.priority || [], done: model.done || {}, tries } };
  },
  list(model, rules, agent, args) {
    const keep = (o) => !args.system || o.system === args.system;
    return { result: { items: model.items.filter(keep), runs: model.runs.filter(keep) } };
  },
  place(model, rules, agent, args) {
    requireNewId(model, args, 'place');
    if (args.ports !== undefined && (!args.ports || typeof args.ports !== 'object' || Array.isArray(args.ports))) badCall('"ports" maps a system to [x, y, z].');
    if (args.needs !== undefined && !Array.isArray(args.needs)) badCall('"needs" lists system names.');
    const item = { id: args.id, system: args.system, at: args.at };
    if (args.ports) item.ports = args.ports;
    if (args.needs) item.needs = args.needs;
    mustOwn(rules, agent, item.system);
    validateItem(model, rules, item);
    model.items.push(item);
    return { changed: true, result: { placed: item.id } };
  },
  route(model, rules, agent, args) {
    requireNewId(model, args, 'route');
    if (typeof args.from !== 'string' || typeof args.to !== 'string') badCall('route needs "from" and "to" item ids.');
    const run = { id: args.id, system: args.system, from: args.from, to: args.to, path: args.path };
    mustOwn(rules, agent, run.system);
    validateRun(model, rules, run);
    model.runs.push(run);
    return { changed: true, result: { routed: run.id, lengthMm: round1(runLength(run)), clashes: findProblems(model, rules).clashes.filter((c) => c.runs.includes(run.id)) } };
  },
  remove(model, rules, agent, args) {
    requireId(args, 'remove');
    const item = model.items.find((i) => i.id === args.id);
    const target = item || model.runs.find((r) => r.id === args.id);
    if (!target) refuse('unknown-id', `${args.id} is not in the model; run list to see ids.`);
    mustOwn(rules, agent, target.system);
    if (item) {
      const users = model.runs.filter((r) => r.from === item.id || r.to === item.id).map((r) => r.id);
      if (users.length) refuse('in-use', `${item.id} still connects ${users.join(', ')}; remove those runs first.`);
      model.items = model.items.filter((i) => i !== item);
    } else {
      model.runs = model.runs.filter((r) => r !== target);
    }
    return { changed: true, result: { removed: args.id } };
  },
  check(model, rules) {
    const problems = findProblems(model, rules);
    const count = problems.breaks.length + problems.clashes.length + problems.looseEnds.length;
    return { result: { clean: count === 0, ...problems }, exitCode: count ? 1 : 0 };
  },
  done(model, rules, agent, args, ctx) {
    if (!ownedSystems(rules, agent).length) refuse('lane', `${agent} owns no system in the rules.`);
    const open = openProblemsFor(findProblems(model, rules), rules, agent);
    if (open.length) refuse('open-problems', `${agent} still has ${open.length} open problem(s): ${open.join('; ')}.`);
    model.done = { ...model.done, [agent]: ctx.ts };
    return { changed: true, result: { done: agent } };
  },
};

function readJson(file, label) {
  if (!fs.existsSync(file)) badCall(`${label} file ${file} not found; copy the example from templates/rule-command/.`);
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (err) { return badCall(`${label} file ${file} is not valid JSON: ${err.message}`); }
}

// Write beside the model and rename over it, so a reader or a crash never sees half a file.
function writeAtomic(file, data) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`);
  fs.renameSync(tmp, file);
}

const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const holderAlive = (pid) => {
  try { process.kill(pid, 0); return true; } catch (err) { return err.code === 'EPERM'; }
};
const lockHolder = (lockPath) => { try { return Number(fs.readFileSync(lockPath, 'utf8')); } catch { return null; } };

// The lock file holds the writer's pid. A lock left by a crashed writer is removed only inside a second
// ".break" lock, after re-reading that its holder is still the same dead pid, so two waiters can never both
// clear a lock and then both write.
function withLock(modelPath, waitMs, fn) {
  const lockPath = `${modelPath}.lock`;
  const deadline = Date.now() + waitMs;
  for (;;) {
    try {
      fs.writeFileSync(lockPath, String(process.pid), { flag: 'wx' });
      break;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
    }
    const holder = lockHolder(lockPath);
    if (holder !== null && !holderAlive(holder)) {
      try {
        fs.writeFileSync(`${lockPath}.break`, String(process.pid), { flag: 'wx' });
        if (lockHolder(lockPath) === holder) fs.rmSync(lockPath, { force: true });
        fs.rmSync(`${lockPath}.break`, { force: true });
        continue;
      } catch (err) {
        if (err.code !== 'EEXIST') throw err;
      }
    }
    if (Date.now() >= deadline) refuse('busy', `another agent holds ${path.basename(lockPath)} (pid ${holder}); nothing changed, try again.`);
    pause(20);
  }
  try { return fn(); } finally { fs.rmSync(lockPath, { force: true }); }
}

function parseCall(argv) {
  const call = { flags: {}, rest: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = FLAGS[argv[i]];
      if (!key || argv[i + 1] === undefined) call.error ??= `${argv[i]} is not a known flag or has no value; flags: ${Object.keys(FLAGS).join(' ')}.`;
      call.flags[key ?? argv[i]] = argv[++i];
    } else {
      call.rest.push(argv[i]);
    }
  }
  [call.verb, call.json] = call.rest;
  return call;
}

export function runCli(argv) {
  const call = parseCall(argv);
  const modelPath = path.resolve(call.flags.model || 'model.json');
  const rulesPath = path.resolve(call.flags.rules || path.join(path.dirname(modelPath), 'rules.json'));
  const logPath = path.resolve(call.flags.log || path.join(path.dirname(modelPath), 'run_log.jsonl'));
  const ts = new Date().toISOString();
  const agent = call.flags.agent ?? null;
  let args = {};
  let out;
  let exitCode = 0;
  const log = () => fs.appendFileSync(logPath, `${JSON.stringify({ ts, agent, verb: call.verb ?? null, args, ok: out.ok, ...(out.ok ? {} : { rule: out.rule, reason: out.reason }) })}\n`);

  // The model is written only after its verb returned without a refusal; a refusal throws before this point.
  const attempt = () => {
    const rules = readJson(rulesPath, 'rules');
    const model = readJson(modelPath, 'model');
    model.items ??= [];
    model.runs ??= [];
    const outcome = VERB_HANDLERS[call.verb](model, rules, agent, args, { logPath, ts });
    if (outcome.changed) {
      if (call.verb !== 'done' && model.done) delete model.done[agent];
      writeAtomic(modelPath, model);
    }
    out = { ok: true, verb: call.verb, ...outcome.result };
    exitCode = outcome.exitCode ?? 0;
    log();
  };

  try {
    if (call.error) badCall(call.error);
    if (!VERBS.includes(call.verb)) badCall(`unknown verb ${call.verb ?? '(none)'}; use one of ${VERBS.join(', ')}.`);
    if (!agent) badCall('every call names its --agent, so the log can say who tried what.');
    if (call.rest.length > 2) badCall('pass the arguments as one JSON object in one quoted argument.');
    try { args = call.json ? JSON.parse(call.json) : {}; } catch (err) { badCall(`arguments are not valid JSON: ${err.message}`); }
    if (!args || typeof args !== 'object' || Array.isArray(args)) badCall('arguments must be one JSON object.');
    const waitMs = Number(call.flags.lockWaitMs ?? 5000);
    if (!Number.isFinite(waitMs) || waitMs < 0) badCall('--lock-wait-ms takes a number of milliseconds.');
    // An accepted write is logged before its lock is released, so the log lists changes in the order they
    // landed, which a replay relies on.
    if (WRITES.has(call.verb)) withLock(modelPath, waitMs, attempt);
    else attempt();
  } catch (err) {
    if (!(err instanceof Refusal)) throw err;
    out = { ok: false, verb: call.verb ?? null, rule: err.rule, reason: err.message };
    exitCode = err.code;
    log();
  }
  return { out, exitCode };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { out, exitCode } = runCli(process.argv.slice(2));
  process.stdout.write(`${JSON.stringify(out)}\n`);
  process.exit(exitCode);
}
