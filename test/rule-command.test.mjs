// Intent: the contract in templates/rule-command/README.md. Agents change the shared model only through
// scripts/rule-command.mjs; a clash is reported with the lower-priority run as the one to move; a rule break is
// refused with its reason and leaves the model file byte-for-byte unchanged; every try is logged.
// Fixture: the template's own example house and rules, copied into a fresh folder per test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = path.join(root, 'scripts', 'rule-command.mjs');
const templateDir = path.join(root, 'templates', 'rule-command');

function house(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rule-command-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const modelPath = path.join(dir, 'model.json');
  fs.copyFileSync(path.join(templateDir, 'model.example.json'), modelPath);
  fs.copyFileSync(path.join(templateDir, 'rules.example.json'), path.join(dir, 'rules.json'));
  const call = (argv) => {
    const res = spawnSync(process.execPath, [script, ...argv, '--model', modelPath], { encoding: 'utf8' });
    return { code: res.status, out: JSON.parse(res.stdout) };
  };
  const rc = (agent, verb, args, ...extra) => call([verb, '--agent', agent, ...(args ? [JSON.stringify(args)] : []), ...extra]);
  const accept = (agent, verb, args) => {
    const res = rc(agent, verb, args);
    assert.equal(res.code, 0, `${agent} ${verb} ${args?.id} was refused: ${res.out.reason}`);
    return res.out;
  };
  const modelBytes = () => fs.readFileSync(modelPath, 'utf8');
  const logLines = () => fs.readFileSync(path.join(dir, 'run_log.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  return { modelPath, call, rc, accept, modelBytes, logLines };
}

// A cold-water line along the west and north walls at 300 mm, a sink on the north wall, and a power panel and
// fridge outlet that electrical still has to connect.
function kitchen(h) {
  h.accept('plumbing', 'place', { id: 'water-main', system: 'water', at: [150, 4000, 300] });
  h.accept('plumbing', 'place', { id: 'sink', system: 'water', at: [8000, 7850, 850] });
  h.accept('plumbing', 'route', { id: 'cold-sink', system: 'water', from: 'water-main', to: 'sink', path: [[150, 4000, 300], [150, 7850, 300], [8000, 7850, 300], [8000, 7850, 850]] });
  h.accept('electrical', 'place', { id: 'panel', system: 'power', at: [150, 7000, 1500] });
  h.accept('electrical', 'place', { id: 'fridge-outlet', system: 'power', at: [6000, 7850, 600] });
}
const powerFridge = (path) => ({ id: 'power-fridge', system: 'power', from: 'panel', to: 'fridge-outlet', path });
const POWER_AT_310 = powerFridge([[150, 7000, 1500], [150, 7000, 310], [150, 7850, 310], [6000, 7850, 310], [6000, 7850, 600]]);
const POWER_AT_600 = powerFridge([[150, 7000, 1500], [150, 7000, 600], [150, 7850, 600], [6000, 7850, 600]]);

test('a deliberate clash is reported with the lower-priority run as the mover, and done waits for it', (t) => {
  const h = house(t);
  kitchen(h);
  // Power laid at 310 mm runs 10 mm above the 300 mm water line; the rules ask 25 mm and rank water above power.
  const clash = { runs: ['cold-sink', 'power-fridge'], systems: ['water', 'power'], gapMm: 10, needsMm: 25, mover: 'power-fridge' };

  assert.deepEqual(h.accept('electrical', 'route', POWER_AT_310).clashes, [clash]);

  const check = h.rc('electrical', 'check');
  assert.equal(check.code, 1);
  assert.deepEqual(check.out, { ok: true, verb: 'check', clean: false, breaks: [], clashes: [clash], looseEnds: [] });

  const early = h.rc('electrical', 'done');
  assert.equal(early.code, 1);
  assert.equal(early.out.rule, 'open-problems');
  assert.equal(early.out.reason, 'electrical still has 1 open problem(s): power-fridge must move (cold-sink and power-fridge are 10 mm apart, need 25).');
  assert.equal(h.rc('plumbing', 'done').code, 0, 'water outranks power, so the clash is not plumbing\'s to fix');

  h.accept('electrical', 'remove', { id: 'power-fridge' });
  assert.deepEqual(h.accept('electrical', 'route', POWER_AT_600).clashes, []);
  const after = h.rc('electrical', 'check');
  assert.equal(after.code, 0);
  assert.equal(after.out.clean, true);
  assert.equal(h.rc('electrical', 'done').code, 0);
});

test('a rule break is refused with its reason, changes nothing and is logged', async (t) => {
  const h = house(t);
  kitchen(h);
  h.accept('electrical', 'route', POWER_AT_600);
  h.accept('gas', 'place', { id: 'gas-meter', system: 'gas', at: [9850, 500, 900] });
  h.accept('gas', 'place', { id: 'stove', system: 'gas', at: [5000, 7850, 900] });
  h.accept('plumbing', 'place', { id: 'shower-drain', system: 'sewer', at: [9000, 2000, -50] });
  h.accept('plumbing', 'place', { id: 'sewer-exit', system: 'sewer', at: [150, 4000, -290] });

  const breaks = [
    {
      name: 'a gas run laid 60 mm above the 600 mm power line',
      agent: 'gas', verb: 'route',
      args: { id: 'gas-stove', system: 'gas', from: 'gas-meter', to: 'stove', path: [[9850, 500, 900], [9850, 500, 2400], [9850, 7850, 2400], [4000, 7850, 2400], [4000, 7850, 660], [5000, 7850, 660], [5000, 7850, 900]] },
      rule: 'clearance',
      reason: 'gas-stove comes 60 mm from power run power-fridge; gas must stay 100 mm from power.',
    },
    {
      name: 'gas dipping under the floor',
      agent: 'gas', verb: 'route',
      args: { id: 'gas-stove', system: 'gas', from: 'gas-meter', to: 'stove', path: [[9850, 500, 900], [9850, 500, -150], [5000, 500, -150], [5000, 7850, -150], [5000, 7850, 900]] },
      rule: 'keep-out',
      reason: 'segment 1 [9850, 500, 900] to [9850, 500, -150] passes through floor-void (floor-void), which gas must keep out of.',
    },
    {
      name: 'a flat sewer pipe',
      agent: 'plumbing', verb: 'route',
      args: { id: 'shower-sewer', system: 'sewer', from: 'shower-drain', to: 'sewer-exit', path: [[9000, 2000, -50], [150, 2000, -50], [150, 4000, -290]] },
      rule: 'slope',
      reason: 'segment 1 falls 0% toward sewer-exit; sewer must fall at least 2% in the direction of flow.',
    },
    {
      name: 'electrical laying gas pipe',
      agent: 'electrical', verb: 'route',
      args: { id: 'gas-stove', system: 'gas', from: 'gas-meter', to: 'stove', path: [[9850, 500, 900], [9850, 500, 2400]] },
      rule: 'lane',
      reason: 'gas belongs to gas; electrical may change only power.',
    },
    {
      name: 'removing a sink a water line still feeds',
      agent: 'plumbing', verb: 'remove',
      args: { id: 'sink' },
      rule: 'in-use',
      reason: 'sink still connects cold-sink; remove those runs first.',
    },
  ];

  for (const b of breaks) {
    await t.test(b.name, () => {
      const before = h.modelBytes();
      const res = h.rc(b.agent, b.verb, b.args);
      assert.equal(res.code, 1);
      assert.deepEqual(res.out, { ok: false, verb: b.verb, rule: b.rule, reason: b.reason });
      assert.equal(h.modelBytes(), before);
      const last = h.logLines().at(-1);
      assert.deepEqual({ agent: last.agent, verb: last.verb, args: last.args, ok: last.ok, rule: last.rule }, { agent: b.agent, verb: b.verb, args: b.args, ok: false, rule: b.rule });
    });
  }
});

test('every try is logged with a timestamp, reads and bad calls included', (t) => {
  const h = house(t);
  const started = Date.now();
  h.accept('hvac', 'info');
  h.accept('hvac', 'list');
  h.accept('hvac', 'place', { id: 'boiler', system: 'heating', at: [9850, 4000, 1500] });
  assert.equal(h.rc('hvac', 'place', { id: 'boiler', system: 'heating', at: [9850, 4500, 1500] }).out.rule, 'unique-id');
  const unknownVerb = h.rc('hvac', 'move', { id: 'boiler' });
  assert.equal(unknownVerb.code, 2);
  assert.equal(unknownVerb.out.rule, 'bad-call');
  const noAgent = h.call(['check']);
  assert.equal(noAgent.code, 2);

  const lines = h.logLines();
  assert.deepEqual(lines.map((l) => [l.agent, l.verb, l.ok]), [
    ['hvac', 'info', true],
    ['hvac', 'list', true],
    ['hvac', 'place', true],
    ['hvac', 'place', false],
    ['hvac', 'move', false],
    [null, 'check', false],
  ]);
  for (const line of lines) {
    const ts = Date.parse(line.ts);
    assert.ok(ts >= started - 1000 && ts <= Date.now(), `timestamp ${line.ts} is not from this run`);
  }
  assert.deepEqual(h.accept('hvac', 'info').tries, { hvac: { calls: 5, refused: 2 }, '(no agent)': { calls: 1, refused: 1 } });
});

test('a write refuses with nothing changed while another agent holds the lock', (t) => {
  const h = house(t);
  fs.writeFileSync(`${h.modelPath}.lock`, String(process.pid));
  const before = h.modelBytes();
  const res = h.rc('hvac', 'place', { id: 'boiler', system: 'heating', at: [9850, 4000, 1500] }, '--lock-wait-ms', '100');
  assert.equal(res.code, 1);
  assert.equal(res.out.rule, 'busy');
  assert.equal(h.modelBytes(), before);
  assert.equal(fs.readFileSync(`${h.modelPath}.lock`, 'utf8'), String(process.pid), 'a refused writer must not clear a live lock');
  assert.equal(h.logLines().at(-1).rule, 'busy');
});

test('a lock left by a writer that exited is cleared and the write lands', (t) => {
  const h = house(t);
  const gone = spawnSync(process.execPath, ['-e', '']).pid;
  fs.writeFileSync(`${h.modelPath}.lock`, String(gone));
  h.accept('hvac', 'place', { id: 'boiler', system: 'heating', at: [9850, 4000, 1500] });
  assert.deepEqual(JSON.parse(h.modelBytes()).items.map((i) => i.id), ['boiler']);
  assert.equal(fs.existsSync(`${h.modelPath}.lock`), false);
});
