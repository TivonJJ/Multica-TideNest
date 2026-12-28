import { motion, activity, legPose } from "./motion.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const metal = 0x244052,
  oak = 0xe8b47e,
  ivory = 0xfff1d6;
const cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(0.5, 16, 12);
const rounded = new RoundedBoxGeometry(1, 1, 1, 2, 0.15);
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
function figure(p, id) {
  const seed = Array.from(id).reduce(
    (n, c) => (n * 31 + c.charCodeAt(0)) >>> 0,
    0,
  );
  const tone = [0xf1b687, 0xb87350, 0xffcdaa, 0xdc9466][seed % 4];
  const cloth = [0x3a9889, 0x608bc6, 0xde8361, 0xcc9c4e, 0x736ba3][seed % 5];
  const hair = [0x382633, 0x633829, 0x242634][seed % 3];
  const body = group(p, 0, 0, 0);
  const spine = group(body, 0, 0.55, 0);
  soft(spine, cloth, 0, 0.223, 0, 0.48, 0.57, 0.36);
  if (seed % 3 === 2) oval(spine, cloth, 0, 0.384, 0.12, 0.55, 0.26, 0.31);
  if (seed % 3 === 1) {
    soft(spine, ivory, 0.092, 0.25, -0.187, 0.118, 0.154, 0.016);
    box(spine, metal, 0.092, 0.275, -0.197, 0.074, 0.025, 0.008);
  }
  const head = group(spine, 0, 0.717, -0.025);
  oval(head, tone, 0, 0, 0, 0.57, 0.57, 0.55);
  oval(head, hair, 0, 0.129, 0.04, 0.61, 0.39, 0.57);
  oval(head, hair, -0.12, 0.16, -0.148, 0.38, 0.165, 0.25).rotation.z = 0.38;
  oval(head, hair, 0.172, 0.148, -0.138, 0.27, 0.18, 0.21).rotation.z = -0.45;
  if (seed % 3 === 1) oval(head, hair, 0, 0.32, 0.16, 0.27, 0.27, 0.27);
  const limbs = [],
    eyes = [];
  for (const sign of [-1, 1]) {
    oval(head, tone, sign * 0.273, -0.03, 0, 0.098, 0.135, 0.097);
    const eye = group(head, sign * 0.104, -0.017, -0.256);
    eyes.push(eye);
    oval(eye, 0x241e26, 0, 0, 0, 0.039, 0.059, 0.032);
    oval(eye, 0xffeeee, 0, 0.012, -0.015, 0.013, 0.013, 0.01);
    oval(head, 0xe88f77, sign * 0.154, -0.071, -0.216, 0.065, 0.026, 0.025);
    if (seed % 3 === 2)
      oval(head, metal, sign * 0.286, 0, 0, 0.11, 0.215, 0.21);
    const hip = group(body, sign * 0.121, 0.545, 0);
    soft(hip, metal, 0, -0.18, 0, 0.17, 0.46, 0.165);
    const knee = group(hip, 0, -0.36, 0);
    soft(knee, metal, 0, -0.18, 0, 0.156, 0.394, 0.148);
    const ankle = group(knee, 0, -0.36, 0);
    soft(ankle, ivory, 0, -0.022, -0.065, 0.178, 0.13, 0.28);
    const shoulder = group(spine, sign * 0.249, 0.42, 0);
    soft(shoulder, cloth, 0, -0.138, 0, 0.147, 0.325, 0.16);
    const elbow = group(shoulder, 0, -0.276, 0);
    soft(elbow, cloth, 0, -0.137, 0, 0.14, 0.313, 0.134);
    const wrist = group(elbow, 0, -0.32, 0);
    oval(wrist, tone, 0, 0, 0, 0.134, 0.103, 0.153);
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
export function workstation(parent, seat) {
  const root = group(parent, seat.x, 0, seat.z);
  root.rotation.y = seat.side === 1 ? 0 : Math.PI;
  root.userData.id = seat.id;
  chair(root, metal);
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
  const avatar = figure(parent, seat.id);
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
  v.head.position.y = 0.717 + 0.005 * Math.sin(phase * 2);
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
