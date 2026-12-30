import { tr } from "./i18n.js";
import { success, failure } from "./metrics.js";
export const names = {
  failure: tr("执行失败"),
  blocked: tr("新增阻塞"),
  success: tr("执行成功"),
  start: tr("开始执行"),
};

// A run may disappear from the fast poll before its final record arrives.
export function monitor() {
  const active = new Map(),
    seen = new Set();
  let blocked = new Set(),
    last = null;
  return (snapshot, reset = false) => {
    const time = Date.parse(snapshot.updatedAt);
    if (!Number.isFinite(time) || time < last) return [];
    const silent = reset || last === null || time - last > 90000;
    last = time;
    if (silent) active.clear();
    const events = [];
    const emit = (kind, id, agentId) => {
      const key = kind + ":" + id;
      if (kind !== "blocked") {
        if (seen.has(key)) return;
        seen.add(key);
        if (seen.size > 8192) seen.delete(seen.values().next().value);
      }
      if (!silent) events.push({ kind, id, agentId });
    };
    const ended = new Set((snapshot.recent ?? []).map((r) => r.id));
    for (const a of snapshot.agents)
      for (const r of a.work ?? []) {
        if (!r.id || r.status !== "running" || ended.has(r.id)) continue;
        if (!active.has(r.id)) emit("start", r.id, a.id);
        active.set(r.id, { time, agentId: a.id });
      }
    for (const r of snapshot.recent ?? []) {
      const run = active.get(r.id);
      if (!run) continue;
      active.delete(r.id);
      const age = time - Date.parse(r.completedAt);
      if (!(age >= -5000 && age <= 90000)) continue;
      if (success.has(r.status)) emit("success", r.id, run.agentId);
      if (failure.has(r.status)) emit("failure", r.id, run.agentId);
    }
    for (const [id, r] of active) if (time - r.time > 90000) active.delete(id);
    const next = new Set();
    for (const issue of snapshot.issues ?? []) {
      if (!issue.id || issue.status !== "blocked" || next.has(issue.id))
        continue;
      next.add(issue.id);
      if (!blocked.has(issue.id)) emit("blocked", issue.id, issue.agentId);
    }
    blocked = next;
    return events.sort(
      (a, b) =>
        Object.keys(names).indexOf(a.kind) - Object.keys(names).indexOf(b.kind),
    );
  };
}

export function quiet(clock, start, end) {
  if (!start || !end || start === end) return false;
  return start < end
    ? clock >= start && clock < end
    : clock >= start || clock < end;
}

// A successful run is not a completed issue. Require an observed transition
// in consecutive fresh snapshots, never infer it from missing history.
export function bayMonitor() {
  const read = monitor();
  let previous = new Map(),
    last;
  return (data, reset = false) => {
    const at = Date.parse(data.updatedAt);
    if (!Number.isFinite(at) || at < last) return [];
    const silent =
      reset || data.stale || last === undefined || at - last > 90000;
    const changes = read(data, silent).filter((e) => e.kind !== "start");
    const current = new Map();
    for (const issue of data.issues ?? []) {
      if (!issue.id) continue;
      current.set(issue.id, issue.status);
      if (
        !silent &&
        data.historyAvailable !== false &&
        issue.status === "done" &&
        ["blocked", "in_review"].includes(previous.get(issue.id))
      ) {
        changes.push({
          kind: "success",
          id: issue.id,
          agentId: issue.agentId,
          done: true,
        });
      }
    }
    previous = current;
    last = at;
    const rank = (e) =>
      e.kind === "failure" ? 0 : e.kind === "blocked" ? 1 : e.done ? 2 : 3;
    return changes.sort((a, b) => rank(a) - rank(b));
  };
}
