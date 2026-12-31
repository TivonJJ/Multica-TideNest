import { solidPaint } from "./scenery.js";
import { tr } from "./i18n.js";
import { sculptFace } from "./face.js";
import { tailor, strand, sculptHair, hatHair } from "./sculpt.js";
import { appearance, defaultStyle } from "./cast.js";
import { motion, activity, legPose, walkStep, jogStep } from "./motion.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const metal = 0x244052,
  oak = 0xe8b47e,
  ivory = 0xfff1d6;
const cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(0.5, 24, 18);
const rounded = new RoundedBoxGeometry(1, 1, 1, 2, 0.22);
const paints = new Map();
function mesh(parent, geometry, color, x, y, z, w, h, d) {
  if (!paints.has(color)) {
    const paint = new T.MeshStandardMaterial({ color, roughness: 0.77 });
    solidPaint.add(paint);
    paints.set(color, paint);
  }
  const obj = new T.Mesh(geometry, paints.get(color));
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  obj.castShadow = obj.receiveShadow = true;
  parent.add(obj);
  return obj;
}
const box = (p, ...args) => mesh(p, cube, ...args),
  soft = (p, ...args) => mesh(p, rounded, ...args),
  oval = (p, ...args) => mesh(p, sphere, ...args);
function group(parent, x, y, z) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
function plant(p, x, z) {
  soft(p, ivory, x, 0.26, z, 0.62, 0.52, 0.62);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const leaf = oval(
      p,
      [0x31796c, 0x6eab78, 0x488e6c][i % 3],
      x + 0.19 * Math.sin(a),
      0.81 + i * 0.03,
      z + 0.19 * Math.cos(a),
      0.21,
      0.99,
      0.16,
    );
    leaf.rotation.set(0.54 * Math.cos(a), 0, -0.54 * Math.sin(a));
  }
}
export function buildFloor(parent, { width, depth, islands, rooms = [] }) {
  const root = group(parent, 0, 26, 0);
  box(root, 0x496274, 0, -13.8, 0, width + 1, 27, depth + 1);
  box(root, metal, 0, -0.26, 0, width + 2, 0.45, depth + 2);
  box(root, 0xe1ded3, 0, -0.04, 0, width + 1.95, 0.08, depth + 1.95);
  for (const sign of [-1, 1]) {
    for (const y of [0.14, 0.85]) {
      box(root, metal, 0, y, sign * (depth / 2 + 0.9), width + 2, 0.052, 0.052);
      box(
        root,
        metal,
        sign * (width / 2 + 0.96),
        y,
        0,
        0.052,
        0.052,
        depth + 1.8,
      );
    }
    box(root, metal, sign * (width / 2 + 0.96), 0.44, 0, 0.045, 0.88, 0.045);
    for (let i = -2; i <= 2; i++)
      box(
        root,
        metal,
        (i * (width + 1.9)) / 4,
        0.44,
        sign * (depth / 2 + 0.9),
        0.045,
        0.88,
        0.045,
      );
    for (const side of [-1, 1])
      plant(root, side * (width / 2 + 0.35), (sign * depth) / 2);
  }
  for (const { x, z } of islands) {
    const g = group(root, x, 0, z);
    soft(g, 0x657f88, 0, 0.012, 0, 5.6, 0.024, 3.78);
    soft(g, oak, 0, 0.703, 0, 4.96, 0.074, 1.48);
    box(g, metal, 0, 0.77, 0, 4.9, 0.12, 0.075);
    for (const a of [-1, 1]) {
      for (const b of [-1, 1])
        box(g, metal, a * 2.3, 0.35, b * 0.58, 0.085, 0.7, 0.085);
      plant(g, a * 2.99, 0);
    }
  }
  for (const { x, z } of rooms) {
    const room = group(root, x, 0, z);
    soft(room, 0x537b74, 0, 0.012, 0, 5.95, 0.024, 3.86);
    soft(room, oak, 0, 0.7, 0, 5.35, 0.08, 1.44);
    soft(room, metal, 0, 0.35, 0, 3, 0.7, 0.34);
    soft(room, metal, 0, 0.76, 0, 1.52, 0.04, 0.25);
    soft(room, 0x7bd1c5, 0, 0.783, 0, 1.36, 0.01, 0.067);
    for (const side of [-1, 1])
      for (let n = -2; n <= 2; n++) {
        const seat = group(room, n * 1.16, 0, 1.11 * side);
        seat.rotation.y = side === 1 ? 0 : Math.PI;
        chair(seat, 0x295957);
        soft(room, ivory, n * 1.16, 0.75, side * 0.49, 0.33, 0.018, 0.24);
        box(room, metal, n * 1.16, 0.765, side * 0.49, 0.22, 0.01, 0.018);
      }
  }
  return root;
}
const headHeight = 0.791;
const rim = new T.TorusGeometry(0.5, 0.037, 8, 40);
const band = new T.TorusGeometry(0.5, 0.049, 8, 36, Math.PI);
const round = new T.CylinderGeometry(0.5, 0.5, 1, 40);
export const shapes = { box, soft, oval, group, mesh, round, plant };
export function figure(p, id, style, portrait = false) {
  const seed = appearance({ id }).seed;
  const {
    skin: tone,
    cloth,
    hair,
    cut,
    outfit,
    pants,
    accent,
    accessory,
  } = style;
  const body = group(p, 0, 0, 0),
    spine = group(body, 0, 0.55, 0);
  const dark = 0x30202a;
  const hoodie = outfit === "hoodie",
    bib = outfit === "pinafore";
  const jacket = outfit === "jacket",
    suit = outfit === "blazer",
    shirt = outfit === "shirt";
  const loose = jacket || hoodie,
    hem = loose ? 0.247 : 0.205;
  const swim = outfit === "swim";
  const fittedSkirt =
    (shirt && accessory === "clip") || (suit && cut === "bun");
  const skirt =
    fittedSkirt ||
    (bib && ["beret", "fox", "bows", "headband"].includes(accessory));
  const legColor = fittedSkirt
    ? 0x302a39
    : skirt
      ? accessory === "headband"
        ? 0xf5eeed
        : tone
      : pants;
  if (fittedSkirt) {
    tailor(spine, pants, [
      [-0.206, 0.297, 0.219, 0, 0.048],
      [-0.186, 0.302, 0.22, 0, 0.048],
      [0.012, 0.236, 0.198],
      [0.043, 0.226, 0.198],
    ]);
  }
  const warm = 0xf6c381;
  const coat = tailor(spine, cloth, [
    [loose ? -0.057 : -0.014, 0.001],
    [loose ? -0.051 : -0.008, hem, 0.174, 0, 0.016, 0.65],
    [0.018, hem + 0.006, 0.184, 0, 0.023, 0.85],
    [0.063, hem + 0.018, 0.191, 0, 0.037],
    [0.081, hem + 0.016, 0.183, 0, 0.032],
    [0.162, hem + 0.005, 0.181, 0, 0.027],
    [0.297, 0.227, 0.173, 0, 0.016],
    [0.374, 0.241, 0.16, 0, 0.009],
    [0.414, 0.219, 0.15, 0, 0.004, 0.85],
    [0.457, 0.129, 0.127, 0, 0.003, 0.68],
    [0.469, 0.001],
  ]);
  const neck = oval(spine, tone, 0, 0.473, 0, 0.163, 0.247, 0.168);
  const waist = oval(spine, pants, 0, 0.001, 0, 0.456, 0.133, 0.286);
  if (hoodie) {
    oval(spine, cloth, 0, 0.393, 0.114, 0.566, 0.296, 0.394);
    soft(spine, cloth, 0, 0.134, -0.179, 0.32, 0.158, 0.055);
    for (const s of [-1, 1]) {
      strand(
        spine,
        cloth,
        [
          [s * 0.163, 0.409, 0.104],
          [s * 0.16, 0.444, -0.065],
          [s * 0.093, 0.405, -0.146],
          [-s * 0.019, 0.37, -0.175],
        ],
        0.057,
        false,
      );
      strand(
        spine,
        ivory,
        [
          [s * 0.089, 0.399, -0.194],
          [s * 0.079, 0.307, -0.201],
          [s * 0.095, 0.234, -0.214],
        ],
        0.008,
        false,
      );
      oval(spine, warm, s * 0.095, 0.231, -0.213, 0.021, 0.038, 0.021);
    }
  } else if (bib) {
    tailor(spine, pants, [
      [skirt ? -0.225 : -0.012, 0.001],
      [
        skirt ? -0.219 : -0.005,
        skirt ? 0.289 : 0.235,
        skirt ? 0.223 : 0.186,
        0,
        0.033,
      ],
      [0.039, 0.26, 0.215, 0, 0.026],
      [0.129, 0.247, 0.211, 0, 0.008],
      [0.149, 0.245, 0.206],
      [0.157, 0.01],
    ]);
    soft(spine, pants, 0, 0.201, -0.179, 0.291, 0.187, 0.057);
    soft(spine, pants, 0, 0.204, -0.211, 0.154, 0.092, 0.023);
    if (skirt) {
      strand(
        spine,
        accent,
        [
          [-0.143, 0.423, 0],
          [-0.121, 0.413, -0.144],
          [0, 0.368, -0.197],
          [0.142, 0.423, -0.096],
        ],
        0.028,
        false,
      );
      oval(
        spine,
        accent,
        0.036,
        0.321,
        -0.193,
        0.054,
        0.153,
        0.022,
      ).rotation.z = 0.38;
    }
  } else if (swim) {
    for (const y of [0.145, 0.195])
      tailor(spine, ivory, [
        [y, 0.225, 0.194, 0, 0.027],
        [y + 0.024, 0.227, 0.194, 0, 0.027],
      ]);
  } else {
    if (shirt)
      for (const s of [-1, 1]) {
        soft(
          spine,
          cloth,
          s * 0.082,
          0.389,
          -0.133,
          0.107,
          0.159,
          0.059,
        ).rotation.z = s * 0.411;
      }
    if (!shirt) {
      soft(spine, ivory, 0, 0.285, -0.151, 0.173, 0.289, 0.059);
      for (const s of [-1, 1]) {
        strand(
          spine,
          cloth,
          [
            [s * 0.156, 0.433, -0.059],
            [s * 0.149, 0.365, -0.141],
            [s * 0.084, 0.237, -0.177],
            [s * 0.035, 0.152, -0.186],
          ],
          suit ? 0.052 : 0.032,
          false,
        );
        if (jacket) {
          soft(spine, cloth, s * 0.143, 0.106, -0.16, 0.14, 0.111, 0.069);
          soft(spine, cloth, s * 0.143, 0.146, -0.186, 0.15, 0.042, 0.037);
          oval(spine, warm, s * 0.143, 0.146, -0.209, 0.019, 0.019, 0.011);
          strand(
            spine,
            ivory,
            [
              [s * 0.079, 0.264, -0.18],
              [s * 0.053, 0.128, -0.194],
              [s * 0.052, -0.024, -0.183],
            ],
            0.01,
            false,
          );
        }
      }
    } else {
      tailor(spine, 0x693d2a, [
        [0.026, 0.197, 0.16],
        [0.031, 0.218, 0.181],
        [0.066, 0.219, 0.18],
        [0.07, 0.201, 0.16],
      ]);
      soft(spine, warm, 0, 0.048, -0.188, 0.083, 0.044, 0.018);
      soft(spine, accent, 0, 0.186, -0.207, 0.097, 0.124, 0.013);
      soft(spine, ivory, 0, 0.177, -0.219, 0.074, 0.079, 0.01);
    }
    if (!jacket)
      for (let i = 0; i < 3; i++)
        oval(spine, warm, 0, 0.105 + i * 0.059, -0.19, 0.023, 0.023, 0.017);
  }
  // Narrow the moving silhouette slightly so the arms clear the hips.
  if (!portrait) {
    spine.scale.x = 0.965;
    spine.scale.z = 0.952;
  }
  const head = group(spine, 0, headHeight, -0.014);
  if (portrait) head.scale.set(0.837, 0.957, 0.908);
  else head.scale.set(0.814, 0.934, 0.903);
  const eyes = sculptFace(head, style);
  const locks = group(head, 0, 0, 0);
  if (accessory === "straw") hatHair(locks, hair, cut);
  else sculptHair(locks, hair, cut);
  if (cut === "bun") oval(head, hair, 0, 0.492, 0.143, 0.438, 0.367, 0.4);
  if (accessory === "headband") {
    const bow = mesh(head, band, accent, 0, 0.106, -0.089, 0.852, 0.79, 2.3);
    bow.rotation.x = -0.29;
  }
  if (accessory === "clip" || accessory === "headband") {
    const pin = group(head, -0.327, 0.28, -0.313);
    pin.rotation.z = 0.32;
    for (const side of [-1, 1]) {
      oval(pin, accent, side * 0.059, 0, 0, 0.13, 0.12, 0.065).rotation.z =
        side * 0.46;
      oval(
        pin,
        accent,
        side * 0.033,
        -0.06,
        0.005,
        0.04,
        0.122,
        0.032,
      ).rotation.z = side * 0.35;
    }
    oval(pin, warm, 0, 0, -0.034, 0.045, 0.045, 0.04);
  }
  if (accessory === "fox") {
    for (const side of [-1, 1]) {
      const ear = group(head, side * 0.258, 0.318, 0.035);
      ear.rotation.z = -side * 0.37;
      tailor(ear, hair, [
        [0, 0.148, 0.125],
        [0.12, 0.122, 0.088],
        [0.21, 0.072, 0.05],
        [0.31, 0.008, 0.008],
      ]);
      oval(ear, 0xf3bacc, 0, 0.129, -0.069, 0.114, 0.23, 0.045);
      if (side === 1) continue;
      const flower = group(head, side * 0.396, 0.23, -0.151);
      oval(flower, warm, -0.012, -0.112, 0, 0.013, 0.166, 0.013);
      oval(flower, accent, -0.012, -0.196, 0, 0.036, 0.069, 0.036);
      for (let j = 0; j < 5; j++) {
        const a = j * Math.PI * 0.4;
        oval(
          flower,
          accent,
          0.046 * Math.sin(a),
          0.046 * Math.cos(a),
          0,
          0.074,
          0.074,
          0.063,
        );
      }
      oval(flower, warm, 0, 0, -0.024, 0.055, 0.055, 0.051);
    }
    for (const [side, height] of [
      [1, 0.5],
      [-1, 0.54],
      [-1, 0.22],
    ]) {
      strand(
        spine,
        hair,
        [
          [0, 0.036, 0.124],
          [side * 0.24, 0.02, 0.405],
          [side * 0.486, height * 0.23, 0.492],
          [side * 0.49, height * 0.67, 0.446],
          [side * 0.43, height, 0.422],
        ],
        0.112,
      );
    }
  }
  if (accessory === "beret") {
    const hat = group(head, 0, 0.403, 0.008);
    hat.rotation.z = -0.237;
    oval(hat, accent, 0, 0.011, 0, 0.934, 0.343, 0.869);
    oval(hat, accent, 0, 0.159, 0, 0.09, 0.073, 0.085);
  }
  const phones = accessory === "phones" || accessory === "headset";
  if (phones) mesh(head, band, accent, 0, 0.039, 0.034, 0.908, 0.923, 1.86);
  if (accessory === "headset") {
    soft(head, dark, -0.333, -0.114, -0.202, 0.036, 0.035, 0.427).rotation.y =
      -0.49;
    oval(head, dark, -0.226, -0.112, -0.389, 0.118, 0.068, 0.073);
  }
  if (accessory === "glasses")
    soft(head, dark, 0, -0.039, -0.393, 0.089, 0.016, 0.017);
  const limbs = [];
  for (const s of [-1, 1]) {
    if (accessory === "bows") {
      const bow = group(
        head,
        s * (cut === "bun" ? 0.103 : 0.39),
        cut === "bun" ? 0.378 : 0.322,
        cut === "bun" ? -0.079 : 0.012,
      );
      for (const j of [-1, 1])
        oval(bow, accent, j * 0.061, 0, 0, 0.136, 0.109, 0.109).rotation.z =
          j * 0.42;
    }
    oval(head, tone, s * 0.372, -0.048, -0.036, 0.123, 0.16, 0.104);
    oval(head, 0xe98362, s * 0.381, -0.061, -0.08, 0.063, 0.082, 0.029);
    if (accessory === "glasses") {
      strand(
        head,
        dark,
        [
          [s * 0.273, -0.044, -0.373],
          [s * 0.319, -0.039, -0.284],
          [s * 0.369, -0.003, -0.139],
          [s * 0.381, -0.022, -0.024],
        ],
        0.007,
        false,
      );
      mesh(
        head,
        rim,
        dark,
        s * 0.154,
        -0.043,
        -0.397,
        0.255,
        0.236,
        0.262,
      ).rotation.y = -s * 0.22;
    }
    if (phones) {
      oval(head, dark, s * 0.418, 0.013, 0, 0.151, 0.296, 0.27);
      oval(head, accent, s * 0.46, 0.013, 0, 0.123, 0.275, 0.245);
      oval(head, ivory, s * 0.519, 0.013, 0, 0.014, 0.106, 0.102);
    }
    if (cut === "bob" && !phones)
      mesh(head, rim, warm, s * 0.374, -0.15, -0.148, 0.083, 0.109, 0.185);
    if (accessory === "studs")
      oval(head, accent, s * 0.399, -0.096, -0.078, 0.063, 0.073, 0.062);
    if (bib || shirt) {
      strand(
        spine,
        bib ? pants : accent,
        [
          [s * 0.136, 0.418, 0.024],
          [s * 0.145, 0.421, -0.116],
          [s * 0.113, 0.318, -0.177],
          [s * (bib ? 0.096 : 0.017), 0.239, -0.197],
        ],
        bib ? 0.027 : 0.011,
        false,
      );
      if (bib) oval(spine, warm, s * 0.106, 0.263, -0.215, 0.032, 0.032, 0.015);
    }
    const hip = group(body, s * 0.134, 0.545, 0);
    if (!portrait) hip.scale.set(0.89, 1, 0.93);
    const width = suit ? 0.124 : loose ? 0.14 : 0.13;
    if (portrait) {
      const cuff = suit ? 0.129 : loose ? 0.095 : 0.112;
      const lower = skirt
        ? [
            [-0.662, 0.066],
            [-0.58, 0.071],
            [-0.48, 0.084],
            [-0.366, 0.086],
            [-0.288, 0.087],
            [-0.179, 0.099],
            [-0.114, 0.099],
            [0.025, 0.076],
          ]
        : [
            [-0.611, 0.087],
            [-0.601, cuff + 0.003, cuff + 0.006, 0, 0.025, 0.78],
            [-0.556, cuff + 0.004, cuff + 0.008, 0, 0.014],
            [-0.55, cuff, cuff, 0, 0.024],
            [-0.528, cuff + 0.016, cuff + 0.019, 0.005, 0.068],
            [-0.49, cuff + 0.023, cuff + 0.029, 0.006, 0.051],
            [-0.436, width, width * 1.073, 0, 0.042],
            [-0.366, width * 0.96, width * 1.08, -0.006, 0.027],
            [-0.335, width * 0.98, width * 1.046, -0.009, 0.051],
            [-0.246, width, width * 1.1, 0, 0.026],
            [-0.129, width * 1.03, width * 1.16, 0, 0.018],
            [-0.057, width * 1.034, width * 1.19, 0, 0.012, 0.9],
            [0.013, width * 0.998, width * 1.167, 0, 0.015, 0.81],
            [0.071, 0.001],
          ];
      tailor(hip, legColor, lower);
    } else
      tailor(hip, legColor, [
        [-0.42, 0.001],
        [-0.381, width * 0.86, width * 0.97],
        [-0.334, width * 0.97, width * 1.04, 0, 0.04],
        [-0.311, width, width * 1.04, -0.004, 0.054],
        [-0.25, width * 0.98, width * 1.07, 0, 0.023],
        [-0.135, width * 1.04, width * 1.14, 0, 0.014],
        [-0.043, width * 1.024, width * 1.19, 0, 0.026, 0.77],
        [0.028, width * 0.91, width],
        [0.071, 0.001],
      ]);
    if (hoodie || outfit === "jacket") {
      soft(hip, pants, s * 0.131, -0.226, 0.01, 0.072, 0.176, 0.165);
      soft(hip, pants, s * 0.154, -0.184, 0.01, 0.059, 0.074, 0.182);
      oval(hip, accent, s * 0.186, -0.191, 0.01, 0.018, 0.031, 0.033);
    }
    const knee = group(hip, 0, -0.36, 0);
    const cuff = skirt ? 0.078 : suit ? 0.122 : loose ? 0.088 : 0.101;
    if (swim) {
      oval(knee, tone, 0, -0.163, 0, 0.184, 0.48, 0.186);
    } else if (!portrait)
      tailor(knee, legColor, [
        [-0.291, 0.01],
        [-0.276, cuff * 0.914, cuff * 0.94],
        [-0.233, cuff, cuff, 0, 0.018],
        [-0.209, cuff + 0.018, cuff + 0.022, 0.005, 0.05],
        [-0.173, cuff + 0.024, cuff + 0.019, 0, 0.056],
        [-0.087, width * 0.95, width * 1.033, 0, 0.029],
        [-0.031, width * 0.96, width * 1.02, 0.003, 0.026],
        [0.004, width * 0.93, width, 0.004, 0.038],
        [0.059, 0.05, 0.049],
        [0.06, 0.001],
      ]);
    if (!skirt && !portrait && !swim)
      tailor(knee, pants, [
        [-0.281, 0.01],
        [-0.275, cuff + 0.008, cuff + 0.01],
        [-0.23, cuff + 0.01, cuff + 0.014],
        [-0.221, cuff * 0.94, cuff * 0.94],
      ]);
    if (!swim)
      oval(
        knee,
        fittedSkirt || accessory === "fox" ? legColor : ivory,
        0,
        -0.309,
        0,
        0.162,
        0.265,
        0.179,
      );
    const ankle = group(knee, 0, -0.36, 0);
    if (swim) {
      oval(ankle, tone, 0, 0.008, -0.049, 0.186, 0.141, 0.292);
    } else if (accessory === "fox" || (suit && cut === "bun")) {
      const pearl = accessory === "fox",
        shoe = pearl ? ivory : 0x292237;
      oval(ankle, shoe, 0, -0.004, -0.108, 0.244, 0.121, 0.298);
      oval(ankle, shoe, 0, 0.035, 0.015, 0.192, 0.112, 0.192);
      oval(ankle, warm, 0, -0.019, 0.052, 0.064, 0.094, 0.069);
      oval(ankle, warm, 0, 0.054, -0.165, 0.069, 0.035, 0.042);
      if (pearl) {
        oval(ankle, warm, 0, 0.099, 0, 0.176, 0.032, 0.172);
        oval(ankle, ivory, 0, 0.069, -0.171, 0.039, 0.035, 0.035);
      }
    } else {
      tailor(ankle, ivory, [
        [-0.065, 0.01, 0.019, -0.068],
        [-0.061, 0.116, 0.188, -0.067],
        [-0.043, 0.132, 0.213, -0.068],
        [-0.014, 0.131, 0.214, -0.068],
        [0, 0.112, 0.201, -0.068],
        [0.001, 0.001, 0.001, -0.068],
      ]);
      tailor(ankle, ivory, [
        [-0.023, 0.128, 0.207, -0.068],
        [0.013, 0.125, 0.2, -0.067],
        [0.043, 0.12, 0.176, -0.046],
        [0.098, 0.103, 0.108, 0.001],
        [0.102, 0.061, 0.081, 0.01],
        [0.102, 0.001],
      ]);
      for (let j = 0; j < 3; j++)
        strand(
          ankle,
          accent,
          [
            [-0.062, 0.081 - j * 0.013, -0.081 - j * 0.038],
            [0, 0.105 - j * 0.016, -0.088 - j * 0.038],
            [0.062, 0.081 - j * 0.013, -0.081 - j * 0.038],
          ],
          0.009,
          false,
        );
      oval(
        ankle,
        accent,
        s * 0.112,
        0.023,
        -0.033,
        0.035,
        0.051,
        0.183,
      ).rotation.x = 0.32;
      strand(
        ankle,
        accent,
        [
          [-0.109, 0.014, -0.167],
          [-0.093, 0.01, -0.223],
          [0, 0.012, -0.266],
          [0.093, 0.01, -0.223],
          [0.109, 0.014, -0.167],
        ],
        0.016,
        false,
      );
    }
    const shoulder = group(spine, s * 0.216, 0.367, 0);
    if (!portrait) shoulder.scale.set(0.93, 1, 0.935);
    shoulder.rotation.z = s * 0.18;
    tailor(shoulder, swim ? ivory : cloth, [
      [-0.32, 0.01],
      [-0.273, 0.092, 0.097],
      [-0.237, 0.103, 0.102, 0, 0.051],
      [-0.18, 0.097, 0.103, 0, 0.013],
      [-0.079, 0.108, 0.113],
      [-0.023, 0.105, 0.114],
      [0.031, 0.091, 0.103],
      [0.057, 0.066, 0.077],
      [0.066, 0.001],
    ]);
    const elbow = group(shoulder, 0, -0.266, 0);
    tailor(elbow, cloth, [
      [-0.262, 0.001],
      [-0.24, 0.073],
      [-0.198, 0.082, 0.081, 0, 0.037],
      [-0.174, 0.101, 0.101, 0, 0.043],
      [-0.146, 0.092, 0.101, 0.004, 0.052],
      [-0.104, 0.095, 0.107],
      [-0.052, 0.099, 0.103, 0, 0.046],
      [0.009, 0.092, 0.096],
      [0.06, 0.047],
      [0.077, 0.001],
    ]);
    tailor(elbow, shirt ? ivory : cloth, [
      [-0.259, 0.061],
      [-0.249, 0.08],
      [-0.208, 0.083],
      [-0.201, 0.069],
    ]);
    const wrist = group(elbow, 0, -0.27, 0);
    oval(wrist, tone, 0, -0.033, 0, 0.132, 0.151, 0.143);
    if (portrait)
      for (let j = -1; j <= 1; j++)
        oval(wrist, tone, s * 0.021, -0.079, j * 0.034, 0.099, 0.071, 0.061);
    oval(wrist, tone, -s * 0.053, -0.009, -0.049, 0.068, 0.099, 0.071);
    limbs.push({ hip, knee, ankle, shoulder, elbow, wrist });
  }
  if (outfit === "robot") {
    // Keep the articulated skeleton so this outfit works seated and in motion.
    for (const part of head.children) part.visible = false;
    eyes.length = 0;
    soft(head, cloth, 0, 0.04, 0, 0.87, 0.75, 0.68);
    soft(head, 0x123340, 0, 0.035, -0.307, 0.745, 0.524, 0.128);
    for (const s of [-1, 1]) {
      const eye = group(head, s * 0.165, 0.07, -0.378);
      oval(eye, 0x92ffdf, 0, 0, 0, 0.088, 0.17, 0.039);
      eyes.push(eye);
      soft(head, accent, s * 0.445, 0.02, 0, 0.11, 0.25, 0.24);
      soft(head, accent, s * 0.234, -0.085, -0.376, 0.08, 0.025, 0.018);
    }
    soft(head, pants, 0, 0.46, 0, 0.035, 0.15, 0.035);
    oval(head, accent, 0, 0.56, 0, 0.13, 0.13, 0.13);
    soft(spine, pants, 0, 0.23, -0.19, 0.28, 0.148, 0.045);
    for (let i=-1; i<=1; i++) soft(spine, 0x92ffdf, i*0.066, 0.23, -0.217, 0.04, 0.078, 0.012);
    for (const { wrist, shoulder, knee } of limbs) {
      for (const part of wrist.children) part.visible = false;
      soft(wrist, pants, 0, -0.04, 0, 0.16, 0.18, 0.17);
      oval(shoulder, accent, 0, 0, 0, 0.225, 0.2, 0.22);
      oval(knee, accent, 0, 0, -0.095, 0.17, 0.16, 0.08);
    }
  }
  return { body, spine, head, limbs, eyes, seed, locks, coat, neck, waist };
}
function chair(root, color) {
  soft(root, color, 0, 0.419, 0, 0.57, 0.066, 0.52);
  soft(root, color, 0, 0.74, 0.238, 0.56, 0.64, 0.081).rotation.x = 0.1;
  box(root, metal, 0, 0.225, 0, 0.075, 0.38, 0.075);
  for (let i = 0; i < 3; i++)
    box(root, metal, 0, 0.071, 0, 0.61, 0.06, 0.052).rotation.y =
      (i * Math.PI) / 3;
}
export function deskFurniture(parent, seat) {
  const root = group(parent, seat.x, 0, seat.z);
  root.rotation.y = seat.side === 1 ? 0 : Math.PI;
  root.userData.id = seat.id;
  const swivel = group(root, 0, 0, 0);
  chair(swivel, 0x64a99c);
  const screen = group(root, 0, 0, 0);
  box(screen, metal, 0, 0.76, -0.842, 0.32, 0.03, 0.19);
  box(screen, metal, 0, 0.913, -0.85, 0.059, 0.302, 0.056);
  soft(screen, metal, 0, 1.095, -0.86, 0.735, 0.431, 0.051);
  box(screen, 0x14253e, 0, 1.095, -0.83, 0.69, 0.386, 0.009);
  for (let i = 0; i < 5; i++) {
    const len = [0.26, 0.42, 0.28, 0.39, 0.17][i];
    box(
      screen,
      [0x6cded5, 0xffbf77, 0xb7d1ee][i % 3],
      -0.292 + len / 2,
      1.22 - i * 0.061,
      -0.822,
      len,
      0.018,
      0.005,
    );
  }
  soft(root, ivory, -0.044, 0.76, -0.515, 0.529, 0.039, 0.188);
  for (let i = 0; i < 3; i++)
    box(root, 0x80969e, -0.044, 0.781, -0.56 + i * 0.047, 0.469, 0.005, 0.021);
  oval(root, ivory, 0.307, 0.767, -0.515, 0.089, 0.066, 0.128);
  const lamp = soft(root, ivory, 0.534, 0.785, -0.857, 0.259, 0.085, 0.093);
  return { root, screen, lamp, swivel };
}
export function workstation(parent, seat, style = defaultStyle(seat)) {
  const { root, screen, lamp, swivel } = deskFurniture(parent, seat);
  const avatar = figure(parent, seat.id, style);
  avatar.body.userData.id = seat.id;
  return { ...avatar, seat, root, screen, lamp, swivel, motion: motion(seat) };
}
export function lightStatus(v, color) {
  if (v.color === color) return;
  v.color = color;
  if (!paints.has("light" + color))
    paints.set("light" + color, new T.MeshBasicMaterial({ color }));
  v.lamp.material = paints.get("light" + color);
}
export function signal(a) {
  if (a.state === "offline") return [tr("离线"), 0x798999];
  const n = a.work.filter((w) => w.status === "running").length;
  if (n) return [tr("执行中") + (n > 1 ? " ×" + n : ""), 0x39eac0];
  if (a.blocked.length) return [tr("阻塞"), 0xffad43];
  if (a.work.some((w) => w.queued)) return [tr("排队"), 0x96b4ff];
  if (a.work.some((w) => w.status === "dispatched"))
    return [tr("派发中"), 0x96b4ff];
  return [tr("空闲"), 0xe5ebe2];
}
// Break poses sit on the same joint rig used by both renderers. Keep the
// seated pelvis fixed, varying the weight on each foot and forearm instead.
function relax(v, phase) {
  const kind = v.motion.phase;
  const breath = Math.sin(phase * 1.63),
    shift = Math.sin(phase * 0.59),
    glance = Math.sin(phase * 0.37);
  const sip = Math.max(0, Math.cos(phase * 0.81)) ** 2;
  const sofa = kind === "sofa",
    coffee = kind === "coffee";
  v.spine.rotation.x = (sofa ? 0.135 : -0.02) + breath * 0.018 + shift * 0.033;
  v.spine.rotation.y = glance * (sofa ? 0.11 : 0.16);
  v.spine.rotation.z = 0.034 * shift;
  v.head.rotation.x =
    (sofa ? -0.105 : 0.025) + breath * 0.029 + (coffee ? 0.12 * sip : 0);
  v.head.rotation.y = glance * (kind === "sea" ? 0.39 : 0.19);
  v.head.rotation.z = 0.048 * Math.sin(phase * 0.7);
  for (const [i, l] of v.limbs.entries()) {
    const side = i ? 1 : -1;
    if (sofa) {
      l.hip.rotation.x = 1.46 + side * 0.055;
      l.knee.rotation.x = -1.32 + side * (0.12 + shift * 0.09);
      l.ankle.rotation.x = -l.hip.rotation.x - l.knee.rotation.x;
    }
    l.shoulder.rotation.x = sofa
      ? 0.39 + side * 0.12 + shift * 0.058
      : 0.083 + side * shift * 0.045;
    l.elbow.rotation.x = sofa
      ? 0.88 - side * 0.24 + 0.12 * breath
      : 0.23 + 0.09 * breath;
    if (coffee && !i) {
      l.shoulder.rotation.x = 0.64 + 0.43 * sip;
      l.elbow.rotation.x = 1.28 + 0.79 * sip;
      if (v.cup) v.cup.rotation.x = 0.45 * sip;
    }
    if (kind === "sea" && i) {
      const shade = Math.max(0, Math.cos(phase * 0.52)) ** 2;
      l.shoulder.rotation.x += 1.23 * shade;
      l.elbow.rotation.x += 1.36 * shade;
    }
    l.wrist.rotation.x = -l.elbow.rotation.x - l.shoulder.rotation.x;
  }
}
export function animate(v, t, dt) {
  const m = v.motion;
  const phase = t + (v.seed % 17);
  const state = activity(v.agent);
  const walk = m.phase === "walk",
    meeting = m.phase === "meeting";
  const up = m.stand * m.stand * (3 - 2 * m.stand);
  const gait = (m.stride * Math.PI) / (m.jog ? jogStep : walkStep);
  const left = walk ? legPose(m.stride, 0, m.jog) : null;
  const mix = dt === 0 ? 1 : 1 - Math.exp(-14 * dt);
  const work = m.phase === "desk" && state === "work";
  const pace = 0.9 + (v.seed % 7) * 0.035;
  const typing = work && (phase * pace) % 6 < 4.5;
  const thinking = work && !typing;
  v.thinking = thinking;
  const weight = walk && dt ? 1 : 0;
  if (v.locks)
    v.locks.rotation.z +=
      (0.027 * Math.sin(gait - 0.54) * weight - v.locks.rotation.z) * mix;
  if (v.coat)
    v.coat.rotation.y +=
      (-0.055 * Math.cos(gait - 0.28) * weight - v.coat.rotation.y) * mix;
  const tilt =
    m.phase === "sit" || m.phase === "rise"
      ? -0.19 * Math.sin(Math.PI * up)
      : meeting
        ? -0.09
        : state === "blocked"
          ? 0.13
          : 0;
  // Hips carry the weight. Shoulders counter-rotate and the eyes stay level.
  const lean = walk ? (m.jog ? -0.125 : -0.055) : tilt * (1 - up);
  v.spine.rotation.x += (lean - v.spine.rotation.x) * mix;
  v.spine.rotation.y = walk ? 0.105 * Math.cos(gait) : 0;
  v.spine.rotation.z = walk ? 0.035 * Math.sin(gait) : 0;
  v.head.rotation.z = -0.76 * v.spine.rotation.z;
  v.walkLift = walk ? left.elevation + 0.065 - 0.545 : 0;
  v.body.position.set(m.x, walk ? v.walkLift : up * 0.24, m.z);
  v.body.rotation.y = m.yaw;
  v.head.rotation.y = meeting
    ? 0.15 * Math.sin(phase * 0.7)
    : state === "waiting"
      ? 0.18
      : 0;
  v.head.rotation.x =
    (work && !typing ? -0.08 : 0.024 * Math.sin(phase * 2)) +
    (state === "waiting" ? -0.14 : 0);
  if (walk) {
    v.head.rotation.y = -v.spine.rotation.y * 0.8;
    v.head.rotation.x = -lean * 0.8 + 0.012 * Math.cos(2 * gait);
  }
  if (v.reaction) {
    const age = t - v.reaction.start;
    if (age > 1.1 || m.phase !== "desk" || !dt) v.reaction = null;
    else
      v.head.rotation.x =
        v.reaction.kind === "success"
          ? -0.23 * Math.sin((Math.PI * age) / 1.1)
          : -0.13;
  }
  v.head.position.y = headHeight + 0.005 * Math.sin(phase * 2);
  const blink = dt ? Math.min(1, Math.abs((phase % 4.3) - 0.107) / 0.105) : 1;
  for (const eye of v.eyes)
    if (!eye.userData.happy)
      eye.scale.y = 0.06 + 0.94 * blink * blink * (3 - 2 * blink);
  v.limbs.forEach(({ hip, knee, ankle, shoulder, elbow, wrist }, i) => {
    const a = gait + i * Math.PI;
    const swing = walk ? (m.jog ? 0.49 : 0.405) * Math.cos(a - 0.1) : 0;
    const leg = i === 0 ? left : walk ? legPose(m.stride, i, m.jog) : null;
    hip.rotation.x = leg ? leg.hip : ((1 - up) * Math.PI) / 2;
    knee.rotation.x = leg ? leg.knee : (-(1 - up) * Math.PI) / 2;
    ankle.rotation.x = -hip.rotation.x - knee.rotation.x + (leg?.roll ?? 0);
    const rest = meeting ? 0.6 : work ? 0.51 : 0.21;
    const tap = typing ? 0.048 * Math.sin(phase * 15 * pace + i * Math.PI) : 0;
    if (walk) shoulder.rotation.x = -swing - (m.jog ? 0.38 : 0.16);
    else shoulder.rotation.x += ((1 - up) * rest - shoulder.rotation.x) * mix;
    const forearm = (meeting ? 1.8 : work ? 1.75 : 1.1) + tap;
    if (walk)
      elbow.rotation.x = (m.jog ? 1.06 : 0.45) - 0.12 * Math.cos(a + 0.5);
    else
      elbow.rotation.x +=
        ((1 - up) * (forearm - rest) - elbow.rotation.x) * mix;
    if (i === 1 && (thinking || m.phase === "report")) {
      const lift = thinking ? 1 : 0.5 + 0.5 * Math.sin(phase * pace * 3);
      shoulder.rotation.x += (0.7 + 0.22 * lift - shoulder.rotation.x) * mix;
      elbow.rotation.x += (1.35 + 0.69 * lift - elbow.rotation.x) * mix;
    }
    if (v.cup && i === 0) {
      v.cup.visible = m.phase === "coffee";
      if (v.cup.visible) {
        const sip = 0.5 + 0.5 * Math.cos(phase * 1.55);
        shoulder.rotation.x = 0.76 + 0.23 * sip;
        elbow.rotation.x = 1.72 + 0.25 * sip;
        v.cup.rotation.x = 0.33 * sip;
      }
    }
    wrist.rotation.x = -elbow.rotation.x - shoulder.rotation.x;
  });
  if (["coffee", "sofa", "sea", "window"].includes(m.phase)) relax(v, phase);
}
