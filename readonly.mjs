import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { existsSync } from "node:fs";

const run = promisify(execFile);
const desktop =
  "/Applications/Multica.app/Contents/Resources/app.asar.unpacked/resources/bin/multica";
export const validId = (value) =>
  typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value);
const fields = "id,identifier,title,assignee_type,assignee_id,updated_at";

export function allowed(args) {
  if (!Array.isArray(args) || args.some((x) => typeof x !== "string"))
    return false;
  const [area, action, ...rest] = args;
  if (
    action === "list" &&
    ["agent", "squad", "project", "runtime", "autopilot", "workspace"].includes(
      area,
    )
  )
    return rest.length === 0;
  if (area === "squad" && action === "member")
    return rest.length === 2 && rest[0] === "list" && validId(rest[1]);
  if (
    (area === "autopilot" && ["trigger-list", "runs"].includes(action)) ||
    (area === "issue" && action === "get")
  )
    return rest.length === 1 && validId(rest[0]);
  if (area === "agent" && action === "tasks") {
    const [agent, flag, limit, before, cursor] = rest;
    return (
      validId(agent) &&
      flag === "--limit" &&
      /^(?:[1-9]\d?|1\d\d|200)$/.test(limit) &&
      (rest.length === 3 ||
        (rest.length === 5 &&
          before === "--before" &&
          /^[^\s-][^\s]{0,1023}$/.test(cursor)))
    );
  }
  if (area === "issue" && action === "list") {
    const [
      statusFlag,
      status,
      limitFlag,
      limit,
      offsetFlag,
      offset,
      fieldFlag,
      projection,
    ] = rest;
    return (
      rest.length === 8 &&
      statusFlag === "--status" &&
      ["blocked", "in_review", "done", "todo", "backlog", "in_progress", "cancelled"].includes(status) &&
      limitFlag === "--limit" &&
      limit === "100" &&
      offsetFlag === "--offset" &&
      /^\d+$/.test(offset) &&
      fieldFlag === "--fields" &&
      projection === fields
    );
  }
  return false;
}

export function reader(env = process.env) {
  const execute = workspaceCommand(env);
  return async (args) => {
    if (!allowed(args)) throw Error("拒绝非只读命令或无效参数");
    return execute(args);
  };
}

// Internal transport. Only typed server operations construct argument lists.
export function workspaceCommand(env) {
  const bin = env.MULTICA_BIN || (existsSync(desktop) ? desktop : "multica");
  const workspace = env.MULTICA_WORKSPACE_ID;
  const profile = env.MULTICA_PROFILE;
  const prefix = profile ? ["--profile", profile] : [];
  if (workspace) prefix.push("--workspace-id", workspace);
  const childEnv = Object.fromEntries(
    Object.entries(env).filter(([key]) =>
      /^(?:PATH|HOME|USER|LANG|TMPDIR|XDG_CONFIG_HOME|MULTICA_(?:WORKSPACE_ID|SERVER_URL|PROFILE|API_KEY|TOKEN)|HTTPS?_PROXY|NO_PROXY|SSL_CERT_FILE)$/i.test(
        key,
      ),
    ),
  );
  return async (args, { write = false } = {}) => {
    if (
      !Array.isArray(args) ||
      (workspace && !validId(workspace)) ||
      (profile && !validId(profile))
    )
      throw Error("拒绝非只读命令或无效参数");
    let stdout;
    try {
      ({ stdout } = await run(bin, [...prefix, ...args, "--output", "json"], {
        env: childEnv,
        maxBuffer: 64 * 1024 * 1024,
        timeout: 60000,
        windowsHide: true,
      }));
    } catch (e) {
      if (e.code === "ENOENT") throw Error("未找到 Multica CLI");
      if (/no server configured/i.test(e.stderr ?? ""))
        throw Error("当前 CLI 配置未指定服务器，请检查 MULTICA_PROFILE");
      if (e.killed) throw Error("Multica 读取超时");
      if (
        /not logged in|unauthorized|authentication required|please log in|multica login/i.test(
          e.stderr ?? "",
        )
      )
        throw Error("Multica 需要登录");
      throw Error("Multica 读取失败");
    }
    try {
      if (write && !stdout.trim()) return {};
      return JSON.parse(stdout, (key, value) => {
        if (
          workspace &&
          key === "workspace_id" &&
          value != null &&
          value !== workspace
        )
          throw Error();
        return value;
      });
    } catch {
      throw Error("Multica 响应格式异常");
    }
  };
}

export function records(result, ...keys) {
  if (Array.isArray(result)) return result;
  for (const key of keys) if (Array.isArray(result?.[key])) return result[key];
  throw Error("Multica 列表格式异常");
}

export async function issuePages(read, status) {
  const issues = new Map();
  let offset = 0,
    partial = false;
  for (let page = 0; page < 5; page++) {
    const res = await read([
      "issue",
      "list",
      "--status",
      status,
      "--limit",
      "100",
      "--offset",
      String(offset),
      "--fields",
      fields,
    ]);
    const list = records(res, "issues");
    const before = issues.size;
    for (const issue of list) {
      if (!issue?.id) {
        partial = true;
        continue;
      }
      issues.set(issue.id, issue);
    }
    if (!res.has_more)
      return {
        issues: [...issues.values()],
        partial: partial || res.has_more !== false,
      };
    if (before === issues.size) break;
    offset += list.length;
  }
  return { issues: [...issues.values()], partial: true };
}

export async function taskPages(read, agentId, maxPages = 3) {
  const runs = new Map(),
    seen = new Set();
  let cursor;
  for (let page = 0; page < maxPages; page++) {
    const res = await read([
      "agent",
      "tasks",
      agentId,
      "--limit",
      "30",
      ...(cursor ? ["--before", cursor] : []),
    ]);
    const list = records(res, "tasks", "runs");
    for (const r of list) if (r?.id && !runs.has(r.id)) runs.set(r.id, r);
    cursor = res.next_cursor ?? res.next_before;
    if (!cursor || res.has_more === false)
      return { runs: [...runs.values()], partial: res.has_more !== false };
    if (seen.has(cursor)) break;
    seen.add(cursor);
  }
  return { runs: [...runs.values()], partial: true };
}

export function redact(text) {
  return String(text ?? "")
    .replace(
      /-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/gi,
      "[已隐藏]",
    )
    .replace(/\b(?:https?|postgres(?:ql)?|redis|mongodb):\/\/\S+/gi, "[链接]")
    .replace(/\b(?:bearer|basic)\s+\S+/gi, "[已隐藏]")
    .replace(
      /(?:[\w-]*(?:password|passwd|secret|token|api[_-]?key)|密码|密钥|令牌)["']?\s*[:=：]\s*(?:"[^"]*"|'[^']*'|\S+)/gi,
      "[已隐藏]",
    )
    .replace(
      /(?:sk-|gh[pousr]_|github_pat_|xox[bpars]-|AIza|AKIA|ASIA)[\w-]{10,}|eyJ[\w-]+\.[\w-]+\.[\w-]+/g,
      "[已隐藏]",
    )
    .replace(/[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[邮箱]")
    .replace(
      /(?:\+?\d{1,3}[\s-]?)?\(?\b\d{2,3}\)?[\s-]?\d{4}[\s-]?\d{4}\b/g,
      "[电话]",
    );
}

export function sandboxId(response) {
  const candidates = records(response, "workspaces").filter((w) =>
    [w.slug, w.name].some(
      (n) => typeof n === "string" && n.trim().toLowerCase() === "atm-sandbox",
    ),
  );
  if (candidates.length !== 1 || !validId(candidates[0].id))
    throw Error("无法唯一确认 atm-sandbox，已停止");
  return candidates[0].id;
}
