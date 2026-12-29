// Opt-in, single-user loopback sandbox. No caller-supplied URL, workspace,
// auth header or Multica conversation ID ever crosses this boundary.
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { redact, sandboxId } from "./readonly.mjs";

const valid = (id) =>
  typeof id === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(id);
export async function sandboxChat(env, read) {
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
  if (sandboxId(await api("workspaces")) !== workspace)
    throw Error("对话工作区不匹配");
  // Verify chat access without creating a session or loading message bodies.
  await api("chat/sessions");
  return conversationService(workspace, api, read);
}

export function conversationService(workspace, api, read) {
  const sessions = new Map(),
    sending = new Set();
  async function handle(data, agent) {
    const id = agent.id;
    if (!valid(id) || id !== data.agentId) throw Error();
    const issue = agent.blocked.find((b) => b.id === data.issueId);
    if (data.issueId && !issue) throw Error();
    const session = sessions.get(id);
    if (data.op === "history") {
      if (!session) return { messages: [], active: false };
      const rows = await api("chat/sessions/" + session + "/messages");
      if (
        !Array.isArray(rows) ||
        rows.some((row) => row.chat_session_id !== session)
      )
        throw Error();
      const messages = rows
        .slice(-40)
        .filter((row) => ["assistant", "user"].includes(row.role))
        .map((row) => ({
          role: row.role,
          content: row.failure_reason
            ? "执行失败，请在 Multica 检查运行记录"
            : redact(row.content).slice(0, 6000),
        }));
      return { active: true, messages };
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
          title: "ATM · 海滨办公室",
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
      return { sent: true };
    } finally {
      sending.delete(id);
    }
  }
  return async (req, res, snapshot) => {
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
      return send(200, await handle(data, agent));
    } catch {
      return send(502);
    }
  };
}
