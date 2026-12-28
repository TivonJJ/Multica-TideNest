import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { dashboard } from "../public/metrics.js";

const updatedAt = "2026-12-28T00:01:00+08:00";
test("并发执行与重复通知分开计数，阻塞不覆盖运行", () => {
  const blocked = [{ id: "i", status: "blocked" }];
  const work = ["running", "running", "pending", "dispatched"].map(
    (status, id) => ({ id: String(id), status }),
  );
  const m = dashboard({
    updatedAt,
    agents: [
      { id: "a", work: [...work, work[0]], blocked },
      { id: "b", blocked },
    ],
  });
  assert.deepEqual(
    [
      m.workers,
      m.running.length,
      m.queued.length,
      m.dispatched.length,
      m.needs.length,
    ],
    [1, 2, 1, 1, 1],
  );
});
test("按完成时间跨日统计，终态去重，取消排除，时区可切换", () => {
  const recent = ["done", "failed", "cancelled", "succeeded"].map(
    (status, i) => ({
      id: String(i),
      status,
      startedAt: "2026-12-27T12:00Z",
      completedAt: i === 3 ? "2026-12-27T15:59Z" : "2026-12-27T16:00Z",
    }),
  );
  const snapshot = {
    updatedAt,
    agents: [{ id: "a", work: [{ id: "0", status: "running" }] }],
    recent: [...recent, recent[0]],
  };
  const m = dashboard(snapshot);
  assert.deepEqual(
    [m.today.length, m.won, m.running.length, m.hours.at(-1).failed],
    [2, 1, 0, 1],
  );
  assert.equal(dashboard(snapshot, "UTC").today.length, 3);
  assert.equal(dashboard({ updatedAt, agents: [] }).today.length, 0);
});
test(
  "演示服务仅接受只读业务请求，保留分页缺失标记",
  { timeout: 10000 },
  async (t) => {
    const child = spawn(process.execPath, ["server.mjs"], {
      env: {
        ...process.env,
        DEMO: "1",
        PORT: "0",
        HOST: "127.0.0.1",
        ADMIN_PASSWORD_HASH: "",
        MULTICA_BIN: "/nonexistent",
      },
    });
    t.after(() => child.kill());
    const [log] = await once(child.stdout, "data");
    const base = String(log).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
    const get = (path, method = "GET") =>
      fetch(base + "/api/" + path, { method, headers: { "x-painel": "1" } });
    const snap = await (await get("office")).json();
    assert.equal(snap.demo, true);
    assert.equal(snap.partial, false);
    assert.equal(snap.agents.length, 28);
    assert.equal(snap.meetings.length, 2);
    const m = dashboard(snap);
    assert.equal(m.needs.length, 3);
    assert.equal(m.workers, 6);
    assert.equal(new Set(snap.recent.map((r) => r.id)).size, 112);
    for (const method of ["POST", "DELETE", "PUT", "PATCH"])
      for (const path of [
        "office",
        "events",
        "agents/a/task",
        "issues/i/status",
        "runs/r/cancel",
        "schedules/s/trigger",
        "meetings",
        "manage",
      ])
        assert.equal((await get(path, method)).status, 405);
    assert.equal((await get("agents/a/task")).status, 403);
  },
);
