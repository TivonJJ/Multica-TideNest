import * as T from "three";
import { shapes } from "./island.js";
import { flowers } from "./pavilion.js";
import { seatPosition, villaCapacity, doors } from "./walk.js";

const { box, soft, oval, mesh, round, group } = shapes;
const cream = 0xfff6e3,
  oak = 0xd39860,
  teal = 0x449e91,
  ink = 0x233f48,
  gold = 0xffaa38,
  coral = 0xf47f52;
const glass = new T.MeshStandardMaterial({
  color: 0x9ce5e7,
  roughness: 0.2,
  transparent: true,
  opacity: 0.16,
  depthWrite: false,
});
const lamp = new T.MeshBasicMaterial({ color: 0xffefc3 });
const disc = (p, c, x, y, z, r, h) => mesh(p, round, c, x, y, z, r, h, r);
function light(obj) {
  obj.material = lamp;
  obj.castShadow = false;
}
function decor(p, x, y, z) {
  const root = group(p, x, y, z);
  root.userData.decor = true;
  return root;
}
function pane(p, x, z, w, d) {
  const item = box(p, cream, x, 1.95, z, w, 3.9, d);
  item.material = glass;
  item.castShadow = false;
  for (const y of [0.06, 3.82]) box(p, oak, x, y, z, w + 0.035, 0.1, d + 0.035);
  for (const y of [1.12, 1.19])
    box(p, cream, x, y, z, w + 0.01, 0.018, d + 0.01);
}

function partitions(house) {
  const sliders = [];
  // Glass separates the right wing. The left wing opens onto the atrium.
  for (const [a, b] of [
    [-8.34, doors[0].start],
    [doors[0].end, doors[1].start],
    [doors[1].end, 8.33],
  ]) {
    pane(house, 8, (a + b) / 2, 0.05, b - a);
    for (const z of [a, b]) box(house, oak, 8, 1.98, z, 0.105, 3.96, 0.105);
  }
  for (const { start, end } of doors) {
    const middle = (start + end) / 2;
    const slider = decor(house, 8.09, 0, middle);
    pane(slider, 0, 0, 0.035, end - start);
    for (const s of [-1, 1])
      box(slider, teal, 0, 1.96, s * 1.01, 0.07, 3.91, 0.04);
    box(slider, oak, -0.07, 1.26, 0.81, 0.065, 0.55, 0.045);
    sliders.push({ slider, middle });
  }
  pane(house, 11.15, 8.34, 6.3, 0.05);
  for (const side of [-1, 1]) {
    // A solid spine behind the shelves, with battens and warm foot lighting.
    const x = side * 11.14;
    soft(house, cream, x, 1.78, 0, 6.18, 3.56, 0.24);
    for (let i = -13; i <= 13; i++)
      box(house, oak, x + i * 0.218, 1.76, 0.154, 0.135, 3.48, 0.083);
    light(box(house, cream, x, 3.39, 0.208, 5.86, 0.026, 0.042));
    soft(house, cream, side * 8.02, 1.85, 0, 0.23, 3.7, 0.52);
  }
  return (position, walkers = []) => {
    for (const { slider, middle } of sliders) {
      let d = position
        ? Math.hypot(position.x - 8, position.z - middle)
        : Infinity;
      for (const m of walkers)
        d = Math.min(d, Math.hypot(m.x - 8, m.z - middle));
      slider.position.z =
        middle - 2.1 * T.MathUtils.smoothstep(3.55 - d, 0, 1.94);
    }
  };
}

function armchair(p, x, z, yaw, color) {
  const root = group(p, x, 0, z);
  root.userData.solid = true;
  root.rotation.y = yaw;
  disc(root, oak, 0, 0.21, 0, 0.77, 0.41);
  soft(root, color, 0, 0.49, 0, 1, 0.29, 0.86);
  soft(root, color, 0, 0.87, -0.379, 1.04, 0.98, 0.23).rotation.x = -0.13;
  for (const s of [-1, 1])
    soft(root, color, 0.44 * s, 0.63, 0.02, 0.19, 0.41, 0.85);
}
function library(p, x, z) {
  const unit = group(p, x, 0, z);
  unit.userData.solid = true;
  for (const s of [-1, 1])
    box(unit, oak, s * 0.694, 1.52, 0, 0.079, 3.04, 0.49);
  for (let j = 0; j <= 5; j++) {
    const y = 0.14 + 0.569 * j;
    box(unit, oak, 0, y, 0, 1.46, 0.071, 0.51);
    if (j === 5) continue;
    for (let i = 0; i < 5; i++) {
      const h = 0.32 + ((j * 3 + i) % 4) * 0.042;
      const left = j % 2 === 0;
      soft(
        unit,
        [teal, cream, ink, coral, gold][(j + i) % 5],
        (left ? -0.55 : -0.034) + i * 0.139,
        y + h / 2 + 0.036,
        0,
        0.127,
        h,
        0.31,
      );
    }
    oval(
      unit,
      j % 2 ? cream : teal,
      j % 2 ? -0.375 : 0.37,
      y + 0.197,
      0,
      0.305,
      0.339,
      0.305,
    );
  }
}
function monitor(p, x, z, y, flip = false) {
  const m = decor(p, x, y, z);
  if (flip) m.rotation.y = Math.PI;
  soft(m, ink, 0, 0.024, 0, 0.39, 0.046, 0.2);
  box(m, ink, 0, 0.165, 0, 0.078, 0.309, 0.063);
  soft(m, ink, 0, 0.417, 0, 0.968, 0.55, 0.08);
  box(m, 0x376675, 0, 0.417, 0.045, 0.89, 0.48, 0.02);
  for (let i = 0; i < 4; i++)
    box(
      m,
      i % 2 ? teal : gold,
      -0.15 + i * 0.03,
      0.53 - i * 0.08,
      0.058,
      0.42 + i * 0.04,
      0.04,
      0.01,
    );
}
function office(p) {
  soft(p, 0xb2d5bd, 11.14, 0.014, 3.87, 5.56, 0.023, 5.49);
  soft(p, 0xc2804a, 11.16, 0.83, 3.37, 3.41, 0.17, 1.36);
  soft(p, oak, 11.16, 0.49, 3.76, 3.08, 0.61, 0.083);
  for (const s of [-1, 1]) {
    soft(p, cream, 11.16 + s * 1.31, 0.401, 3.4, 0.66, 0.802, 1.08);
    monitor(p, 11.1 + s * 0.49, 3.45, 0.92, true);
    armchair(p, 11.16 + s * 1.45, 5.09, Math.PI + s * 0.43, cream);
    library(p, 11.14 + s * 2.21, 0.49);
  }
  armchair(p, 11.16, 2.04, 0, ink);
  flowers(p, 13.25, 6.84, 1.63);
  flowers(p, 8.86, 3.08, 1.03);
  const set = decor(p, 12.41, 0.91, 3.43);
  soft(set, teal, 0, 0.04, 0, 0.44, 0.063, 0.54);
  disc(set, cream, 0, 0.162, 0, 0.174, 0.18);
  disc(set, 0x784324, 0, 0.254, 0, 0.141, 0.009);
}
function lounge(p) {
  library(p, -13.29, 0.51);
  soft(p, oak, -10.83, 0.42, 0.64, 3.28, 0.72, 0.81);
  soft(p, cream, -10.83, 0.53, 1.033, 3.19, 0.415, 0.04);
  soft(p, ink, -9.74, 0.918, 0.66, 0.43, 0.27, 0.29);
  for (const s of [-1, 1]) {
    const pad = decor(p, -10.9 + s * 0.4, 0.82, 0.91);
    pad.rotation.y = s * 0.3;
    soft(pad, cream, 0, 0, 0, 0.35, 0.106, 0.21);
    for (const j of [-1, 1])
      disc(pad, j < 0 ? ink : coral, j * 0.093, 0.055, 0, 0.069, 0.024);
  }
  armchair(p, -11.41, 6.54, 2.77, gold);
  flowers(p, -13.3, 6.65, 1.52);
  flowers(p, -8.91, 1.24, 1.11);
  // Cafe display fridge, espresso machine and pastry stand.
  soft(p, teal, -13.47, 1.13, -5.86, 1.04, 2.26, 1);
  soft(p, cream, -13.47, 1.67, -5.35, 0.952, 1.02, 0.09);
  box(p, oak, -13.86, 1.64, -5.27, 0.056, 0.49, 0.063);
  for (let i = 0; i < 3; i++)
    light(oval(p, cream, -12.21 + i * 0.13, 1.8, -5.21, 0.061, 0.061, 0.048));
  const tray = decor(p, -9.72, 1.303, -5.65);
  disc(tray, cream, 0, 0.067, 0, 0.69, 0.102);
  for (let i = 0; i < 7; i++)
    oval(
      tray,
      i % 2 ? gold : coral,
      0.21 * Math.cos(i),
      0.179,
      0.21 * Math.sin(i),
      0.18,
      0.17,
      0.18,
    );
  disc(p, oak, -12.11, 0.41, -2.06, 0.43, 0.82);
  disc(p, cream, -12.11, 0.842, -2.06, 1.68, 0.108);
  for (const s of [-1, 1])
    armchair(p, -12.11 + s * 1.23, -2.06, (-s * Math.PI) / 2, teal);
}

function seaside(p) {
  soft(p, cream, 0, -0.29, -10.5, 15.88, 0.53, 4.61);
  for (let i = 0; i < 11; i++)
    box(
      p,
      i % 2 ? 0xe5b67b : 0xeabe88,
      0,
      -0.033,
      -8.46 - i * 0.403,
      15.8,
      0.065,
      0.398,
    );
  soft(p, cream, 0, 0.045, -11.63, 6.78, 0.187, 2.41);
  const pool = soft(p, 0x24c3c5, 0, 0.143, -11.69, 6.56, 0.034, 2.26);
  pool.material = new T.MeshStandardMaterial({
    color: 0x2dc6cf,
    roughness: 0.18,
  });
  const streaks = decor(p, 0, 0.162, -11.7);
  for (let i = 0; i < 37; i++)
    oval(
      streaks,
      i % 3 ? 0x77f2e2 : 0xffffff,
      Math.sin(i * 51) * 2.84,
      0,
      ((i * 0.48) % 1.83) - 0.91,
      0.13 + (i % 4) * 0.092,
      0.006,
      0.03,
    );
  for (const s of [-1, 1]) {
    for (const x of [4.51, 5.81]) {
      const bed = group(p, s * x, 0, -11.16);
      bed.rotation.y = -s * 0.15;
      bed.userData.solid = true;
      soft(bed, oak, 0, 0.144, 0, 0.855, 0.274, 2.14);
      soft(bed, cream, 0, 0.316, 0, 0.833, 0.181, 2.08);
      soft(bed, teal, 0, 0.52, 0.648, 0.82, 0.16, 0.79).rotation.x = -0.41;
    }
    disc(p, oak, s * 6.84, 1.29, -10.93, 0.089, 2.59);
    for (let i = 0; i < 12; i++) {
      const g = new T.ConeGeometry(
        1.41,
        0.55,
        2,
        1,
        true,
        (i * Math.PI) / 6,
        Math.PI / 6,
      );
      mesh(p, g, i % 2 ? cream : gold, s * 6.84, 2.42, -10.93, 1, 1, 1);
    }
    disc(p, oak, s * 6.84, 2.72, -10.93, 0.15, 0.18);
  }
  return streaks;
}

// Boards reuse the dashboard snapshot. No extra requests or local storage.
function screen(p, x, y, z, w, h) {
  box(p, ink, x, y, z, w + 0.12, h + 0.12, 0.12);
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = Math.round((1024 * h) / w);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const surface = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map }),
  );
  surface.position.set(x, y, z + 0.064);
  p.add(surface);
  return (paint) => {
    paint(canvas.getContext("2d"), canvas.height);
    map.needsUpdate = true;
  };
}

function displays(house) {
  const board = screen(house, 11.14, 2.47, 0.35, 2.86, 1.57);
  const meeting = screen(house, 11.04, 2.142, -7.48, 4.21, 2.16);
  const tv = screen(house, -10.84, 2.04, 0.362, 2.89, 1.67);
  const sign = screen(house, -4.47, 1.13, 6.59, 3.17, 1.09);
  sign?.((c, h) => {
    c.fillStyle = "#104947";
    c.fillRect(0, 0, 1024, h);
    c.fillStyle = "#fff2c9";
    c.font = "bold 197px system-ui";
    c.fillText("A T M", 220, 211);
    c.font = "40px system-ui";
    c.fillText("C O A S T A L    S T U D I O", 252, 296);
  });
  function horizon(c, h, title) {
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#f9aa78");
    bg.addColorStop(0.56, "#ffde93");
    bg.addColorStop(0.57, "#48b4bc");
    bg.addColorStop(1, "#08435b");
    c.fillStyle = bg;
    c.fillRect(0, 0, 1024, h);
    c.fillStyle = "#fffbd0";
    c.beginPath();
    c.arc(759, 199, 77, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 14; i++)
      c.fillRect(
        670 + Math.sin(i * 25) * 60 + i * 4,
        h * 0.59 + i * 15,
        160 - i * 8,
        4,
      );
    c.fillStyle = "#10465a";
    c.font = "bold 82px system-ui";
    c.fillText(title, 59, 129);
    c.font = "40px system-ui";
    c.fillText(title === "休息一下" ? "OFF   DUTY" : "STANDBY", 64, 193);
  }
  tv?.((c, h) => horizon(c, h, "休息一下"));
  let last;
  return (agents, stale, topics = []) => {
    const counts = [
      agents.length,
      agents.filter((a) => a.work.some((w) => w.status === "running")).length,
      agents.filter((a) => a.blocked.length).length,
    ];
    const key = JSON.stringify([counts, stale, topics]);
    if (last === key) return;
    last = key;
    meeting?.((c, h) => {
      if (!topics.length && !stale) return horizon(c, h, "海景会议室");
      c.fillStyle = "#103e48";
      c.fillRect(0, 0, 1024, h);
      c.fillStyle = "#ffcf86";
      c.font = "bold 56px system-ui";
      c.fillText(stale ? "快照过期" : "会议进行中", 54, 99);
      c.fillStyle = "#f6f7e8";
      c.font = "bold 61px system-ui";
      topics.forEach((title, i) => {
        let line = Array.from(title).slice(0, 48);
        while (line.length && c.measureText(line.join("") + "…").width > 913)
          line.pop();
        c.fillText(
          line.join("") + (title.length > line.join("").length ? "…" : ""),
          54,
          213 + i * 93,
        );
      });
      c.fillStyle = "#80cfbe";
      c.fillRect(53, 384, 150, 9);
    });
    board?.((c, h) => {
      c.fillStyle = "#0d3841";
      c.fillRect(0, 0, 1024, h);
      c.fillStyle = "#f8eed0";
      c.font = "bold 72px system-ui";
      c.fillText("全员概览", 60, 112);
      c.font = "40px system-ui";
      c.fillText(stale ? "快照过期" : "ATM", 768, 107);
      counts.forEach((n, i) => {
        c.fillStyle = ["#d4f5f5", "#78e4bc", "#ffbb6b"][i];
        const x = 65 + i * 318;
        c.font = "bold 125px system-ui";
        c.fillText(n, x, 333);
        c.font = "48px system-ui";
        c.fillText(["成员", "执行中", "阻塞"][i], x, 431);
        c.fillRect(x, 482, 208, 8);
      });
    });
  };
}
export function interiors(p) {
  const slide = partitions(p);
  const water = seaside(p);
  office(p);
  lounge(p);
  soft(p, 0xffdfab, 0, 0.013, 0.5, 2.12, 0.019, 14.9);
  for (const s of [-1, 1]) {
    box(p, oak, s * 0.965, 0.024, 0.5, 0.017, 0.004, 13.53);
    flowers(p, s * 2.63, 6.21, 1.23);
    flowers(p, s * 2.51, -6.13, 1.52);
    armchair(p, s * 4.92, -6.47, s * 0.48 + Math.PI, teal);
    disc(p, cream, s * 3.84, 0.31, -6.5, 0.74, 0.64);
  }
  soft(p, oak, -4.47, 0.342, 6.48, 3.66, 0.69, 0.83);
  light(box(p, cream, -4.47, 0.512, 6.898, 3.42, 0.043, 0.015));
  soft(p, teal, 4.59, 0.348, 6.54, 2.74, 0.694, 0.99);
  for (let j = -1; j <= 1; j++)
    soft(p, cream, 4.59 + j * 0.87, 0.74, 6.54, 0.854, 0.17, 0.96);
  const flock = decor(p, 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const bird = group(
      flock,
      i * 1.55,
      3.45 + 0.27 * Math.sin(i * 9),
      -22 - Math.abs(3 - i) * 1.34,
    );
    bird.rotation.y = 1.1;
    oval(bird, cream, 0, 0, 0, 0.32, 0.112, 0.145);
    for (const s of [-1, 1])
      oval(bird, cream, 0, 0.071, 0.24 * s, 0.208, 0.067, 0.539).rotation.x =
        -s * 0.32;
  }
  return {
    report: displays(p),
    update(t, position, walkers) {
      slide(position, walkers);
      water.position.x = 0.13 * Math.sin(t);
      flock.position.set(Math.sin(0.16 * t) * 12, 0.43 * Math.sin(t * 0.84), 0);
      flock.children.forEach((bird, i) => {
        const wing = 0.28 + 0.52 * Math.sin(4.6 * t + i);
        bird.children[1].rotation.x = wing;
        bird.children[2].rotation.x = -wing;
      });
    },
  };
}

export function workIslands(p) {
  // One module per person, grouped in pairs of three-seat islands before
  // extending the ends. Adjacent tops align and the central aisle stays open.
  const desks = Array.from({ length: villaCapacity }, (_, i) => {
    const { x, z } = seatPosition(i);
    const side = Math.sign(x);
    const d = group(p, x - side * 0.88, 0, z);
    d.userData.solid = true;
    soft(d, 0xf4c899, 0, 0.696, 0, 1.14, 0.088, 1.715);
    soft(d, cream, 0, 0.35, 0.61, 0.82, 0.7, 0.24);
    soft(d, oak, 0, 0.35, -0.61, 0.74, 0.7, 0.099);
    const dx = -side * 0.315;
    disc(d, cream, dx, 0.848, 0.57, 0.182, 0.216);
    oval(d, teal, dx, 1.012, 0.57, 0.266, 0.263, 0.266);
    if (i % 3 === 0) {
      soft(d, ink, dx, 0.932, -0.59, 0.053, 0.36, 0.34);
      soft(d, 0x569fad, dx + side * 0.03, 0.932, -0.59, 0.009, 0.33, 0.31);
    } else {
      disc(d, i % 2 ? coral : teal, side * 0.24, 0.833, -0.55, 0.14, 0.185);
      disc(d, 0x7e4934, side * 0.24, 0.929, -0.55, 0.12, 0.008);
    }
    return d;
  });
  const nooks = [-1, 1].map((s) => {
    const nook = group(p, s * 5.69, 0, 0);
    soft(nook, 0xbdd9bc, 0, 0.009, 0, 2.61, 0.017, 4.84);
    for (const j of [-1, 1])
      armchair(nook, 0, j * 1.36, j < 0 ? 0.35 * s : Math.PI - 0.35 * s, cream);
    disc(nook, oak, 0, 0.26, 0, 0.52, 0.52);
    disc(nook, cream, 0, 0.552, 0, 1.12, 0.082);
    flowers(group(nook, 0, 0.59, 0), 0, 0, 0.51);
    return nook;
  });
  return (count) => {
    desks.forEach((d, i) => (d.visible = i < count));
    nooks.forEach((n, i) => (n.visible = count <= 6 + i * 3));
  };
}
