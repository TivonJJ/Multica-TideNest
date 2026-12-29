// Search along the aisle of the actual seat, never across a wall. The
// walk plan already includes a 23 cm margin on both sides of a body.
export function throwSpace(plan, place) {
  const origin = place.aisle;
  let best,
    cost = Infinity;
  for (const width of [0.21, 0.1, 0]) {
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      for (const along of [
        0, -0.24, 0.24, -0.48, 0.48, -0.72, 0.72, -0.96, 0.96, -1.2, 1.2, -1.44,
        1.44,
      ]) {
        for (const lateral of [
          0, 0.12, -0.12, 0.25, -0.25, 0.4, -0.4, 0.6, -0.6, 0.8, -0.8,
        ]) {
          const x = origin.x + along * dx - lateral * dz,
            z = origin.z + along * dz + lateral * dx;
          const point = (u, v = 0) => ({
            x: x + dx * u - dz * v,
            z: z + dz * u + dx * v,
          });
          // Give priority to a short step from the chair into a broad lane.
          if (
            place.phase === "desk" &&
            [point(-1.96), point(1.29)].some((q) => Math.abs(q.x) > 7.9)
          )
            continue;
          const near = point(1.07);
          const score =
            Math.hypot(near.x - place.x, near.z - place.z) +
            Math.abs(along) * 0.55 +
            Math.abs(lateral);
          if (
            score >= cost ||
            !plan.clear(origin, point(0)) ||
            !plan.clear(origin, near)
          )
            continue;
          if (
            ![0, width, -width].every(
              (v) =>
                plan.free(point(-1.96, v)) &&
                plan.clear(point(-1.96, v), point(1.29, v)),
            )
          )
            continue;
          best = { x, z, yaw: Math.atan2(-dz, dx), width };
          cost = score;
        }
      }
    }
    if (best) return best;
  }
  return null;
}
