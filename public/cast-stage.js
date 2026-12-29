import * as T from "three";
import { models, loadCast } from "./cast-rig.js";
import { coast } from "./coast.js";
import { deskFurniture } from "./island.js";
import { seatPosition } from "./walk.js";

const $ = (id) => document.getElementById(id);
const canvas = $("shot"),
  loading = $("loading");
const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
const camera = new T.PerspectiveCamera(28, 1, 0.024, 120);
const studio = new T.Scene();
const key = new T.DirectionalLight(0xfff3e2, 1.18);
key.position.set(3, 5, -4);
const rim = new T.DirectionalLight(0xffedd1, 0.77);
rim.position.set(-2, 3, 4);
studio.add(key, rim, new T.HemisphereLight(0xfffbf7, 0xffeff0, 0.99));
const shadow = new T.Mesh(
  new T.PlaneGeometry(1.65, 0.89),
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader:
      "varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 v;void main(){gl_FragColor=vec4(.17,.19,.15,.33*exp(-22.*dot(v,v)));}",
  }),
);
shadow.rotation.x = -Math.PI / 2;
studio.add(shadow);
const stage = new T.Group();
let office,
  capture = true;
const backdrop = $("backdrop");
function villa() {
  if (office) return office;
  office = new T.Scene();
  const environment = coast(office);
  environment.house.getObjectByName("canopy").visible = false;
  environment.furnish(8);
  for (let i = 0; i < 8; i++) {
    const { x, z } = seatPosition(i);
    const place = new T.Group();
    place.position.set(x, 0, z);
    place.rotation.y = (Math.sign(x) * Math.PI) / 2;
    office.add(place);
    const { screen, root } = deskFurniture(place, {
      side: 1,
      id: "preview" + i,
      x: 0,
      z: 0,
    });
    // Bring the keyboard within the reach of the shorter forearms.
    if (i === 4)
      for (const part of root.children)
        if (part.isMesh && Math.abs(part.position.z + 0.515) < 0.06)
          part.position.z += 0.069;
    screen.scale.setScalar(0.86);
    screen.position.set(0, 0.74 * 0.14, -0.84 * 0.14);
  }
  environment.update(0);
  for (const light of office.children)
    if (light.isLight) light.intensity *= 0.78;
  return office;
}
const params = new URLSearchParams(location.search);
let model,
  id,
  mode,
  drag,
  spin = 0,
  last = 0,
  t = 0,
  spoken = -9,
  cue = 0,
  request = 0;
let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
const gaze = new T.Vector2(),
  aim = new T.Vector2();
const views = [...document.querySelectorAll("[data-view]")];
const cast = Object.entries(models).map(([id, spec]) => {
  const button = document.createElement("button");
  button.dataset.id = id;
  button.append(document.createElement("i"), spec.name);
  $("cast").append(button);
  return button;
});
const portrait = () => camera.aspect < 0.84;
function mark(buttons, field, value) {
  for (const b of buttons)
    b.setAttribute("aria-pressed", String(b.dataset[field] === value));
}
function place() {
  if (!model) return;
  const seated = mode === "desk",
    chat = mode === "talk";
  if (chat) villa();
  (seated ? villa() : studio).add(stage);
  capture = true;
  backdrop.hidden = !chat;
  const { x, z } = seatPosition(4);
  stage.position.set(
    seated ? x : chat ? -0.68 : 0,
    0,
    seated ? z : chat ? -4.3 : 0,
  );
  renderer.shadowMap.needsUpdate = true;
}
function say(n) {
  cue = n;
  spoken = t;
  $("reply").textContent = models[id].replies[n];
}
function reset() {
  spin = 0;
  aim.set(0, 0);
  gaze.set(0, 0);
  place();
  draw(0);
}
function view(next) {
  mode = next;
  document.body.dataset.mode = mode;
  mark(views, "view", mode);
  $("lines").hidden = mode !== "talk" || !model;
  $("profile").hidden = ["desk", "talk", "team"].includes(mode);
  $("hint").textContent =
    mode === "team"
      ? "点选角色 · 查看单人造型"
      : mode === "talk"
        ? "本地演练 · 不发送消息"
        : mode === "desk"
          ? "拖动环视 · 双击复位"
          : "拖动旋转 · 双击复位";
  if (id) say(0);
  reset();
}
// Load the other rigs only for a group portrait. Keep the selected
// actor mounted across cuts and release every unused rig on exit.
const actors = new Map();
const order = ["rui", "cha", "lan", "jin", "mei", "heng", "aki", "yuki"];
const lineup = Object.fromEntries(
  order.map((name, i) => [name, ((order.length - 1) / 2 - i) * 0.52]),
);
const marks = Object.values(lineup).map((x) => {
  const mark = shadow.clone();
  mark.position.x = x;
  stage.add(mark);
  return mark;
});
let pending;
async function select(who, nextMode) {
  pending = { who, nextMode };
  const ticket = ++request;
  const team = nextMode === "team";
  const ids = team ? Object.keys(lineup) : [who];
  loading.textContent = team
    ? "正在准备合影…"
    : "正在准备" + models[who].name + "的造型…";
  delete canvas.dataset.ready;
  const incoming = new Map();
  try {
    for (const name of ids) {
      if (actors.has(name)) continue;
      incoming.set(name, await loadCast(name));
      if (ticket !== request) return;
    }
    for (const [name, actor] of actors) {
      if (ids.includes(name)) continue;
      stage.remove(actor.root);
      actor.dispose();
      actors.delete(name);
    }
    for (const [name, actor] of incoming) {
      actors.set(name, actor);
      stage.add(actor.root);
    }
    incoming.clear();
    for (const [name, actor] of actors)
      actor.root.position.x = team ? lineup[name] : 0;
    shadow.visible = !team;
    for (const mark of marks) mark.visible = team;
    id = who;
    model = actors.get(id);
    mark(cast, "id", team ? "" : id);
    document.body.dataset.cast = team ? "team" : id;
    $("serial").textContent =
      "TIDENEST   /   0" + (Object.keys(models).indexOf(id) + 1);
    $("title").textContent = model.spec.name;
    $("outfit").textContent = model.spec.outfit;
    $("speaker").textContent = model.spec.name + " · " + model.spec.role;
    view(nextMode);
    loading.textContent = "";
    canvas.dataset.ready = team ? "team" : id;
  } catch (error) {
    if (ticket !== request) return;
    console.error(error);
    loading.textContent = "造型加载失败，请点下方角色重试。";
  } finally {
    for (const actor of incoming.values()) actor.dispose();
  }
}
function draw(dt) {
  if (!model) return;
  const chat = mode === "talk",
    desk = mode === "desk",
    team = mode === "team",
    full = mode === "full",
    small = portrait();
  gaze.lerp(aim, 0.08);
  const speech =
    chat && t - spoken < 2.6 && !paused
      ? Math.abs(Math.sin(11 * t)) * (0.6 + 0.4 * Math.cos(4 * t))
      : 0;
  stage.rotation.y = desk ? -Math.PI / 2 : team ? spin : 0;
  for (const [name, actor] of actors) {
    const x = lineup[name];
    actor.root.rotation.y = team
      ? x * 0.19
      : desk || chat
        ? 0
        : actor.spec.turn + spin;
    actor.pose(mode, team ? t + x : t, dt, gaze, chat ? cue : 0, speech);
  }
  const c = model.face.clone();
  camera.clearViewOffset();
  camera.fov = desk ? 36 : 26;
  if (team) {
    c.set(0, 0.89, 0);
    camera.position.set(0, 1.18, -Math.max(4.55, 10.58 / camera.aspect));
  } else if (full) {
    const h = model.spec.tall ? 1.84 : 1.69;
    c.set(0, h * 0.5, 0);
    camera.position.set(0, h * 0.63, -h * 2.51);
    if (small) camera.position.z *= 1.06;
  } else if (desk) {
    c.copy(stage.position);
    c.x += 0.29;
    c.y = 0.868;
    const angle = spin + 1.1;
    const radius = small ? 3.17 : 2.26;
    camera.position.set(
      c.x + radius * Math.cos(angle),
      1.45,
      c.z + radius * Math.sin(angle),
    );
  } else {
    c.y += chat ? -0.006 : id === "yuki" ? 0.031 : 0.002;
    const dist = (chat ? 1.44 : 1.28) * (small ? 1.33 : 1);
    camera.position.copy(c).add(new T.Vector3(chat ? -0.175 : 0, 0.05, -dist));
  }
  camera.lookAt(c);
  if (chat) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    camera.setViewOffset(
      w,
      h,
      small ? 0 : w * 0.215,
      h * (small ? 0.149 : 0.033),
      w,
      h,
    );
  }
  camera.updateProjectionMatrix();
  if (chat && capture) {
    // The villa remains behind the portrait, rendered only on cut or resize.
    const bg = camera.clone();
    bg.position.set(-0.31, 1.58, -3.68);
    bg.lookAt(0.45, 1.28, -9);
    renderer.render(office, bg);
    backdrop.width = canvas.width;
    backdrop.height = canvas.height;
    backdrop.getContext("2d").drawImage(canvas, 0, 0);
    capture = false;
  }
  renderer.render(stage.parent, camera);
}
function loop(ms) {
  const dt = last ? Math.min(0.05, (ms - last) / 1000) : 0;
  last = ms;
  if (!paused && document.visibilityState === "visible") {
    t += dt;
    draw(dt);
  }
  requestAnimationFrame(loop);
}
function resize() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  capture = true;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  draw(0);
}
new ResizeObserver(resize).observe(canvas);
for (const button of views)
  button.onclick = () => select(pending.who, button.dataset.view);
for (const button of cast)
  button.onclick = () =>
    select(
      button.dataset.id,
      pending.nextMode === "team" ? "full" : pending.nextMode,
    );
for (const b of $("options").children)
  b.onclick = () => {
    say(+b.dataset.cue);
    draw(0);
  };
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = e.clientX;
};
canvas.onpointermove = (e) => {
  if (drag !== undefined && mode !== "talk") {
    spin += (e.clientX - drag) * 0.008;
    drag = e.clientX;
    if (paused) draw(0);
  }
  if (mode === "talk" && !paused)
    aim.set(
      (2 * e.offsetX) / canvas.clientWidth - 1,
      1 - (2 * e.offsetY) / canvas.clientHeight,
    );
};
canvas.onlostpointercapture = () => {
  drag = undefined;
};
canvas.onpointerleave = () => aim.set(0, 0);
canvas.ondblclick = $("reset").onclick = reset;
function playback() {
  $("pause").textContent = paused ? "▶" : "Ⅱ";
  $("pause").setAttribute("aria-label", paused ? "播放动作" : "暂停动作");
  $("pause").setAttribute("aria-pressed", String(paused));
}
$("pause").onclick = () => {
  paused = !paused;
  playback();
};
resize();
playback();
select(
  Object.hasOwn(models, params.get("id")) ? params.get("id") : "rui",
  views.find((b) => b.dataset.view === params.get("view"))?.dataset.view ??
    "full",
);
requestAnimationFrame(loop);
