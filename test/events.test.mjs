import { test } from "node:test";
import assert from "node:assert/strict";
import { monitor, quiet } from "../public/events.js";
const clock = (s) => new Date(1700000000000 + s * 1000).toISOString();
const snapshot = (s, ids = [], recent = [], issues = []) => ({
  updatedAt: clock(s),
  agents: [{ id: "a", work: ids.map((id) => ({ id, status: "running" })) }],
  recent,
  issues,
});
test("首屏、重复、旧版本与重连都不补播，延迟完成记录只提示一次", () => {
  const read = monitor();
  assert.deepEqual(read(snapshot(0, ["one"])), []);
  assert.deepEqual(read(snapshot(1)), []);
  const done = [{ id: "one", status: "done", completedAt: clock(1) }];
  assert.deepEqual(read(snapshot(5, [], done)), [
    { kind: "success", id: "one", agentId: "a" },
  ]);
  assert.deepEqual(read(snapshot(5, [], done)), []);
  assert.deepEqual(read(snapshot(4, ["old"])), []);
  assert.deepEqual(read(snapshot(7, ["new"]), true), []);
  assert.deepEqual(read(snapshot(120, ["after"])), []);
});
test("失败优先，持续阻塞只发一次，解除后可再次触发", () => {
  const read = monitor(),
    issue = { id: "b", status: "blocked" };
  read(snapshot(0, ["run"]));
  const result = read(
    snapshot(
      1,
      ["next"],
      [{ id: "run", status: "failed", completedAt: clock(1) }],
      [issue, issue],
    ),
  );
  assert.deepEqual(
    result.map((x) => x.kind),
    ["failure", "blocked", "start"],
  );
  assert.deepEqual(read(snapshot(2, ["next"], [], [issue])), []);
  read(snapshot(3));
  assert.equal(read(snapshot(4, [], [], [issue]))[0].kind, "blocked");
});
test("免打扰时间支持跨午夜，结束边界恢复", () => {
  assert.equal(quiet("23:00", "23:00", "07:00"), true);
  assert.equal(quiet("06:59", "23:00", "07:00"), true);
  assert.equal(quiet("07:00", "23:00", "07:00"), false);
  assert.equal(quiet("12:00", "09:00", "14:00"), true);
  assert.equal(quiet("12:00", "", "14:00"), false);
});
