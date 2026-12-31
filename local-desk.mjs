// Loopback only. No CLI arguments, URLs, credentials or workspace IDs from the browser.
import { summarize } from "./context.mjs";
import { randomUUID } from "node:crypto";
import { validId, records, redact, workspaceCommand } from "./readonly.mjs";
import { createManage } from "./manage.mjs";
import { localChat } from "./sandbox-chat.mjs";

const writes = new Set([
  "create",
  "update",
  "bulk",
  "comment",
  "cancel",
  "rerun",
  "planSave",
  "trigger",
  "rule",
  "agentSave",
  "skill",
  "send",
]);
const statuses = [
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "blocked",
  "done",
  "cancelled",
];
function check(ok, status = 400) {
  if (!ok) throw Object.assign(Error("Invalid operation"), { status });
}
function string(value, limit, optional = false) {
  check(
    typeof value === "string" &&
      value.length <= limit &&
      !value.includes("\0") &&
      (optional || value.trim()),
  );
  return value;
}
function id(value) {
  check(validId(value));
  return value;
}
function rule(b) {
  const cron = string(b.cron, 160).trim();
  check(/^[\d*/,\-]+(\s+[\d*/,\-]+){4}$/.test(cron));
  const zone = string(b.zone, 80);
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
  } catch {
    check(false);
  }
  return ["--cron", cron, "--timezone", zone];
}
const short = (value) => redact(value).slice(0, 300);
const summary = (i) => ({
  id: i.id,
  identifier: short(i.identifier),
  title: short(i.title),
  status: i.status,
  assignee: i.assignee_type === "agent" ? i.assignee_id : null,
  activityAt: i.last_activity_at ?? i.updated_at ?? i.created_at,
});
const run = (r) => ({
  id: r.id,
  issueId: r.issue_id,
  agentId: r.agent_id,
  status: r.status,
  kind: r.kind || r.source,
  scheduleId: r.autopilot_id || r.schedule_id,
  error: short(
    r.failure_reason ||
      (typeof r.error === "string" ? r.error : r.error?.message),
  ),
  at:
    r.completed_at ??
    r.started_at ??
    r.dispatched_at ??
    r.triggered_at ??
    r.created_at,
  title: short(
    r.title ||
      r.issue_title ||
      r.autopilot_title ||
      r.schedule_title ||
      r.trigger_summary,
  ),
  taskId: r.task_id ?? r.agent_task_id,
});

export function operations(
  selection,
  snapshot,
  active,
  execute = workspaceCommand(selection.environment),
  speech,
) {
  const workspace = selection.environment.MULTICA_WORKSPACE_ID;
  const managed = createManage({ multica: execute, redact });
  const write = (args) => {
    check(active() && !snapshot().stale, 409);
    return execute(args, { write: true });
  };
  async function progress(task) {
    check(active() && !snapshot().stale, 409);
    const rows = records(await execute(["issue", "run-messages", id(task)]), "messages");
    return rows.filter((m) => ["text", "tool_use", "tool_result"].includes(m.type))
      .sort((a,b) => (a.seq ?? 0) - (b.seq ?? 0)).slice(-20)
      .map((m) => ({
        at: m.created_at,
        type: m.type,
        tool: short(m.tool),
        text: redact(m.type === "text" ? m.content : m.input?.description).slice(0,160),
      }));
  }
  let chat;
  return async (b) => {
    const data = snapshot();
    const member = (value) => {
      const agent = data.agents.find((a) => a.id === id(value));
      check(agent, 404);
      return agent;
    };
    const plan = () => {
      check(
        data.schedules.some((p) => p.id === id(b.id)),
        404,
      );
      return b.id;
    };
    const issue = async (ref) => {
      const current = await execute(["issue", "get", id(ref)]);
      check(current.id === ref && current.workspace_id === workspace, 409);
      return current;
    };
    switch (b.op) {
      case "issues": {
        if (b.query)
          return {
            items: await managed.search(string(b.query, 200)),
            search: true,
          };
        const items = new Map();
        let offset = 0;
        for (;;) {
          check(active(), 409);
          const page = await execute([
            "issue",
            "list",
            "--include-closed",
            "--limit",
            "100",
            "--offset",
            String(offset),
            "--sort",
            "created_at",
            "--direction",
            "desc",
            "--fields",
            "id,identifier,title,status,assignee_type,assignee_id,last_activity_at,updated_at,created_at",
          ]);
          const rows = records(page, "issues"),
            count = items.size;
          for (const i of rows) if (validId(i.id)) items.set(i.id, summary(i));
          if (!page.has_more) break;
          check(count < items.size, 502);
          offset += rows.length;
        }
        return {
          items: [...items.values()].sort(
            (a, b) => Date.parse(b.activityAt) - Date.parse(a.activityAt),
          ),
        };
      }
      case "issue":
        return managed.detail(id(b.id));
      case "create": {
        const a = member(b.agentId);
        const created = await write([
          "issue",
          "create",
          "--title",
          string(b.title, 200),
          "--description",
          string(b.text, 20000, true),
          "--assignee-id",
          a.id,
          "--status",
          "todo",
        ]);
        return { identifier: short(created.identifier) };
      }
      case "update": {
        const current = await issue(b.id);
        check(!b.updatedAt || current.updated_at === b.updatedAt, 409);
        const args = ["issue", "update", b.id];
        if (b.status !== undefined) {
          check(statuses.includes(b.status));
          args.push("--status", b.status);
        }
        if (b.priority !== undefined) {
          check(
            ["none", "low", "medium", "high", "urgent"].includes(b.priority),
          );
          args.push("--priority", b.priority);
        }
        if (b.dueDate !== undefined) {
          check(
            b.dueDate === "" ||
              (/^\d{4}-\d\d-\d\d$/.test(b.dueDate) &&
                Number.isFinite(Date.parse(b.dueDate)) &&
                new Date(b.dueDate).toISOString().startsWith(b.dueDate)),
          );
          args.push("--due-date", b.dueDate);
        }
        if (b.agentId) args.push("--assignee-id", member(b.agentId).id);
        check(args.length > 3 || b.agentId === "");
        if (args.length > 3) await write(args);
        if (b.agentId === "")
          await write(["issue", "assign", b.id, "--unassign"]);
        break;
      }
      case "bulk": {
        check(
          Array.isArray(b.ids) &&
            b.ids.length &&
            b.ids.length <= 50 &&
            statuses.includes(b.status),
        );
        const failed = [];
        for (const ref of new Set(b.ids.map(id))) {
          try {
            await issue(ref);
            await write(["issue", "status", ref, b.status]);
          } catch {
            failed.push(ref);
          }
        }
        return { failed };
      }
      case "comment": {
        const i = await issue(b.id);
        let prefix = "";
        if (b.wake) {
          const a = member(b.agentId);
          check(i.assignee_type === "agent" && a.id === i.assignee_id, 409);
          prefix =
            "[@" +
            a.name.replace(/[\[\]]/g, "") +
            "](mention://agent/" +
            a.id +
            ") ";
        }
        await write([
          "issue",
          "comment",
          "add",
          b.id,
          "--content",
          prefix + string(b.text, 8000),
        ]);
        break;
      }
      case "runs": {
        const a = member(b.agentId);
        const result = await execute([
          "agent",
          "tasks",
          a.id,
          "--limit",
          "100",
        ]);
        return { items: records(result, "tasks", "runs").map(run) };
      }
      case "progress": {
        const a = member(b.agentId);
        check(a.work?.some((r) => r.id === id(b.id) && r.status === "running"), 409);
        const rows = records(await execute(["issue", "run-messages", b.id]), "messages");
        const { about, now } = summarize(rows);
        return { about: redact(about), now: redact(now) };
      }
      case "steps": {
        const result = await execute(["issue", "run-messages", id(b.id)]);
        return {
          items: records(result, "messages").map((m) => ({
            type: short(m.tool ?? m.type),
            kind: short(m.type),
            at: m.created_at,
            text: redact(
              m.content ?? m.output ?? m.input?.description ?? m.input?.command,
            ).slice(0, 4000),
          })),
        };
      }
      case "cancel":
      case "rerun": {
        await issue(b.issueId);
        const runs = records(
          await execute(["issue", "runs", b.issueId]),
          "runs",
        );
        check(
          runs.some((r) => r.id === id(b.id)),
          409,
        );
        await write([
          "issue",
          b.op === "cancel" ? "cancel-task" : "rerun-task",
          b.id,
        ]);
        break;
      }
      case "plan": {
        const key = plan();
        const [got, rules, runs] = await Promise.all(
          ["get", "trigger-list", "runs"].map((action) =>
            execute(["autopilot", action, key]),
          ),
        );
        const p = got.autopilot ?? got;
        return {
          // Only the local editor gets the exact input. Masked text must
          // never be written back in place of an existing URL or address.
          title: p.title ?? "",
          text: p.description ?? "",
          status: p.status,
          mode: p.execution_mode,
          rules: records(rules, "triggers")
            .filter((t) => t.kind === "schedule")
            .map((t) => ({
              id: t.id,
              cron: t.cron_expression,
              zone: t.timezone,
              enabled: t.enabled,
            })),
          runs: records(runs, "runs").map(run),
        };
      }
      case "planSave": {
        const args = b.id
          ? ["autopilot", "update", plan()]
          : ["autopilot", "create"];
        if (!b.id || b.title !== undefined)
          args.push("--title", string(b.title, 200));
        if (!b.id || b.text !== undefined)
          args.push("--description", string(b.text, 20000, true));
        if (!b.id || b.agentId) args.push("--agent", member(b.agentId).id);
        if (!b.id || b.mode) {
          check(["run_only", "create_issue"].includes(b.mode));
          args.push("--mode", b.mode);
        }
        if (b.id && b.status) {
          check(["active", "paused"].includes(b.status));
          args.push("--status", b.status);
        }
        const schedule = !b.id && rule(b);
        const created = await write(args);
        if (schedule) {
          try {
            await write([
              "autopilot",
              "trigger-add",
              id((created.autopilot ?? created).id),
              "--kind",
              "schedule",
              ...schedule,
            ]);
          } catch {
            return { ruleUnconfirmed: true };
          }
        }
        break;
      }
      case "rule": {
        const key = plan();
        if (b.ruleId) {
          const triggers = records(
            await execute(["autopilot", "trigger-list", key]),
            "triggers",
          );
          check(
            triggers.some(
              (t) => t.kind === "schedule" && t.id === id(b.ruleId),
            ),
            409,
          );
          await write([
            "autopilot",
            "trigger-update",
            key,
            b.ruleId,
            ...rule(b),
          ]);
        } else
          await write([
            "autopilot",
            "trigger-add",
            key,
            "--kind",
            "schedule",
            ...rule(b),
          ]);
        break;
      }
      case "trigger":
        await write(["autopilot", "trigger", plan()]);
        break;
      case "agent": {
        const a = member(b.agentId);
        const [info, skills, assignments] = await Promise.all([
          execute(["agent", "get", a.id]),
          execute(["skill", "list"]),
          execute(["agent", "skills", "list", a.id]).catch(() => null),
        ]);
        const assigned = assignments
          ? records(assignments, "skills", "assignments")
          : info.skills;
        return {
          model: info.model ?? "",
          instructions: info.instructions ?? "",
          updatedAt: info.updated_at,
          skills: records(skills, "skills").map((s) => ({
            id: s.id,
            name: short(s.name),
            assigned: (assigned ?? []).some(
              (item) => (item.skill_id ?? item.id) === s.id,
            ),
          })),
        };
      }
      case "agentSave": {
        const a = member(b.agentId);
        const before = await execute(["agent", "get", a.id]);
        check(before.updated_at === b.updatedAt, 409);
        const args = ["agent", "update", a.id];
        if (b.model !== undefined)
          args.push("--model", string(b.model, 120, true));
        if (b.instructions !== undefined)
          args.push("--instructions", string(b.instructions, 120000, true));
        check(args.length > 3);
        await write(args);
        break;
      }
      case "skill": {
        const a = member(b.agentId);
        check(typeof b.add === "boolean");
        const skills = records(await execute(["skill", "list"]), "skills");
        check(skills.some((s) => s.id === id(b.id)));
        await write([
          "agent",
          "skills",
          b.add ? "add" : "remove",
          a.id,
          "--skill-ids",
          b.id,
        ]);
        break;
      }
      case "sessions":
      case "transcript":
      case "history":
      case "send": {
        const a = member(b.agentId);
        chat ??= localChat(selection.environment, selection.read, progress).catch((e) => {
          chat = null;
          throw e;
        });
        const handle = await chat;
        check(active(), 409);
        if (speech) speech.speechReply = handle.speechReply;
        return handle.operation(b, a, data);
      }
      default:
        check(false);
    }
    return {};
  };
}

export function localDesk(selection, snapshot, refresh, active, speech) {
  const perform = operations(selection, snapshot, active, undefined, speech);
  const sessions = new Map();
  let writing = false;
  return async (req, res) => {
    const reply = (code, data = {}) =>
      res
        .writeHead(code, {
          "content-type": "application/json",
          "cache-control": "no-store",
        })
        .end(JSON.stringify(data));
    try {
      check(
        req.method === "POST" &&
          req.headers.origin === "http://" + req.headers.host &&
          req.headers["x-tidenest"] === "desk" &&
          req.headers["content-type"] === "application/json",
        403,
      );
      req.setEncoding("utf8");
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        check(raw.length <= 256000, 413);
      }
      const b = JSON.parse(raw);
      check(
        active() && b?.scope === selection.binding.scope && !snapshot().stale,
        409,
      );
      const now = Date.now();
      for (const [key, { expires }] of sessions)
        if (expires <= now) sessions.delete(key);
      // Keep the read-only archive and current conversation separate.
      if (b.op === "archiveAccess" || b.op === "chatAccess") {
        check(
          snapshot().agents.some((a) => a.id === id(b.agentId)),
          404,
        );
        const token = randomUUID();
        sessions.set(token, { expires: now + 30 * 60000, agentId: b.agentId, grant: b.op });
        return reply(200, { token });
      }
      if (b.op === "openPanel") {
        const token = randomUUID();
        sessions.set(token, { expires: now + 30 * 60000 });
        return reply(200, { token });
      }
      check(sessions.has(b.token), 403);
      if (b.op === "lock") {
        sessions.delete(b.token);
        return reply(200);
      }
      const access = sessions.get(b.token);
      if (access.agentId) {
        check(
          (access.grant === "chatAccess" ? ["history", "send"] : ["sessions", "transcript"]).includes(b.op) &&
            b.agentId === access.agentId,
          403,
        );
      }
      const change = writes.has(b.op);
      if (change) {
        check(b.confirm === true && !writing, 409);
        writing = true;
      }
      try {
        const result = await perform(b);
        if (access.agentId)
          check(sessions.has(b.token) && access.expires > Date.now(), 403);
        check(active(), 409);
        return reply(200, result);
      } finally {
        if (change) {
          writing = false;
          if (active()) void refresh();
        }
      }
    } catch (e) {
      return reply(
        [400, 403, 404, 409, 413].includes(e.status) ? e.status : 502,
      );
    }
  };
}
