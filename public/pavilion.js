import { packScenery } from "./scenery.js";
import * as T from "three";
import { shapes } from "./island.js";
const { mesh, box, soft, oval, round, group } = shapes;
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
  1.74 / (1 + Math.exp((Math.abs(x) - 7.3) * 3.4)) -
  0.34 * Math.max(0, Math.abs(x) - 13.22) ** 2;
const lip = (x) => -6.84 + 0.016 * x * x;
// Continuous raised clerestory over the central axis, sweeping into both wings.
function vault(parent) {
  const facets = 112;
  const section = (z0, z1, color, offset, thickness) => {
    // Adjacent four-sided cross sections keep both edges curved in plan as well as elevation.
    const positions = [],
      indices = [];
    for (let i = 0; i <= facets; i++) {
      const x = 14.6 * ((2 * i) / facets - 1),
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
    () => -9.25,
    () => -8.92,
    shell,
    0,
    0.34,
  );
  section(
    () => -8.92,
    () => -8.04,
    timber,
    -0.04,
    0.14,
  );
  pane(section(() => -8.04, lip, shell, -0.05, 0.055));
  // Complete the cutaway roof over the visitor only in first person.
  const canopy = group(parent, 0, 0, 0);
  canopy.name = "canopy";
  canopy.visible = false;
  const cover = section(lip, () => 8.46, shell, -0.05, 0.055);
  pane(cover);
  canopy.add(cover);
  canopy.add(
    section(
      () => 8.46,
      () => 8.8,
      shell,
      0,
      0.29,
    ),
  );
  for (let i = -16; i <= 16; i++) {
    const x = i * 0.88;
    box(
      canopy,
      timber,
      x,
      elevation(x) - 0.155,
      (lip(x) + 8.46) / 2,
      0.079,
      0.174,
      8.46 - lip(x),
    );
  }
  packScenery(canopy);
  section((x) => lip(x) - 0.32, lip, shell, 0, 0.315);
  section(lip, (x) => lip(x) + 0.008, brass, -0.305, 0.063);
  glow(section(lip, (x) => lip(x) + 0.01, shell, -0.27, 0.023));
  for (let i = -16; i <= 16; i++) {
    const x = 0.88 * i,
      depth = lip(x) + 8.05;
    box(
      parent,
      timber,
      x,
      elevation(x) - 0.155,
      -8.04 + depth / 2,
      0.079,
      0.174,
      depth,
    );
  }
  for (const s of [-1, 1]) {
    for (const z of [-8.29, -6.25]) {
      const x = 7.31 * s,
        h = elevation(x) - 0.12;
      mesh(parent, round, shell, x, h / 2, z, 0.216, h, 0.216);
      mesh(parent, round, brass, x, 0.189, z, 0.238, 0.383, 0.238);
    }
    for (const z of [-8.22, -5.3, -2.7, 0, 2.7, 5.3, 8.22]) {
      const h = 3.89;
      mesh(parent, round, shell, s * 14.32, h / 2, z, 0.328, h, 0.328);
    }
    soft(parent, shell, s * 14.34, 3.89, -0.12, 0.49, 0.31, 17.32);
    box(parent, timber, s * 14.34, 3.7, -0.12, 0.41, 0.09, 17.28);
    pane(box(parent, shell, s * 14.34, 1.85, 0.02, 0.032, 3.7, 16.7));
  }
}
function pendant(p, x, y, z) {
  const top = elevation(x + p.position.x) - 0.18;
  mesh(p, round, brass, x, (top + y) / 2, z, 0.026, top - y, 0.026);
  mesh(p, round, brass, x, y + 0.18, z, 0.14, 0.167, 0.14);
  glow(oval(p, shell, x, y, z, 0.36, 0.36, 0.36));
}
export function flowers(p, x, z, k) {
  const root = group(p, x, 0, z);
  root.scale.setScalar(k);
  root.userData.solid = true;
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
  packScenery(root, { distance: 7 });
}
export function pavilion(p) {
  vault(p);
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 4; i++)
      box(p, timber, s * (8 + i * 1.56), 2.07, -8.34, 0.09, 4.14, 0.11);
    pane(box(p, shell, s * 11.15, 2, -8.34, 6.3, 4, 0.06));
    const x = s * 11.05;
    box(p, shell, x, 1.92, -7.82, 5.12, 3.84, 0.24);
    for (let i = -11; i <= 11; i++)
      box(p, 0xce9561, x + i * 0.221, 1.92, -7.67, 0.14, 3.84, 0.088);
    soft(p, shell, x, 0.02, 9.35, 7.6, 0.28, 2.13);
    soft(p, 0x39bebc, x, 0.165, 9.35, 7.28, 0.035, 1.84);
    for (let i = -1; i <= 1; i++) {
      const spot = x + i * 2.03;
      mesh(p, round, shell, spot, 0.2, 9.35, 1.04, 0.3, 1.04);
      flowers(p, spot, 9.35, 1.12);
    }
    flowers(p, 13.57 * s, -7.08, 1.25);
    flowers(p, 7.25 * s, 7.21, 1.53);
  }
  // Brass edge to the curved front steps.
  for (let i = 0; i < 3; i++) {
    const y = -0.1 - i * 0.12;
    mesh(p, round, shell, 0, y, 8.67, 13.5 + i * 0.65, 0.19, 3.6 + i * 0.87);
    mesh(
      p,
      round,
      brass,
      0,
      y + 0.03,
      8.67,
      13.55 + i * 0.65,
      0.028,
      3.65 + i * 0.87,
    );
  }
  cafe(p);
  conference(p);
}
function cafe(base) {
  const p = group(base, -4.62, 0, -3.65);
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
}
function conference(base) {
  const p = group(base, 4.94, 0, -4.55);
  const lights = group(p, 0, 0, 0);
  lights.name = "conferenceLights";
  for (const r of [0.693, 0.975]) {
    const hoop = mesh(
      lights,
      ring,
      brass,
      6.111,
      3.19 - r * 0.57,
      0.43,
      r,
      r,
      r,
    );
    hoop.rotation.x = Math.PI / 2;
    const lower = mesh(
      lights,
      ring,
      shell,
      6.111,
      3.15 - r * 0.57,
      0.43,
      r,
      r,
      r,
    );
    lower.rotation.x = Math.PI / 2;
    glow(lower);
  }
  for (const s of [-1, 1])
    box(p, timber, 6.11 + s * 0.838, 4.064, -1.05, 0.054, 0.079, 2.09);

  for (const s of [-1, 1]) {
    mesh(
      lights,
      round,
      brass,
      6.11 + s * 0.838,
      3.31,
      -0.067,
      0.022,
      1.39,
      0.022,
    );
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
  flowers(vase, 0, 0, 0.235);
}
