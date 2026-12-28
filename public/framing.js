function ordered(agents) {
  return [...agents].sort(
    (a, b) =>
      (a.squad ?? "").localeCompare(b.squad ?? "") || a.id.localeCompare(b.id),
  );
}
export function floors(agents) {
  const sorted = ordered(agents);
  return Array.from(
    { length: Math.max(1, Math.ceil(sorted.length / 30)) },
    (_, i) => sorted.slice(i * 30, i * 30 + 30),
  );
}
export function arrange(agents) {
  const sorted = ordered(agents);
  const count = Math.max(1, Math.ceil(sorted.length / 6));
  const cols = Math.ceil(Math.sqrt(count)),
    rows = Math.ceil(count / cols);
  const islands = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols),
      n = Math.min(cols, count - row * cols);
    return {
      x: ((i % cols) - (n - 1) / 2) * 7.2,
      z: (row - (rows - 1) / 2) * 5.4,
    };
  });
  return {
    islands,
    width: cols * 7.2,
    depth: rows * 5.4,
    seats: sorted.map((a, i) => {
      const island = Math.floor(i / 6),
        side = i % 6 < 3 ? 1 : -1;
      return {
        id: a.id,
        island,
        side,
        cameraSide: i % 3 === 2 ? -1 : i % 3 === 0 ? 1 : side,
        x: islands[island].x + ((i % 3) - 1) * 1.65,
        z: islands[island].z + side * 1.11,
      };
    }),
  };
}

export const shots = [
  [34, 42],
  [38, 30],
  [32, 13],
  [44, 20],
];
// Fit all corners in camera space, including the nearer edge at oblique angles.
export function frame(mode, aspect, layout, index, seat) {
  const [fov, angle] = shots[mode - 1],
    pitch = (angle * Math.PI) / 180;
  let x = 0,
    y = 0.68,
    z = 0,
    yaw = 0.32,
    distance = 0;
  if (mode < 3) {
    const group = mode === 2;
    if (group) {
      ({ x, z } = layout.islands[index]);
      yaw = 0.22;
    }
    const w = group ? 2.5 : layout.width / 2 - 0.78,
      d = group ? 1.55 : layout.depth / 2 - 0.96;
    const tan = Math.tan((fov * Math.PI) / 360);
    for (const dx of [-w, w])
      for (const dz of [-d, d])
        for (const dy of [-y, 1.6 - y]) {
          const front = dx * Math.sin(yaw) + dz * Math.cos(yaw);
          const horizontal = dx * Math.cos(yaw) - dz * Math.sin(yaw);
          const vertical = dy * Math.cos(pitch) - front * Math.sin(pitch);
          const near = front * Math.cos(pitch) + dy * Math.sin(pitch);
          distance = Math.max(
            distance,
            near +
              Math.max(Math.abs(horizontal) / aspect, Math.abs(vertical)) /
                (tan * 0.76),
          );
        }
  } else {
    const close = mode === 3;
    x = seat.x;
    y = close ? 1.14 : 0.95;
    z = seat.z - seat.side * (close ? 0.26 : 0.36);
    yaw =
      (seat.side === 1 ? 0 : Math.PI) +
      (close ? 2.15 * seat.cameraSide * seat.side : 0.48);
    distance = close
      ? Math.max(2.26, 1.36 / aspect)
      : Math.min(5, Math.max(3.65, 2.9 / aspect));
  }
  const r = distance * Math.cos(pitch);
  return {
    fov,
    target: [x, y, z],
    position: [
      x + r * Math.sin(yaw),
      y + distance * Math.sin(pitch),
      z + r * Math.cos(yaw),
    ],
  };
}
