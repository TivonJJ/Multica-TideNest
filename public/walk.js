// XZ floor plan in metres. Reserve each seat even if the roster changes mid-walk.
export function seatPosition(i) {
  return { x: i < 3 ? -2.88 : 2.88, z: ((i % 3) - 1) * 1.72 };
}
export function deskVisit(i) {
  const { x, z } = seatPosition(i);
  // Look across the desk at the face, just clear of the monitor.
  const side = Math.sign(x);
  return {
    x: side * 1.14,
    z: z + 0.94,
    yaw: -side * Math.atan2(1.74, 0.94),
    pitch: -0.095,
  };
}
export const stops = {
  entry: { x: 0, z: 4.95, yaw: 0, pitch: -0.07 },
  lounge: { x: -5.17, z: 3.17, yaw: 0.54, pitch: -0.18 },
  meeting: { x: 6.1, z: 3.85, yaw: 0, pitch: -0.09 },
  terrace: { x: 0, z: -6.2, yaw: 0, pitch: -0.08 },
};
export function room({ x, z }) {
  if (z < -4.85) return "海景露台";
  if (x > 3.88 && z < 4.7) return "会议室";
  if (x < -3.88 && z < 4.7) return "休息室";
  return z > 3.6 ? "别墅入口" : "办公区";
}

// Expand the obstacles by the visitor's half-width. The same clearance
// applies to manual walking, jumping and every segment of a planned route.
export function floorPlan(footprints) {
  const margin = 0.23;
  const walls = footprints.map(({ min, max }) => ({
    left: min.x - margin,
    right: max.x + margin,
    back: min.z - margin,
    front: max.z + margin,
  }));
  for (let i = 0; i < 6; i++) {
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
    { left: -10, right: -3.12, back: -8, front: -4.4 },
    { left: 3.12, right: 10, back: -8, front: -4.4 },
  );
  function free({ x, z }) {
    return (
      Math.abs(x) <= 9.05 &&
      z >= -7.42 &&
      z <= 5.22 &&
      !walls.some(
        (w) => x >= w.left && x <= w.right && z >= w.back && z <= w.front,
      )
    );
  }
  function clear(a, b) {
    if (!free(b)) return false;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    for (const w of walls) {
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
  function route(from, to) {
    if (!free(from) || !free(to)) return [];
    if (clear(from, to)) return [to];
    const nodes = [from, ...corners, to];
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
      for (const p of nodes) {
        if (seen.has(p)) continue;
        const d = best + Math.hypot(current.x - p.x, current.z - p.z);
        if (d < (cost.get(p) ?? Infinity) && clear(current, p)) {
          cost.set(p, d);
          previous.set(p, current);
        }
      }
    }
  }
  return { free, clear, route };
}

export function visitor(plan, reduceMotion = false) {
  const position = { ...stops.entry, height: 0 };
  let velocity = 0,
    path = [];
  function look(dx, dy) {
    position.yaw -= dx * 0.003;
    position.pitch = Math.max(
      -1.25,
      Math.min(1.25, position.pitch - dy * 0.003),
    );
  }
  function advance(dt, keys) {
    const p = position;
    const side = Number(keys.has("KeyD")) - Number(keys.has("KeyA"));
    const forward = Number(keys.has("KeyW")) - Number(keys.has("KeyS"));
    const step = dt * 2.65;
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
