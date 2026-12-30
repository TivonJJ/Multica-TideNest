import * as T from "three";

// Face the west boardwalk from the sea side of the café.
export const dartWall = { x: -11.1, z: -8.44 };
export const dartLine = {
  x: dartWall.x,
  z: -11.37,
  yaw: Math.PI,
  pitch: 0.045,
};
const sectors = [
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
  if (r > 1) return { points: 0, label: "脱靶" };
  if (r <= inner) return { points: 50, label: "内靶心" };
  if (r <= bull) return { points: 25, label: "外靶心" };
  const n = sectors[(Math.floor(Math.atan2(x, -y) / slice + 0.5) + 20) % 20];
  const multiplier =
    r >= 1 - band ? 2 : r >= triple - band && r <= triple ? 3 : 1;
  return {
    points: n * multiplier,
    label: multiplier === 1 ? "单倍" : multiplier === 2 ? "双倍" : "三倍",
  };
}
export function dartAim(x, y, ms) {
  const phase = Math.min(1, Math.max(0, ms / 1050));
  return { x, y: y + (0.68 - phase) * 0.72, phase };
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
  group.position.set(dartWall.x, 1.72, dartWall.z);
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
export function dartGame(play) {
  const dialog = document.createElement("dialog");
  dialog.id = "darts";
  dialog.setAttribute("aria-labelledby", "dartTitle");
  dialog.innerHTML = `<header><div><small>TIDENEST　/　CAFÉ</small><h2 id="dartTitle">海风飞镖</h2></div><div>总分 <strong>0</strong></div><button aria-label="退出飞镖">×</button></header>
 <div class="dartStage"><canvas width="960" height="960" tabindex="0" aria-label="飞镖靶，移动鼠标或方向键瞄准，按住空格蓄力，松开投镖"></canvas><div class="dartHits"></div><i></i></div>
 <div class="dartMeter"><b></b></div><output aria-live="polite"></output>
 <p>移动瞄准 · 按住鼠标或空格，指针到金区时松开</p>
 <button class="dartReplay" hidden>再来一局</button>`;
  const $ = (s) => dialog.querySelector(s);
  const board = $("canvas"),
    stage = $(".dartStage"),
    mark = $("i"),
    bar = $("b"),
    hits = $(".dartHits"),
    replay = $(".dartReplay");
  let x,
    y,
    start,
    frame,
    total,
    count,
    pointer,
    record = 0;
  try {
    record = Number(localStorage.getItem("atm.darts.best")) || 0;
  } catch {}
  face(board);
  function place(node, x, y) {
    node.style.left = 50 + (x * 100) / 2.4 + "%";
    node.style.top = 50 + (y * 100) / 2.4 + "%";
  }
  function aim() {
    const a = dartAim(x, y, performance.now() - start);
    bar.style.left = a.phase * 100 + "%";
    place(mark, a.x, a.y);
    frame = requestAnimationFrame(aim);
  }
  function cancel() {
    cancelAnimationFrame(frame);
    start = pointer = null;
    bar.style.left = "0%";
    place(mark, x, y);
  }
  function begin(id) {
    if (start != null || count >= 9) return;
    if (count % 3 === 0) hits.replaceChildren();
    pointer = id;
    start = performance.now();
    aim();
  }
  function shoot(id) {
    if (start == null || id !== pointer || !dialog.open) return;
    const a = dartAim(x, y, performance.now() - start);
    cancel();
    const { points, label } = dartScore(a.x, a.y);
    total += points;
    count++;
    $("strong").textContent = total;
    const pin = document.createElement("span");
    place(pin, a.x, a.y);
    hits.append(pin);
    const over = count === 9;
    if (over && total > record) {
      record = total;
      try {
        localStorage.setItem("atm.darts.best", String(record));
      } catch {}
    }
    $("output").textContent =
      (over
        ? "终局"
        : "第 " +
          Math.ceil(count / 3) +
          " / 3 轮　" +
          (((count - 1) % 3) + 1) +
          " / 3 镖") +
      "　·　" +
      label +
      " +" +
      points;
    if (over) {
      mark.hidden = true;
      replay.hidden = false;
      $("p").textContent =
        "本局 " + total + " 分　·　个人最佳 " + record + " 分";
    }
    play("dart");
  }
  function reset() {
    x = 0;
    y = 0;
    count = total = 0;
    cancel();
    hits.replaceChildren();
    mark.hidden = false;
    replay.hidden = true;
    $("strong").textContent = "0";
    $("output").textContent = "每轮 3 镖 · 共 3 轮　 /　最佳 " + record;
    $("p").textContent = "移动瞄准 · 按住鼠标或空格，指针到金区时松开";
    board.focus({ preventScroll: true });
  }
  function point(e) {
    const r = board.getBoundingClientRect();
    x = T.MathUtils.clamp(
      ((e.clientX - r.left) / r.width - 0.5) * 2.4,
      -1.17,
      1.17,
    );
    y = T.MathUtils.clamp(
      ((e.clientY - r.top) / r.height - 0.5) * 2.4,
      -1.17,
      1.17,
    );
    if (start == null) place(mark, x, y);
  }
  board.onpointermove = (e) => {
    if (pointer == null || pointer === e.pointerId) point(e);
  };
  board.onpointerdown = (e) => {
    if (e.button !== 0 || start != null || count >= 9) return;
    board.focus();
    board.setPointerCapture(e.pointerId);
    point(e);
    begin(e.pointerId);
  };
  board.onpointerup = (e) => {
    if (pointer === e.pointerId) {
      point(e);
      shoot(e.pointerId);
    }
  };
  board.onpointercancel = board.onlostpointercapture = (e) => {
    if (pointer === e.pointerId) cancel();
  };
  board.onkeydown = (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) begin("space");
      return;
    }
    if (!e.code.startsWith("Arrow")) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.008 : 0.035;
    x = T.MathUtils.clamp(
      x + step * ((e.code === "ArrowRight") - (e.code === "ArrowLeft")),
      -1.15,
      1.15,
    );
    y = T.MathUtils.clamp(
      y + step * ((e.code === "ArrowDown") - (e.code === "ArrowUp")),
      -1.15,
      1.15,
    );
    if (start == null) place(mark, x, y);
  };
  board.onkeyup = (e) => {
    if (e.code === "Space") shoot("space");
  };
  dialog.addEventListener("keydown", (e) => {
    if (e.code === "KeyR") dialog.close();
  });
  board.onblur = cancel;
  window.addEventListener("blur", cancel);
  dialog.onclose = () => {
    if (!dialog.open) {
      cancel();
      dialog.remove();
    }
  };
  $("button").onclick = () => dialog.close();
  replay.onclick = reset;
  return () => {
    document.body.append(dialog);
    dialog.showModal();
    reset();
  };
}
