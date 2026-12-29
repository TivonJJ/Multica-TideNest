import test from "node:test";
import assert from "node:assert/strict";
import { teamSpace, ideaPrompt } from "../public/team-space.js";

test("入口看板不混用阻塞和待办，排行榜按成员、执行编号及看板时区去重", () => {
  const at = "2026-12-29T17:30:00Z";
  const run = (id, agentId, status = "completed", completedAt = at) => ({
    id,
    agentId,
    status,
    completedAt,
  });
  const data = {
    updatedAt: at,
    agents: [
      {
        id: "a",
        name: "A",
        work: [{ id: "1", status: "running" }],
        blocked: [{}],
      },
      {
        id: "b",
        name: "B",
        work: [
          { id: "2", status: "running" },
          { id: "3", status: "running" },
        ],
      },
      { id: "c", name: "C", work: [] },
    ],
    issues: [{ id: "4", status: "blocked" }],
    todos: [{ id: "t", title: "待办" }],
    recent: [
      run("1", "a"),
      run("1", "a"),
      run("4", "b"),
      run("5", "b", "failed"),
      run("6", "c", "failed"),
      run("7", "a", "completed", "2026-12-29T15:00:00Z"),
      run("8", "other"),
    ],
  };
  const m = teamSpace(data);
  assert.deepEqual(m.counts, [3, 1, 1]);
  assert.deepEqual(m.todos, data.todos);
  assert.deepEqual([m.wins, m.losses, m.ratio], [2, 2, "50%"]);
  assert.deepEqual(
    m.ranking.map((r) => [r.rank, r.name]),
    [
      [1, "A"],
      [1, "B"],
      [3, "C"],
    ],
  );
  assert.equal(teamSpace(data, "UTC").wins, 3);
});
test("记录缺失与零条待办分开，未开放的执行历史不参与排名", () => {
  assert.equal(teamSpace({}).todos, null);
  const m = teamSpace({
    agents: [],
    todos: [],
    updatedAt: new Date().toISOString(),
    recent: [],
    historyAvailable: false,
  });
  assert.deepEqual(m.todos, []);
  assert.equal(m.visible, false);
  assert.equal(m.ratio, "—");
});
test("动态按等待时间、已完成任务更新时间排序，同一任务只出现一次", () => {
  const first = "2026-12-29T10:00:00Z";
  const last = "2026-12-29T10:30:00Z";
  const data = {
    updatedAt: last,
    agents: [{ id: "a", name: "A" }],
    issues: [
      { id: "1", status: "blocked", since: last },
      { id: "2", status: "blocked", since: first },
      { id: "3", status: "in_review" },
      { id: "4", status: "done", updatedAt: first },
      { id: "5", status: "done", updatedAt: last },
      { id: "5", status: "done", updatedAt: last },
    ],
    recent: [
      {
        id: "r",
        agentId: "a",
        status: "completed",
        issueId: "3",
        completedAt: last,
      },
    ],
  };
  assert.deepEqual(
    teamSpace(data).activity.map((g) => g.rows.map((i) => i.id)),
    [["2", "1"], ["3"], ["5", "4"]],
  );
  assert.equal(
    teamSpace({ ...data, historyAvailable: false }).activity[2].rows,
    null,
  );
  assert.deepEqual(teamSpace({ ...data, issues: [] }).activity[2].rows, []);
  assert.ok(teamSpace({}).activity.every((g) => g.rows === null));
});
test("灵感讨论的三种方式都只拟讨论草稿", () => {
  const prompts = ["clarify", "explore", "challenge"].map((mode) =>
    ideaPrompt(" 测试想法 ", mode),
  );
  assert.equal(new Set(prompts).size, 3);
  for (const text of prompts) assert.match(text, /测试想法[\s\S]+只讨论/);
});
