import { bayMonitor } from "./bay-notices.js";
import { faceAngle } from "./villa-life.js";

// Reserve a reachable standing spot. Measure from the saved dry approach
// even when the player is swimming or sitting on a sunbed.
export function approachPlayer(plan, p, previous) {
  if (
    previous &&
    Math.hypot(previous.target.x - p.x, previous.target.z - p.z) < 0.8 &&
    plan.free(previous) &&
    plan.clear(p, previous)
  )
    return previous;
  for (const offset of [0, 0.72, -0.72, 1.38, -1.38, 2.12, -2.12, Math.PI]) {
    const a = p.yaw + offset;
    const q = { x: p.x - Math.sin(a) * 1.47, z: p.z - Math.cos(a) * 1.47 };
    if (!plan.clear(p, q)) continue;
    return {
      ...q,
      key: "report" + q.x + "," + q.z,
      phase: "report",
      standing: true,
      target: { x: p.x, z: p.z },
      aisle: q,
      yaw: faceAngle(q, p),
      visit: { x: p.x, z: p.z, yaw: a, pitch: -0.05 },
    };
  }
  return null;
}
export function briefings({ plan, open, pause, redraw }) {
  const $ = (id) => document.getElementById(id);
  const panel = $("reports"),
    read = bayMonitor();
  let items = [],
    queue = [],
    goal,
    until = 0,
    last = -Infinity,
    nextCheck = 0;
  const visited = new Set();
  function simulate(item) {
    queue = queue.filter((i) => !i.demo);
    queue.unshift({
      ...item,
      id: "local:demo",
      identifier: "演示",
      status: "blocked",
    });
    visited.delete("local:demo");
    goal = null;
    list();
    redraw();
  }
  function list() {
    for (const id of ["briefs", "walkBriefs"])
      $(id).textContent = "汇报" + (queue.length ? " · " + queue.length : "");
    $("reportList").replaceChildren();
    if (!items.length && !queue.length)
      $("reportList").textContent = "暂无阻塞或已完成任务。";
    for (const item of [...new Set([...queue, ...items])]) {
      const b = document.createElement("button");
      b.textContent =
        (queue.includes(item) ? "• " : "") +
        (item.status === "blocked" ? "待决策" : "已完成") +
        "　" +
        item.name +
        " · " +
        item.title;
      b.onclick = () => {
        panel.close();
        speak(item.agentId, item);
      };
      $("reportList").append(b);
    }
  }
  function sync(data, reset) {
    const stamp = Date.parse(data.updatedAt);
    if (stamp < last) return;
    if (Number.isFinite(stamp)) last = stamp;
    const changes = read(data, reset);
    const roster = new Map(data.agents.map((a) => [a.id, a]));
    items = data.stale
      ? []
      : (data.issues ?? [])
          .filter(
            (i) =>
              roster.has(i.agentId) && ["blocked", "done"].includes(i.status),
          )
          .map((i) => ({ ...i, name: roster.get(i.agentId).name }));
    queue = reset
      ? []
      : queue
          .map((old) =>
            old.demo && data.demo && !data.stale
              ? old
              : items.find(
                  (i) =>
                    old.id === i.id &&
                    old.agentId === i.agentId &&
                    old.status === i.status,
                ),
          )
          .filter(Boolean);
    for (const e of changes) {
      if (!e.done && e.kind !== "blocked") continue;
      const item = items.find((i) => i.id === e.id);
      if (item && !queue.includes(item)) {
        visited.delete(item.id);
        queue.push(item);
      }
    }
    queue.sort(
      (a, b) => Number(a.status === "done") - Number(b.status === "done"),
    );
    for (const id of visited)
      if (!queue.some((i) => i.id === id)) visited.delete(id);
    list();
  }
  function speak(id, item = queue.find((i) => i.agentId === id), side = false) {
    if (!open(id, item, undefined, side)) return;
    if (item) {
      queue = queue.filter((i) => i !== item);
      list();
      redraw();
    }
  }
  function update(actors, p, active, meetings) {
    const now = performance.now();
    const item = queue.find(
      (i) =>
        !visited.has(i.id) &&
        !meetings.some(
          (m) => m.status === "in_progress" && m.agents?.includes(i.agentId),
        ) &&
        actors.some(
          (v) =>
            v.agent.id === i.agentId &&
            v.agent.state !== "offline" &&
            !v.agent.work.length,
        ),
    );
    for (const v of actors)
      v.notice = active
        ? queue.find((i) => v.agent.id === i.agentId)?.status
        : null;
    if (!p || !item || !active || !$("visits").checked) {
      goal = null;
      return;
    }
    if (goal?.id !== item.id) {
      goal = { id: item.id };
      until = now + 70000;
      nextCheck = 0;
    }
    if (now >= until) {
      visited.add(item.id);
      goal = null;
      return;
    }
    if (
      now >= nextCheck ||
      !goal.place ||
      Math.hypot(p.x - goal.place.target.x, p.z - goal.place.target.z) > 2.4
    ) {
      goal.place = approachPlayer(plan, p, goal.place);
      nextCheck = now + 1200;
    }
    if (goal.place) return { id: item.agentId, place: goal.place };
  }
  $("walkBriefs").onclick = $("briefs").onclick = () => {
    pause();
    list();
    panel.showModal();
  };
  return { sync, speak, update, simulate };
}
