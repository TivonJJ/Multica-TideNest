import test from "node:test";
import assert from "node:assert/strict";
import { operations } from "../local-desk.mjs";

function setup() {
  const writes = [];
  const data = {
    agents: [{ id: "a", name: "A" }],
    schedules: [{ id: "p", agentId: "a" }],
  };
  const run = operations(
    { environment: { MULTICA_WORKSPACE_ID: "w" } },
    () => data,
    () => true,
    async (args, opts) => {
      if (opts?.write) {
        writes.push(args);
        return { id: "created" };
      }
      const key = args.slice(0, 2).join(" ");
      if (key === "issue get")
        return {
          id: args[2],
          workspace_id: args[2] === "other" ? "b" : "w",
          assignee_id: "a",
          assignee_type: "agent",
        };
      if (key === "agent tasks")
        return [{ id: "r", autopilot_id: "p", kind: "schedule", trigger_summary: "", title: "Daily", error: {message:"token=hiddentext"} }];
      if (key === "agent get") return { updated_at: "v1" };
      if (key === "skill list") return [{ id: "s" }];
      if (key === "issue runs") return [{ id: "r" }];
      if (key === "autopilot trigger-list")
        return [{ id: "t", kind: "schedule" }];
      if (key === "issue list")
        return args.includes("0")
          ? { issues: [{ id: "1", updated_at: "2026-01-01" }], has_more: true }
          : {
              issues: [{ id: "2", updated_at: "2026-01-02" }],
              has_more: false,
            };
      if (key === "issue run-messages")
        return [{ type: "text", content: "token=hiddentext" }];
      throw Error(key);
    },
  );
  return { run, writes, data };
}

test("management pages all issues by activity and redacts step text", async () => {
  const { run, writes } = setup();
  assert.deepEqual(
    (await run({ op: "issues" })).items.map((i) => i.id),
    ["2", "1"],
  );
  assert.doesNotMatch(
    JSON.stringify(await run({ op: "steps", id: "r" })),
    /hiddentext/,
  );
  assert.equal(writes.length, 0);
});

test("issue commands use the selected assignee, exact run and explicit mention", async () => {
  const { run, writes } = setup();
  await run({ op: "create", title: "Task", text: "Work", agentId: "a" });
  await run({
    op: "update",
    id: "i",
    agentId: "a",
    status: "done",
    priority: "high",
    dueDate: "2027-01-01",
  });
  await run({
    op: "comment",
    id: "i",
    agentId: "a",
    wake: true,
    text: "hello",
  });
  await run({ op: "rerun", issueId: "i", id: "r" });
  await run({ op: "cancel", issueId: "i", id: "r" });
  assert.deepEqual(
    await run({ op: "bulk", ids: ["i", "i", "other"], status: "done" }),
    { failed: ["other"] },
  );
  assert.equal(writes.length, 6);
  assert.ok(writes[1].includes("2027-01-01"));
  assert.equal(writes[2].at(-1), "[@A](mention://agent/a) hello");
  assert.deepEqual(writes[3], ["issue", "rerun-task", "r"]);
  assert.deepEqual(writes[4], ["issue", "cancel-task", "r"]);
});

test("schedule, model, instructions and individual skill changes are scoped", async () => {
  const { run, writes } = setup();
  const rule = { cron: "0 9 * * 1-5", zone: "Asia/Shanghai" };
  await run({
    op: "planSave",
    agentId: "a",
    title: "Weekly",
    text: "Check",
    mode: "run_only",
    ...rule,
  });
  await run({ op: "rule", id: "p", ruleId: "t", ...rule });
  await run({ op: "trigger", id: "p" });
  await run({
    op: "agentSave",
    agentId: "a",
    model: "m",
    instructions: "test",
    updatedAt: "v1",
  });
  await run({ op: "skill", agentId: "a", id: "s", add: true });
  assert.equal(writes.length, 6);
  assert.equal(writes[1][2], "created");
  assert.deepEqual(writes[2].slice(0, 4), [
    "autopilot",
    "trigger-update",
    "p",
    "t",
  ]);
  assert.deepEqual(writes[5], [
    "agent",
    "skills",
    "add",
    "a",
    "--skill-ids",
    "s",
  ]);
});

test("invalid fields, stale or unrelated targets do not dispatch commands", async () => {
  const { run, writes, data } = setup();
  for (const body of [
    { op: "update", id: "other", status: "done" },
    { op: "update", id: "i", status: "x" },
    { op: "cancel", issueId: "i", id: "unknown" },
    { op: "trigger", id: "wrong" },
    { op: "agentSave", agentId: "a", model: "m", updatedAt: "v0" },
    { op: "rule", id: "p", cron: "invalid", zone: "UTC" },
    { op: "skill", agentId: "a", id: "unknown", add: true },
    { op: "bulk", ids: Array(51).fill("i"), status: "done" },
  ])
    await assert.rejects(run(body));
  data.stale = true;
  await assert.rejects(run({ op: "trigger", id: "p" }));
  assert.deepEqual(writes, []);
});

test("when a new schedule lacks a trigger acknowledgement, report the partial result", async () => {
  const calls = [];
  const perform = operations(
    { environment: { MULTICA_WORKSPACE_ID: "w" } },
    () => ({ agents: [{ id: "a" }] }),
    () => true,
    async (args) => {
      calls.push(args[1]);
      if (args[1] === "create") return { id: "new" };
      throw Error("timeout");
    },
  );
  assert.deepEqual(
    await perform({
      op: "planSave",
      agentId: "a",
      title: "Schedule",
      text: "Check",
      mode: "run_only",
      cron: "0 9 * * *",
      zone: "UTC",
    }),
    { ruleUnconfirmed: true },
  );
  assert.deepEqual(calls, ["create", "trigger-add"]);
});

test("recent runs retain schedule identity and redact failure details", async () => {
  const { run } = setup();
  const { items } = await run({ op: "runs", agentId: "a" });
  assert.equal(items[0].scheduleId, "p");
  assert.equal(items[0].title, "Daily");
  assert.doesNotMatch(items[0].error, /hiddentext/);
});

test("总览摘要仅限该成员的执行中记录，文本沿用脱敏规则", async () => {
  const {run, data} = setup();
  data.agents[0].work = [{ id:"r",status:"running" }, { id:"q",status:"queued" }];
  await assert.rejects(run({op:"progress",agentId:"a",id:"unknown"}));
  await assert.rejects(run({op:"progress",agentId:"a",id:"q"}));
  const result = await run({op:"progress",agentId:"a",id:"r"});
  assert.ok(result.about);
  assert.doesNotMatch(JSON.stringify(result),/hiddentext/);
});
