import { tr } from "./i18n.js";
import { failure, success } from "./metrics.js";
export const kinds = {
  blocked: tr("待决策"),
  in_review: tr("待评审"),
  done: tr("任务完成"),
  failure: tr("执行失败"),
  success: tr("执行成功"),
};
export const messageKey = (item) =>
  JSON.stringify([item.agentId, item.status, item.id]);

// Only event identities and a timestamp survive a reload. A status change is a
// different message. Never imply that a successful run closed its issue.
export function inbox(storage) {
  let key, awaySince, last;
  let previous = new Set(),
    unread = new Set(),
    records = [];

  function stored() {
    if (!storage || !key) return;
    try {
      const row = JSON.parse(storage().getItem(key));
      if (
        Number.isFinite(row?.at) &&
        Array.isArray(row.unread) &&
        Array.isArray(row.known)
      )
        return row;
    } catch {}
  }

  // A read in another tab wins for events both tabs have seen. An absent
  // event is not evidence of a read (a tab might be a snapshot behind).
  function mergeRead(row) {
    if (!row || !unread.size) return false;
    const pending = new Set(row.unread);
    const before = unread.size;
    for (const id of row.known) if (!pending.has(id)) unread.delete(id);
    return before !== unread.size;
  }

  function save(marked) {
    if (!key || !storage || !Number.isFinite(last)) return;
    try {
      const row = stored();
      if (row?.at > last) {
        // An older tab may mark its own items, never newer arrivals.
        if (!marked?.size) return;
        row.unread = row.unread.filter((id) => !marked.has(id));
        storage().setItem(key, JSON.stringify(row));
        return;
      }
      mergeRead(row);
      const known = records.slice(0, 512).map(messageKey);
      storage().setItem(
        key,
        JSON.stringify({
          at: last,
          known,
          unread: known.filter((id) => unread.has(id)),
        }),
      );
    } catch {}
  }

  function sync(data, changes, reset) {
    const stamp = Date.parse(data.updatedAt);
    const scope = data.demo ? "demo" : data.binding?.scope;
    const nextKey = scope ? "tidenest.inbox.v1." + scope : undefined;
    if (key !== nextKey) {
      key = nextKey;
      last = awaySince = undefined;
      previous.clear();
      unread.clear();
      records = [];
    }
    if (!Number.isFinite(stamp) || stamp < last || data.stale) return [];
    const first = last === undefined;
    if (first) {
      const row = stored();
      if (row && row.at <= stamp) {
        previous = new Set(row.known);
        unread = new Set(row.unread);
        awaySince = row.at;
      }
    }
    const silent = reset || first || stamp - last > 90000;
    last = stamp;
    const members = new Map(data.agents.map((a) => [a.id, a.name]));
    const tasks = (data.issues ?? []).filter(
      (i) =>
        members.has(i.agentId) &&
        ["blocked", "in_review", "done"].includes(i.status),
    );
    const byId = new Map(tasks.map((i) => [i.id, i]));
    const items = tasks.map((i) => ({
      ...i,
      at: i.updatedAt ?? i.since,
      issueId: i.id,
    }));
    const events = new Set(
      changes
        .filter((e) => !e.done && ["success", "failure"].includes(e.kind))
        .map((e) => e.id),
    );
    for (const r of data.recent ?? []) {
      if (!members.has(r.agentId) || !r.id) continue;
      const status = failure.has(r.status)
        ? "failure"
        : success.has(r.status)
          ? "success"
          : null;
      if (!status) continue;
      const issue = byId.get(r.issueId);
      const current = issue?.agentId === r.agentId ? issue : null;
      const item = {
        id: r.id,
        runId: r.id,
        agentId: r.agentId,
        issueId: r.issueId,
        status,
        at: r.completedAt,
        title:
          current?.title ??
          (r.kind === "chat" ? tr("会话执行") : tr("任务执行")),
        identifier: current?.identifier,
      };
      if (
        status === "failure" ||
        events.has(r.id) ||
        previous.has(messageKey(item))
      )
        items.push(item);
    }
    const next = new Map(),
      fresh = [];
    for (const item of items) {
      if (!item.id) continue;
      const key = messageKey(item);
      if (next.has(key)) continue;
      next.set(key, { ...item, name: members.get(item.agentId) });
      if (previous.has(key)) continue;
      if (silent) {
        // Recover recent items quietly. Never replay sounds or schedule visits.
        const changedAt = Date.parse(item.at);
        if (first && changedAt > awaySince && changedAt <= stamp)
          unread.add(key);
        continue;
      }
      const changed = item.runId
        ? events.has(item.runId)
        : item.status === "in_review" ||
          changes.some(
            (e) =>
              e.id === item.id &&
              e.agentId === item.agentId &&
              (e.done || e.kind === "blocked"),
          );
      if (changed) {
        unread.add(key);
        fresh.push(next.get(key));
      }
    }
    previous = new Set(next.keys());
    unread = new Set([...unread].filter((k) => previous.has(k)));
    records = [...next.values()].sort(
      (a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0),
    );
    save();
    return fresh.filter(isNew);
  }
  const isNew = (i) => unread.has(messageKey(i));
  return {
    sync,
    isNew,
    get awaySince() {
      return awaySince;
    },
    get count() {
      return unread.size;
    },
    refreshRead(changedKey) {
      if (!key || changedKey !== key) return false;
      const row = stored();
      return !!row && row.at >= last && mergeRead(row);
    },
    mark(item) {
      const marked = item ? new Set([messageKey(item)]) : new Set(unread);
      for (const id of marked) unread.delete(id);
      save(marked);
    },
    list(filter = "all") {
      return records
        .filter(
          (i) =>
            filter === "all" ||
            (filter === "unread" ? isNew(i) : filter === i.status),
        )
        .sort((a, b) => Number(isNew(b)) - Number(isNew(a)));
    },
  };
}
