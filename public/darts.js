import { tr } from "./i18n.js";
import * as T from "three";

// Negative Z face of the indoor café divider. The disk is 17 cm off the mount.
export const dartWall = { x: -9.45, y: 1.72, z: -0.17 };
export const dartLine = { x: dartWall.x, z: -3.56, yaw: Math.PI, pitch: 0.045 };
export const dartCenter = new T.Vector3(
  dartWall.x,
  dartWall.y,
  dartWall.z - 0.17,
);
export const scoringRadius = 0.844 / 1.2;
export const sectors = [
  20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5,
];
const slice = Math.PI / 10,
  radius = 400;
const inner = 6.35 / 170,
  bull = 15.9 / 170,
  triple = 107 / 170,
  band = 8 / 170;

// Board coordinates are fractions of the scoring radius, positive y down.
export function dartScore(x, y) {
  const r = Math.hypot(x, y);
  if (r > 1) return { points: 0, label: tr("脱靶") };
  if (r <= inner) return { points: 50, label: tr("内靶心") };
  if (r <= bull) return { points: 25, label: tr("外靶心") };
  const n = sectors[(Math.floor(Math.atan2(x, -y) / slice + 0.5) + 20) % 20];
  const multiplier =
    r >= 1 - band ? 2 : r >= triple - band && r <= triple ? 3 : 1;
  return {
    sector: n,
    points: n * multiplier,
    label: multiplier === 1 ? tr("单倍") : multiplier === 2 ? tr("双倍") : tr("三倍"),
  };
}
// Keep the throwing angle fixed for the chosen aim. Power controls speed,
// so gravity has longer to pull a weak throw below the crosshair.
export function dartFlight(start, aim, power) {
  const g = 9.81;
  const ideal = (dartCenter.z - start.z) / 6.65;
  const toBoard = ideal / (0.57 + (0.43 * power) / 0.68);
  const velocity = aim.clone().sub(start);
  velocity.y += (g * ideal * ideal) / 2;
  velocity.divideScalar(toBoard);
  // Misses hit the wood, plaster or floor instead of sticking in empty air.
  const y = aim.y + (g * (ideal * ideal - toBoard * toBoard)) / 2;
  const dy = y - dartCenter.y,
    dx = aim.x - dartCenter.x;
  const behind =
    Math.hypot(dx, dy) <= 0.85 ? 0 : Math.abs(dy) < 1.08 ? 0.093 : 0.22;
  const floor = (velocity.y + Math.sqrt(velocity.y ** 2 + 2 * g * start.y)) / g;
  const duration = Math.min(floor, toBoard + behind / velocity.z);
  return {
    duration,
    sample(t, out = new T.Vector3()) {
      out.copy(start).addScaledVector(velocity, t);
      out.y -= (g * t * t) / 2;
      return out;
    },
    tangent(t) {
      const v = velocity.clone();
      v.y -= g * t;
      return v.normalize();
    },
  };
}
export function scoreImpact(hit) {
  return dartScore(
    (dartCenter.x - hit.x) / scoringRadius,
    (dartCenter.y - hit.y) / scoringRadius,
  );
}
function face(canvas) {
  canvas.width = canvas.height = 960;
  const ctx = canvas.getContext("2d");
  ctx.translate(480, 480);
  function disc(r, c) {
    ctx.beginPath();
    ctx.arc(0, 0, r * radius, 0, 2 * Math.PI);
    ctx.fillStyle = c;
    ctx.fill();
  }
  disc(1.2, "#d8a760");
  disc(1.175, "#0c292d");
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#dbc8a6";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 48px system-ui";
  sectors.forEach((n, i) => {
    const a = i * slice - Math.PI / 2;
    const field = i % 2 ? "#fae5bd" : "#153c40",
      accent = i % 2 ? "#21ad91" : "#eb5840";
    for (const [low, high, c] of [
      [bull, triple - band, field],
      [triple - band, triple, accent],
      [triple, 1 - band, field],
      [1 - band, 1, accent],
    ]) {
      ctx.beginPath();
      ctx.arc(0, 0, high * radius, a - slice / 2, a + slice / 2);
      ctx.arc(0, 0, low * radius, a + slice / 2, a - slice / 2, true);
      ctx.closePath();
      ctx.fillStyle = c;
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = "#fff1ce";
    ctx.fillText(n, Math.cos(a) * 435, Math.sin(a) * 435);
  });
  disc(bull, "#21ad91");
  ctx.stroke();
  disc(inner, "#eb5840");
  ctx.stroke();
}
export function mountDarts(house) {
  const group = new T.Group();
  group.name = "cafe-darts";
  group.position.set(dartWall.x, dartWall.y, dartWall.z);
  group.rotation.y = Math.PI;
  house.add(group);
  const wood = new T.MeshStandardMaterial({ color: 0x7e472e });
  const plaque = new T.Mesh(new T.BoxGeometry(2.02, 2.18, 0.09), wood);
  group.add(plaque);
  const slat = new T.BoxGeometry(0.246, 2.16, 0.045);
  const timber = [0xae6941, 0xbc794f, 0xb47242].map(
    (color) => new T.MeshStandardMaterial({ color }),
  );
  for (let i = 0; i < 8; i++) {
    const plank = new T.Mesh(slat, timber[i % 3]);
    plank.position.set((i - 3.5) * 0.25, 0, 0.055);
    group.add(plank);
  }
  const cap = new T.BoxGeometry(2.08, 0.087, 0.16);
  const stud = new T.SphereGeometry(0.031, 8, 6);
  const brass = new T.MeshStandardMaterial({ color: 0xf6b958 });
  for (const side of [-1, 1]) {
    const rail = new T.Mesh(cap, wood);
    rail.position.y = side * 1.07;
    group.add(rail);
    for (const end of [-1, 1]) {
      const screw = new T.Mesh(stud, brass);
      screw.position.set(end * 0.88, side * 1.07, 0.081);
      group.add(screw);
    }
  }
  const rim = new T.Mesh(new T.CylinderGeometry(0.85, 0.85, 0.115, 64), brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.z = 0.11;
  group.add(rim);
  const line = new T.Mesh(new T.BoxGeometry(1.48, 0.008, 0.048), brass);
  line.position.set(dartLine.x, 0.008, dartLine.z + 0.28);
  house.add(line);
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  face(canvas);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const target = new T.Mesh(
    new T.CircleGeometry(0.844, 96),
    new T.MeshBasicMaterial({ map }),
  );
  target.userData.station = "darts";
  target.position.z = 0.17;
  group.add(target);
}
