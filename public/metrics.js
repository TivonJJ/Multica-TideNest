export const success = new Set(["completed", "succeeded", "done"]);
export const failure = new Set(["failed", "error"]);
const queue = new Set(["queued", "pending", "waiting_local_directory"]);
const unique = (rows) => [
  ...new Map(rows.filter((x) => x.id).map((x) => [x.id, x])).values(),
];

export function dashboard(data, zone = "Asia/Shanghai") {
  // Each snapshot belongs to one workspace. Finished runs supersede late work entries.
  const people = new Map(data.agents.map((a) => [a.id, a]));
  const issues = unique(
    data.issues ??
      data.agents.flatMap((a) =>
        (a.blocked ?? []).map((i) => ({
          ...i,
          status: "blocked",
          agentId: a.id,
        })),
      ),
  );
  const byIssue = new Map(issues.map((i) => [i.id, i]));
  const work = data.agents.flatMap((a) =>
    (a.work ?? []).map((w) => ({
      ...w,
      agentId: a.id,
      status: w.status ?? (w.queued ? "queued" : "active"),
    })),
  );
  const runs = unique([...work, ...(data.recent ?? [])]).map((r) => ({
    ...r,
    issue: r.issue ?? byIssue.get(r.issueId),
  }));
  const running = runs.filter((r) => r.status === "running");
  const completed = runs.filter(
    (r) =>
      Date.parse(r.completedAt) &&
      (success.has(r.status) || failure.has(r.status)),
  );
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: zone });
  const now = Date.parse(data.updatedAt);
  const today = completed.filter(
    (r) => day.format(Date.parse(r.completedAt)) === day.format(now),
  );
  const needs = issues
    .filter((i) => ["blocked", "in_review"].includes(i.status))
    .sort((a, b) =>
      a.status !== b.status
        ? a.status === "blocked"
          ? -1
          : 1
        : (Date.parse(a.since) || Infinity) - (Date.parse(b.since) || Infinity),
    );
  const hour = 3600000;
  const hours = Array.from({ length: 12 }, (_, i) => {
    const start = (Math.floor(now / hour) - 11 + i) * hour;
    const rows = completed.filter(
      (r) =>
        Date.parse(r.completedAt) >= start &&
        Date.parse(r.completedAt) < start + hour,
    );
    return {
      start,
      rows,
      failed: rows.filter((r) => failure.has(r.status)).length,
    };
  });
  return {
    people,
    issues,
    runs,
    needs,
    hours,
    today,
    running,
    workers: new Set(running.map((r) => r.agentId)).size,
    queued: runs.filter((r) => queue.has(r.status)),
    dispatched: runs.filter((r) => r.status === "dispatched"),
    won: today.filter((r) => success.has(r.status)).length,
  };
}
