import test from "node:test";
import assert from "node:assert/strict";
import { teamRows } from "../public/team-overview.js";

test("总览区分排队、工作、阻塞、完成，排除已结束的旧执行", () => {
  const updatedAt = new Date().toISOString();
  const data = {
    updatedAt,
    agents: [
      {
        id: "a",
        state: "working",
        work: [
          { id: "r", status: "running" },
          { id: "x", status: "running" },
        ],
      },
      { id: "b", state: "idle", work: [{ id: "y", status: "queued" }] },
      { id: "c", state: "idle", work: [] },
      { id: "d", state: "idle", work: [] },
    ],
    recent: [{ id: "x", completedAt: updatedAt, status: "completed" }],
    issues: [
      { id: "i", status: "done", updatedAt },
      { id: "j", status: "in_review", agentId: "d" },
    ],
  };
  const { members, today } = teamRows(data);
  assert.deepEqual(
    members.filter((m) => m.active).map((m) => m.a.id),
    ["a"],
  );
  assert.deepEqual(
    members[0].runs.map((r) => r.id),
    ["r"],
  );
  assert.deepEqual(
    members.filter((m) => m.idle).map((m) => m.a.id),
    ["c"],
  );
  assert.equal(today.length, 1);
  assert.equal(teamRows({ ...data, historyAvailable: false }).today.length, 0);
});
