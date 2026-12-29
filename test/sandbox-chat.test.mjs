import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { conversationService } from "../sandbox-chat.mjs";

function setup() {
  const writes = [];
  const fixture = {
    snapshot: {
      sandbox: true,
      agents: [
        { id: "a", blocked: [{ id: "i", identifier: "ATM-1", title: "交付" }] },
        { id: "b", blocked: [] },
      ],
    },
    issue: {
      id: "i",
      status: "blocked",
      assignee_id: "a",
      assignee_type: "agent",
      description: "需要确认 https://example.invalid/test",
    },
    workspace: "sandbox",
    history: [
      {
        chat_session_id: "s1",
        role: "assistant",
        content: "请查看 https://example.invalid/private",
      },
    ],
    writes,
  };
  let seq = 0;
  const service = conversationService(
    "sandbox",
    async (path, body) => {
      if (!body) return fixture.history;
      writes.push({ path, body });
      if (path === "chat/sessions") {
        await fixture.wait;
        return {
          id: "s" + ++seq,
          workspace_id: fixture.workspace,
          agent_id: body.agent_id,
        };
      }
      return { message_id: "reply" };
    },
    async (args) => {
      assert.deepEqual(args, ["issue", "get", "i"]);
      return fixture.issue;
    },
  );
  fixture.post = async (data = {}, headers = {}) => {
    const req = Readable.from([JSON.stringify({ agentId: "a", ...data })]);
    req.socket = { localPort: 9000 };
    req.headers = {
      host: "127.0.0.1:9000",
      origin: "http://127.0.0.1:9000",
      "content-type": "application/json",
      ...headers,
    };
    const res = {
      writeHead(code) {
        this.code = code;
        return this;
      },
      end(raw) {
        this.data = JSON.parse(raw);
      },
    };
    await service(req, res, fixture.snapshot);
    return res;
  };
  return fixture;
}
const send = { op: "send", text: "确认尺寸", issueId: "i" };

test("只允许同源、最新沙盒快照里的成员及其本人阻塞，拒绝无效正文", async () => {
  const { post, snapshot, writes } = setup();
  for (const headers of [
    { origin: "http://localhost:9000" },
    { host: "example.invalid:9000" },
    { "content-type": "text/plain" },
  ])
    assert.equal((await post(send, headers)).code, 403);
  for (const key of ["demo", "stale", "sandbox"]) {
    snapshot[key] = key !== "sandbox";
    assert.equal((await post(send)).code, 409);
    snapshot[key] = key === "sandbox";
  }
  for (const patch of [
    { agentId: "other" },
    { issueId: "other" },
    { agentId: "b" },
    { op: "delete" },
    { text: " " },
    { text: "x".repeat(2001) },
  ])
    assert.ok((await post({ ...send, ...patch })).code >= 400);
  assert.deepEqual(writes, []);
});

test("打开、看阻塞和读历史不创建会话，发送前再次确认任务归属和状态", async () => {
  const { post, issue, writes } = setup();
  assert.deepEqual((await post({ op: "history" })).data, {
    messages: [],
    active: false,
  });
  assert.deepEqual((await post({ op: "issue", issueId: "i" })).data, {
    description: "需要确认 [链接]",
  });
  issue.assignee_id = "b";
  assert.equal((await post(send)).code, 502);
  issue.assignee_id = "a";
  issue.workspace_id = "other";
  assert.equal((await post(send)).code, 502);
  issue.workspace_id = "sandbox";
  issue.status = "done";
  assert.equal((await post(send)).code, 502);
  assert.deepEqual(writes, []);
});

test("按成员隔离并复用服务端会话，主动新建才切换，历史按会话校验并脱敏", async () => {
  const { post, writes } = setup();
  assert.equal((await post({ ...send, session: "injected" })).code, 200);
  assert.equal(writes[0].body.agent_id, "a");
  assert.equal(writes[1].path, "chat/sessions/s1/messages");
  assert.equal(writes[1].body.content, "【阻塞任务 ATM-1】交付\n确认尺寸");
  assert.deepEqual((await post({ op: "history" })).data.messages, [
    { role: "assistant", content: "请查看 [链接]" },
  ]);
  assert.equal(
    (await post({ op: "history", agentId: "b" })).data.active,
    false,
  );
  await post(send);
  assert.equal(writes[2].path, writes[1].path);
  assert.notEqual(writes[2].body.submission_id, writes[1].body.submission_id);
  await post({ ...send, fresh: true });
  assert.equal(writes[4].path, "chat/sessions/s2/messages");
  assert.equal((await post({ op: "history" })).code, 502);
});

test("拦截同一成员的并发重复发送，异常工作区不发送正文", async () => {
  const ctx = setup();
  let release;
  ctx.wait = new Promise((resolve) => (release = resolve));
  const pending = ctx.post(send);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal((await ctx.post(send)).code, 502);
  ctx.workspace = "other";
  release();
  assert.equal((await pending).code, 502);
  assert.equal(ctx.writes.length, 1);
});
