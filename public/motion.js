// Positions are in metres, relative to the rooftop. Keep the meeting strip
// even when empty so a changing guest list never moves somebody else's desk.
export function studioLayout(layout) {
  const depth = layout.depth + 5.4,
    width = Math.max(14.4, layout.width);
  const shift = (s) => ({ ...s, z: s.z + 2.7 });
  return {
    ...layout,
    depth,
    width,
    islands: layout.islands.map(shift),
    seats: layout.seats.map(shift),
    rooms: [-3.6, 3.6].map((x) => ({ x, z: 2.7 - depth / 2 })),
  };
}

export function participants(layout, meetings, agents) {
  const result = new Map();
  const present = new Set(
    agents.filter((a) => a.state !== "offline").map((a) => a.id),
  );
  const active = meetings
    .filter(
      (m) =>
        m.status === "in_progress" && m.agents.some((id) => present.has(id)),
    )
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const [i, room] of layout.rooms.entries()) {
    const m = active[i];
    if (!m) continue;
    for (const [n, id] of [...new Set(m.agents)].slice(0, 10).entries()) {
      if (result.has(id) || !present.has(id)) continue;
      const side = n % 2 === 0 ? 1 : -1;
      result.set(id, {
        x: room.x + 1.16 * [0, -1, 1, -2, 2][Math.floor(n / 2)],
        z: room.z + side * 1.11,
        side,
        cameraSide: side,
        room: i,
        title: m.title,
      });
    }
  }
  return result;
}

// A reversible path: leave the chair sideways, use the aisle behind the
// chairs, then the outer corridor (the last row can be half a bay offset).
export function route(layout, desk, guest) {
  const dir = desk.x < 0 ? -1 : 1;
  const outer = (dir * layout.width) / 2;
  const lane = desk.z + desk.side * 1.28;
  const approach = guest.z + guest.side * 1.28;
  const dx = desk.x + dir * 0.72;
  const gx = guest.x + (guest.room === 0 ? -1 : 1) * 0.58;
  const points = [
    [desk.x, desk.z],
    [dx, desk.z],
    [dx, lane],
    [outer, lane],
    [outer, approach],
    [gx, approach],
    [gx, guest.z],
    [guest.x, guest.z],
  ];
  // The rear desk row and front conference row share a clear aisle.
  if (Math.abs(lane - approach) < 0.7) points.splice(3, 2, [gx, lane]);
  let length = 0;
  const path = points
    .map(([x, z], i) => {
      if (i) length += Math.hypot(x - points[i - 1][0], z - points[i - 1][1]);
      return { x, z, d: length };
    })
    .filter((p, i, a) => !i || p.d > a[i - 1].d);
  return { path, length };
}

export function motion(desk) {
  return {
    desk,
    x: desk.x,
    z: desk.z,
    yaw: desk.side === 1 ? 0 : Math.PI,
    stand: 0,
    distance: 0,
    stride: 0,
    phase: "desk",
  };
}
const same = (a, b) => a?.x === b?.x && a?.z === b?.z;
export function destination(m, layout, guest, snap = false) {
  const changed = !same(m.goal, guest);
  if (changed || snap) m.delay = 0;
  m.layout = layout;
  m.goal = guest;
  if (!m.trip || snap || (m.distance === 0 && !m.stand)) {
    m.trip = guest ? { ...route(layout, m.desk, guest), guest } : null;
    if (snap) {
      const target = guest ?? m.desk;
      m.distance = m.trip?.length ?? 0;
      m.x = target.x;
      m.z = target.z;
      m.yaw = target.side === 1 ? 0 : Math.PI;
      m.phase = guest ? "meeting" : "desk";
      m.stand = 0;
    }
  }
}
export function step(m, dt) {
  if (!m.trip) return;
  if (m.delay > 0) {
    m.delay = Math.max(0, m.delay - dt);
    return;
  }
  const { length, path, guest } = m.trip;
  const going = same(m.goal, guest);
  const remaining = going ? length - m.distance : m.distance;
  if (remaining < 1e-6) {
    const target = going ? guest : m.desk;
    m.yaw = target.side === 1 ? 0 : Math.PI;
    m.stand = Math.max(0, m.stand - dt / 0.42);
    m.phase = m.stand ? "sit" : going ? "meeting" : "desk";
    if (!going && !m.stand) destination(m, m.layout, m.goal);
    return;
  }
  if (m.stand < 1) {
    m.phase = "rise";
    m.stand = Math.min(1, m.stand + dt / 0.42);
    return;
  }
  const travel = Math.min(remaining, dt * 1.2);
  m.phase = "walk";
  m.distance += going ? travel : -travel;
  m.stride += travel;
  const i = path.findIndex((p, i) => i && p.d >= m.distance - 1e-7);
  const a = path[i - 1],
    b = path[i],
    k = (m.distance - a.d) / (b.d - a.d);
  m.x = a.x + k * (b.x - a.x);
  m.z = a.z + k * (b.z - a.z);
  const yaw = Math.atan2(a.x - b.x, a.z - b.z) + (going ? 0 : Math.PI);
  const delta = yaw - m.yaw;
  m.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 14);
}

export function activity(agent) {
  if (agent.state === "offline") return "offline";
  if (agent.work.some((w) => w.status === "running")) return "work";
  if (agent.blocked.length) return "blocked";
  if (agent.work.some((w) => w.queued || w.status === "dispatched"))
    return "waiting";
  return "idle";
}

// Reserve future aisle positions at 100 ms intervals. A later walker waits
// seated until the earlier one clears the intersection.
export function reserve(motions) {
  const reservations = [];
  for (const m of motions) {
    if (!m.trip) continue;
    const preview = { ...m, delay: 0 };
    const trajectory = [];
    for (let tick = 0; tick < 900; tick++) {
      step(preview, 0.1);
      trajectory.push([preview.x, preview.z]);
      if (preview.phase === "meeting" || preview.phase === "desk") break;
    }
    if (trajectory.length < 2) continue;
    let delay = 0;
    if (!m.stand) {
      while (
        delay < 900 &&
        trajectory.some(([x, z], i) =>
          reservations[i + delay]?.some(
            ([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < 0.62 ** 2,
          ),
        )
      )
        delay += 2;
    }
    m.delay = delay / 10;
    trajectory.forEach((p, i) => (reservations[i + delay] ??= []).push(p));
  }
}

// Two equal 36 cm segments. A planted ankle travels backwards in local
// space at ground speed; the opposite foot lifts through the return arc.
export const walkStep = 0.62;
export const jogStep = 0.8;

// Stride is distance along a path. Shorten the support phase at a jog so
// both feet can leave the ground without stretching the legs.
export function legPose(stride, index, jog = false) {
  const step = jog ? jogStep : walkStep;
  const phase = (stride / step + index) % 2;
  const support = walkStep / step;
  const offset = (phase - 0.5 + 2) % 2;
  const centered = offset > 1 ? offset - 2 : offset;
  const t = (offset - support / 2) / (2 - support);
  const airborne = Math.abs(centered) > support / 2;
  const reach = airborne
    ? (-walkStep / 2) * Math.cos(Math.PI * t)
    : -centered * step;
  const swing = airborne ? Math.sin(Math.PI * t) ** 2 : 0;
  const elevation = jog
    ? 0.631 + 0.016 * Math.cos(2 * Math.PI * phase)
    : 0.632 + 0.071 * Math.sin(Math.PI * phase) ** 2;
  const height = elevation - swing * (jog ? 0.144 : 0.086);
  const half = Math.acos(Math.min(1, Math.hypot(reach, height) / 0.72));
  return {
    hip: Math.atan2(reach, height) + half,
    knee: -2 * half,
    roll: -swing * (jog ? 0.48 : 0.25),
    elevation,
  };
}

// Audio and gestures consume the same deduplicated snapshot events.
export function reaction(events, agent, now) {
  if (
    agent.state === "offline" ||
    agent.work.some((w) => w.status === "running")
  )
    return null;
  const event = events.find(
    (e) =>
      e.agentId === agent.id && (e.kind === "failure" || e.kind === "success"),
  );
  return event ? { kind: event.kind, start: now } : null;
}
