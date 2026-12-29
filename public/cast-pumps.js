import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mount } from "./cast-fabric.js";

const pearl = 0xfffaf2,
  gold = 0xecbb73,
  ice = 0xc3d2f1,
  sole = 0xa57558,
  skin = 0xffcfb4;
const tau = 2 * Math.PI;

// Sections in millimetres from the ground to the cut edge of the ankle.
// Front and rear heights differ so the sole arches over the instep.
const last = [
  // front Y, rear Y, front Z, rear Z, half width, colour
  [1, 54, -138, 68, 31, sole],
  [0, 56, -142, 71, 34, sole],
  [3, 59, -145, 73, 36, gold],
  [6, 62, -146, 74, 36, gold],
  [8, 64, -146, 74, 37, ice],
  [18, 73, -139, 76, 39, pearl],
  [26, 78, -125, 75, 39, pearl],
  [35, 88, -102, 74, 37, pearl],
  [43, 106, -82, 71, 34, pearl],
  [45, 108, -78, 70, 33, gold],
  [46, 109, -77, 69, 32, skin],
  [58, 115, -60, 67, 31, skin],
  [82, 124, -36, 65, 27, skin],
  [110, 133, -14, 63, 23, skin],
  [135, 142, -5, 62, 22, skin],
  [151, 151, -4, 66, 24, skin],
  [163, 163, -4, 66, 24, skin],
  [174, 174, 4, 54, 17, skin],
];
function section(row, angle) {
  const [low, high, front, back, radius] = row;
  const z = T.MathUtils.lerp(front, back, 0.5 - 0.5 * Math.cos(angle));
  const d = T.MathUtils.smoothstep(z, -74, 37);
  const heel = T.MathUtils.smoothstep(low, 18, 96);
  const waist = 1 - 0.2 * (1 - heel) * Math.exp(-(((z + 4) / 36) ** 2));
  const width = radius * waist * (1 - 0.115 * (1 - heel) * Math.cos(angle));
  const y = T.MathUtils.lerp(low, high, d) + Math.max(0, -z - 110) * 0.21;
  return new T.Vector3(width * Math.sin(angle), y, z);
}

export function dressPump(side, onyx = false) {
  const lastShape = last.map(([y, h, z, b, w, c]) =>
    onyx
      ? [
          y,
          h + 20 * (1 - T.MathUtils.smoothstep(h, 108, 151)),
          z + Math.min(0, z + 100) * 0.27,
          b,
          w * (y >= 151 ? 0.91 : 0.973),
          c === pearl
            ? 0x251f33
            : c === ice
              ? 0x151121
              : c === skin
                ? 0x453746
                : c === sole
                  ? 0x612637
                  : c,
        ]
      : [y, h, z, b, w, c],
  );
  const parts = [];
  function paint(g, tint) {
    const c = new T.Color(tint);
    const rgb = [];
    for (let i = 0; i < g.attributes.position.count; i++)
      rgb.push(c.r, c.g, c.b);
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    parts.push(g);
  }
  const points = [],
    indices = [],
    colors = [];
  const steps = 48;
  for (const [j, row] of lastShape.entries()) {
    const color = new T.Color(row[5]);
    for (let i = 0; i < steps; i++) {
      const p = section(row, (tau * i) / steps);
      points.push(...p.toArray());
      colors.push(color.r, color.g, color.b);
      const k = j * steps + i,
        n = j * steps + ((i + 1) % steps);
      if (j) indices.push(k - steps, k, n, n, n - steps, k - steps);
      else if (i > 0 && i < steps - 1) indices.push(0, i + 1, i);
    }
  }
  const upper = new T.BufferGeometry();
  upper.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  upper.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  upper.setIndex(indices);
  upper.computeVertexNormals();
  parts.push(upper);
  // A tapered champagne heel and a small non-slip tip.
  for (const [bottom, top, height, y, color] of onyx
    ? [
        [5, 5, 6, 3, gold],
        [5, 5, 36, 24, 0x181423],
        [5, 9, 20, 52, 0x181423],
        [9, 20, 20, 72, 0x251f33],
      ]
    : [
        [7, 7, 4, 2, sole],
        [7, 5, 22, 15, gold],
        [5, 9, 20, 36, gold],
        [9, 19, 13, 52.5, ice],
      ]) {
    paint(
      new T.CylinderGeometry(top, bottom, height, 16).translate(0, y, 49),
      color,
    );
  }
  function band(path, radius, tint, closed = false) {
    paint(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(path, closed),
        40,
        radius,
        8,
        closed,
      ),
      tint,
    );
  }
  function rim(row, r, tint) {
    band(
      Array.from({ length: steps }, (_, i) =>
        section(lastShape[row], (tau * i) / steps),
      ),
      r,
      tint,
      true,
    );
  }
  rim(9, 1.6, gold);
  if (!onyx) {
    const pearlBand = last[15].slice();
    pearlBand[0] = pearlBand[1] = 157;
    pearlBand[4] = 25;
    band(
      Array.from({ length: steps }, (_, i) =>
        section(pearlBand, (tau * i) / steps),
      ),
      3.25,
      pearl,
      true,
    );
    for (const s of [-1, 1]) {
      const path = [1.16, 0.78, 0.34, -0.24, -0.89, -1.3, -1.49].map((a, i) =>
        section(lastShape[10 + i], s * a),
      );
      path.at(-1).y = 157;
      band(path, 2, pearl);
      band(
        path.map((p) => p.clone().add(new T.Vector3(0, 1, -1.9))),
        1.05,
        gold,
      );
    }
  }
  function jewel(x, y, z, w, h, d, tint, angle = 0) {
    paint(
      new T.SphereGeometry(1, 10, 8)
        .scale(w, h, d)
        .rotateZ(angle)
        .translate(x, y, z),
      tint,
    );
  }
  if (onyx) {
    for (const side of [-1, 1]) {
      paint(
        new T.BoxGeometry(28, 2, 2).translate(0, 44 + side * 4, -87 + side * 5),
        gold,
      );
      paint(
        new T.BoxGeometry(2, 2, 15)
          .rotateX(-0.68)
          .translate(side * 13, 44, -87),
        gold,
      );
    }
  } else {
    jewel(0, 42, -85, 4, 4, 5, gold);
    jewel(0, 44, -87, 3, 3, 4, 0xbf2947);
    jewel(25, 157, 14, 4, 6, 4, gold);
  }
  const g = mergeGeometries(
    parts.map((p) => {
      p.deleteAttribute("uv");
      return p;
    }),
  );
  g.translate(48, 0, 0).scale(0.001, 0.001, 0.001);
  const shoe = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.48,
      emissive: onyx ? 0x0c0910 : 0x35272b,
      side: T.DoubleSide,
    }),
  );
  shoe.scale.x = side;
  shoe.name = (onyx ? "Onyx" : "Pearl") + (side > 0 ? "PumpRight" : "PumpLeft");
  return shoe;
}

export function fitPumps(vrm, onyx = false) {
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const name = (o.material[0] ?? o.material).name;
    // HairSample_Female has a separate flat foot primitive under each boot.
    // The new angled instep meets the leg at the original ankle seam.
    const foot =
      name.includes("Body_00_SKIN") &&
      o.geometry.index.array.every(
        (i) => o.geometry.attributes.position.getY(i) < 0.161,
      );
    if (name.includes("Shoes") || foot) {
      o.visible = false;
      return;
    }
  });
  for (const [side, foot] of [
    [1, "rightFoot"],
    [-1, "leftFoot"],
  ]) {
    mount(vrm, foot, new T.Group()).add(dressPump(side, onyx));
  }
}
