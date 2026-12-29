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
  {
    const s = 1;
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
}

// Boards reuse the dashboard snapshot. No extra requests or local storage.
function screen(p, x, y, z, w, h, action) {
  box(p, ink, x, y, z, w + 0.12, h + 0.12, 0.12);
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
  surface.position.set(x, y, z + 0.09);
  if (action) surface.userData.station = action;
  p.add(surface);
  return (paint) => {
    paint(canvas.getContext("2d"), canvas.height);
    map.needsUpdate = true;
  };
}

function runner(p) {
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 1024;
  const c = canvas.getContext("2d");
  c.fillStyle = "#124e4a";
  c.textAlign = "center";
  c.font = "800 166px system-ui";
  c.fillText(
    document.querySelector(".wordmark")?.textContent.trim() || "TideNest",
    384,
    810,
    735,
  );
  c.globalAlpha = 0.65;
  for (const x of [82, 461]) c.fillRect(x, 899, 225, 7);
  c.fillStyle = "#bb6934";
  c.beginPath();
  c.arc(384, 902, 22, 0, Math.PI * 2);
  c.fill();
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const print = new T.Mesh(
    new T.PlaneGeometry(1.7, 2.58),
    new T.MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  print.rotation.x = -Math.PI / 2;
  print.position.set(0, 0.026, 6.15);
  print.receiveShadow = true;
  p.add(print);
  const logo = document.querySelector(".wordmark img");
  function stamp() {
    if (!logo?.naturalWidth || new URL(logo.src).origin !== location.origin)
      return;
    c.globalAlpha = 0.95;
    c.drawImage(logo, 128, 36, 512, 512);
    map.needsUpdate = true;
  }
  if (logo?.complete) stamp();
  else logo?.addEventListener("load", stamp, { once: true });
}

function displays(house) {
  const leaders = screen(house, 4.47, 1.68, 6.49, 3.93, 1.93, "ranking");
  const ideas = screen(house, 11.14, 2.47, 0.35, 2.86, 1.57, "ideas");
  const meeting = screen(house, 11.04, 2.142, -7.48, 4.21, 2.16);
  const tv = screen(house, -10.84, 2.04, 0.362, 2.89, 1.67);
  const board = screen(house, -4.47, 1.68, 6.49, 3.93, 1.93, "whiteboard");
  const tray = decor(house, -4.47, 0.71, 6.73);
  for (let i = 0; i < 3; i++)
    soft(
      tray,
      [teal, coral, ink][i],
      0.7 + i * 0.31,
      0.02,
      0,
      0.25,
      0.05,
      0.05,
    );
  ideas?.((c, h) => {
    c.fillStyle = "#153e47";
    c.fillRect(0, 0, 1024, h);
    c.fillStyle = "#fff3d5";
    c.font = "bold 82px system-ui";
    c.fillText("灵感室", 60, 114);
    c.fillStyle = "#80d7c5";
    c.font = "bold 39px system-ui";
    c.fillText("IDEA LAB", 751, 111);
    ["提问题", "想方案", "找风险"].forEach((label, i) => {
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
    c.fillText("点击屏幕，与成员讨论灵感", 260, 506);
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
  return (
    {
      counts,
      todos,
      todosPartial: partial,
      ranking,
      wins,
      losses,
      ratio,
      visible,
      partial: limited,
    },
    stale,
    topics = [],
  ) => {
    const lines = todos
      ?.slice(0, 3)
      .map((t) => t.title || t.identifier || "未命名任务");
    const top = ranking.slice(0, 3);
    const key = JSON.stringify([
      counts,
      stale,
      topics,
      lines,
      todos?.length,
      partial,
      top,
      wins,
      losses,
      ratio,
      visible,
      limited,
    ]);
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
    leaders?.((c, h) => {
      c.fillStyle = "#fffced";
      c.fillRect(0, 0, 1024, h);
      c.fillStyle = "#12685f";
      c.font = "bold 59px system-ui";
      c.fillText("今日执行榜", 42, 84);
      c.fillText("成功率", 708, 84);
      c.fillStyle = "#cdded2";
      c.fillRect(632, 46, 4, h - 92);
      c.fillRect(42, 113, 540, 4);
      c.fillRect(680, 113, 296, 4);
      if (!top.length) {
        c.font = "bold 44px system-ui";
        c.fillStyle = "#57766f";
        c.fillText(visible ? "今日暂无执行结果" : "历史未载入", 45, 250);
      }
      top.forEach(({ rank, name, wins }, i) => {
        const y = 186 + i * 100;
        c.fillStyle = "#154746";
        c.font = "bold 44px system-ui";
        let label = Array.from(name).slice(0, 24);
        while (label.length && c.measureText(label.join("") + "…").width > 355)
          label.pop();
        c.fillText(
          rank + "  " + label.join("") + (label.join("") === name ? "" : "…"),
          43,
          y,
        );
        c.textAlign = "right";
        c.fillText(wins, 580, y);
        c.textAlign = "left";
        c.fillStyle = "#dee8db";
        c.fillRect(43, y + 18, 537, 14);
        c.fillStyle = ["#efab50", "#3cae9e", "#77afcd"][i];
        c.fillRect(43, y + 18, (537 * wins) / Math.max(1, top[0].wins), 14);
      });
      c.fillStyle = "#08796a";
      c.font = "bold 97px system-ui";
      c.fillText(ratio, 690, 239, 285);
      c.font = "bold 47px system-ui";
      c.fillText("成功  " + (visible ? wins : "—"), 690, 321, 284);
      c.fillStyle = "#bd5d31";
      c.fillText("失败  " + (visible ? losses : "—"), 690, 398, 284);
      c.fillStyle = stale ? "#ad4927" : "#608077";
      c.font = "bold 34px system-ui";
      c.fillText(
        stale
          ? "快照过期 · 等待同步"
          : limited
            ? "按成功次数 · 部分记录"
            : "按成功次数 · 点击查看全部",
        43,
        h - 37,
      );
    });
    board?.((c, h) => {
      c.fillStyle = "#fffced";
      c.fillRect(0, 0, 1024, h);
      c.fillStyle = "#12685f";
      c.font = "bold 59px system-ui";
      c.fillText(
        "待办  " + (todos ? todos.length + (partial ? "+" : "") : ""),
        42,
        84,
      );
      c.fillText("全员概览", 679, 84);
      c.fillStyle = "#cdded2";
      c.fillRect(632, 46, 4, h - 92);
      c.fillRect(42, 113, 540, 4);
      c.fillRect(680, 113, 296, 4);
      if (!lines?.length) {
        c.font = "bold 45px system-ui";
        c.fillStyle = "#57766f";
        c.fillText(todos ? "暂无待办" : "待办未载入", 48, 245);
      }
      lines?.forEach((text, i) => {
        const y = 201 + i * 92;
        c.lineWidth = 6;
        c.strokeStyle = "#509586";
        c.strokeRect(47, y - 35, 34, 34);
        c.font = "bold 47px system-ui";
        c.fillStyle = "#154746";
        let line = Array.from(text).slice(0, 32);
        while (line.length && c.measureText(line.join("") + "…").width > 482)
          line.pop();
        c.fillText(line.join("") + (line.join("") === text ? "" : "…"), 104, y);
      });
      counts.forEach((n, i) => {
        const y = 203 + i * 94;
        c.fillStyle = "#385758";
        c.font = "bold 46px system-ui";
        c.fillText(["成员", "执行中", "阻塞"][i], 680, y);
        c.fillStyle = ["#16414c", "#08796a", "#c8562c"][i];
        c.font = "bold 68px system-ui";
        c.textAlign = "right";
        c.fillText(n, 973, y, 134);
        c.textAlign = "left";
      });
      c.fillStyle = stale ? "#ad4927" : "#608077";
      c.font = "bold 34px system-ui";
      c.fillText(
        stale ? "快照过期 · 等待同步" : "点击白板查看全部",
        43,
        h - 37,
      );
    });
  };
}
export function interiors(p) {
  const slide = partitions(p);
  seaside(p);
  studio(p);
  runner(p);
  lounge(p);
  soft(p, 0xffdfab, 0, 0.013, 0.5, 2.12, 0.019, 14.9);
  for (const s of [-1, 1]) {
    box(p, oak, s * 0.965, 0.024, 0.5, 0.017, 0.004, 13.53);
    flowers(p, s * 2.02, 6.18, 0.91);
    flowers(p, s * 2.51, -6.13, 1.52);
    armchair(p, s * 4.92, -6.47, s * 0.48 + Math.PI, teal);
    disc(p, cream, s * 3.84, 0.31, -6.5, 0.74, 0.64);
  }
  soft(p, oak, -4.47, 0.342, 6.48, 3.98, 0.69, 0.83);
  light(box(p, cream, -4.47, 0.512, 6.898, 3.42, 0.043, 0.015));
  soft(p, teal, 4.47, 0.342, 6.48, 3.98, 0.69, 0.83);
  light(box(p, cream, 4.47, 0.512, 6.898, 3.42, 0.043, 0.015));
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
  return {
    report: displays(p),
    update(t, position, walkers) {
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
