import { tr } from "./i18n.js";
import { dartLine } from "./darts.js";
import { curb, destinations } from "./recreation.js";
import { slope, eastSlope, lounges, approach } from "./bay.js";
// Fill two widely spaced seats per island, then the middle and ends.
// Each index stays put as the visible group grows.
export const villaCapacity = 20;
export function seatPosition(i) {
  const bank = i < 8 ? Math.floor(i / 2) : i % 4;
  const x = (bank % 2 ? 1 : -1) * (bank < 2 ? 2.88 : 6.32);
  const z = (i < 8 ? (i % 2 ? 1 : -1) : i < 12 ? 0 : i < 16 ? -2 : 2) * 1.88;
  return { x, z };
}
// The same anchor positions the cabinet, both displays and their approach points.
export const teamScreen = { x: 5.04, z: -6.36, width: 3.93 };
export function teamScreenSide(p) {
  if (Math.abs(p.x - teamScreen.x) > teamScreen.width / 2) return;
  const dz = p.z - teamScreen.z;
  if (Math.abs(dz) < 0.41 || Math.abs(dz) > 2.8) return;
  if (dz * Math.cos(p.yaw) <= 0) return;
  return dz > 0 ? "whiteboard" : "activity";
}
export const stops = {
  ...destinations,
  darts: dartLine,
  avenue: { x: 0, z: curb - 1.37, yaw: Math.PI - 0.79, pitch: -0.035 },
  entry: { x: 0, z: 7.85, yaw: 0, pitch: -0.08 },
  lounge: { x: -9.55, z: 5.82, yaw: 0.56, pitch: -0.17 },
  cafe: { x: -10.81, z: -3.78, yaw: 0, pitch: -0.11 },
  meeting: { x: 11.05, z: -1.08, yaw: 0, pitch: -0.065 },
  // Stand just to the right of the shower planter on the pool side.
  activity: {
    x: teamScreen.x + 0.4,
    z: teamScreen.z - 2.58,
    yaw: Math.PI - Math.atan2(0.4, 2.58),
    pitch: 0.04,
  },
  // The extended 20-seat layout leaves a clear aisle at x=4.2.
  whiteboard: {
    x: 4.2,
    z: teamScreen.z + 2.66,
    yaw: Math.atan2(4.2 - teamScreen.x, 2.66),
    pitch: 0.04,
  },
  office: { x: 10.98, z: 6.37, yaw: 0, pitch: -0.06 },
  beach: approach(lounges[0]),
  terrace: { x: 0, z: -9.45, yaw: 0, pitch: -0.14 },
};
export const doors = [
  { start: -2.72, end: -0.66 },
  { start: 4.7, end: 6.76 },
];
// A street-level view should never reveal floating names or live task text
// through the garden. A high orbit over the building remains a management view.
export function streetView(camera, visitor) {
  return visitor ? visitor.z >= 12 : camera.z >= 12 && camera.y <= 5;
}
export function room({ x, z }) {
  if (x < -15.7 && z > -19) return tr("西岸礁滩");
  if (z >= curb - 3.6) return tr("椰林大道");
  if (z > 9.2) return tr("花园长廊");
  if (x > 4 && x < 7.5 && z < -10 && z >= slope.top) return tr("露天淋浴");
  if (z <= slope.end) return tr("潮汐湾沙滩");
  if (z < slope.top) return tr("海滨步道");
  if (z < -8.35) return tr("海景露台");
  if (x > 8) return z < 0 ? tr("会议室") : tr("灵感室");
  if (x < -8) return z < 0 ? tr("咖啡吧") : tr("休息室");
  return z > 5.3 ? tr("别墅入口") : tr("办公区");
}
// Expand the obstacles by the visitor's half-width. The same clearance
// applies to manual walking, jumping and every segment of a planned route.
export function floorPlan(footprints, seats) {
  const margin = 0.23;
  const walls = footprints.map(({ min, max }) => ({
    left: min.x - margin,
    right: max.x + margin,
    back: min.z - margin,
    front: max.z + margin,
  }));
  for (let i = 0; i < seats; i++) {
    const { x, z } = seatPosition(i);
    walls.push({
      left: x - 0.63,
      right: x + 0.63,
      back: z - 0.65,
      front: z + 0.65,
    });
  }
  // The terrace only extends through the central opening.
  walls.push(
    // West path passes the cafe along the outside of the glass wall.
    { left: -15.94, right: -13.93, back: -10.52, front: curb },
    { left: -15.94, right: -7.48, back: -10.52, front: -8.05 },
    { left: -15.94, right: -7.48, back: slope.end, front: -12.3 },
    { left: -24, right: -13.93, back: -2.25, front: curb },
    { left: -15.94, right: -9.45, back: 8.03, front: curb },
    { left: 9.45, right: 16, back: 8.03, front: curb },
    { left: 11.22, right: 16, back: slope.end, front: -8.05 },
    // The pool and the rest of the deck have no access to the sand.
    {
      left: -16,
      right: slope.x - slope.half + margin,
      back: slope.end,
      front: slope.top,
    },
    {
      left: slope.x + slope.half - margin,
      right: eastSlope.x - eastSlope.half + margin,
      back: slope.end,
      front: slope.top,
    },
    {
      left: eastSlope.x + eastSlope.half - margin,
      right: 16,
      back: slope.end,
      front: slope.top,
    },

    { left: 13.93, right: 24, back: slope.end, front: curb },
  );
  function free({ x, z }) {
    return (
      x >= -21.94 &&
      x <= 21.94 &&
      z >= -25.1 &&
      z <= curb - margin &&
      !walls.some(
        (w) => x >= w.left && x <= w.right && z >= w.back && z <= w.front,
      )
    );
  }
  const partitions = walls
    .slice(0, footprints.length)
    .filter((w, i) => footprints[i].max.y > 1.52);
  function clear(a, b) {
    return free(b) && unblocked(a, b, walls);
  }
  function unblocked(a, b, obstacles) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    for (const w of obstacles) {
      let start = 0,
        end = 1;
      if (dx === 0) {
        if (a.x < w.left || a.x > w.right) continue;
      } else {
        const l = (w.left - a.x) / dx,
          r = (w.right - a.x) / dx;
        start = Math.max(start, Math.min(l, r));
        end = Math.min(end, Math.max(l, r));
        if (start > end) continue;
      }
      if (dz === 0) {
        if (a.z < w.back || a.z > w.front) continue;
      } else {
        const l = (w.back - a.z) / dz,
          r = (w.front - a.z) / dz;
        start = Math.max(start, Math.min(l, r));
        end = Math.min(end, Math.max(l, r));
      }
      if (start <= end) return false;
    }
    return true;
  }
  // Shortest path around visible obstacle corners. Drop corners inside
  // overlapping furniture so decorative parts do not add waypoints.
  const corners = [];
  for (const w of walls) {
    for (const x of [w.left - 0.015, w.right + 0.015])
      for (const z of [w.back - 0.015, w.front + 0.015])
        if (free({ x, z })) corners.push({ x, z });
  }
  const links = new Map();
  function neighbors(p) {
    if (!links.has(p))
      links.set(
        p,
        corners.filter((q) => q !== p && clear(p, q)),
      );
    return links.get(p);
  }
  function route(from, to) {
    if (!free(from) || !free(to)) return [];
    if (clear(from, to)) return [to];

    const cost = new Map([[from, 0]]),
      previous = new Map(),
      seen = new Set();
    while (true) {
      let current,
        best = Infinity;
      for (const [p, d] of cost) {
        if (!seen.has(p) && d < best) {
          current = p;
          best = d;
        }
      }
      if (!current) return [];
      if (current === to) {
        const path = [];
        for (let p = to; p !== from; p = previous.get(p)) path.unshift(p);
        return path;
      }
      seen.add(current);
      const candidates =
        current === from
          ? corners.filter((p) => clear(from, p))
          : neighbors(current);
      for (const p of [...candidates, to]) {
        if (seen.has(p)) continue;
        const d = best + Math.hypot(current.x - p.x, current.z - p.z);
        if (d < (cost.get(p) ?? Infinity) && (p !== to || clear(current, p))) {
          cost.set(p, d);
          previous.set(p, current);
        }
      }
    }
  }
  return { free, clear, route, visible: (a, b) => unblocked(a, b, partitions) };
}

export function visitor(plan, reduceMotion = false) {
  const position = { ...stops.entry, height: 0 };
  let velocity = 0,
    path = [];
  function look(dx, dy) {
    position.yaw -= dx * 0.003;
    position.pitch = Math.max(
      -1.49,
      Math.min(1.25, position.pitch - dy * 0.003),
    );
  }
  function advance(dt, keys) {
    const p = position;
    const side = Number(keys.has("KeyD")) - Number(keys.has("KeyA"));
    const forward = Number(keys.has("KeyW")) - Number(keys.has("KeyS"));
    const fast = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const step =
      dt * (fast || (!forward && !side && path.length) ? 2.65 : 1.68);
    if (forward || side) {
      path = [];
      const s = step / Math.hypot(side, forward),
        c = Math.cos(p.yaw),
        r = Math.sin(p.yaw);
      const x = p.x + s * (side * c - forward * r),
        z = p.z - s * (forward * c + side * r);
      if (plan.clear(p, { x, z: p.z })) p.x = x;
      if (plan.clear(p, { x: p.x, z })) p.z = z;
    } else if (path.length) {
      const next = path[0],
        dx = next.x - p.x,
        dz = next.z - p.z;
      const distance = Math.hypot(dx, dz);
      if (distance <= step) {
        p.x = next.x;
        p.z = next.z;
        path.shift();
        if (!path.length) {
          p.yaw = next.yaw;
          p.pitch = next.pitch;
        }
      } else {
        p.x += (step * dx) / distance;
        p.z += (step * dz) / distance;
        if (!reduceMotion) {
          // Turn toward the destination over the last few steps.
          const arriving = path.length === 1 && distance < 1.35;
          const angle = (arriving ? next.yaw : Math.atan2(-dx, -dz)) - p.yaw;
          const blend = arriving
            ? Math.min(1, step / distance)
            : Math.min(1, dt * 6);
          p.yaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * blend;
          if (arriving) p.pitch += (next.pitch - p.pitch) * blend;
        }
      }
    }
    if (p.height > 0 || velocity > 0) {
      p.height = Math.max(0, p.height + velocity * dt - 4.9 * dt * dt);
      velocity = p.height === 0 ? 0 : velocity - 9.8 * dt;
    }
  }
  return {
    position,
    look,
    advance,
    jump() {
      if (position.height === 0 && velocity === 0) velocity = 3.1;
    },
    go(target) {
      path = plan.route(position, target);
      return path.length > 0;
    },
    stop() {
      path = [];
    },
    get navigating() {
      return path.length > 0;
    },
    get airborne() {
      return velocity !== 0 || position.height > 0;
    },
  };
}
