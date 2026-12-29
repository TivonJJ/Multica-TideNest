import test from "node:test";
import assert from "node:assert/strict";
import { teamCharts, planCharts } from "../public/team-charts.js";

test("squad load counts unique executing members, separate from snapshot state", () => {
  const members = [
    { id: "a", state: "idle", squad: "Lab" },
    { id: "b", state: "blocked", squad: "Lab" },
    { id: "c" },
  ];
  const { states, groups } = teamCharts(members, [
    { agentId: "a" },
    { agentId: "a" },
    { agentId: "missing" },
  ]);
  assert.deepEqual(
    groups.map((g) => [g.squad, g.rows.length, g.busy]),
    [
      ["Lab", 2, 1],
      ["", 1, 0],
    ],
  );
  assert.deepEqual([...states.values()].flat(), members);
  assert.deepEqual(teamCharts([], []).groups, []);
});

test("agenda includes only the next active trigger in [snapshot, snapshot + 24h)", () => {
  const now = "2026-12-29T15:30:00Z";
  const plan = (hours, status = "active") => ({
    status,
    nextRunAt: new Date(Date.parse(now) + hours * 3600000).toISOString(),
  });
  const schedules = [
    plan(24),
    plan(-1),
    plan(3),
    plan(0),
    plan(23.99),
    plan(1, "paused"),
    { status: "active", nextRunAt: null },
  ];
  const { all, active, paused, upcoming, bins } = planCharts(schedules, now);
  assert.deepEqual([all.length, active.length, paused.length], [7, 6, 1]);
  assert.deepEqual(upcoming, [plan(0), plan(3), plan(23.99)]);
  assert.deepEqual(
    bins.map((b) => b.rows.length),
    [1, 1, 0, 0, 0, 0, 0, 1],
  );
  assert.deepEqual(
    bins.flatMap((b) => b.rows),
    upcoming,
  );
  assert.equal(planCharts([], now).upcoming.length, 0);
});
