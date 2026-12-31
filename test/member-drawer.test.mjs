import test from "node:test";
import assert from "node:assert/strict";
import { workDetail } from "../public/work-detail.js";
import { workRows, memberPlans } from "../public/member-drawer.js";

test("成员执行区按成员展示并发工作、排队、阻塞和待评审，完成记录优先于旧的执行状态", () => {
  const member = {
    id: "a",
    work: [
      {
        id: "one",
        issue: { identifier: "DEMO-2", title: "校对" },
        status: "running",
        now: "检查字号",
      },
      { id: "two", status: "waiting_local_directory", kind: "direct" },
      { id: "three", status: "running" },
    ],
    blocked: [{ title: "等确认" }],
  };
  const snapshot = {
    issues: [
      { id: "done", agentId: "a", title: "交付" },
      { id: "review", agentId: "a", status: "in_review", title: "报告" },
      { id: "other", agentId: "b", status: "in_review", title: "其他人" },
    ],
    recent: [
      { id: "three", agentId: "a", status: "completed", issueId: "done" },
      { id: "one", agentId: "b", status: "failed", issueId: "other" },
    ],
  };
  const { active, past } = workRows(member, snapshot);
  assert.deepEqual(
    active.map((row) => row.slice(0, 2)),
    [
      ["执行中", "DEMO-2 · 校对"],
      ["排队中", "指派任务"],
      ["阻塞", "等确认"],
      ["待评审", "报告"],
    ],
  );
  assert.equal(active[0][2], "检查字号");
  assert.deepEqual(
    past.map((row) => row.slice(0, 2)),
    [["成功", "交付"]],
  );
});

test("执行历史只取最新 20 次，保留失败和取消状态，未知任务不展示其他成员标题", () => {
  const recent = Array.from({ length: 22 }, (_, i) => ({
    id: String(i),
    agentId: "a",
    issueId: "other",
    status: i === 21 ? "failed" : "cancelled",
    completedAt: new Date(i * 1000).toISOString(),
  }));
  const { past } = workRows(
    { id: "a", work: [], blocked: [] },
    { recent, issues: [{ id: "other", agentId: "b", title: "其他人" }] },
  );
  assert.equal(past.length, 20);
  assert.deepEqual(past[0].slice(0, 2), ["失败", "未提供任务标题"]);
  assert.equal(past[1][0], "已取消");
  assert.equal(recent[0].id, "0");
});

test("个人日程按实际触发时间排序，不混入别人的日程", () => {
  const schedules = [
    { id: "paused", agentId: "a", status: "paused", nextRunAt: "2026-01-01" },
    { id: "later", agentId: "a", status: "active", nextRunAt: "2026-01-04" },
    { id: "other", agentId: "b", status: "active", nextRunAt: "2026-01-02" },
    { id: "next", agentId: "a", status: "active", nextRunAt: "2026-01-03" },
  ];
  assert.deepEqual(
    memberPlans({ id: "a" }, { schedules }).map((s) => s.id),
    ["next", "later", "paused"],
  );
  assert.deepEqual(memberPlans({ id: "b" }, {}), []);
});

test("任务记录按更新时间排序，去重并可查看待办详情", () => {
  const member = { id: "a", blocked: [], work: [] };
  const snapshot = {
    todos: [
      { id: "1", agentId: "a", title: "旧标题" },
      { id: "2", agentId: "a", title: "寄出", updatedAt: "2026-01-03" },
      { id: "3", agentId: "b", title: "其他" },
    ],
    issues: [
      {
        id: "1",
        agentId: "a",
        title: "印刷",
        status: "done",
        updatedAt: "2026-01-01",
      },
    ],
  };
  const { tasks } = workRows(member, snapshot);
  assert.deepEqual(
    tasks.map((row) => row.slice(0, 2)),
    [
      ["待开始", "寄出"],
      ["已完成", "印刷"],
    ],
  );
  assert.equal(workDetail(member, snapshot, tasks[0][4]).issue.status, "todo");
  assert.equal(workDetail(member, snapshot, { issueId: "3" }), null);
});
