import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test(
  "本机绑定只接受当前列表，失败保留快照，跨工作区和重启隔离缓存",
  { timeout: 30000 },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "tn-local-"));
    const bin = join(dir, "multica");
    const saved = join(dir, "data", "local-workspace");
    const revoked = join(dir, "revoked");
    await writeFile(
      bin,
      `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args.shift() !== "--profile" || args.shift() !== "test-profile") process.exit(1);
if (args[0] === "workspace") {
 const revoked = require("node:fs").existsSync(__dirname+"/revoked");
 console.log(JSON.stringify({workspaces:[
   {id:"opaque-one",name:"One", secret:"SECRET"},
   ...revoked ? [] : [{id:"opaque-two",name:"Two"}],
   {id:"opaque-failed",slug:"Failed"},
   {id:"--unsafe",name:"invalid"},
 ]}));
 process.exit(0);
}
if (args.shift() !== "--workspace-id") process.exit(1);
const id = args.shift();
if (id === "opaque-failed" || id !== process.env.MULTICA_WORKSPACE_ID) process.exit(1);
const team = id === "opaque-one" ? "One" : "Two";
const mock = {
 "agent list": [{id:"a", name:team, status:"working", workspace_id:id}],
 "runtime list": [],
 "squad list": [],
 "agent tasks": {tasks:[{id:"run",status:"running",issue_id:"issue"}],has_more:false},
 "issue get": {id:"issue", title:team+" work"},
 "issue list": {issues:args.includes("todo") ? [{id:"i",title:team+" todo"}] : [], has_more:false},
 "autopilot list": [],
};
console.log(JSON.stringify(mock[args.slice(0,2).join(" ")]));
`,
      { mode: 0o700 },
    );
    let child, origin;
    const stop = async () => {
      if (child && child.exitCode === null && !child.signalCode) {
        const exited = once(child, "exit");
        child.kill();
        await exited;
      }
    };
    t.after(async () => {
      await stop();
      await rm(dir, { recursive: true, force: true });
    });
    async function start(local = true) {
      await stop();
      child = spawn(
        process.execPath,
        [join(process.cwd(), "server.mjs"), ...(local ? ["--local"] : [])],
        {
          cwd: dir,
          env: {
            PATH: process.env.PATH,
            HOME: dir,
            PORT: "0",
            MULTICA_BIN: bin,
            MULTICA_PROFILE: "test-profile",
            FAST_SECONDS: "60",
            DEMO: local ? "0" : "1",
            TIDENEST_SPEECH_DISABLED: "1",
          },
          stdio: ["ignore", "pipe", "inherit"],
        },
      );
      origin = String((await once(child.stdout, "data"))[0]).match(
        /http:\/\/127\.0\.0\.1:\d+/,
      )[0];
    }
    const headers = {
      "X-TideNest": "workspace",
      "Content-Type": "application/json",
    };
    const snapshot = async () => (await fetch(origin + "/api/office")).json();
    const change = async (current, scope, from = origin) =>
      (
        await fetch(origin + "/api/workspaces", {
          method: "POST",
          headers: { ...headers, origin: from },
          body: JSON.stringify({ current, scope }),
        })
      ).status;
    await start();
    assert.equal((await snapshot()).demo, true);
    assert.equal((await fetch(origin + "/api/workspaces")).status, 403);
    const list = await (
      await fetch(origin + "/api/workspaces", { headers })
    ).json();
    assert.deepEqual(
      list.map((x) => x.label),
      ["One", "Two", "Failed"],
    );
    assert.doesNotMatch(JSON.stringify(list), /opaque|SECRET|test-profile/);
    const [one, two, failed] = list.map((x) => x.scope);
    assert.equal(await change("", one, "https://invalid.example"), 403);
    assert.equal(await change("", "opaque-one"), 400);
    assert.equal(await change("", "0".repeat(20)), 404);
    const stream = await fetch(origin + "/api/events");
    assert.equal(await change("", one), 200);
    assert.match(await stream.text(), /event: workspace/);
    assert.equal((await snapshot()).binding.label, "One");
    assert.equal((await snapshot()).historyAvailable, true);
    const desk = (body, from = origin) =>
      fetch(origin + "/api/desk", {
        method: "POST",
        headers: { ...headers, "X-TideNest": "desk", origin: from },
        body: JSON.stringify({ scope: one, ...body }),
      });
    assert.equal((await desk({ op: "issues" })).status, 403);
    const archive = await (
      await desk({ op: "archiveAccess", agentId: "a" })
    ).json();
    assert.ok(archive.token);
    const chat = await (await desk({ op: "chatAccess", agentId: "a" })).json();
    assert.ok(chat.token);
    for (const op of ["sessions", "transcript", "issues", "update"])
      assert.equal(
        (await desk({ ...chat, op, agentId: "a", confirm: true })).status,
        403,
      );
    assert.equal((await desk({ ...chat, op: "history", agentId: "b" })).status, 403);
    assert.equal((await desk({ ...chat, op: "send", agentId: "a" })).status, 409);
    assert.equal((await desk({ ...chat, op: "lock" })).status, 200);
    assert.equal((await desk({ ...chat, op: "history", agentId: "a" })).status, 403);
    for (const op of ["issues", "send", "update", "history", "agent"])
      assert.equal(
        (await desk({ ...archive, op, agentId: "a", confirm: true })).status,
        403,
      );
    assert.equal(
      (await desk({ ...archive, op: "sessions", agentId: "b" })).status,
      403,
    );
    assert.equal((await desk({ ...archive, op: "lock" })).status, 200);
    assert.equal(
      (await desk({ ...archive, op: "sessions", agentId: "a" })).status,
      403,
    );
    assert.equal(
      (await desk({ op: "openPanel" }, "https://example.org"))
        .status,
      403,
    );
    const { token } = await (
      await desk({ op: "openPanel" })
    ).json();
    assert.ok(token);
    assert.equal((await desk({ op: "issues", token })).status, 200);
    assert.equal((await desk({ op: "create", token })).status, 409);
    assert.equal((await desk({ op: "issues", token, scope: two })).status, 409);
    assert.equal(await change("", two), 409);
    assert.equal(await change(one, failed), 503);
    assert.equal((await snapshot()).binding.label, "One");
    assert.equal(await readFile(saved, "utf8"), one);
    await writeFile(revoked, "");
    assert.equal(await change(one, two), 404);
    await rm(revoked);
    assert.equal(await change(one, two), 200);
    assert.equal((await desk({ op: "issues", token, scope: two })).status, 403);
    const data = await snapshot();
    assert.equal(data.agents[0].work[0].issue.title, "Two work");
    assert.equal(data.todos[0].title, "Two todo");
    assert.ok(!data.speechReady && !data.chatEnabled && !data.tasksEnabled);
    assert.equal(
      (await fetch(origin + "/api/sandbox-chat", { method: "POST" })).status,
      405,
    );
    await start();
    assert.equal((await snapshot()).binding.label, "Two");
    assert.equal(await change(two, ""), 200);
    assert.equal((await snapshot()).demo, true);
    assert.equal(await readFile(saved, "utf8"), "");
    await start(false);
    assert.equal(
      (await fetch(origin + "/api/workspaces", { headers })).status,
      403,
    );
    assert.equal(await change("", one), 405);
  },
);
