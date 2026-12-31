import { packScenery } from "./scenery.js";
import { tr } from "./i18n.js";
import * as T from "three";
import { turntable } from "./turntable.js";
import { shapes } from "./island.js";
import { flowers } from "./pavilion.js";
import { seatPosition, villaCapacity, doors, teamScreen } from "./walk.js";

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
  root.userData.restSeat = { kind: "chair", height: 0.635, yaw: yaw + Math.PI };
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
  packScenery(unit);
}
function studio(p) {
  soft(p, 0xb2d5bd, 11.14, 0.014, 3.87, 5.56, 0.023, 5.49);
  soft(p, 0xc2804a, 11.16, 0.83, 3.37, 3.41, 0.17, 1.36);
  soft(p, oak, 11.16, 0.49, 3.76, 3.08, 0.61, 0.083);
  for (const s of [-1, 1]) {
    soft(p, cream, 11.16 + s * 1.31, 0.401, 3.4, 0.66, 0.802, 1.08);
    const pad = decor(p, 11.16 + s * 0.72, 0.925, 3.43);
    pad.rotation.y = s * 0.23;
    soft(pad, cream, 0, 0, 0, 0.75, 0.025, 0.76);
    for (let i = 0; i < 3; i++)
      box(pad, teal, -0.06, 0.015, -0.18 + i * 0.1, 0.42, 0.004, 0.025);
    for (let i = 0; i < 2; i++)
      soft(
        pad,
        i ? gold : coral,
        -0.15 + i * 0.3,
        0.025,
        0.21,
        0.24,
        0.022,
        0.19,
      );
    box(pad, ink, 0.44, 0.02, 0, 0.04, 0.038, 0.55);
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
  soft(p, cream, 1.8, -0.29, -10.5, 19.48, 0.53, 4.61);
  for (let i = 0; i < 11; i++)
    box(
      p,
      i % 2 ? 0xe5b67b : 0xeabe88,
      1.8,
      -0.033,
      -8.46 - i * 0.403,
      19.4,
      0.065,
      0.398,
    );
  {
    const s = 1;
    for (const x of [9.12, 10.37]) {
      const bed = group(p, s * x, 0, -11.16);
      bed.rotation.y = -s * 0.15;
      bed.userData.solid = true;
      bed.userData.restSeat = {
        kind: "deck",
        height: 0.406,
        yaw: bed.rotation.y,
      };
      soft(bed, oak, 0, 0.144, 0, 0.855, 0.274, 2.14);
      soft(bed, cream, 0, 0.316, 0, 0.833, 0.181, 2.08);
      soft(bed, teal, 0, 0.52, 0.648, 0.82, 0.16, 0.79).rotation.x = -0.41;
    }
    disc(p, oak, s * 11.2, 1.29, -10.93, 0.089, 2.59);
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
      mesh(p, g, i % 2 ? cream : gold, s * 11.2, 2.42, -10.93, 1, 1, 1);
    }
    disc(p, oak, s * 11.2, 2.72, -10.93, 0.15, 0.18);
  }
}

// Boards reuse the dashboard snapshot. No extra requests or local storage.
function screen(p, x, y, z, w, h, action, reverse = false) {
  if (!reverse) box(p, ink, x, y, z, w + 0.12, h + 0.12, 0.12);
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = Math.round((1024 * h) / w);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const surface = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map }),
  );
  if (reverse) surface.rotation.y = Math.PI;
  surface.position.set(x, y, z + (reverse ? -0.09 : 0.09));
  if (action) surface.userData.station = action;
  if (action === "whiteboard" || action === "activity" || action === "plans" || !action)
    surface.userData.workDisplay = true;
  p.add(surface);
  return {
    surface,
    paint(draw) {
      draw(canvas.getContext("2d"), canvas.height);
      map.needsUpdate = true;
    },
  };
}

function runner(p) {
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 416;
  const c = canvas.getContext("2d");
  const name =
    document.querySelector(".wordmark")?.textContent.trim() || "TideNest";
  c.font = "800 342px system-ui";
  const metrics = c.measureText(name);
  const offset = (canvas.width - 424 - Math.min(metrics.width, 1580)) / 2;
  c.fillStyle = "#124e4a";
  c.fillText(
    name,
    offset + 424,
    208 +
      (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2,
    1580,
  );
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const print = new T.Mesh(
    new T.PlaneGeometry(7.68, 1.56),
    new T.MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  print.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  print.position.set(0, 0.026, 0.5);
  print.receiveShadow = true;
  p.add(print);
  const logo = document.querySelector(".wordmark img");
  function stamp() {
    if (!logo?.naturalWidth || new URL(logo.src).origin !== location.origin)
      return;
    c.globalAlpha = 0.95;
    c.drawImage(logo, offset, 32, 352, 352);
    map.needsUpdate = true;
  }
  if (logo?.complete) stamp();
  else logo?.addEventListener("load", stamp, { once: true });
}

function displays(house) {
  const ideas = screen(house, 11.14, 2.47, 0.35, 2.86, 1.57, "ideas");
  const meeting = screen(house, 11.04, 2.142, -7.48, 4.21, 2.16, "plans");
  // Twin alarm clocks at the deck beds. Only times are visible from outside.
  const alarms = [8.55, 10.98].map((x, i) => {
    const stand = group(house, x, 0, -10.27);
    soft(stand, oak, 0, 0.245, 0, 0.51, 0.49, 0.46);
    soft(stand, i ? teal : coral, 0, 0.685, 0, 0.51, 0.38, 0.22);
    for (const side of [-1, 1])
      oval(stand, gold, side * 0.152, 0.894, 0, 0.18, 0.12, 0.16);
    const face = screen(stand, 0, 0.685, 0.065, 0.36, 0.18, "plans");
    if (face) face.surface.userData.workDisplay = false;
    return face;
  });
  const tv = screen(house, -10.84, 2.04, 0.362, 2.89, 1.67, "radio");
  const { x, z, width } = teamScreen;
  const cabinet = group(house, x, 0, z);
  soft(cabinet, oak, 0, 0.342, 0, width + 0.05, 0.69, 0.83);
  light(box(cabinet, cream, 0, 0.512, 0.418, 3.42, 0.043, 0.015));
  const board = screen(cabinet, 0, 1.68, 0, width, 1.93, "whiteboard");
  const updates = screen(cabinet, 0, 1.68, 0, width, 1.93, "activity", true);
  ideas?.paint((c, h) => {
    c.fillStyle = "#153e47";
    c.fillRect(0, 0, 1024, h);
    c.fillStyle = "#fff3d5";
    c.font = "bold 82px system-ui";
    c.fillText(tr("灵感室"), 60, 114);
    c.fillStyle = "#80d7c5";
    c.font = "bold 39px system-ui";
    c.fillText("IDEA LAB", 751, 111);
    [tr("提问题"), tr("想方案"), tr("找风险")].forEach((label, i) => {
      c.save();
      c.translate(204 + i * 309, 299);
      c.rotate([-0.07, 0.055, -0.035][i]);
      c.fillStyle = ["#ffdc82", "#86e3cb", "#ffb28b"][i];
      c.fillRect(-134, -105, 268, 210);
      c.fillStyle = "#ffffff9c";
      c.fillRect(-50, -121, 100, 34);
      c.fillStyle = "#16434a";
      c.font = "bold 58px system-ui";
      c.fillText(label, -86, 21);
      c.restore();
    });
    c.fillStyle = "#cdece7";
    c.font = "bold 43px system-ui";
    c.fillText(tr("点击屏幕，与成员讨论灵感"), 260, 506);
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
    c.fillText(title === tr("休息一下") ? "OFF   DUTY" : "STANDBY", 64, 193);
  }
  const player = turntable(tv, (c, h) => horizon(c, h, tr("休息一下")));
  let last;
  function report(
    { counts, todos, todosPartial: partial, activity, partial: limited, agenda = [], zone },
    stale,
    topics = [],
  ) {
    const lines = todos
      ?.slice(0, 3)
      .map((t) => t.title || t.identifier || tr("未命名任务"));
    const highlights = activity.map(({ label, rows }) => ({
      label,
      count: rows?.length,
      title:
        rows?.[0]?.title ||
        rows?.[0]?.identifier ||
        (rows ? (rows.length ? tr("未命名任务") : tr("暂无")) : tr("未载入")),
    }));
    const next = agenda.filter(p => p.status === "active" && Number.isFinite(Date.parse(p.nextRunAt))).slice(0,3);
    const key = JSON.stringify([
      next, zone, counts,
      stale,
      topics,
      lines,
      todos?.length,
      partial,
      highlights,
      limited,
    ]);
    if (last === key) return;
    last = key;
    alarms.forEach((clock,i) => clock?.paint((c,h) => {
      c.fillStyle = "#12343c";
      c.fillRect(0,0,1024,h);
      c.fillStyle = "#9ff7d8";
      c.font = "bold 305px monospace";
      c.fillText(stale ? "―" : next[i]?.label.match(/\d{2}:\d{2}/)?.[0] || "--:--", 48, 365, 930);
    }));
    meeting?.paint((c, h) => {
      if (!topics.length && next.length && !stale) {
        base(c,h,tr("下次触发") + " · " + zone);
        c.font = "bold 60px system-ui";
        c.fillText(tr("团队日程"),45,90);
        next.forEach((p,i) => {
          const y = 195 + 99*i;
          c.fillStyle = "#8be2ce";
          c.font = "bold 43px system-ui";
          c.fillText(p.label,45,y,290);
          c.fillStyle = "#fff9e8";
          c.fillText(ellipsis(c,p.title || tr("未命名任务"),620),365,y);
        });
        return;
      }
      if (!topics.length && !stale) return horizon(c, h, tr("海景会议室"));
      c.fillStyle = "#103e48";
      c.fillRect(0, 0, 1024, h);
      c.fillStyle = "#ffcf86";
      c.font = "bold 56px system-ui";
      c.fillText(stale ? tr("快照过期") : tr("会议进行中"), 54, 99);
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
    function base(c, h, hint) {
      c.fillStyle = "#103e48";
      c.fillRect(0, 0, 1024, h);
      c.fillStyle = stale ? "#ffad82" : "#91c9be";
      c.font = "bold 34px system-ui";
      c.fillText(stale ? tr("快照过期 · 等待同步") : hint, 43, h - 37);
      c.fillStyle = "#ffcf86";
    }
    function ellipsis(c, text, width) {
      const line = Array.from(text).slice(0, 32);
      if (line.join("") === text && c.measureText(text).width <= width)
        return text;
      while (line.length && c.measureText(line.join("") + "…").width > width)
        line.pop();
      return line.join("") + "…";
    }
    updates?.paint((c, h) => {
      base(c, h, limited ? tr("部分记录 · 点击查看动态") : tr("点击查看动态与负责人"));
      c.font = "bold 59px system-ui";
      c.fillText(tr("团队动态"), 42, 84);
      c.fillStyle = "#80cfbe";
      c.font = "bold 35px system-ui";
      c.fillText("T E A M", 836, 78);
      c.fillStyle = "#397078";
      c.fillRect(42, 113, 934, 4);
      highlights.forEach(({ label, count, title }, i) => {
        const y = 201 + i * 92;
        c.fillStyle = ["#ffae86", "#ffda8e", "#80dfc0"][i];
        c.font = "bold 46px system-ui";
        c.fillText(label, 43, y);
        c.textAlign = "right";
        c.fillText(count ?? "—", 290, y, 99);
        c.textAlign = "left";
        c.fillStyle = count ? "#f6f7e8" : "#91c9be";
        c.fillText(ellipsis(c, title, 640), 335, y);
      });
    });
    board?.paint((c, h) => {
      base(c, h, tr("点击查看待办、动态与执行榜"));
      c.font = "bold 59px system-ui";
      c.fillText(
        tr("待办  ") + (todos ? todos.length + (partial ? "+" : "") : ""),
        42,
        84,
      );
      c.fillText(tr("全员概览"), 679, 84);
      c.fillStyle = "#397078";
      c.fillRect(632, 46, 4, h - 92);
      c.fillRect(42, 113, 540, 4);
      c.fillRect(680, 113, 296, 4);
      if (!lines?.length) {
        c.font = "bold 45px system-ui";
        c.fillStyle = "#91c9be";
        c.fillText(todos ? tr("暂无待办") : tr("待办未载入"), 48, 245);
      }
      lines?.forEach((text, i) => {
        const y = 201 + i * 92;
        c.lineWidth = 6;
        c.strokeStyle = "#80cfbe";
        c.strokeRect(47, y - 35, 34, 34);
        c.font = "bold 47px system-ui";
        c.fillStyle = "#f6f7e8";
        c.fillText(ellipsis(c, text, 482), 104, y);
      });
      counts.forEach((n, i) => {
        const y = 203 + i * 94;
        c.fillStyle = "#cdece7";
        c.font = "bold 46px system-ui";
        c.fillText([tr("成员"), tr("执行中"), tr("阻塞")][i], 680, y);
        c.fillStyle = ["#f6f7e8", "#80dfc0", "#ffae86"][i];
        c.font = "bold 68px system-ui";
        c.textAlign = "right";
        c.fillText(n, 973, y, 134);
        c.textAlign = "left";
      });
    });
  }
  return { report, player };
}
export function interiors(p) {
  const slide = partitions(p);
  seaside(p);
  studio(p);
  runner(p);
  lounge(p);
  const carpet = soft(p, 0xffdfab, 0, 0.013, 0.5, 2.12, 0.019, 14.9);
  carpet.name = "villa-carpet";
  carpet.material = carpet.material.clone();
  for (const s of [-1, 1]) {
    box(p, oak, s * 0.965, 0.024, 0.5, 0.017, 0.004, 13.53);

    flowers(p, s * 2.63, 6.21, 1.23);
    soft(p, teal, s * 4.59, 0.348, 6.54, 2.74, 0.694, 0.99);
    for (let j = -1; j <= 1; j++)
      soft(
        p,
        cream,
        s * 4.59 + j * 0.87,
        0.74,
        6.54,
        0.854,
        0.17,
        0.96,
      ).userData.restSeat = {
        kind: "bench",
        row: s,
        height: 0.825,
        yaw: Math.PI,
      };
  }
  flowers(p, -2.51, -6.13, 1.52);
  armchair(p, -4.92, -6.47, Math.PI - 0.48, teal);
  disc(p, cream, -3.84, 0.31, -6.5, 0.74, 0.64);
  flowers(p, 2.18, teamScreen.z, 1.24);
  const flock = decor(p, 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const bird = group(
      flock,
      i * 1.55,
      3.45 + 0.27 * Math.sin(i * 9),
      -22 - Math.abs(3 - i) * 1.34,
    );
    bird.userData.animal = "gull";
    bird.rotation.y = 1.1;
    oval(bird, cream, 0, 0, 0, 0.32, 0.112, 0.145);
    for (const s of [-1, 1])
      oval(bird, cream, 0, 0.071, 0.24 * s, 0.208, 0.067, 0.539).rotation.x =
        -s * 0.32;
  }
  const { report, player } = displays(p);
  return {
    report,
    play: player?.play,
    update(t, position, walkers) {
      player?.tick(t);
      slide(position, walkers);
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
  // Keep a conversation nook on each side until its first desk is needed.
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
    packScenery(d);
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
    nooks.forEach((n, i) => (n.visible = count <= 4 + i * 2));
  };
}
