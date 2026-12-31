import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { conversationService } from "../sandbox-chat.mjs";

function setup(create) {
  const writes = [];
  const fixture = {
    snapshot: {
      sandbox: true,
      agents: [
        { id: "a", blocked: [{ id: "i", identifier: "DEMO-1", title: "交付" }] },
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
      if (path === "chat/sessions?status=all") return fixture.sessions;
      if (path.includes("/messages/page?")) {
        fixture.pagePath = path;
        return fixture.page;
      }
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
    create,
  );
  fixture.speechReply = service.speechReply;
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
  assert.equal(writes[1].body.content, "【阻塞任务 DEMO-1】交付\n确认尺寸");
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

test("仅单独启用的待办服务接受二次确认，限制在沙盒已知成员，拒绝意外状态", async () => {
  const task = { op: "create", title: "补验入口标识", confirm: "backlog" };
  assert.equal((await setup().post(task)).code, 502);
  const received = [];
  let status = "backlog";
  const f = setup(async (id, title) => {
    received.push([id, title]);
    return {
      workspace_id: "sandbox",
      assignee_id: id,
      assignee_type: "agent",
      identifier: "DEMO-2",
      status,
    };
  });
  for (const patch of [
    { confirm: false },
    { title: " " },
    { title: "a\nb" },
    { agentId: "x" },
    { title: "x".repeat(161) },
  ])
    assert.ok((await f.post({ ...task, ...patch })).code >= 400);
  assert.equal(received.length, 0);
  assert.deepEqual((await f.post(task)).data, { identifier: "DEMO-2" });
  assert.deepEqual(received, [["a", task.title]]);
  status = "todo";
  assert.equal((await f.post(task)).code, 502);
  assert.deepEqual(f.writes, []);
});

test("成果摘要只取已完成任务本人的评论，剔除外部链接及其他成员", async () => {
  const f = setup(),
    data = { op: "output", issueId: "i" };
  assert.equal((await f.post(data)).code, 502);
  f.snapshot.issues = [{ status: "done", id: "i", agentId: "a" }];
  assert.equal((await f.post(data)).code, 502);
  Object.assign(f.issue, { status: "done", workspace_id: "sandbox" });
  const comment = {
    author_id: "a",
    author_type: "agent",
    issue_id: "i",
    content: "交付 https://example.invalid/file",
  };
  f.history = [
    comment,
    { ...comment, author_id: "b" },
    { ...comment, issue_id: "j" },
    { ...comment, workspace_id: "wrong" },
  ];
  assert.deepEqual((await f.post(data)).data, { notes: ["交付 [链接]"] });
  assert.deepEqual(f.writes, []);
});

test("会议引用须匹配最新发送回执，不把旧回复、失败或错误会话当作本次结果", async () => {
  const f = setup();
  const { receipt } = (await f.post(send)).data;
  const history = async () => (await f.post({ op: "history" })).data;
  assert.ok(receipt);
  assert.equal((await history()).replyTo, null);
  f.history.unshift({
    chat_session_id: "s1",
    role: "user",
    id: "reply",
    content: "提问",
  });
  assert.equal((await history()).replyTo, receipt);
  assert.equal(f.speechReply("a", receipt), "请查看 [链接]");
  assert.equal(f.speechReply("a", "earlier"), undefined);
  assert.equal(f.speechReply("b", receipt), undefined);
  f.history.at(-1).failure_reason = "failed";
  assert.equal((await history()).replyTo, null);
  assert.ok(!f.speechReply("a", receipt));
  f.history.at(-1).chat_session_id = "s2";
  assert.equal((await f.post({ op: "history" })).code, 502);
});

test("历史会话隔离成员、工作区、分页游标和发送目标，拒绝外部会话 ID", async () => {
  const f = setup();
  const base = {
    id: "prior",
    workspace_id: "sandbox",
    agent_id: "a",
    title: "海报 https://example.invalid",
    status: "archived",
    updated_at: "2026-01-02T01:02:03Z",
  };
  f.sessions = [
    base,
    { ...base, id: "foreign", workspace_id: "elsewhere" },
    { ...base, id: "else", agent_id: "b" },
  ];
  const list = await f.post({ op: "sessions" });
  assert.equal(list.data.sessions.length, 1);
  const [item] = list.data.sessions;
  assert.equal(item.title, "海报 [链接]");
  assert.equal(item.archived, true);
  assert.ok(item.handle && !JSON.stringify(list.data).includes("prior"));
  const read = { op: "transcript", handle: item.handle };
  for (const patch of [
    { agentId: "b" },
    { handle: "prior" },
    { before: "external" },
  ])
    assert.equal((await f.post({ ...read, ...patch })).code, 502);
  f.page = {
    messages: [
      { chat_session_id: "prior", role: "assistant", content: "token=hidden" },
      { chat_session_id: "prior", role: "tool", content: "private" },
    ],
    has_more: true,
    next_cursor: { id: "m1", created_at: "2026-01-02T01:02:03Z" },
  };
  const first = await f.post(read);
  assert.ok(first.data.before);
  assert.deepEqual(first.data.messages, [
    { role: "assistant", content: "[已隐藏]", at: null },
  ]);
  await f.post({ ...read, before: first.data.before });
  assert.match(f.pagePath, /before_id=m1/);
  f.page.messages[0].chat_session_id = "foreign";
  assert.equal((await f.post(read)).code, 502);
  f.sessions = [];
  assert.equal((await f.post(read)).code, 502);
  assert.deepEqual(f.writes, []);
  await f.post(send);
  assert.equal(f.writes[0].path, "chat/sessions");
  assert.equal(f.writes[1].path, "chat/sessions/s1/messages");
});

test("详情只读核对快照、工作区、状态、负责人，只返回本人脱敏评论", async () => {
  const f = setup(),
    request = { op: "task", issueId: "i" };
  Object.assign(f.issue, {
    workspace_id: "sandbox",
    title: "验收",
    identifier: "DEMO-1",
    status: "in_review",
  });
  assert.equal((await f.post(request)).code, 502);
  f.snapshot.issues = [{ id: "i", status: "in_review", agentId: "a" }];
  f.history = [
    {
      author_type: "agent",
      author_id: "a",
      issue_id: "i",
      content: "已交付 token=redactme",
    },
    { author_type: "agent", author_id: "b", issue_id: "i", content: "other" },
  ];
  const result = await f.post(request);
  assert.equal(result.code, 200);
  assert.deepEqual(result.data.notes, ["已交付 [已隐藏]"]);
  assert.ok(!result.data.description.includes("https:"));
  for (const patch of [
    { workspace_id: "elsewhere" },
    { assignee_id: "b" },
    { status: "done" },
  ]) {
    const original = f.issue;
    f.issue = { ...original, ...patch };
    assert.equal((await f.post(request)).code, 502);
    f.issue = original;
  }
  f.snapshot.issues = [];
  f.snapshot.recent = [{ issueId: "i", agentId: "b" }];
  assert.equal((await f.post(request)).code, 502);
  f.snapshot.agents[0].work = [{ issueId: "i" }];
  f.issue.status = "in_progress";
  assert.deepEqual((await f.post(request)).data.notes, []);
  assert.deepEqual(f.writes, []);
});

test("当前回执只查询服务端确认的执行，忽略前端指定的任务和过期轮次", async () => {
  const reads = [];
  const chat = conversationService("w", async (path,body)=>{
    if(path==="chat/sessions") return {id:"s",agent_id:"a",workspace_id:"w"};
    return body ? {task_id:"real"} : [];
  }, null, null, async task=>{
    reads.push(task);
    return [{type:"tool_use",tool:"Read"}];
  });
  const call = args=>chat.operation({agentId:"a",...args},{id:"a",blocked:[]},{});
  const {receipt}=await call({op:"send",text:"QA"});
  const history=key=>call({op:"history",receipt:key,taskId:"wrong"});
  await history("old");
  assert.deepEqual(reads,[]);
  await history(receipt);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal((await history(receipt)).steps[0].tool,"Read");
  assert.deepEqual(reads,["real"]);
  assert.equal((await history("old")).steps,undefined);
  await call({op:"send",text:"Next"});
  assert.equal((await history(receipt)).steps,undefined);
});
