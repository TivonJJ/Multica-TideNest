import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import {
  sandboxId,
  allowed,
  reader,
  issuePages,
  taskPages,
  records,
  redact,
} from "../readonly.mjs";
import { defaultStyle } from "../public/cast.js";
import { hashPassword } from "../actions.mjs";

test("沙盒只接受唯一、完整的名称或 slug 和安全标识", () => {
  const w = { name: "atm-sandbox", id: "fixture" };
  assert.equal(sandboxId({ workspaces: [w] }), "fixture");
  assert.equal(sandboxId([{ slug: "atm-sandbox", id: "fixture" }]), "fixture");
  for (const rows of [
    [],
    [{ ...w, name: "atm-sandbox-other" }],
    [w, { slug: "atm-sandbox", id: "other" }],
    [{ ...w, id: "--debug" }],
  ])
    assert.throws(() => sandboxId(rows));
});
test("已指定工作区时拒绝嵌套的跨区响应", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "atm-scope-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const bin = join(dir, "fake");
  await writeFile(
    bin,
    `#!/usr/bin/env node
if(process.argv.slice(2,6).join(" ")!=="--profile fixture --workspace-id test")process.exit(1);
console.log(JSON.stringify({agents:[{workspace_id:"other"}]}));`,
    { mode: 0o700 },
  );
  await assert.rejects(
    reader({
      PATH: process.env.PATH,
      MULTICA_BIN: bin,
      MULTICA_PROFILE: "fixture",
      MULTICA_WORKSPACE_ID: "test",
    })(["agent", "list"]),
    /响应格式异常/,
  );
});
test("CLI 只允许固定查询，拒绝派单、消息日志及额外参数", async () => {
  const read = reader({ MULTICA_BIN: "/nonexistent" });
  for (const args of [
    ["agent", "tasks", "--debug", "--limit", "15"],
    ["autopilot", "trigger", "abc"],
    ["issue", "run-messages", "x"],
    ["issue", "status", "x", "done"],
    ["agent", "list", "--debug"],
    ["agent", "task", "x"],
    ["squad", "member", "add", "x"],
  ]) {
    assert.equal(allowed(args), false);
    await assert.rejects(read(args), /拒绝/);
  }
  assert.throws(() => records({}, "agents"), /格式异常/);
});
test("任务页按实际返回量移动，去重，重复页标记为部分记录", async () => {
  const offsets = [];
  const res = await issuePages(async (args) => {
    assert.ok(allowed(args));
    const offset = args[7];
    offsets.push(offset);
    return { issues: [{ id: offset === "0" ? "a" : "b" }], has_more: true };
  }, "blocked");
  assert.deepEqual(offsets, ["0", "1", "2"]);
  assert.equal(res.issues.length, 2);
  assert.equal(res.partial, true);
});
test("执行分页可终止，游标重复时不假设数据完整", async () => {
  for (const more of [true, false]) {
    const result = await taskPages(async (args) => {
      assert.ok(allowed(args));
      const second = args.includes("--before");
      return {
        runs: [{ id: "a" }, ...(second ? [{ id: "b" }] : [])],
        next_cursor: "next",
        has_more: !second || more,
      };
    }, "member");
    assert.equal(result.runs.length, 2);
    assert.equal(result.partial, more);
  }
});
test("隐藏链接、联系人和敏感字段", () => {
  const hidden = "SYNTHETIC_VALUE";
  for (const value of [
    "Bearer " + hidden,
    "密钥：" + hidden,
    '{"access_token":"' + hidden + '"}',
    "https://example.org/?code=" + hidden,
    "sk-" + hidden,
    hidden + "@example.com",
    "13800138000",
  ]) {
    assert.doesNotMatch(redact(value), /SYNTHETIC_VALUE|13800138000/);
  }
  assert.equal(redact("回归测试 #123"), "回归测试 #123");
});
test(
  "隔离的 CLI 进程验证登录、快照和事件流脱敏及 CLI 出错后的保留行为",
  { timeout: 20000 },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "atm-read-"));
    const bin = join(dir, "fake-cli");
    const flag = join(dir, "fail");
    await writeFile(
      bin,
      `#!/usr/bin/env node
 const args=process.argv.slice(2);
 if(args.shift()!=="--profile"||args.shift()!=="fixture")process.exit(1);
 if(args[0]==="workspace"){console.log(JSON.stringify([{slug:"atm-sandbox",id:"test"}]));process.exit(0)}
 if(args.shift()!=="--workspace-id"||args.shift()!=="test")process.exit(1);
 const key=args.slice(0,2).join(" ");
 if(process.env.SESSION_SECRET||process.env.ADMIN_PASSWORD_HASH||require("node:fs").existsSync(__dirname+"/fail")){
 console.error("SYNTHETIC_VALUE");process.exit(1);
 }
 const agent={id:"a",name:"a@example.com",runtime_id:"rt",status:"working",description:"SYNTHETIC_VALUE"};
 const responses={
 "agent list":{agents:[agent]},"runtime list":{runtimes:[{id:"rt",status:"online",name:"机房"}]},
 "squad list":[],"autopilot list":{autopilots:[]},
 "issue list":{issues:args.includes("todo")?[{id:"t",identifier:"T-1",title:"token=SYNTHETIC_VALUE",description:"SYNTHETIC_VALUE",assignee_type:"agent",assignee_id:"a"}]:args.includes("blocked")?[{id:"b",title:"token=SYNTHETIC_VALUE",assignee_type:"agent",assignee_id:"a"}]:[],has_more:false},
 "agent tasks":{tasks:[{id:"run",status:"running",attribution:{initiator:{name:"SYNTHETIC_VALUE"}}},{id:"old",status:"done",completed_at:"2026-12-28T12:00Z",result:"SYNTHETIC_VALUE"}],has_more:false}
 };
 console.log(JSON.stringify(responses[key]));
 `,
      { mode: 0o700 },
    );
    const password = "fixture-" + Date.now();
    const child = spawn(process.execPath, [join(process.cwd(), "server.mjs")], {
      cwd: dir,
      env: {
        HOME: dir,
        PATH: process.env.PATH,
        HOST: "127.0.0.1",
        PORT: "0",
        POLL_SECONDS: "1",
        MULTICA_BIN: bin,
        MULTICA_PROFILE: "fixture",
        MULTICA_WORKSPACE_ID: "test",
        ATM_SANDBOX: "1",
        ATM_VILLA_PRESETS: "1",
        SESSION_SECRET: password,
        ADMIN_PASSWORD_HASH: hashPassword(password),
        ACK_FILE: join(dir, "acks"),
        MEETING_FILE: join(dir, "meetings"),
      },
    });
    let logs = "";
    child.stderr.on("data", (chunk) => (logs += chunk));
    t.after(async () => {
      child.kill();
      await rm(dir, { recursive: true, force: true });
    });
    const [line] = await once(child.stdout, "data");
    const base = String(line).match(/http:\/\/127\.0\.0\.1:\d+/)[0] + "/api/";
    for (const path of ["office", "events"])
      assert.equal((await fetch(base + path)).status, 401);
    const login = await fetch(base + "login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    assert.equal(login.status, 200);
    const headers = { cookie: login.headers.get("set-cookie").split(";")[0] };
    const poll = async (predicate) => {
      for (let i = 0; i < 60; i++) {
        const body = await (await fetch(base + "office", { headers })).json();
        if (predicate(body)) return body;
        await wait(100);
      }
      assert.fail("未取得预期快照");
    };
    const first = await poll((x) => x.agents);
    assert.equal(first.sandbox, true);
    assert.equal(first.todos.length, 1);
    assert.equal(first.todos[0].identifier, "T-1");
    assert.equal(first.todos[0].agentId, "a");
    assert.doesNotMatch(
      JSON.stringify(first.todos),
      /SYNTHETIC_VALUE|description/,
    );
    assert.equal(first.recent.length, 1);
    assert.equal(first.agents[0].work.length, 1);
    assert.equal(first.agents[0].work[0].startedAt, null);
    const style = defaultStyle({ id: "a", portrait: 1 });
    const save = (auth, origin, look) =>
      fetch(base + "local-portrait", {
        method: "PUT",
        headers: { ...auth, origin, "content-type": "application/json" },
        body: JSON.stringify({ id: "a", style: look }),
      });
    const origin = new URL(base).origin;
    assert.equal((await save({}, origin, style)).status, 401);
    assert.equal(
      (await save(headers, "https://example.org", style)).status,
      403,
    );
    assert.equal((await save(headers, origin, style)).status, 204);
    const saved = await poll((x) => x.agents[0].style);
    assert.deepEqual(saved.agents[0].style, style);
    assert.equal((await save(headers, origin, null)).status, 204);
    const stream = await fetch(base + "events", { headers });
    const input = stream.body.getReader();
    let text = "";
    while (!text.includes("data: "))
      text += new TextDecoder().decode((await input.read()).value);
    await input.cancel();
    assert.doesNotMatch(
      text + JSON.stringify(first),
      /SYNTHETIC_VALUE|a@example.com/,
    );
    await writeFile(flag, "1");
    const stale = await poll((x) => x.stale);
    assert.equal(stale.observedAt, first.observedAt);
    assert.deepEqual(stale.agents, first.agents);
    assert.doesNotMatch(logs + JSON.stringify(stale), /SYNTHETIC_VALUE/);
  },
);

test("汇总页只输出数值，忽略名称、原始响应和异常字段", async () => {
  const { report } = await import("../scripts/workspace-report.mjs");
  const html = report({
    mode: "read-only",
    agents: 7,
    runtimes: 4,
    schedules: 8,
    blocked: { count: 3, partial: true },
    in_review: { count: 0 },
    sample: {
      runs: 12,
      started: 6,
      completed: 10,
      hasStatus: true,
      name: "SYNTHETIC_VALUE",
    },
    raw: "SYNTHETIC_VALUE",
  });
  assert.match(html, /6 \/ 12/);
  assert.match(html, /3⁺/);
  assert.doesNotMatch(html, /SYNTHETIC_VALUE|<script/i);
  assert.match(
    report({ mode: "demo", agents: "<input>", blocked: {}, in_review: {} }),
    /没有可供抽查/,
  );
});
