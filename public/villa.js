import * as T from "three";
import { coast, seated } from "./coast.js";
import { figure, animate, lightStatus, signal } from "./island.js";
import {
  currentStyle,
  defaultStyle,
  styleKey,
  labels,
  founders,
  choices,
  compatible,
} from "./cast.js";

const $ = (id) => document.getElementById(id);
const host = $("viewport");
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const canvas = renderer.domElement;
host.append(canvas);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(34, 1, 0.05, 150);
const { house, stage } = coast(scene);
const people = new T.Group();
scene.add(people);
let agents = [],
  examples = [],
  active,
  draft,
  dirty = false,
  reset = false,
  mode = "one",
  actors = [],
  yaw = -0.26,
  drag,
  connected = false,
  stale = false,
  busy = false;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let invalidate = true;
const roster = () => [...agents, ...examples];
function size() {
  const w = host.clientWidth,
    h = host.clientHeight;
  renderer.setSize(w, h);
  const aspect = w / h;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  const span = Math.max(0.25, aspect);
  if (mode === "house") {
    const distance = Math.max(23, 37 / span);
    camera.position.set(0, distance * 0.53, distance * 0.848);
    camera.lookAt(0, 1, 0);
    scene.fog.near = distance + 6;
    scene.fog.far = distance + 55;
  } else {
    const distance =
      mode === "one" ? Math.max(5.13, 2.84 / span) : Math.max(6.5, 13 / span);
    camera.position.set(0, 1.13 + distance * 0.081, distance - 3.2);
    camera.lookAt(0, 1.033, -3.2);
    scene.fog.near = distance + 2;
    scene.fog.far = distance + 52;
  }
  invalidate = true;
}
new ResizeObserver(size).observe(host);
function rebuild() {
  people.clear();
  actors = [];
  house.visible = mode === "house";
  stage.visible = mode === "one";
  stage.position.z = -3.18;
  const all = roster();
  const start = Math.max(0, Math.floor(all.indexOf(active) / 6) * 6);
  const group =
    mode === "one" ? (active ? [active] : []) : all.slice(start, start + 6);
  for (const [i, a] of group.entries()) {
    const style = a === active ? draft : currentStyle(a);
    let v;
    if (mode === "house") {
      v = seated(people, a, i, style);
      lightStatus(v, signal(a)[1]);
    } else {
      const root = new T.Group();
      root.position.set((i - (group.length - 1) / 2) * 1.31, 0, -3.2);
      people.add(root);
      v = figure(root, a.id, style);
      v.motion = {
        stand: 1,
        phase: "pose",
        yaw: Math.PI + yaw,
        x: 0,
        z: 0,
        stride: 0,
      };
    }
    v.agent = a;
    actors.push(v);
  }
  $("title").textContent =
    mode === "one"
      ? (active?.name ?? "暂无成员")
      : (mode === "team" ? "团队合影" : "海滨别墅 · 布局原型") +
        "　" +
        (start / 6 + 1) +
        " / " +
        Math.max(1, Math.ceil(all.length / 6));
  $("tip").textContent =
    mode === "house"
      ? "每组六席 · 选择成员切换分组"
      : "按住拖动旋转 · 双击复位";
  host.dataset.count = String(actors.length);
  host.dataset.view = mode;
  invalidate = true;
}
function view(next) {
  mode = next;
  yaw = next === "one" ? -0.26 : 0;
  for (const b of document.querySelectorAll("[data-view]"))
    b.setAttribute("aria-pressed", b.dataset.view === mode);
  size();
  rebuild();
}
for (const b of document.querySelectorAll("[data-view]"))
  b.onclick = () => view(b.dataset.view);
canvas.onpointerdown = (e) => {
  if (mode === "house") return;
  drag = e.clientX;
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (drag === undefined) return;
  yaw += (e.clientX - drag) * 0.012;
  drag = e.clientX;
  invalidate = true;
};
canvas.onlostpointercapture = () => (drag = undefined);
canvas.ondblclick = () => {
  yaw = 0;
  invalidate = true;
};
let last = 0;
renderer.setAnimationLoop((ms) => {
  if (document.hidden || (!invalidate && (reduce.matches || ms - last < 32)))
    return;
  last = ms;
  invalidate = false;
  for (const v of actors) {
    if (mode !== "house") v.motion.yaw = Math.PI + yaw;
    animate(v, reduce.matches ? 1 : ms / 1000, 0);
  }
  renderer.render(scene, camera);
});
function button(text, onclick) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.onclick = onclick;
  return b;
}
const names = {
  cut: "发型",
  hair: "发色",
  skin: "肤色",
  outfit: "服装",
  cloth: "上衣",
  pants: "下装",
  accessory: "配饰",
  accent: "点缀色",
};
for (const [slot, name] of Object.entries(names)) {
  const field = document.createElement("fieldset"),
    legend = document.createElement("legend"),
    list = document.createElement("div");
  legend.textContent = name;
  list.id = slot;
  for (const value of choices[slot]) {
    const b = button(labels[value] ?? "", () => {
      draft[slot] = value;
      if (!compatible(draft.cut, draft.accessory)) draft.accessory = "none";
      edit();
    });
    if (typeof value === "number") {
      b.className = "swatch";
      const color = "#" + value.toString(16).padStart(6, "0");
      b.title = name + " " + color;
      b.setAttribute("aria-label", b.title);
      b.style.setProperty("--color", color);
    }
    list.append(b);
  }
  field.append(legend, list);
  $("options").append(field);
}
founders.forEach(([name], portrait) => {
  $("presets").append(
    button(name[0], () => {
      draft = defaultStyle({ id: active.id, portrait });
      edit();
    }),
  );
});
function controls() {
  $("editor").hidden = !active;
  $("clear").hidden = !examples.length;
  $("add").disabled = busy || examples.length >= 36;
  $("members").disabled = busy || !active;
  $("clear").disabled = busy;
  if (!active) return;
  for (const slot of Object.keys(choices)) {
    [...$(slot).children].forEach((b, i) => {
      const value = choices[slot][i];
      b.setAttribute("aria-pressed", draft[slot] === value);
      b.disabled =
        busy || (slot === "accessory" && !compatible(draft.cut, value));
    });
  }
  for (const b of $("presets").children) b.disabled = busy;
  $("save").disabled = busy || !dirty;
  $("reset").disabled = busy;
  $("message").textContent = active.trial
    ? "模拟成员 · 仅本页有效"
    : (dirty ? "待保存 · " : "") +
      (active.localWardrobe ? "保存在本机沙盒" : "保存在此浏览器");
}
function edit(revert = false) {
  dirty = true;
  reset = revert;
  controls();
  rebuild();
}
$("reset").onclick = () => {
  draft = defaultStyle(active);
  edit(true);
};
let rosterSignature;
function updateMembers() {
  const all = roster();
  const next = JSON.stringify(all.map((m) => [m.id, m.name]));
  if (next === rosterSignature) return;
  rosterSignature = next;
  $("members").replaceChildren(...all.map((m) => new Option(m.name, m.id)));
}
function select(a) {
  active = a;
  draft = active ? { ...currentStyle(active) } : null;
  dirty = false;
  reset = false;
  updateMembers();
  $("members").value = a?.id ?? "";
  controls();
  rebuild();
}
function mayLeave() {
  return !busy && (!dirty || confirm("放弃尚未保存的形象修改？"));
}
$("members").onchange = () => {
  if (mayLeave()) select(roster().find((a) => a.id === $("members").value));
  else $("members").value = active.id;
};
$("add").onclick = () => {
  if (!mayLeave()) return;
  const n = examples.length + 1;
  const a = {
    id: "trial:" + n,
    name: "模拟成员 " + n,
    work: [],
    blocked: [],
    state: "idle",
    trial: true,
    localWardrobe: true,
  };
  examples.push(a);
  select(a);
};
$("clear").onclick = () => {
  if (!mayLeave()) return;
  examples = [];
  select(active.trial ? agents[0] : active);
};
$("editor").onsubmit = async (e) => {
  e.preventDefault();
  if (!active || busy || !dirty) return;
  const target = active,
    style = reset ? null : { ...draft };
  busy = true;
  controls();
  let success = false;
  try {
    if (target.trial) target.style = style;
    else if (target.localWardrobe) {
      const res = await fetch("/api/local-portrait", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: target.id, style }),
      });
      if (!res.ok) throw Error();
      const member = agents.find((a) => a.id === target.id);
      if (member) member.style = style;
    } else if (reset) localStorage.removeItem(styleKey(target));
    else localStorage.setItem(styleKey(target), JSON.stringify(style));
    success = true;
  } catch {
    success = false;
  } finally {
    busy = false;
    if (active?.id === target.id && success) select(active);
    else controls();
    $("message").textContent = success
      ? target.trial
        ? "已应用到模拟成员，仅本页有效"
        : "已保存 · " + target.name
      : "未保存，请检查连接或浏览器存储";
  }
};
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
};
let initial = true,
  scope = "";
function connection() {
  $("connection").textContent = connected
    ? scope + (stale ? " · 快照过期" : "") + " · " + agents.length + " 人"
    : "连接中断，等待重连";
}
const events = new EventSource("/api/events");
events.onerror = () => {
  connected = false;
  connection();
};
events.onmessage = (e) => {
  const data = JSON.parse(e.data);
  agents = data.agents
    .slice()
    .sort(
      (a, b) =>
        (a.portrait ?? 6) - (b.portrait ?? 6) || a.id.localeCompare(b.id),
    );
  scope = data.sandbox ? "atm-sandbox" : data.demo ? "演示" : "当前工作区";
  stale = data.stale;
  connected = true;
  connection();
  let id = active?.id;
  if (initial) {
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch {
      id = undefined;
    }
  }
  initial = false;
  const member = roster().find((a) => a.id === id);
  if (!member || !dirty) select(member ?? agents[0]);
  else {
    active = member;
    updateMembers();
    $("members").value = member.id;
    rebuild();
  }
};
