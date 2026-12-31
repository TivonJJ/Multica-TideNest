// Opt-in, single-user loopback sandbox. No caller-supplied URL, workspace,
// auth header or Multica conversation ID ever crosses this boundary.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { redact, sandboxId } from "./readonly.mjs";

const valid = (id) =>
  typeof id === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(id);
async function profileApi(env) {
  const profile = env.MULTICA_PROFILE;
  if (!valid(profile)) throw Error("对话模式需要明确的 Multica 桌面配置");
  const config = JSON.parse(
    await readFile(
      join(homedir(), ".multica", "profiles", profile, "config.json"),
      "utf8",
    ),
  );
  const base = new URL(config.server_url);
  if (
    !config.token ||
    base.username ||
    base.password ||
    (base.protocol !== "https:" &&
      !(
        base.protocol === "http:" &&
        ["127.0.0.1", "localhost", "[::1]"].includes(base.hostname)
      )) ||
    (env.MULTICA_SERVER_URL &&
      new URL(env.MULTICA_SERVER_URL).origin !== base.origin)
  )
    throw Error("请检查 Multica 桌面登录及服务地址");
  const workspace = env.MULTICA_WORKSPACE_ID;
  const api = async (path, body) => {
    const res = await fetch(new URL("/api/" + path, base), {
      method: body ? "POST" : "GET",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: "Bearer " + config.token,
        "X-Workspace-ID": workspace,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw Error("Multica 未接受请求");
    return res.json();
  };
  return api;
}

export async function localChat(env, read, progress) {
  const workspace = env.MULTICA_WORKSPACE_ID;
  const api = await profileApi(env);
  const rows = await api("workspaces");
  if (!(Array.isArray(rows) ? rows : rows.workspaces)?.some(w => w.id === workspace))
    throw Error("工作区不匹配");
  return conversationService(workspace, api, read, null, progress);
}

export async function sandboxChat(env, read) {
  const profile = env.MULTICA_PROFILE;
  const workspace = env.MULTICA_WORKSPACE_ID;
  const api = await profileApi(env);
  if (sandboxId(await api("workspaces")) !== workspace)
    throw Error("对话工作区不匹配");
  // Verify chat access without creating a session or loading message bodies.
  await api("chat/sessions");
  async function create(id, title) {
    // Keep the read-only adapter closed. The only CLI write is a parked,
    // assigned backlog item with a single literal, user-reviewed title.
    const desktop =
      "/Applications/Multica.app/Contents/Resources/app.asar.unpacked/resources/bin/multica";
    const bin = env.MULTICA_BIN || (existsSync(desktop) ? desktop : "multica");
    if (sandboxId(await api("workspaces")) !== workspace) throw Error();
    const { stdout } = await promisify(execFile)(
      bin,
      [
        "--profile",
        profile,
        "--workspace-id",
        workspace,
        "issue",
        "create",
        "--status",
        "backlog",
        "--no-start",
        "--assignee-id",
        id,
        "--title=" + title,
        "--output",
        "json",
      ],
      {
        timeout: 20000,
        env: { HOME: homedir(), PATH: env.PATH, LANG: env.LANG },
      },
    );
    return JSON.parse(stdout);
  }
  return conversationService(
    workspace,
    api,
    read,
    env.ATM_TASKS === "1" ? create : null,
  );
}

export function conversationService(workspace, api, read, create, progress) {
  // Opaque handles belong to one member and process. The browser cannot
  // choose a remote session ID or change the destination of future messages.
  const handles = new Map();
  const ids = new Map();
  function reference(id, sid) {
    const key = id + "/" + sid;
    if (!ids.has(key)) {
      const handle = randomUUID();
      ids.set(key, handle);
      handles.set(handle, { id, sid, pages: new Map() });
    }
    return ids.get(key);
  }
  const date = (value) =>
    Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
  async function browse(data, id) {
    const ref = handles.get(data.handle);
    if (data.op === "transcript" && ref?.id !== id) throw Error();
    const rows = await api("chat/sessions?status=all");
    if (!Array.isArray(rows)) throw Error();
    const own = rows.filter(
      (row) =>
        row.workspace_id === workspace && row.agent_id === id && valid(row.id),
    );
    if (data.op === "sessions") {
      return {
        sessions: own
          .map((row) => ({
            handle: reference(id, row.id),
            title: redact(row.title).slice(0, 120) || "未命名会话",
            archived: row.status === "archived",
            current: sessions.get(id) === row.id,
            at: date(row.updated_at ?? row.created_at),
          }))
          .sort((a, b) => (b.at ?? "").localeCompare(a.at ?? "")),
      };
    }
    if (!own.some((row) => row.id === ref.sid)) throw Error();
    const params = new URLSearchParams({ limit: "40" });
    if (data.before != null) {
      const cursor = ref.pages.get(data.before);
      if (!cursor) throw Error();
      params.set("before_id", cursor.id);
      params.set("before_created_at", cursor.created_at);
    }
    const page = await api(
      "chat/sessions/" + ref.sid + "/messages/page?" + params,
    );
    const messages = visibleMessages(page.messages, ref.sid, true);
    let before = null;
    if (page.has_more) {
      const cursor = page.next_cursor;
      if (!valid(cursor?.id) || !date(cursor.created_at)) throw Error();
      before = randomUUID();
      if (ref.pages.size >= 100)
        ref.pages.delete(ref.pages.keys().next().value);
      ref.pages.set(before, cursor);
    }
    return { messages, before };
  }
  function visibleMessages(rows, sid, timed = false) {
    if (
      !Array.isArray(rows) ||
      rows.some(
        (row) =>
          row.chat_session_id !== sid ||
          (row.workspace_id && row.workspace_id !== workspace),
      )
    )
      throw Error();
    return rows
      .slice(-40)
      .filter((row) => ["assistant", "user"].includes(row.role))
      .map((row) => ({
        role: row.role,
        content: row.failure_reason
          ? "执行失败，请在 Multica 检查运行记录"
          : redact(row.content).slice(0, 6000),
        ...(timed ? { at: date(row.created_at) } : {}),
      }));
  }
  const receipts = new Map();
  const sessions = new Map(),
    sending = new Set();
  async function handle(data, agent, snapshot) {
    const id = agent.id;
    if (!valid(id) || id !== data.agentId) throw Error();
    if (data.op === "sessions" || data.op === "transcript")
      return browse(data, id);
    if (data.op === "create") {
      if (
        !create ||
        sending.has(id) ||
        data.confirm !== "backlog" ||
        typeof data.title !== "string" ||
        !data.title.trim() ||
        data.title.length > 160 ||
        /[\x00-\x1f]/.test(data.title)
      )
        throw Error();
      sending.add(id);
      try {
        const row = await create(id, data.title.trim());
        if (
          row.workspace_id !== workspace ||
          row.assignee_id !== id ||
          row.assignee_type !== "agent" ||
          row.status !== "backlog" ||
          !valid(row.identifier)
        )
          throw Error();
        return { identifier: row.identifier };
      } finally {
        sending.delete(id);
      }
    }
    if (data.op === "output" || data.op === "task") {
      const issueId = data.issueId;
      if (!valid(issueId)) throw Error();
      const item = snapshot.issues?.find(
        (i) => i.id === issueId && i.agentId === id,
      );
      const running = agent.work?.some((r) => r.issueId === issueId);
      const past = snapshot.recent?.some(
        (r) => r.issueId === issueId && r.agentId === id,
      );
      if (
        data.op === "output"
          ? item?.status !== "done"
          : !item && !running && !past
      )
        throw Error();
      const full = await read(["issue", "get", issueId]);
      if (
        full.id !== issueId ||
        full.workspace_id !== workspace ||
        full.assignee_id !== id ||
        full.assignee_type !== "agent" ||
        (item && full.status !== item.status)
      )
        throw Error();
      const detail =
        data.op === "task"
          ? {
              title: redact(full.title).slice(0, 240),
              identifier: redact(full.identifier).slice(0, 60),
              status: full.status,
              description: redact(full.description).slice(0, 3000),
            }
          : {};
      if (!["done", "in_review"].includes(full.status))
        return { ...detail, notes: [] };
      const rows = await api("issues/" + issueId + "/comments");
      const list = Array.isArray(rows) ? rows : rows?.comments;
      if (!Array.isArray(list)) throw Error();
      return {
        ...detail,
        notes: list
          .filter(
            (c) =>
              c.issue_id === issueId &&
              c.author_type === "agent" &&
              c.author_id === id &&
              (!c.workspace_id || c.workspace_id === workspace) &&
              c.content,
          )
          .sort((a, b) =>
            String(a.created_at).localeCompare(String(b.created_at)),
          )
          .slice(-3)
          .map((c) => redact(c.content).slice(0, 1000)),
      };
    }
    const issue = agent.blocked.find((b) => b.id === data.issueId);
    if (data.issueId && !issue) throw Error();
    const session = sessions.get(id);
    if (data.op === "history") {
      if (!session) return { messages: [], active: false };
      const rows = await api("chat/sessions/" + session + "/messages");
      const messages = visibleMessages(rows, session);
      // Correlate a reply with the submitted turn without exposing remote IDs.
      const last = rows.at(-1),
        receipt = receipts.get(id);
      const submitted = receipt?.message && rows.find((row) =>
        row.role === "user" && row.id === receipt.message);
      if (receipt && !receipt.task && submitted && valid(submitted.input_task_id ?? submitted.task_id))
        receipt.task = submitted.input_task_id ?? submitted.task_id;
      const belongs =
        last?.role === "assistant" &&
        receipt?.sid === session &&
        (receipt.task && (last.input_task_id ?? last.task_id)
          ? receipt.task === (last.input_task_id ?? last.task_id)
          : receipt.message &&
            rows.findLast((row) => row.role === "user")?.id ===
              receipt.message);
      const matches = belongs && !last.failure_reason;
      const ownTurn = receipt && data.receipt === receipt.key &&
        receipt.sid === session && receipt.expires > Date.now();
      // Never accept a run ID from the chat UI. A slow CLI call must not delay replies.
      if (ownTurn && !belongs && progress && valid(receipt.task) &&
          !receipt.loading && Date.now() >= (receipt.next ?? 0)) {
        receipt.loading = true;
        Promise.resolve().then(() => progress(receipt.task))
          .then((items) => { receipt.steps = items; })
          .catch(() => {})
          .finally(() => {
            receipt.loading = false;
            receipt.next = Date.now() + 2200;
          });
      }
      if (receipt) {
        receipt.excerpt = matches ? messages.at(-1).content.slice(0,600) : null;
      }
      return {
        active: true,
        messages,
        ...(ownTurn && receipt.steps ? { steps: receipt.steps } : {}),
        ...(ownTurn && belongs && last.failure_reason ? { failed: true } : {}),
        ...(receipt ? { replyTo: matches ? receipt.key : null } : {}),
      };
    }
    async function verifyIssue() {
      if (!issue) throw Error();
      const full = await read(["issue", "get", issue.id]);
      if (
        full.id !== issue.id ||
        (full.workspace_id && full.workspace_id !== workspace) ||
        full.status !== "blocked" ||
        full.assignee_id !== id ||
        full.assignee_type !== "agent"
      )
        throw Error();
      return full;
    }
    if (data.op === "issue") {
      const full = await verifyIssue();
      return { description: redact(full.description).slice(0, 3000) };
    }
    if (
      data.op !== "send" ||
      typeof data.text !== "string" ||
      !data.text.trim() ||
      data.text.length > 2000 ||
      sending.has(id)
    )
      throw Error();
    sending.add(id);
    try {
      if (issue) await verifyIssue();
      let sid = session;
      if (!sid || data.fresh === true) {
        const created = await api("chat/sessions", {
          agent_id: id,
          title: "TideNest · 海滨办公室",
        });
        if (
          created.workspace_id !== workspace ||
          created.agent_id !== id ||
          !valid(created.id)
        )
          throw Error();
        sid = created.id;
        sessions.set(id, sid);
      }
      const result = await api("chat/sessions/" + sid + "/messages", {
        submission_id: randomUUID(),
        content:
          (issue
            ? "【阻塞任务 " + issue.identifier + "】" + issue.title + "\n"
            : "") + data.text.trim(),
      });
      if (!result.message_id && !result.task_id) throw Error();
      const key = randomUUID();
      receipts.set(id, {
        sid,
        key,
        expires: Date.now() + 15 * 60000,
        task: result.task_id,
        message: result.message_id,
      });
      return { sent: true, receipt: key };
    } finally {
      sending.delete(id);
    }
  }
  const handler = async (req, res, snapshot) => {
    const send = (code, data = {}) =>
      res
        .writeHead(code, {
          "content-type": "application/json",
          "cache-control": "no-store",
        })
        .end(JSON.stringify(data));
    const host = "127.0.0.1:" + req.socket.localPort;
    if (
      req.headers.host !== host ||
      req.headers.origin !== "http://" + host ||
      req.headers["content-type"] !== "application/json"
    )
      return send(403);
    if (!snapshot?.sandbox || snapshot.demo || snapshot.stale) return send(409);
    let raw = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 8192) return send(413);
    }
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return send(400);
    }
    const agent = snapshot.agents.find((a) => a.id === data?.agentId);
    if (!agent) return send(404);
    try {
      return send(200, await handle(data, agent, snapshot));
    } catch {
      return send(502);
    }
  };
  handler.operation = handle;
  handler.speechReply = (id, key) => {
    const receipt = receipts.get(id);
    if (receipt && receipt.key === key && receipt.sid === sessions.get(id) && receipt.expires > Date.now())
      return receipt.excerpt;
  };
  return handler;
}
