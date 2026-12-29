import { appearance, defaultStyle } from "./cast.js";
import { motion, activity, legPose } from "./motion.js";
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
  if (!paints.has(color))
    paints.set(color, new T.MeshStandardMaterial({ color, roughness: 0.77 }));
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
const rim = new T.TorusGeometry(0.5, 0.047, 8, 36);
const band = new T.TorusGeometry(0.5, 0.049, 8, 36, Math.PI);
const smile = new T.TorusGeometry(0.5, 0.09, 8, 18, Math.PI * 0.68);
const round = new T.CylinderGeometry(0.5, 0.5, 1, 40);
export const shapes = { box, soft, oval, group, mesh, round, plant };
export function figure(p, id, style) {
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
  soft(spine, cloth, 0, 0.214, 0, 0.486, 0.54, 0.36);
  oval(spine, cloth, 0, 0.19, 0, 0.524, 0.54, 0.405);
  soft(spine, pants, 0, 0, 0, 0.46, 0.184, 0.345);
  if (hoodie) {
    oval(spine, cloth, 0, 0.39, 0.087, 0.62, 0.26, 0.412);
    soft(spine, cloth, 0, 0.122, -0.197, 0.274, 0.127, 0.046);
  } else if (bib) {
    soft(spine, pants, 0, 0.106, -0.152, 0.452, 0.263, 0.122);
    soft(spine, pants, 0, 0.13, -0.221, 0.19, 0.107, 0.026);
  } else {
    soft(spine, ivory, 0, 0.297, -0.179, 0.162, 0.272, 0.048);
    if (outfit === "shirt") {
      soft(spine, accent, 0, 0.166, -0.214, 0.116, 0.14, 0.02);
      soft(spine, ivory, 0, 0.15, -0.227, 0.091, 0.078, 0.012);
    } else {
      soft(spine, accent, 0, 0.19, -0.211, 0.026, 0.34, 0.02);
      if (outfit === "jacket")
        for (const s of [-1, 1])
          soft(spine, cloth, s * 0.156, 0.149, -0.18, 0.142, 0.128, 0.062);
    }
  }
  const head = group(spine, 0, 0.717, -0.025);
  head.scale.setScalar(1.095);
  oval(head, tone, 0, 0.021, 0, 0.795, 0.724, 0.736);
  oval(head, hair, 0, 0.144, 0.066, 0.858, 0.674, 0.744);
  // Swept locks sit above a clear brow line, with a separate back silhouette.
  const bob = cut === "bob",
    curl = cut === "curl";
  oval(
    head,
    hair,
    0,
    bob ? 0.003 : 0.125,
    0.189,
    0.792,
    bob ? 0.702 : 0.561,
    0.506,
  );
  if (cut === "bun") oval(head, hair, 0, 0.491, 0.164, 0.414, 0.363, 0.399);
  const splits = cut === "part" || bob || cut === "twins";
  if (splits) {
    for (const s of [-1, 1]) {
      const size = s === -1 ? 0.44 : 0.539;
      oval(
        head,
        hair,
        s * 0.215,
        0.279,
        -0.214,
        size,
        0.195,
        0.233,
      ).rotation.z = -s * 0.56;
      oval(head, hair, s * 0.323, 0.185, -0.139, 0.19, 0.36, 0.245).rotation.z =
        s * 0.29;
    }
  } else {
    for (let i = -2; i <= 2; i++) {
      const h = oval(
        head,
        hair,
        i * 0.143,
        0.324 - 0.061 * Math.abs(i) + 0.023 * Math.cos(i * 3),
        -0.257 + 0.031 * i * i,
        curl ? 0.236 : 0.19,
        curl ? 0.238 : 0.361,
        0.231,
      );
      h.rotation.z = curl ? 0 : -0.84;
      if (!curl)
        oval(
          head,
          hair,
          i * 0.142 + 0.049,
          0.355 - 0.036 * i * i,
          -0.125,
          0.186,
          0.281,
          0.211,
        ).rotation.z = -1.04;
      if (curl)
        oval(
          head,
          hair,
          i * 0.146,
          0.399 - 0.037 * i * i,
          -0.076,
          0.245,
          0.24,
          0.265,
        );
    }
  }
  if (accessory === "beret") {
    const hat = group(head, 0, 0.421, 0.008);
    hat.rotation.z = 0.17;
    oval(hat, accent, 0, 0.011, 0, 0.888, 0.279, 0.772);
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
    soft(head, dark, 0, 0.016, -0.39, 0.076, 0.019, 0.017);
  mesh(
    head,
    smile,
    0x732f30,
    0,
    -0.066,
    -0.35,
    0.096,
    0.076,
    0.107,
  ).rotation.z = -Math.PI * 0.84;
  const limbs = [],
    eyes = [];
  for (const s of [-1, 1]) {
    if (cut === "twins") {
      oval(
        head,
        hair,
        s * 0.421,
        0.021,
        0.174,
        0.268,
        0.576,
        0.269,
      ).rotation.z = s * 0.19;
      oval(
        head,
        hair,
        s * 0.435,
        -0.18,
        0.195,
        0.216,
        0.302,
        0.215,
      ).rotation.z = -s * 0.31;
    }
    if (accessory === "bows") {
      const bow = group(
        head,
        s * (cut === "bun" ? 0.103 : 0.39),
        cut === "bun" ? 0.378 : 0.265,
        cut === "bun" ? -0.079 : 0.082,
      );
      for (const j of [-1, 1])
        oval(bow, accent, j * 0.061, 0, 0, 0.136, 0.109, 0.109).rotation.z =
          j * 0.42;
    }
    if (bob)
      oval(
        head,
        hair,
        s * 0.341,
        0.006,
        0.013,
        0.198,
        0.613,
        0.396,
      ).rotation.z = s * 0.085;
    oval(head, tone, s * 0.381, -0.022, -0.036, 0.123, 0.16, 0.104);
    const eye = group(head, s * 0.148, 0.002, -0.34);
    eye.rotation.y = -s * 0.392;
    eyes.push(eye);
    oval(eye, dark, 0, 0, 0, 0.096, 0.132, 0.038);
    oval(eye, 0x884527, 0, -0.028, -0.014, 0.066, 0.057, 0.015);
    oval(eye, 0xffffff, 0.015, 0.026, -0.018, 0.029, 0.033, 0.012);
    oval(eye, ivory, -0.017, -0.017, -0.023, 0.013, 0.014, 0.007);
    oval(head, hair, s * 0.144, 0.112, -0.323, 0.117, 0.029, 0.023).rotation.z =
      -s * 0.093;
    oval(
      head,
      0xf38473,
      s * 0.226,
      -0.082,
      -0.284,
      0.101,
      0.042,
      0.012,
    ).rotation.y = -s * 0.68;
    if (accessory === "glasses")
      mesh(
        head,
        rim,
        dark,
        s * 0.149,
        0.009,
        -0.399,
        0.261,
        0.241,
        0.262,
      ).rotation.y = -s * 0.22;
    if (phones) {
      oval(head, dark, s * 0.418, 0.013, 0, 0.151, 0.296, 0.27);
      oval(head, accent, s * 0.46, 0.013, 0, 0.123, 0.275, 0.245);
      oval(head, ivory, s * 0.519, 0.013, 0, 0.014, 0.106, 0.102);
    }
    if (accessory === "studs")
      oval(head, accent, s * 0.399, -0.096, -0.078, 0.063, 0.073, 0.062);
    if (hoodie)
      soft(spine, ivory, s * 0.085, 0.312, -0.198, 0.017, 0.168, 0.021);
    else {
      soft(
        spine,
        bib ? pants : outfit === "shirt" ? accent : cloth,
        s * 0.104,
        0.3,
        -0.196,
        bib ? 0.062 : outfit === "shirt" ? 0.025 : 0.107,
        0.242,
        0.03,
      ).rotation.z = -s * 0.3;
      oval(spine, accent, s * 0.106, 0.218, -0.219, 0.036, 0.036, 0.019);
    }
    const hip = group(body, s * 0.134, 0.545, 0);
    soft(hip, pants, 0, -0.175, 0, 0.24, 0.438, 0.237);
    if (hoodie || outfit === "jacket") {
      soft(hip, pants, s * 0.109, -0.226, 0.01, 0.072, 0.176, 0.165);
      soft(hip, pants, s * 0.133, -0.184, 0.01, 0.059, 0.074, 0.182);
      oval(hip, accent, s * 0.165, -0.191, 0.01, 0.018, 0.031, 0.033);
    }
    const knee = group(hip, 0, -0.36, 0);
    soft(knee, pants, 0, -0.139, 0, 0.218, 0.368, 0.227);
    soft(knee, pants, 0, -0.271, 0, 0.233, 0.087, 0.245);
    soft(knee, ivory, 0, -0.317, 0, 0.167, 0.111, 0.163);
    const ankle = group(knee, 0, -0.36, 0);
    oval(ankle, ivory, 0, 0.014, -0.074, 0.249, 0.169, 0.397);
    soft(ankle, accent, 0, 0.046, -0.039, 0.252, 0.086, 0.228);
    for (let j = 0; j < 2; j++)
      soft(
        ankle,
        ivory,
        0,
        0.083 - j * 0.017,
        -0.121 - j * 0.048,
        0.139,
        0.018,
        0.027,
      );
    oval(ankle, accent, 0, 0.009, -0.245, 0.197, 0.069, 0.087);
    soft(ankle, ivory, 0, -0.043, -0.069, 0.257, 0.053, 0.406);
    const shoulder = group(spine, s * 0.282, 0.389, 0);
    shoulder.rotation.z = s * 0.123;
    oval(shoulder, cloth, 0, -0.102, 0, 0.192, 0.381, 0.203);
    const elbow = group(shoulder, 0, -0.269, 0);
    soft(elbow, cloth, 0, -0.101, 0, 0.164, 0.303, 0.169);
    soft(elbow, accent, 0, -0.237, 0, 0.152, 0.056, 0.151);
    const wrist = group(elbow, 0, -0.301, 0);
    oval(wrist, tone, 0, 0, 0, 0.139, 0.149, 0.159);
    oval(wrist, tone, -s * 0.054, 0.01, -0.046, 0.064, 0.09, 0.069);
    limbs.push({ hip, knee, ankle, shoulder, elbow, wrist });
  }
  return { body, spine, head, limbs, eyes, seed };
}
function chair(root, color) {
  soft(root, color, 0, 0.419, 0, 0.57, 0.066, 0.52);
  soft(root, color, 0, 0.74, 0.238, 0.56, 0.64, 0.081).rotation.x = 0.1;
  box(root, metal, 0, 0.225, 0, 0.075, 0.38, 0.075);
  for (let i = 0; i < 3; i++)
    box(root, metal, 0, 0.071, 0, 0.61, 0.06, 0.052).rotation.y =
      (i * Math.PI) / 3;
}
export function workstation(parent, seat, style = defaultStyle(seat)) {
  const root = group(parent, seat.x, 0, seat.z);
  root.rotation.y = seat.side === 1 ? 0 : Math.PI;
  root.userData.id = seat.id;
  chair(root, 0x64a99c);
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
  const avatar = figure(parent, seat.id, style);
  avatar.body.userData.id = seat.id;
  return { ...avatar, seat, root, screen, lamp, motion: motion(seat) };
}
export function lightStatus(v, color) {
  if (v.color === color) return;
  v.color = color;
  if (!paints.has("light" + color))
    paints.set("light" + color, new T.MeshBasicMaterial({ color }));
  v.lamp.material = paints.get("light" + color);
}
export function signal(a) {
  if (a.state === "offline") return ["离线", 0x798999];
  const n = a.work.filter((w) => w.status === "running").length;
  if (n) return ["执行中" + (n > 1 ? " ×" + n : ""), 0x39eac0];
  if (a.blocked.length) return ["阻塞", 0xffad43];
  if (a.work.some((w) => w.queued)) return ["排队", 0x96b4ff];
  if (a.work.some((w) => w.status === "dispatched"))
    return ["派发中", 0x96b4ff];
  return ["空闲", 0xe5ebe2];
}
export function animate(v, t, dt) {
  const m = v.motion;
  const phase = t + (v.seed % 17);
  const state = activity(v.agent);
  const walk = m.phase === "walk",
    meeting = m.phase === "meeting";
  const up = m.stand * m.stand * (3 - 2 * m.stand);
  const gait = (m.stride * Math.PI) / 0.44;
  const mix = dt === 0 ? 1 : 1 - Math.exp(-14 * dt);
  const work = m.phase === "desk" && state === "work";
  const typing = work && phase % 6 < 4.5;
  const tilt = meeting ? -0.09 : state === "blocked" ? 0.13 : 0;
  v.spine.rotation.x += (tilt * (1 - up) - v.spine.rotation.x) * mix;
  v.body.position.set(
    m.x,
    up * 0.24 + (walk ? 0.024 * Math.abs(Math.sin(gait)) : 0),
    m.z,
  );
  v.body.rotation.y = m.yaw;
  v.head.rotation.y = meeting
    ? 0.15 * Math.sin(phase * 0.7)
    : state === "waiting"
      ? 0.18
      : 0;
  v.head.rotation.x =
    (work && !typing ? -0.08 : 0.024 * Math.sin(phase * 2)) +
    (state === "waiting" ? -0.14 : 0);
  if (v.reaction) {
    const age = t - v.reaction.start;
    if (age > 1.1 || m.phase !== "desk" || !dt) v.reaction = null;
    else
      v.head.rotation.x =
        v.reaction.kind === "success"
          ? -0.23 * Math.sin((Math.PI * age) / 1.1)
          : -0.13;
  }
  v.head.position.y = 0.757 + 0.005 * Math.sin(phase * 2);
  for (const eye of v.eyes) eye.scale.y = phase % 4.3 < 0.13 ? 0.1 : 1;
  v.limbs.forEach(({ hip, knee, ankle, shoulder, elbow, wrist }, i) => {
    const a = gait + i * Math.PI;
    const swing = walk ? 0.34 * Math.cos(a) : 0;
    const leg = walk ? legPose(m.stride, i) : null;
    hip.rotation.x = leg ? leg.hip : ((1 - up) * Math.PI) / 2;
    knee.rotation.x = leg ? leg.knee : (-(1 - up) * Math.PI) / 2;
    ankle.rotation.x = -hip.rotation.x - knee.rotation.x;
    const rest = meeting ? 0.6 : work ? 0.51 : 0.21;
    const tap = typing ? 0.048 * Math.sin(phase * 15 + i * Math.PI) : 0;
    shoulder.rotation.x +=
      ((1 - up) * rest - swing - shoulder.rotation.x) * mix;
    const forearm = (meeting ? 1.8 : work ? 1.75 : 1.1) + tap;
    elbow.rotation.x += ((1 - up) * (forearm - rest) - elbow.rotation.x) * mix;
    wrist.rotation.x = -elbow.rotation.x - shoulder.rotation.x;
  });
}
