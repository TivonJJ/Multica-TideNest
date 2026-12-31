import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { desktopProfile } from "./desktop-profile.mjs";
import { reader, records, redact, validId } from "./readonly.mjs";

export function workspaceScope(profile, id, server) {
  const parts = [profile || "", id || "default"];
  if (server) parts.push(server);
  return createHash("sha256")
    .update(JSON.stringify(parts))
    .digest("hex")
    .slice(0, 20);
}

// Only the server maps the public selector to a CLI workspace. Check membership
// again at switch time, including when restoring a saved selection.
export async function discover(env = process.env) {
  const profile =
    env.MULTICA_PROFILE || (env.MULTICA_SERVER_URL ? "" : desktopProfile(env));
  const base = {
    ...env,
    MULTICA_PROFILE: profile || "",
    MULTICA_WORKSPACE_ID: "",
  };
  const rows = records(await reader(base)(["workspace", "list"]), "workspaces");
  const choices = new Map();
  for (const row of rows) {
    if (!validId(row?.id)) continue;
    const scope = workspaceScope(profile, row.id, env.MULTICA_SERVER_URL);
    const name = [row.name, row.slug].find(
      (x) => typeof x === "string" && x.trim(),
    );
    const label = redact(name).trim().slice(0, 64) || "Multica";
    choices.set(scope, {
      binding: { scope, label },
      environment: { ...base, MULTICA_WORKSPACE_ID: row.id },
      read: reader({ ...base, MULTICA_WORKSPACE_ID: row.id }),
    });
  }
  return choices;
}

export function localWorkspaces(createOffice) {
  const dir = join(process.cwd(), "data");
  const file = join(dir, "local-workspace");
  let active,
    switching = false;

  async function prepare(scope) {
    const selection = scope ? (await discover()).get(scope) : null;
    if (scope && !selection) return;
    const next = await createOffice(selection);
    await next.prepare();
    return next;
  }

  async function initialize() {
    const saved = await readFile(file, "utf8").catch(() => "");
    if (saved) {
      try {
        active = await prepare(saved);
      } catch {}
      if (!active)
        console.warn(
          "无法恢复上次绑定，已返回演示。请在设置中重新选择工作区。",
        );
    }
    active ??= await prepare("");
    active.start();
  }

  async function handle(req, res) {
    res.setHeader("cache-control", "no-store");
    res.setHeader("content-type", "application/json");
    const reply = (status, value = {}) =>
      res.writeHead(status).end(JSON.stringify(value));
    if (req.headers["x-tidenest"] !== "workspace") return reply(403);
    if (req.method === "GET") {
      try {
        const choices = await discover();
        return reply(
          200,
          [...choices.values()].map((x) => x.binding),
        );
      } catch (error) {
        const code =
          error.message === "未找到 Multica CLI"
            ? "cli"
            : error.message.includes("MULTICA_PROFILE")
              ? "profile"
              : "unavailable";
        return reply(503, { code });
      }
    }
    if (req.method !== "POST") return reply(405);
    if (
      req.headers.origin !== "http://" + req.headers.host ||
      req.headers["content-type"] !== "application/json"
    )
      return reply(403);
    let body = "";
    try {
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 200) return reply(413);
      }
      body = JSON.parse(body);
    } catch {
      return reply(400);
    }
    const scope = body?.scope;
    if (typeof scope !== "string" || (scope && !/^[a-f0-9]{20}$/.test(scope)))
      return reply(400);
    if (switching || body.current !== active.scope) return reply(409);
    if (scope && scope === active.scope) return reply(200);
    switching = true;
    try {
      const next = await prepare(scope);
      if (!next) return reply(404);
      await mkdir(dir, { recursive: true });
      const tmp = file + "." + process.pid;
      await writeFile(tmp, scope, { mode: 0o600 });
      await rename(tmp, file);
      const previous = active;
      active = next;
      previous.stop();
      active.start();
      return reply(200);
    } catch {
      return reply(503);
    } finally {
      switching = false;
    }
  }
  return {
    initialize,
    handle,
    get office() {
      return active;
    },
  };
}
