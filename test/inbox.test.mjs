import test from "node:test";
import assert from "node:assert/strict";
import { inbox } from "../public/inbox.js";
import { workDetail } from "../public/work-detail.js";
import { bayMonitor } from "../public/bay-notices.js";
const at = (t) => new Date(1e12 + t * 1000).toISOString();
const agent = { id: "a", name: "夏", work: [], blocked: [] };
const issue = { id: "i", title: "验收", agentId: "a" };
const run = {
  id: "r",
  issueId: "i",
  agentId: "a",
  status: "running",
  startedAt: at(3),
};
function feed() {
  const box = inbox(),
    read = bayMonitor();
  return {
    box,
    push(t, status, options = {}, reset = false) {
      const data = {
        agents: [agent],
        issues: status ? [{ ...issue, status }] : [],
        updatedAt: at(t),
        ...options,
      };
      return box.sync(data, read(data, reset), reset);
    },
  };
}

test("只将已观察到的状态变化计为未读，重复、乱序、断线和重连不补播", () => {
  const { box, push } = feed();
  assert.equal(push(1, "blocked").length, 0);
  assert.equal(box.list().length, 1);
  assert.equal(push(2, "in_review").length, 1);
  assert.equal(push(2, "in_review").length, 0);
  assert.equal(push(1, "blocked").length, 0);
  assert.equal(box.count, 1);
  box.mark(box.list()[0]);
  assert.equal(box.count, 0);
  assert.equal(push(3, "done")[0].status, "done");
  assert.equal(box.list("unread").length, 1);
  assert.equal(push(4, null, { stale: true }).length, 0);
  assert.equal(push(6, "done", {}, true).length, 0);
  assert.equal(box.count, 1);
  box.mark();
  assert.equal(push(120, "in_review").length, 0);
  assert.equal(box.count, 0);
  assert.equal(push(121, "blocked")[0].status, "blocked");
  assert.equal(push(122, null).length, 0);
  assert.equal(box.count, 0);
});

test("执行失败、执行成功与任务完成分开通知，隐藏非成员和其他负责人的任务标题", () => {
  const { box, push } = feed();
  const second = { ...run, id: "other" };
  push(4, null, { agents: [{ ...agent, work: [run, second] }] });
  const recent = [
    { ...run, status: "failed", completedAt: at(5) },
    { ...second, status: "completed", completedAt: at(5) },
  ];
  const changes = push(5, null, {
    recent,
    issues: [{ ...issue, agentId: "b", status: "done" }],
  });
  assert.equal(changes.length, 2);
  assert.ok(!JSON.stringify(changes).includes("验收"));
  assert.equal(box.list("done").length, 0);
  assert.equal(box.list("failure").length, 1);
  box.mark(changes[0]);
  assert.equal(box.count, 1);
  assert.equal(push(6, null, { recent }).length, 0);
  box.mark();
  assert.equal(box.list("unread").length, 0);
});

test("任务日志按成员和执行筛选，终态覆盖旧记录，不把工具输出渲染为日志", () => {
  const i = { ...issue, status: "blocked", updatedAt: at(6) };
  const m = { ...agent, blocked: [i], work: [run] };
  const recent = [
    {
      ...run,
      createdAt: at(1),
      dispatchedAt: at(2),
      completedAt: at(5),
      status: "failed",
      output: "not-public",
    },
    {
      ...run,
      id: "other",
      agentId: "b",
      completedAt: at(8),
      status: "completed",
    },
  ];
  const data = { recent, issues: [i] };
  const model = workDetail(m, data, { issueId: "i" });
  assert.equal(model.blocked, true);
  assert.deepEqual(
    model.timeline.map((x) => x.label),
    ["任务更新 · 待决策", "执行失败", "开始执行", "已分发", "创建执行"],
  );
  assert.equal(JSON.stringify(model.timeline).includes("not-public"), false);
  assert.equal(workDetail(m, data, { runId: "other" }), null);
  assert.equal(workDetail(m, data, { runId: "r" }).run.status, "failed");
  assert.equal(workDetail(agent, { recent: [] }, { issueId: "i" }), null);
});
