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
export function buildFloor(parent, { width, depth, islands }) {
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
  soft(body, cloth, 0, 0.773, 0, 0.48, 0.57, 0.36);
  const head = group(body, 0, 1.267, -0.025);
  oval(head, tone, 0, 0, 0, 0.57, 0.57, 0.55);
  oval(head, hair, 0, 0.129, 0.04, 0.61, 0.39, 0.57);
  oval(head, hair, -0.12, 0.16, -0.148, 0.38, 0.165, 0.25).rotation.z = 0.38;
  oval(head, hair, 0.172, 0.148, -0.138, 0.27, 0.18, 0.21).rotation.z = -0.45;
  if (seed % 3 === 1) oval(head, hair, 0, 0.32, 0.16, 0.27, 0.27, 0.27);
  const hands = [];
  for (const sign of [-1, 1]) {
    oval(head, tone, sign * 0.273, -0.03, 0, 0.098, 0.135, 0.097);
    oval(head, 0x241e26, sign * 0.104, -0.017, -0.256, 0.039, 0.059, 0.032);
    oval(head, 0xffeeee, sign * 0.104, -0.005, -0.271, 0.013, 0.013, 0.01);
    oval(head, 0xe88f77, sign * 0.154, -0.071, -0.216, 0.065, 0.026, 0.025);
    if (seed % 3 === 2)
      oval(head, metal, sign * 0.286, 0, 0, 0.11, 0.215, 0.21);
    soft(body, metal, sign * 0.121, 0.545, -0.18, 0.17, 0.165, 0.46);
    soft(body, metal, sign * 0.121, 0.326, -0.36, 0.156, 0.394, 0.148);
    soft(body, ivory, sign * 0.121, 0.107, -0.425, 0.178, 0.13, 0.28);
    soft(
      body,
      cloth,
      sign * 0.244,
      0.84,
      -0.068,
      0.147,
      0.324,
      0.159,
    ).rotation.x = 0.48;
    const arm = group(body, sign * 0.243, 0.747, -0.131);
    soft(arm, cloth, 0, 0.026, -0.137, 0.14, 0.134, 0.313).rotation.x = 0.18;
    oval(arm, tone, 0, 0.061, -0.322, 0.134, 0.103, 0.153);
    hands.push(arm);
  }
  return { body, head, hands, seed };
}
export function workstation(parent, seat) {
  const root = group(parent, seat.x, 0, seat.z);
  root.rotation.y = seat.side === 1 ? 0 : Math.PI;
  root.userData.id = seat.id;
  soft(root, metal, 0, 0.419, 0, 0.57, 0.066, 0.52);
  soft(root, metal, 0, 0.74, 0.238, 0.56, 0.64, 0.081).rotation.x = 0.1;
  box(root, metal, 0, 0.225, 0, 0.075, 0.38, 0.075);
  for (let i = 0; i < 3; i++)
    box(root, metal, 0, 0.071, 0, 0.61, 0.06, 0.052).rotation.y =
      (i * Math.PI) / 3;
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
  const avatar = figure(root, seat.id);
  return { ...avatar, seat, root, screen, lamp };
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
export function animate(v, t) {
  const phase = t + (v.seed % 17);
  const active = v.agent.work.some((w) => w.status === "running");
  const typing = active && phase % 6 < 4.5;
  v.head.rotation.x = active && !typing ? -0.08 : 0.024 * Math.sin(phase * 2);
  v.head.position.y = 1.267 + 0.005 * Math.sin(phase * 2);
  v.hands.forEach((hand, i) => {
    hand.rotation.x = typing ? 0.042 * Math.sin(phase * 15 + i * Math.PI) : 0;
  });
}
