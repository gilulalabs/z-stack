import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { estimateMonthlyCronRuns } from "../scripts/waste-audit.mjs";

const scriptPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "scripts", "waste-audit.mjs");

// Literals are the monthly counts these schedules must report. Ranges expand, simple schedules stay as they were, and an unreadable field stays at 30.

test("weekday quarter-hour schedule counts 771 runs a month", () => {
  assert.equal(estimateMonthlyCronRuns("*/15 9-17 * * 1-5"), 771);
});

test("weekday hourly schedule counts 514 runs a month", () => {
  assert.equal(estimateMonthlyCronRuns("0 * * * 1-5"), 514);
});

test("daytime hourly schedule counts 390 runs a month", () => {
  assert.equal(estimateMonthlyCronRuns("0 8-20 * * *"), 390);
});

test("weekday morning schedule counts 21 runs a month", () => {
  assert.equal(estimateMonthlyCronRuns("0 9 * * 1-5"), 21);
});

test("every ten minutes still counts 4320 runs a month", () => {
  assert.equal(estimateMonthlyCronRuns("*/10 * * * *"), 4320);
});

test("every two hours still counts 360 runs a month", () => {
  assert.equal(estimateMonthlyCronRuns("0 */2 * * *"), 360);
});

test("daily midnight still counts 30 runs a month", () => {
  assert.equal(estimateMonthlyCronRuns("0 0 * * *"), 30);
});

test("twice-daily list still counts 60 runs a month", () => {
  assert.equal(estimateMonthlyCronRuns("30 1,13 * * *"), 60);
});

test("a stepped range counts each stepped value", () => {
  assert.equal(estimateMonthlyCronRuns("15-45/15 0 * * *"), 90);
});

test("a comma list can mix a value, a range and a step", () => {
  assert.equal(estimateMonthlyCronRuns("0 1,3-5/2,8 * * *"), 120);
});

test("day-of-week 7 is Sunday, the same day as 0", () => {
  assert.equal(estimateMonthlyCronRuns("0 0 * * 7"), 4);
  assert.equal(estimateMonthlyCronRuns("0 0 * * 0"), 4);
  assert.equal(estimateMonthlyCronRuns("0 0 * * 0,7"), 4);
});

test("a day-of-month range counts its values", () => {
  assert.equal(estimateMonthlyCronRuns("0 0 1-5 * *"), 5);
});

test("both day fields count the capped sum of their days", () => {
  assert.equal(estimateMonthlyCronRuns("0 0 1-31 * 1-5"), 30);
});

test("an unreadable field falls back to 30 runs a month", () => {
  assert.equal(estimateMonthlyCronRuns("0 0 * * MON"), 30);
  assert.equal(estimateMonthlyCronRuns("*/10 * * JAN *"), 30);
  assert.equal(estimateMonthlyCronRuns("0 0 * *"), 30);
});

test("the weekday quarter-hour workflow fails the audit at 771 runs", () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "waste-audit-"));
  try {
    execFileSync("git", ["init", "-q"], { cwd: repo });
    const wfDir = path.join(repo, ".github", "workflows");
    fs.mkdirSync(wfDir, { recursive: true });
    fs.writeFileSync(
      path.join(wfDir, "health.yml"),
      "name: health\non:\n  schedule:\n    - cron: '*/15 9-17 * * 1-5'\njobs:\n  ping:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo ok\n"
    );
    const out = execFileSync(process.execPath, [scriptPath, repo, "--json"], { encoding: "utf8" });
    const check = JSON.parse(out).checks.find((item) => item.id === "ci-workflows");
    assert.equal(check.details.estMonthlyCronBoots, 771);
    assert.equal(check.status, "FAIL");
    assert.equal(check.measured, "1 files, 1 crons (~771/mo)");
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
  }
});
