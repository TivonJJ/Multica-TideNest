// Store the source rows alongside each series so the drill-down always matches the chart.
export function teamCharts(members, running) {
  const busy = new Set(running.map((r) => r.agentId));
  const states = new Map(
    ["working", "idle", "blocked", "offline"].map((s) => [s, []]),
  );
  const groups = new Map();
  for (const member of members) {
    const state = states.has(member.state) ? member.state : "unknown";
    if (!states.has(state)) states.set(state, []);
    states.get(state).push(member);
    const squad = member.squad || "";
    if (!groups.has(squad)) groups.set(squad, { squad, rows: [], busy: 0 });
    const group = groups.get(squad);
    group.rows.push(member);
    if (busy.has(member.id)) group.busy++;
  }
  return {
    states,
    groups: [...groups.values()].sort(
      (a, b) => b.busy / b.rows.length - a.busy / a.rows.length,
    ),
  };
}

export function planCharts(schedules, updatedAt) {
  const next = (s) =>
    s.status === "active" && Number.isFinite(Date.parse(s.nextRunAt))
      ? Date.parse(s.nextRunAt)
      : Infinity;
  const all = [...schedules].sort((a, b) => next(a) - next(b));
  const active = all.filter((r) => r.status === "active");
  const paused = all.filter((r) => r.status === "paused");
  const now = Date.parse(updatedAt);
  const step = 3 * 3600_000;
  const bins = Array.from({ length: 8 }, (_, i) => ({
    start: now + i * step,
    rows: [],
  }));
  const upcoming = active.filter(
    (r) => next(r) >= now && next(r) < now + step * bins.length,
  );
  for (const r of upcoming)
    bins[Math.floor((next(r) - now) / step)].rows.push(r);
  return { all, active, paused, upcoming, bins };
}
