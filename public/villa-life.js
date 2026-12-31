import { tr } from "./i18n.js";
import { activity } from "./motion.js";
import { seatPosition } from "./walk.js";

// Every seat has an aisle point outside the furniture's collision box.
// Only the short transfer from chair to aisle is off the walking graph.
function place(key, phase, x, z, yaw, dx, dz, standing = false) {
  const aisle = { x: x + dx, z: z + dz };
  return {
    key,
    phase,
    x,
    z,
    yaw,
    aisle,
    standing,
    visit: {
      ...aisle,
      yaw: Math.atan2(dx, dz),
      pitch: standing ? -0.03 : -0.19,
    },
  };
}
export function workstationPlace(i) {
  const { x, z } = seatPosition(i),
    s = Math.sign(x);
  return place("desk" + i, "desk", x, z, (s * Math.PI) / 2, 0.83 * s, 0.86);
}
export const conference = Array.from({ length: 6 }, (_, i) => {
  const s = i % 2 ? 1 : -1;
  return place(
    "meeting" + i,
    "meeting",
    11.04 + 1.22 * (1 - Math.floor(i / 2)),
    -4.12 + s * 1.34,
    s === 1 ? 0 : Math.PI,
    0,
    1.25 * s,
  );
});
export const breaks = [
  place("coffee", "coffee", -9.14, -3.84, 0, 0.36, 1.23, true),
  place("sofa", "sofa", -12.105, 4.89, -Math.PI / 2, 0.975, 0.3),
  place("sea", "sea", 2.32, -9.13, 0, -0.69, 1.05, true),
  place("windowWest", "window", 9.35, 7.08, Math.PI, 0.55, -0.53, true),
  place("bar", "coffee", -10.48, -3.77, -0.2, 0.48, 0.57, true),
  place("sofaNorth", "sofa", -12.105, 2.47, -Math.PI / 2, 0.975, -0.27),
  place("seaWest", "sea", -2.32, -9.13, 0, 0.69, 1.05, true),
  place("windowEast", "window", 11.48, 7.08, Math.PI, -0.45, -0.54, true),
  place("espresso", "coffee", -11.81, -3.78, 0.2, 0.33, 0.52, true),
  place("pastry", "coffee", -13.14, -3.88, -0.45, 0.45, 0.6, true),
];
const indoorBreaks = breaks.filter((p) => p.phase !== "sea");
export const labels = {
  report: tr("当面汇报"),
  desk: tr("工位"),
  meeting: tr("开会"),
  coffee: tr("喝咖啡"),
  sofa: tr("休息"),
  sea: tr("看海"),
  window: tr("窗边休息"),
  walk: tr("行走"),
  rise: tr("起身"),
  sit: tr("入座"),
};
const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
export function faceAngle(a, b) {
  return Math.atan2(a.x - b.x, a.z - b.z);
}
export function angleDelta(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
function settle(m, place) {
  Object.assign(m, {
    x: place.x,
    z: place.z,
    yaw: place.yaw,
    stand: place.standing ? 1 : 0,
    phase: place.phase,
    at: place,
    goal: place,
    path: [],
    returning: false,
    delay: 0,
  });
}
export function resident(i) {
  const m = { desk: workstationPlace(i), stride: 0 };
  settle(m, m.desk);
  return m;
}

function journey(m, to, plan) {
  const first = m.at?.aisle ?? (plan.free(m) ? { x: m.x, z: m.z } : m.transfer);
  const path = plan.route(first, to.aisle);
  if (!path.length) return false;
  m.goal = to;
  m.transfer = first;
  m.path = [first, ...path, to];
  return true;
}
// Transfer the landing pose to the real resident. Keep the latest goal so
// a meeting or work update during the carry can supersede the old seat.
export function walkBack(m, point, plan) {
  const next = {
    ...m,
    x: point.x,
    z: point.z,
    yaw: point.yaw,
    stand: 1,
    at: null,
    phase: "walk",
    stride: 0,
    delay: 0,
    returning: true,
  };
  if (!journey(next, m.goal, plan)) return false;
  Object.assign(m, next);
  return true;
}
function advance(m, dt) {
  if (!m.path.length) return;
  if (m.delay > 0) {
    m.delay = Math.max(0, m.delay - dt);
    return;
  }
  if (m.at && m.stand < 1) {
    m.phase = "rise";
    m.stand = Math.min(1, m.stand + dt / 0.38);
    return;
  }
  m.at = null;
  const next = m.path[0],
    d = distance(m, next);
  if (d < 0.001) {
    if (m.path.length === 1) {
      const remaining = angleDelta(m.goal.yaw - m.yaw);
      if (Math.abs(remaining) > 0.04) {
        m.yaw += remaining * Math.min(1, dt * 11);
        return;
      }
      m.yaw = m.goal.yaw;
      if (!m.goal.standing && m.stand > 0) {
        m.stand = Math.max(0, m.stand - dt / 0.4);
        m.phase = "sit";
        return;
      }
      settle(m, m.goal);
    } else {
      m.transfer = next;
      m.path.shift();
    }
    return;
  }
  m.phase = "walk";
  m.stand = 1;
  const turn = angleDelta(faceAngle(m, next) - m.yaw);
  const step = Math.min(
    d,
    dt * 1.68 * (1 - 0.48 * Math.min(1, Math.abs(turn) / Math.PI)),
  );
  m.yaw += angleDelta(faceAngle(m, next) - m.yaw) * Math.min(1, dt * 13);
  m.x += ((next.x - m.x) * step) / d;
  m.z += ((next.z - m.z) * step) / d;
  m.stride += step;
}

// Reserve the shared aisles in 100 ms slots. Already moving agents retain
// priority. A new departure waits in its seat instead of stacking in the door.
function schedule(actors) {
  const busy = [];
  for (const { motion: m } of actors
    .filter((v) => v.motion.path.length)
    .sort((a, b) => Number(!!a.motion.at) - Number(!!b.motion.at))) {
    const clone = { ...m, path: [...m.path], delay: 0 };
    const points = [];
    for (let i = 0; i < 450 && clone.path.length; i++) {
      advance(clone, 0.1);
      points.push({ x: clone.x, z: clone.z });
    }
    let delay = Math.round(m.delay * 10);
    if (m.at) {
      while (
        delay < 450 &&
        points.some((p, i) =>
          busy[i + delay]?.some((q) => distance(p, q) < 0.8),
        )
      )
        delay += 2;
      m.delay = delay * 0.1;
    }
    points.forEach((p, i) => (busy[i + delay] ??= []).push(p));
  }
}

// Waiting for a decision is a visual break only. A running or queued
// assignment always takes priority over a stay in the lounge.
function canRest(a) {
  if (a.state === "blocked") return a.blocked.length > 0 && !a.work.length;
  return a.state === "idle" && !a.work.length && activity(a) === "idle";
}

export function routines(plan) {
  let time = 0,
    cursor = 0,
    destination = 0;
  const rest = new Map();
  function update(
    actors,
    meetings,
    dt,
    {
      reduced = false,
      stale = false,
      layout = false,
      wet = false,
      report,
      focus,
    } = {},
  ) {
    time += dt;
    const present = new Map(actors.map((v) => [v.agent.id, v]));
    const attending = new Map();
    for (const meeting of meetings) {
      if (meeting.status !== "in_progress") continue;
      for (const id of meeting.agents ?? []) {
        const person = present.get(id);
        if (!person || person.agent.state === "offline" || attending.has(id))
          continue;
        // Keep the current seat when another guest arrives or leaves.
        attending.set(id, null);
      }
    }
    const freeSeats = new Set(conference);
    const guests = [...attending.keys()].slice(0, conference.length);
    for (const id of guests) {
      const goal = present.get(id).motion.goal;
      if (freeSeats.delete(goal)) attending.set(id, goal);
    }
    for (const id of guests) {
      if (attending.get(id)) continue;
      const spot = freeSeats.values().next().value;
      freeSeats.delete(spot);
      attending.set(id, spot);
    }
    const spots = wet ? indoorBreaks : breaks;
    const crowded =
      rest.size >= spots.length &&
      actors.some(
        (v) =>
          !rest.has(v.agent.id) &&
          !v.agent.trial &&
          v.agent.state === "idle" &&
          canRest(v.agent) &&
          !attending.has(v.agent.id),
      );
    for (const [id, pause] of rest) {
      const v = present.get(id);
      // A personal visit doesn't use up a member's break. Work, weather and
      // meetings still preempt the seat immediately.
      if (focus === id || v?.motion.returning) pause.until += dt;
      if (
        !v ||
        stale ||
        pause.state !== v.agent.state ||
        attending.has(id) ||
        !canRest(v.agent) ||
        id === report?.id ||
        (wet && pause.spot.phase === "sea") ||
        (time >= pause.until && (crowded || pause.state === "blocked"))
      )
        rest.delete(id);
    }
    // Keep each idle member off duty while there is room. Only rotate
    // occupied spots when a larger team is waiting for space.
    if (!stale && rest.size < spots.length) {
      const occupied = new Set([...rest.values()].map((p) => p.spot));
      const start = cursor;
      for (let i = 0; i < actors.length && occupied.size < spots.length; i++) {
        const v = actors[(start + i) % actors.length],
          a = v.agent;
        if (
          !canRest(a) ||
          attending.has(a.id) ||
          rest.has(a.id) ||
          a.id === report?.id ||
          a.id === focus ||
          a.trial ||
          v.motion.returning
        )
          continue;
        const blocked = a.state === "blocked";
        if (blocked && (time < 9 || v.motion.phase !== "desk" || reduced))
          continue;
        const spot = blocked
          ? breaks[1]
          : spots
              .map((_, n) => spots[(destination + n) % spots.length])
              .find((p) => !occupied.has(p));
        if (!spot || occupied.has(spot)) continue;
        occupied.add(spot);
        rest.set(a.id, {
          spot,
          state: a.state,
          until: time + (blocked ? 31 : 75),
        });
        destination++;
        cursor = (start + i + 1) % actors.length;
      }
    }
    let changed = false;
    for (const v of actors) {
      const m = v.motion,
        id = v.agent.id;
      const calling =
        report?.id === id &&
        !attending.has(id) &&
        !stale &&
        v.agent.state !== "offline" &&
        !v.agent.work.length;
      const to =
        attending.get(id) ??
        (calling ? report.place : rest.get(id)?.spot) ??
        m.desk;
      if ((reduced && !m.returning) || layout || v.agent.state === "offline") {
        settle(m, to);
      } else if (m.goal.key !== to.key) {
        m.delay = 0;
        if (!journey(m, to, plan)) settle(m, to);
        changed = true;
      }
    }
    if (changed) schedule(actors);
    for (const v of actors) advance(v.motion, dt);
  }
  return { update };
}

// First person aims at the upper body. With the chase camera the avatar can
// walk sideways relative to the lens, so use reach and horizontal bearing.
export function aimedAt(actors, view, visible) {
  let best = null,
    score = view.third ? -Infinity : 0.92;
  const sin = Math.sin(view.yaw),
    cos = Math.cos(view.yaw);
  for (const v of actors) {
    const m = v.motion;
    if (v.agent.state === "offline" || !m.at || m.goal !== m.at) continue;
    const dx = m.x - view.x,
      dz = m.z - view.z,
      dy = 1.32 + m.stand * 0.24 - view.y;
    const forward = -dx * sin - dz * cos;
    let rank;
    if (view.third) {
      const d = Math.hypot(dx, dz);
      // In arm's reach allow any camera orbit. Farther away, prefer the
      // person ahead and never select a colleague behind the player.
      if (d > 2.2 || (d > 1.35 && forward < -0.001)) continue;
      rank = (0.85 * forward) / Math.max(d, 0.01) - d;
    } else {
      const d = Math.hypot(dx, dy, dz);
      if (d > 1.8 || d < 0.36) continue;
      rank = (dy * Math.sin(view.pitch) + forward * Math.cos(view.pitch)) / d;
    }
    if (rank > score && visible(v)) {
      best = v;
      score = rank;
    }
  }
  return best;
}
