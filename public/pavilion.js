import * as T from "three";
import { shapes } from "./island.js";
const { mesh, box, soft, oval, round, group, plant } = shapes;
const shell = 0xfff6e7,
  timber = 0xb97b45,
  brass = 0xd09b51;
const ring = new T.TorusGeometry(1, 0.033, 10, 64);
const whiteLight = new T.MeshBasicMaterial({ color: 0xffefb3 });
const glazing = new T.MeshStandardMaterial({
  color: 0x82d8e4,
  transparent: true,
  opacity: 0.24,
  roughness: 0.2,
  side: T.DoubleSide,
  depthWrite: false,
});
function pane(item) {
  item.material = glazing;
  item.castShadow = false;
}
function glow(item) {
  item.material = whiteLight;
  item.castShadow = false;
}
const elevation = (x) =>
  4.26 +
  1.74 / (1 + Math.exp((Math.abs(x) - 3.82) * 3.4)) -
  0.34 * Math.max(0, Math.abs(x) - 8.25) ** 2;
const lip = (x) => -2.8 + 0.033 * x * x;
// Continuous raised clerestory over the central axis, sweeping into both wings.
function vault(parent) {
  const facets = 112;
  const section = (z0, z1, color, offset, thickness) => {
    // Adjacent four-sided cross sections keep both edges curved in plan as well as elevation.
    const positions = [],
      indices = [];
    for (let i = 0; i <= facets; i++) {
      const x = 9.65 * ((2 * i) / facets - 1),
        y = elevation(x) + offset;
      const pts = [
        [y, z0(x)],
        [y, z1(x)],
        [y - thickness, z1(x)],
        [y - thickness, z0(x)],
      ];
      for (let j = 0; j < 4; j++) {
        const v = positions.length / 3;
        positions.push(x, ...pts[j], x, ...pts[(j + 1) % 4]);
        if (i) indices.push(v - 8, v - 7, v, v, v - 7, v + 1);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return mesh(parent, g, color, 0, 0, 0, 1, 1, 1);
  };
  section(
    () => -5.8,
    () => -5.45,
    shell,
    0,
    0.34,
  );
  section(
    () => -5.45,
    () => -4.48,
    timber,
    -0.04,
    0.14,
  );
  pane(section(() => -4.48, lip, shell, -0.05, 0.055));
  // Complete the cutaway roof over the visitor only in first person.
  const canopy = group(parent, 0, 0, 0);
  canopy.name = "canopy";
  canopy.visible = false;
  const cover = section(lip, () => 4.98, shell, -0.05, 0.055);
  pane(cover);
  canopy.add(cover);
  canopy.add(
    section(
      () => 4.98,
      () => 5.23,
      shell,
      0,
      0.29,
    ),
  );
  for (let i = -11; i <= 11; i++) {
    const x = i * 0.85;
    box(
      canopy,
      timber,
      x,
      elevation(x) - 0.155,
      (lip(x) + 4.98) / 2,
      0.079,
      0.174,
      4.98 - lip(x),
    );
  }
  section((x) => lip(x) - 0.32, lip, shell, 0, 0.315);
  section(lip, (x) => lip(x) + 0.008, brass, -0.305, 0.063);
  glow(section(lip, (x) => lip(x) + 0.01, shell, -0.27, 0.023));
  for (let i = -11; i <= 11; i++) {
    const x = 0.85 * i,
      depth = lip(x) + 4.49;
    box(
      parent,
      timber,
      x,
      elevation(x) - 0.155,
      -4.48 + depth / 2,
      0.079,
      0.174,
      depth,
    );
  }
  for (const s of [-1, 1]) {
    for (const z of [-5.14, -2.67]) {
      const x = 3.44 * s,
        h = elevation(x) - 0.12;
      mesh(parent, round, shell, x, h / 2, z, 0.216, h, 0.216);
      mesh(parent, round, brass, x, 0.189, z, 0.238, 0.383, 0.238);
    }
    for (const z of [-4.49, -2.98, -0.32, 2.32, 4.72]) {
      const h = 3.89;
      mesh(parent, round, shell, s * 9.37, h / 2, z, 0.328, h, 0.328);
    }
    soft(parent, shell, s * 9.39, 3.89, -0.12, 0.49, 0.31, 10.16);
    box(parent, timber, s * 9.39, 3.7, -0.12, 0.41, 0.09, 10.12);
    pane(box(parent, shell, s * 9.39, 1.85, 0.02, 0.032, 3.7, 9.57));
  }
}
function pendant(p, x, y, z) {
  const top = elevation(x) - 0.18;
  mesh(p, round, brass, x, (top + y) / 2, z, 0.026, top - y, 0.026);
  mesh(p, round, brass, x, y + 0.18, z, 0.14, 0.167, 0.14);
  glow(oval(p, shell, x, y, z, 0.36, 0.36, 0.36));
}
function flowers(p, x, z, k) {
  const root = group(p, x, 0, z);
  root.scale.setScalar(k);
  mesh(root, round, shell, 0, 0.242, 0, 0.632, 0.484, 0.632);
  for (let i = 0; i < 10; i++) {
    const stem = group(root, 0, 0.4, 0);
    stem.rotation.y = 2.4 * i;
    oval(
      stem,
      i % 2 ? 0x4d9663 : 0x146f52,
      0.267,
      0.31 + (i % 3) * 0.088,
      0,
      0.26,
      0.882,
      0.133,
    ).rotation.z = -0.71;
    if (i % 3 === 0) {
      const h = 0.723 + (i % 4) * 0.086;
      const stalk = mesh(
        stem,
        round,
        0x388452,
        0.166,
        h * 0.49,
        0,
        0.024,
        Math.hypot(0.335, h),
        0.024,
      );
      stalk.rotation.z = -Math.atan2(0.335, h);
      const bloom = group(stem, 0.335, h, 0);
      bloom.rotation.set(0.64, 0, -0.81);
      for (let j = 0; j < 5; j++) {
        const a = j * Math.PI * 0.4;
        oval(
          bloom,
          i % 2 ? 0xfd793d : 0xffad32,
          0.084 * Math.sin(a),
          0,
          0.084 * Math.cos(a),
          0.146,
          0.074,
          0.152,
        );
      }
      oval(bloom, shell, 0, 0.05, 0, 0.093, 0.061, 0.093);
    }
  }
}
export function pavilion(p) {
  vault(p);
  for (const s of [-1, 1]) {
    // Timber piers and full-height glazing facing the beach.
    for (const x of [4.47, 5.9, 7.34, 8.79])
      box(p, timber, s * x, 2.086, -4.66, 0.089, 4.17, 0.123);
    pane(box(p, shell, s * 6.41, 2, -4.69, 5.8, 4, 0.063));
    box(p, shell, s * 6.54, 1.86, -4.12, 4.56, 3.72, 0.24);
    for (let i = -9; i <= 9; i++)
      box(p, 0xd6a471, s * 6.54 + 0.228 * i, 1.85, -3.974, 0.141, 3.7, 0.071);
    // Elevated terrace and twin reflecting pools beside the entry.
    soft(p, shell, 7.97 * s, 0.015, 5.62, 5.66, 0.27, 2.61);
    soft(p, 0x3faeaf, 7.97 * s, 0.158, 5.61, 5.33, 0.026, 2.31);
    for (let i = -1; i <= 1; i++) {
      const spot = s * 7.97 + i * 1.53;
      mesh(p, round, shell, spot, 0.253, 5.68, 0.787, 0.215, 0.787);
      flowers(p, spot, 5.68, 0.86);
    }
    if (s < 0) flowers(p, -3.84, 3.79, 1.32);
    else flowers(p, 8.48, 3.79, 1.32);
    flowers(p, s * 8.61, -3.24, 1.16);
    // Deck loungers and sunshade
    for (const x of [1.46, 2.47]) {
      const bed = group(p, s * x, 0, -6.61);
      bed.rotation.y = -s * 0.19;
      soft(bed, timber, 0, 0.144, 0, 0.855, 0.274, 2.14);
      soft(bed, shell, 0, 0.316, 0, 0.833, 0.181, 2.08);
      soft(bed, 0x55b7ab, 0, 0.52, 0.648, 0.82, 0.16, 0.79).rotation.x = -0.41;
    }
  }
  // Shallow radial steps and long brass nosings.
  for (let i = 0; i < 4; i++) {
    const z = 4.92 - i * 0.31,
      y = -0.048 - i * 0.11;
    mesh(
      p,
      round,
      shell,
      0,
      y - 0.08,
      z,
      9.41 + i * 0.57,
      0.167,
      2.63 + i * 1.43,
    );
    mesh(p, round, 0xe4ba84, 0, y, z, 9.39 + i * 0.57, 0.042, 2.6 + i * 1.43);
  }
  for (let i = -1; i <= 1; i++) {
    pendant(p, -6.38 + i * 1.082, 2.61 + (i % 2) * 0.208, -2.17);
    soft(p, timber, -6.51, 1.83 + (i + 1) * 0.572, -3.712, 3.97, 0.084, 0.46);
    for (let j = 0; j < 5; j++) {
      const x = -8.1 + j * 0.76;
      mesh(
        p,
        round,
        j % 2 ? 0x378980 : shell,
        x,
        2.01 + (i + 1) * 0.572,
        -3.697,
        0.204,
        0.29,
        0.204,
      );
    }
  }
  soft(p, 0xa16038, -7.45, 1.72, -1.599, 0.554, 0.45, 0.047);
  for (let i = 0; i < 3; i++)
    mesh(p, round, shell, -6.6 + i * 0.42, 1.409, -1.918, 0.199, 0.24, 0.199);
  for (const r of [0.693, 0.975]) {
    const hoop = mesh(p, ring, brass, 6.111, 3.19 - r * 0.57, 0.43, r, r, r);
    hoop.rotation.x = Math.PI / 2;
    const lower = mesh(p, ring, shell, 6.111, 3.15 - r * 0.57, 0.43, r, r, r);
    lower.rotation.x = Math.PI / 2;
    glow(lower);
  }
  for (const s of [-1, 1])
    box(p, timber, 6.11 + s * 0.838, 4.064, -1.05, 0.054, 0.079, 2.09);

  for (const s of [-1, 1]) {
    mesh(p, round, brass, 6.11 + s * 0.838, 3.31, -0.067, 0.022, 1.39, 0.022);
    for (let j = -1; j <= 1; j++)
      soft(
        p,
        0x4b6665,
        6.1 + j * 1.03,
        1.041,
        0.43 + s * 0.481,
        0.402,
        0.029,
        0.264,
      );
  }
  const vase = group(p, 6.1, 1.04, 0.432);
  flowers(vase, 0, 0, 0.458);
  for (const s of [-1, 1])
    for (let j = -1; j <= 1; j++) {
      const root = group(p, 1.676 * s, 0.739, 1.72 * j + 0.512);
      mesh(root, round, shell, 0, 0.121, 0, 0.19, 0.237, 0.19);
      oval(root, 0x469459, 0, 0.312, 0, 0.274, 0.233, 0.274);
    }
}
