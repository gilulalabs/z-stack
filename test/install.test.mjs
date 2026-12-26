// Intent: install.sh must never delete a skill folder or script someone changed. Reinstall and
// --uninstall used to rm -rf skill folders and the whole scripts folder, losing those edits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

// Each test gets its own copy of the shipped installer, skills and scripts, so a test can
// stand in for a newer release by changing a source file, plus its own empty HOME.
function setup(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'z-stack-install-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const repo = path.join(root, 'repo');
  for (const entry of ['install.sh', 'skills', 'scripts']) {
    fs.cpSync(path.join(repoRoot, entry), path.join(repo, entry), { recursive: true });
  }
  const home = path.join(root, 'home');
  fs.mkdirSync(home);
  const install = (...args) => {
    const res = spawnSync('bash', [path.join(repo, 'install.sh'), '--claude', ...args], {
      env: { PATH: process.env.PATH, HOME: home },
      encoding: 'utf8',
    });
    assert.equal(res.status, 0, res.stderr);
    return res.stdout;
  };
  return {
    repo,
    install,
    skill: (name, file = 'SKILL.md') => path.join(home, '.claude/skills', name, file),
    script: (name) => path.join(home, '.z-stack/scripts', name),
  };
}

const read = (file) => fs.readFileSync(file, 'utf8');
const skillEdit = '\n## Our team\nAlso run the visual diff before opening a pull request.\n';
const scriptEdit = '\n// local tweak: skip vendored folders\n';

test('reinstall keeps an edited skill folder and still upgrades an untouched one', (t) => {
  const z = setup(t);
  z.install();
  fs.appendFileSync(z.skill('z-ship-clean'), skillEdit);
  fs.writeFileSync(z.skill('z-weekly-gc', 'NOTES.md'), 'Run this on Fridays.\n');
  const newRelease = read(path.join(z.repo, 'skills/z-boundary-test/SKILL.md')) + '\nNew guidance.\n';
  fs.writeFileSync(path.join(z.repo, 'skills/z-boundary-test/SKILL.md'), newRelease);
  const editedShipClean = read(z.skill('z-ship-clean'));

  const out = z.install();

  assert.equal(read(z.skill('z-ship-clean')), editedShipClean);
  assert.equal(read(z.skill('z-weekly-gc', 'NOTES.md')), 'Run this on Fridays.\n');
  assert.equal(read(z.skill('z-boundary-test')), newRelease);
  assert.ok(out.includes(`kept ${path.dirname(z.skill('z-ship-clean'))}:`), out);
  assert.ok(out.includes(`kept ${path.dirname(z.skill('z-weekly-gc'))}:`), out);
});

test('uninstall keeps an edited skill folder and removes untouched ones', (t) => {
  const z = setup(t);
  z.install();
  fs.appendFileSync(z.skill('z-ship-clean'), skillEdit);
  const edited = read(z.skill('z-ship-clean'));

  z.install('--uninstall');

  assert.equal(read(z.skill('z-ship-clean')), edited);
  assert.equal(fs.existsSync(path.dirname(z.skill('z-boundary-test'))), false);
});

test('uninstall removes only untouched z-stack scripts, keeping edited scripts and other files', (t) => {
  const z = setup(t);
  z.install();
  fs.appendFileSync(z.script('waste-audit.mjs'), scriptEdit);
  const edited = read(z.script('waste-audit.mjs'));
  fs.writeFileSync(z.script('my-tool.sh'), '#!/bin/sh\necho mine\n');

  z.install('--uninstall');

  assert.equal(read(z.script('waste-audit.mjs')), edited);
  assert.equal(read(z.script('my-tool.sh')), '#!/bin/sh\necho mine\n');
  assert.equal(fs.existsSync(z.script('guard-pr.mjs')), false);
});

test('uninstall with nothing changed still removes the scripts folder', (t) => {
  const z = setup(t);
  z.install();

  z.install('--uninstall');

  assert.equal(fs.existsSync(path.dirname(z.script('guard-pr.mjs'))), false);
});

test('reinstall keeps an edited script and still upgrades an untouched one', (t) => {
  const z = setup(t);
  z.install();
  fs.appendFileSync(z.script('waste-audit.mjs'), scriptEdit);
  const edited = read(z.script('waste-audit.mjs'));
  const newRelease = read(path.join(z.repo, 'scripts/guard-pr.mjs')) + '\n// new release\n';
  fs.writeFileSync(path.join(z.repo, 'scripts/guard-pr.mjs'), newRelease);

  z.install();

  assert.equal(read(z.script('waste-audit.mjs')), edited);
  assert.equal(read(z.script('guard-pr.mjs')), newRelease);
});

test('a skill folder installed before manifests existed is kept when edited and replaced when untouched', (t) => {
  const z = setup(t);
  z.install();
  // The installer before this change wrote the same copies with no manifest.
  for (const name of ['z-ship-clean', 'z-boundary-test']) fs.rmSync(z.skill(name, '.z-stack-manifest'));
  fs.appendFileSync(z.skill('z-ship-clean'), skillEdit);
  const edited = read(z.skill('z-ship-clean'));

  z.install();

  assert.equal(read(z.skill('z-ship-clean')), edited);
  assert.equal(fs.existsSync(z.skill('z-boundary-test', '.z-stack-manifest')), true);
});

test('a script installed before manifests existed is kept on uninstall when edited and removed when untouched', (t) => {
  const z = setup(t);
  z.install();
  // The installer before this change wrote the same copies with no manifest.
  fs.rmSync(z.script('.z-stack-manifest'));
  fs.appendFileSync(z.script('waste-audit.mjs'), scriptEdit);
  const edited = read(z.script('waste-audit.mjs'));

  z.install('--uninstall');

  assert.equal(read(z.script('waste-audit.mjs')), edited);
  assert.equal(fs.existsSync(z.script('guard-pr.mjs')), false);
});

// Intent: the founder asked for the proof, screenshot, seed, earlier-call and claim-check
// guides to be installable skills, and a folder missing from install.sh's list never installs.
test('install copies every skill the repo ships', (t) => {
  const z = setup(t);
  z.install();

  for (const name of fs.readdirSync(path.join(z.repo, 'skills'))) {
    assert.equal(read(z.skill(name)), read(path.join(z.repo, 'skills', name, 'SKILL.md')), name);
  }
});
