import { renderLoop } from "./render-loop.js";
import { carpet, decorate, personalize, photos } from "./lifestyle.js";
import { adaptiveQuality, renderQuality } from "./render-quality.js";
import { localizeDemo } from "./demo-language.js";
import { language, tr } from "./i18n.js";
import { workshop } from "./workshop.js";
import { voiceProfile, setTone, setSpeaker, availableSpeech, speakLine, stopLine } from "./voice.js";
import { speakers } from "./voice-lines.js";
import { openDesk, setDeskScene, workspaceOffline, workspaceStatus, preferenceKey, reloadWorkspace } from "./workspace.js";
import {
  characters,
  characterRegistry,
  characterProfile,
} from "./characters.js";
import { teamRooms, teamSpace } from "./team-space.js";
import { icon, settings } from "./coastal-ui.js";
import { ground } from "./bay.js";
import { roundtable } from "./roundtable.js";
import { followUp } from "./follow-up.js";
import { noticePortrait } from "./notice-portrait.js";
import { briefings } from "./briefings.js";
import { skyControls } from "./climate.js";
import { dialogueView } from "./dialogue-view.js";
import { conversation } from "./conversation.js";
import { villaPicking } from "./picking.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { photoStudio, pose, accessories } from "./portrait.js";
import * as T from "three";
import { villaCapacity } from "./walk.js";
import { routines, labels as places } from "./villa-life.js";
import { socialControls } from "./social.js";
import { sunHat } from "./visitor-body.js";
import { walkControls } from "./walk-controls.js";
import { coast, seated } from "./coast.js";
import { fitting, samples } from "./fitting.js";
import {
  figure,
  animate,
  lightStatus,
  signal,
  deskFurniture,
  shapes,
} from "./island.js";
import {
  visitorProfile,
  currentStyle,
  defaultStyle,
  styleKey,
  labels,
  founders,
  choices,
  compatible,
} from "./cast.js";

const bindCharacters = characterRegistry();

const $ = (id) => document.getElementById(id);
const host = $("viewport");
const homeView = document.documentElement.classList.contains("home");
const panel = $("officePanel");
if (!homeView) $("seatGroups").after($("villaTools"));
document
  .querySelector(homeView ? ".studioLink" : "#studioLink")
  .setAttribute("aria-current", "page");
const bindPreferences = settings(true);
if (homeView) {
  const section = $("characterMode").closest("section");
  const prefs = document.createElement("fieldset");
  prefs.id = "memberPreferences";
  prefs.innerHTML = ("<legend>" + tr("成员与工位") + "</legend>");
  $("myLook").hidden = $("contactTools").hidden = true;
  for (const node of [
    $("memberRow"),
    $("identity"),
    $("layout"),
    $("trial"),
  ]) {
    for (const b of node.querySelectorAll("button")) b.type = "button";
    prefs.append(node);
  }
  section.append(prefs);
}
const directory = document.createElement("section");
const memberPanel = homeView ? panel : directory;
memberPanel.popover = "auto";
memberPanel.setAttribute("aria-label", tr("员工列表"));
directory.id = "directory";
directory.innerHTML = `<h2>${tr("员工列表")} <small id="memberCount"></small></h2>
    <input id="memberSearch" type="search" autocomplete="off" placeholder="${tr("搜索成员、角色或状态")}" aria-label="${tr("搜索员工")}">
    <div id="memberList"></div>`;
if (homeView) panel.prepend(directory);
else document.body.append(directory);
$("walkMembers").popoverTargetElement = memberPanel;
$("memberSearch").oninput = renderDirectory;
memberPanel.addEventListener("beforetoggle", (event) => {
  if (event.newState === "open" && walk.active) walk.forTalk();
});
function renderDirectory() {
  const query = $("memberSearch").value.trim().toLowerCase();
  const rows = roster().map((a) => [
    a.id,
    a.name,
    characters[a.characterId]?.name ?? "",
    signal(a)[0],
  ]);
  const list = $("memberList");
  const key = JSON.stringify([rows, query, active?.id]);
  if (key === directoryKey) return;
  directoryKey = key;
  const result = rows.filter(([, name, role, state]) =>
    [name, role, state].some((s) => s.toLowerCase().includes(query)),
  );
  $("memberCount").textContent = query
    ? result.length + " / " + rows.length
    : rows.length + tr(" 人");
  const offset =
    document.activeElement === $("memberSearch") ? 0 : list.scrollTop;
  list.replaceChildren(
    ...result.map(([id, name, role, state]) => {
      const b = button("", () => {
        const agent = roster().find((m) => m.id === id);
        if (!agent) return;
        memberPanel.hidePopover();
        if (!walk.active) select(agent);
        talk.open(id, undefined, undefined, true);
      });
      b.innerHTML =
        "<span></span><strong></strong><small></small><i aria-hidden='true'>›</i>";
      b.children[0].textContent = role || "·";
      b.children[1].textContent = name;
      b.children[2].textContent = state;
      b.title = name;
      b.dataset.member = id;
      b.dataset.state = state;
      if (active?.id === id) b.setAttribute("aria-current", "true");
      return b;
    }),
  );
  if (!result.length) list.textContent = query ? tr("没有匹配的员工") : tr("暂无成员");
  list.scrollTop = offset;
}
let directoryKey;
for (const args of [
  ["walk", "walk", tr("沉浸漫游 · I")],
  ["expand", "expand", tr("界面全屏")],
  ["walkExpand", "expand", tr("界面全屏")],
  ["panelToggle", "members", tr("员工列表")],
  ["briefs", "tasks", tr("任务管理")],
  ["gather", "meeting", tr("海景会议室")],
  ["studioMix", "radio", tr("潮汐电台 · M")],
  ["sceneSettings", "gear", tr("系统设置")],
  ["route", "route", tr("别墅入口 · 带路 G")],
  ["openWheel", "wheel", tr("系统轮盘 · X")],
  ["walkMembers", "members", tr("员工列表")],
  ["perspective", "camera", tr("第三人称 · V")],
  ["leave", "exit", tr("退出漫游 · I")],
  ["walkSettings", "gear", tr("系统设置")],
  ["soundButton", "radio", tr("潮汐电台 · M")],
])
  icon(...args);
function initRenderer() {
  try {
    return new T.WebGLRenderer({ antialias: true });
  } catch (error) {
    $("loadScene").textContent = tr("无法启动 3D 场景，请检查 WebGL 或前往看板。");
    throw error;
  }
}
const renderer = initRenderer();
const graphics = $("graphicsQuality");
const adaptive = adaptiveQuality();
let quality = renderQuality(graphics.value);
renderer.setPixelRatio(Math.min(devicePixelRatio, quality.pixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const canvas = renderer.domElement;
host.append(canvas);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(34, 1, 0.05, 150);
// Keep stable references for controls, but do not build the coast, furniture
// or navigation mesh when opening a portrait or a fitting-room bookmark.
const house = new T.Group(),
  plan = {};
let villa, playback;
function ensureVilla() {
  if (villa) return;
  villa = coast(scene, house, plan);
  carpet(house);
  if (playback) villa.play(...playback);
}
if (homeView) ensureVilla();
const orbit = new OrbitControls(camera, canvas);
orbit.enabled = false;
orbit.screenSpacePanning = false;
orbit.minPolarAngle = 0.015;
orbit.maxPolarAngle = Math.PI / 2 - 0.02;
orbit.maxTargetRadius = 35;
orbit.cursor.set(0, 1.35, 0);
orbit.addEventListener("change", () => {
  invalidate = true;
});
// Fullscreen belongs to the document. Walking only changes the scene layout.
const root = document.documentElement;
let fallback = false;
const nativeHost = window.frameElement?.id === "tideView" ? parent : window;
const nativeWindow = nativeHost.webkit?.messageHandlers?.tideWindow;
const fullscreen = () => nativeWindow ? !!nativeHost.tideFullscreen : document.fullscreenElement === root;
if (nativeWindow) {
  window.addEventListener("tidenest-window", syncFullscreen);
  syncFullscreen();
}
function syncFullscreen() {
  const on = fullscreen() || fallback;
  for (const id of ["expand", "walkExpand"]) {
    $(id).setAttribute("aria-pressed", String(on));
    icon(id, on ? "shrink" : "expand", on ? tr("退出全屏") : tr("界面全屏"));
  }
  host.classList.toggle("expanded", on || host.classList.contains("walking"));
  if (!homeView) {
    if (on) host.append($("villaTools"));
    else $("seatGroups").after($("villaTools"));
  }
}
// A short Escape belongs to the active dialog, popover or walk controls.
// Leave the browser's emergency long press and OS shortcuts intact.
document.addEventListener("fullscreenchange", async () => {
  syncFullscreen();
  if (!fullscreen()) {
    navigator.keyboard?.unlock?.();
    return;
  }
  try {
    await navigator.keyboard.lock(["Escape"]);
  } catch {
    // Permission denied. Keep the game layout without competing for Escape.
    if (!fullscreen()) return;
    fallback = true;
    try {
      await document.exitFullscreen();
    } catch {
      fallback = !fullscreen();
    }
    syncFullscreen();
  }
});
async function toggleFullscreen() {
  if (nativeWindow) {
    await nativeWindow.postMessage({action:"fullscreen"}).catch(() => {});
    return;
  }
  if (fallback) fallback = false;
  else if (fullscreen()) {
    try {
      await document.exitFullscreen();
    } catch {
      /* Browser already exited. */
    }
  } else if (!navigator.keyboard?.lock) {
    fallback = true;
  } else {
    try {
      await root.requestFullscreen();
    } catch {
      // Embedded or unsupported browsers can still fill the available viewport.
      fallback = true;
    }
  }
  syncFullscreen();
}
$("expand").onclick = $("walkExpand").onclick = toggleFullscreen;
// Repeated keydowns from a held Escape must not dismiss nested panels.
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && e.repeat && (fullscreen() || fallback)) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}, true);
const studio = photoStudio();
const studioLights = studio.children
  .filter((o) => o.isLight)
  .map((o) => [o, o.intensity]);
// Composite only the denoised contact shading over the native antialiased image.
const ao = renderer.extensions.has("EXT_color_buffer_float")
  ? new GTAOPass(
      scene,
      camera,
      1,
      1,
      undefined,
      { samples: 16, scale: 1.18, distanceExponent: 1.8 },
      { samples: 12, radius: 5 },
    )
  : null;
if (ao) ao.output = GTAOPass.OUTPUT.Off;
function renderView(world) {
  // Camera movement alone does not change the sun's shadow map.
  renderer.shadowMap.autoUpdate = !inVilla();
  if (world === studio && alternative) {
    // Keep the warm backdrop, but match the soft light in the VRM fitting room.
    for (const [light, intensity] of studioLights)
      light.intensity = light.isHemisphereLight ? 0.94 : intensity * 0.46;
    try {
      renderer.render(world, camera);
    } finally {
      for (const [light, intensity] of studioLights)
        light.intensity = intensity;
    }
    return;
  }
  renderer.render(world, camera);
  if (!ao || !quality.aoWidth || walk.active || window.tideWindowMode === "mini") return;
  const skip = [];
  world.traverseVisible((obj) => {
    if (obj.material?.transparent) {
      obj.visible = false;
      skip.push(obj);
    }
  });
  ao.scene = world;
  const previous = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  try {
    ao.render(renderer);
    const blend = ao.blendMaterial;
    blend.uniforms.intensity.value = mode === "house" ? 0.67 : 0.49;
    blend.uniforms.tDiffuse.value = ao.pdRenderTarget.texture;
    ao.renderPass(renderer, blend, null);
  } finally {
    renderer.shadowMap.autoUpdate = previous;
    for (const o of skip) o.visible = true;
  }
}
const people = new T.Group();
scene.add(people);
let agents = [],
  examples = [],
  active,
  draft,
  dirty = false,
  reset = false,
  mode = homeView ? "house" : "one",
  actors = [],
  yaw = -0.26,
  drag,
  connected = false,
  stale = false,
  busy = false;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let invalidate = true;
const room = homeView
  ? null
  : fitting({
      change: view,
      apply(id) {
        if (!active || busy || dirty || active === visitorProfile) return;
        const saved = bindCharacters.assign(active, id);
        draft = { ...currentStyle(active) };
        $("dress").click();
        controls();
        if (!saved) $("identityHint").textContent = tr("角色仅本页有效");
      },
      invalidate: () => (invalidate = true),
      reduce,
    });
if (room) {
  mode = room.mode;
  yaw = mode === "one" ? -0.26 : 0;
  icon("resetPose", "reset", tr("重置镜头"));
  $("resetPose").onclick = () => {
    yaw = 0;
    size();
  };
}
const solo = () => !["team", "house"].includes(mode);
const roster = () => [...agents, ...examples];
const inVilla = () => mode === "house" || walk.active;
const life = routines(plan);
const skies = skyControls(
  () => villa?.climateModel,
  () => {
    renderer.shadowMap.needsUpdate = true;
    invalidate = true;
  },
);
const visitorStyle = () =>
  active === visitorProfile ? draft : currentStyle(visitorProfile);
const closeUp = dialogueView({
  host,
  renderer,
  scene,
  studio,
  people,
  actors: () => actors,
  inVilla,
  reduce,
  visitor: () => walk.visitorRoot,
  redraw: () => (invalidate = true),
  syncCast: refreshCast,
  resize: size,
});
let tasksEnabled = false;
const available = () => connected && !stale;
const assign = followUp({
  enabled: () => available() && tasksEnabled,
  roster,
  record: (...args) => meeting.created(...args),
});
let memberSnapshot = {};
workshop(() => memberSnapshot, available, assign);
const talk = conversation({
  snapshot: () => memberSnapshot,
  assign,
  quote: (...args) => meeting.quote(...args),
  view: closeUp,
  roster,
  available: () => connected && !stale,
  pause: () => walk.forTalk(),
});
$("contact").onclick = () => {
  if (homeView) panel.hidePopover();
  talk.open(
    active === visitorProfile ? undefined : active?.id,
    undefined,
    undefined,
    homeView,
  );
};
const rooms = teamRooms({ talk, pause: () => walk.forTalk(), available });
const castPool = () => alternative;
const portrait = noticePortrait(
  renderer,
  () => memberSnapshot.agents ?? [],
  castPool,
);
setDeskScene({
  portrait: (slot, agentId) => portrait(slot, { agentId, still: true }),
  locate(agentId) {
    if ($("reports").open) $("reports").close();
    return locateMember({agentId});
  },
  reply(agentId, detail) {
    const member = agents.find(a => a.id === agentId);
    if (member && $("dialogVoice").checked)
      void speakLine("teamDesk",member,"reply",{detail});
  },
  stop: () => stopLine("teamDesk"),
});
const teamButton = button(tr("团队总览"), () => {
  memberPanel.hidePopover();
  openDesk();
});
teamButton.id = "directoryTeam";
teamButton.hidden = true;
$("memberSearch").before(teamButton);
function locateMember(item) {
  const member = agents.find((a) => a.id === item.agentId);
  if (!member || !available()) return false;
  if (!walk.active && !dirty) {
    select(member);
    if (!inVilla()) view("house");
    const person = actors.find((v) => v.agent.id === member.id);
    if (person && host.clientWidth > 650) {
      const { x, z } = person.motion;
      // Offset the lens so the selected desk stays in the uncovered area.
      const offset =
        (442 * 15 * Math.tan((camera.fov * Math.PI) / 360)) /
        host.clientHeight;
      orbit.target.set(x + offset, 1.35, z);
      camera.position.set(x + offset, 10.35, z + 12);
      orbit.update();
    }
  }
  if (!item.issueId && !item.runId) return talk.open(member.id, undefined, undefined, true);
  return talk.inspect(member.id, {
    issueId: item.issueId,
    runId: item.runId,
  });
}
const reports = briefings({
  portrait,
  plan,
  open: talk.open,
  available,
  ping: (kind, item) => walk.notify(kind, item),
  locate: locateMember,
  pause: () => walk.forTalk(),
  redraw: () => (invalidate = true),
});
const social = socialControls({
  castPool,
  onTalk: reports.speak,
  plan,
  visitorStyle,
  onGrab: (v, kind) => walk.grab(v, kind),
  play: (...args) => walk.effect(...args),
  thirdView: () => walk.thirdView,
  scene,
  house,
  camera,
  canvas,
  getActors: () => actors,
  enabled: () => connected && !stale,
  reduce,
});
let previous,
  layoutChanged = false;
function openRoom(id) {
  if (id === "radio") $(walk.active ? "soundButton" : "studioMix").click();
  else if (id === "darts") walk.playDarts();
  else rooms.open(id);
}
const walk = walkControls({
  isFullscreen: () => fullscreen() || fallback,
  ensureVilla,
  castPool,
  portrait,
  onPlayback(track, progress) {
    playback = [track, progress];
    villa?.play(track, progress);
    invalidate = true;
  },
  openRoom,
  speak: reports.speak,
  simulate: reports.simulate,
  pick: (e) => picking.click(e),
  plan,
  canvas,
  host,
  camera,
  scene,
  house,
  actors: () => actors,
  visitorStyle,
  voiceAgent: (id) => id ? roster().find(a => a.id === id) : active,
  social,
  selected() {
    const index = actors.findIndex((v) => v.agent === active);
    if (index < 0) return null;
    const m = actors[index].motion;
    return {
      index,
      id: active.id,
      name: active.name,
      goal: m.goal,
      where: places[m.phase],
    };
  },
  enter() {
    previous = {
      focus: document.activeElement,
      target: orbit.target.clone(),
      position: camera.position.clone(),
      rotation: camera.rotation.clone(),
      width: host.clientWidth,
      height: host.clientHeight,
    };
    drag = undefined;
    syncFullscreen();
    size();
    rebuild();
  },
  exit() {
    syncFullscreen();
    size();
    if (
      host.clientWidth === previous.width &&
      host.clientHeight === previous.height
    ) {
      camera.position.copy(previous.position);
      camera.rotation.copy(previous.rotation);
      if (orbit.enabled) {
        orbit.target.copy(previous.target);
        orbit.update();
      }
    }
    rebuild();
    previous.focus?.focus({ preventScroll: true });
    previous = null;
  },
});
function renderBoard() {
  const display = meeting.session
    ? [
        meeting.session.title.replace(/\s+/g, " "),
        tr("发言 · ") + (meeting.speaker ?? tr("等待成员")),
      ]
    : topics;
  let zone = "Asia/Shanghai";
  try {
    const saved = localStorage.getItem("atm.coast.zone");
    if (["Asia/Shanghai", "UTC", "America/Sao_Paulo"].includes(saved))
      zone = saved;
  } catch {}
  const model = teamSpace(memberSnapshot, zone);
  rooms.sync(model);
  villa?.report(model, !available(), display);
}
const meeting = roundtable({
  actors: () => actors,
  available,
  assign,
  host,
  scene,
  renderer,
  reduce,
  prepare() {
    walk.forTalk();
    if (!inVilla()) view("house");
  },
  visitor: () => walk.visitorRoot,
  ask: (id, title) => talk.open(id, null, title),
  renderBoard,
  redraw: () => (invalidate = true),
});
const characterMode = $("characterMode"),
  characterStatus = $("characterStatus");
let alternative,
  castRevision = 0;
function castState(state, note = "") {
  const resize = host.dataset.characters !== state;
  host.dataset.characters = state;
  host.setAttribute("aria-busy", String(state === "loading"));
  characterStatus.textContent = note;
  if (resize && state !== "loading" && !inVilla() && !closeUp.active) size();
  renderer.shadowMap.needsUpdate = true;
  invalidate = true;
}
async function refreshCast() {
  const revision = ++castRevision;
  const current = () => revision === castRevision;
  syncIdentity();
  if (characterMode.value !== "vrm") {
    alternative?.dispose();
    alternative = null;
    castState("q");
    return;
  }
  const loading = () => castState("loading", tr("正在加载角色造型…"));
  try {
    if (!alternative) {
      loading();
      const { createCast } = await import("./villa-cast.js");
      if (!current()) return;
      alternative = createCast((model) =>
        renderer.compileAsync(model, camera, inVilla() ? scene : studio),
      );
    }
    const visible = closeUp.remote ? [...actors, closeUp.remote] : actors;
    const keys = inVilla()
      ? undefined
      : visible.map((v) => v.agent.characterId);
    const pending = alternative.prepare(keys, current);
    if (pending) {
      loading();
      await pending;
      if (!current()) return;
    }
    alternative.sync(visible);
    castState("vrm", tr("已启用二次元造型"));
  } catch (error) {
    if (!current()) return;
    console.warn(tr("二次元角色加载失败"), error);
    // Network errors must not overwrite the user's preference in other tabs.
    characterMode.value = "q";
    refreshCast();
    characterStatus.textContent =
      tr("造型加载失败，本页暂用 Q 版。可再次选择重试。");
  }
}
characterMode.addEventListener("change", refreshCast);
const syncPersonal = personalize({
  selected: () => active,
  look: () => draft,
  tryOn: (style) => { draft = style; edit(); },
  refresh: () => {
    if (inVilla() || mode === "desk") for (const v of actors) decorate(v, v.agent);
    renderer.shadowMap.needsUpdate = invalidate = true;
  },
});
const capturePhoto = photos(() => {
  if (walk.playingDarts || social.stage || closeUp.active || meeting.session || host.dataset.characters === "loading") return false;
  $("mix").close();
  if (walk.active) walk.forTalk();
  invalidate = true;
  return true;
});
$("carpetColor").addEventListener("change", () => {
  carpet(house);
  invalidate = true;
});
bindPreferences();
quality = renderQuality(graphics.value);
// A review link previews this tab only. User selections still persist.
if (
  homeView &&
  new URLSearchParams(location.search).get("characters") === "vrm"
) {
  characterMode.value = "vrm";
  characterMode.addEventListener(
    "change",
    () => {
      const url = new URL(location.href);
      url.searchParams.delete("characters");
      history.replaceState(history.state, "", url);
    },
    { once: true },
  );
}
for (const id of ["walkSky", "walkSettings", "soundButton"])
  $(id).addEventListener("click", () => walk.forTalk());
const picking = villaPicking({
  openRoom,
  host,
  scene,
  camera,
  canvas,
  walk,
  actors: () => (room?.sample ? [] : actors),
  inVilla,
  solo,
  talk: (id, side) => reports.speak(id, undefined, side),
  redraw: () => (invalidate = true),
});
graphics.addEventListener("change", () => {
  quality = graphics.value === "auto" ? adaptive.restart() : renderQuality(graphics.value);
  resizeBuffer(true);
  renderer.shadowMap.needsUpdate = invalidate = true;
});
// A change in rendering cost must never reset the user's orbit or zoom.
function resizeBuffer(qualityChanged = false) {
  const w = host.clientWidth,
    h = host.clientHeight;
  const ratio = Math.min(devicePixelRatio, window.tideWindowMode === "mini" ? 1 : quality.pixelRatio);
  if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
  // Changing lenses must not clear or reallocate an unchanged drawing buffer.
  const resized =
    canvas.width !== Math.floor(w * renderer.getPixelRatio()) ||
    canvas.height !== Math.floor(h * renderer.getPixelRatio());
  if (resized) renderer.setSize(w, h);
  if (ao) {
    const scale = window.tideWindowMode === "mini" ? 0 : Math.min(ratio, quality.aoWidth / Math.max(w, h));
    if (resized || qualityChanged)
      ao.setSize(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
  }
}
function size() {
  const w = host.clientWidth,
    h = host.clientHeight;
  resizeBuffer();
  if (ao) {
    ao.updateGtaoMaterial(
      mode === "house"
        ? { radius: 1.24, thickness: 1.29 }
        : { radius: 0.192, thickness: 0.207 },
    );
  }
  const aspect = w / h;
  const span = Math.max(0.25, aspect);
  const fit = Math.max(1, 1 + (620 - h) / 950);
  camera.fov = walk.active ? 68 : 34;
  camera.far =
    mode === "house" && !walk.active ? Math.max(150, 67 / span + 70) : 150;
  camera.clearViewOffset();
  camera.aspect = aspect;
  if (!inVilla()) {
    const offset = Math.min(62, h * 0.14);
    camera.setViewOffset(w, h, 0, -offset, w, h);
  }
  camera.updateProjectionMatrix();
  orbit.enabled = mode === "house" && !walk.active;
  if (walk.active) {
    scene.fog.near = 20;
    scene.fog.far = 74;
  } else if (mode === "house") {
    // Tall screens benefit from a closer view of the desks and name tags.
    const width = homeView
      ? T.MathUtils.lerp(46, 67, T.MathUtils.smoothstep(span, 0.55, 1.2))
      : 67;
    const distance = Math.max(42, width / span);
    camera.position.set(0, distance * 0.58 + 1.35, distance * 0.815);
    orbit.minDistance = 3;
    orbit.maxDistance = distance * 1.28;
    orbit.target.set(0, 1.35, 0);
    orbit.update();
    scene.fog.near = distance + 6;
    scene.fog.far = distance + 55;
  } else if (mode === "desk") {
    const d = Math.max(4.56 * fit, 3.85 / span);
    camera.position.set(d * 0.76, 1.05 + d * 0.29, d * 0.65);
    camera.lookAt(0, 1.03, 0.31);
  } else if (mode === "face" || mode === "talk") {
    const d = alternative
      ? Math.max(1.42 * fit, 1.08 / span)
      : Math.max(2.54 * fit, 2.27 / span);
    camera.position.set(0, 1.68, d);
    camera.lookAt(0, 1.59, 0);
  } else {
    const distance = solo()
      ? alternative
        ? Math.max(4.36 * fit, 2.59 / span)
        : Math.max(5.31 * fit, 2.84 / span)
      : Math.max(5.6, (room?.sample ? 15.35 : 11.92) / span);
    camera.position.set(0, 1.12 + distance * 0.029, distance);
    camera.lookAt(0, alternative ? 0.94 : 1.01, 0);
  }
  invalidate = true;
}
// WebKit reports native window modes independently of DOM resize events.
// Keep the user's orbit and quality preference when docking the Mac window.
window.addEventListener("tidenest-window", () => {
  if (window.tideWindowMode === "hidden") return;
  resizeBuffer(true);
  renderer.shadowMap.needsUpdate = invalidate = true;
});
new ResizeObserver(() => {
  if (closeUp.active || meeting.session) {
    invalidate = true;
    return;
  }
  if (
    canvas.clientWidth !== host.clientWidth ||
    canvas.clientHeight !== host.clientHeight
  ) {
    const preserve = window.tideWindowMode && orbit.enabled && !walk.active;
    const position = preserve && camera.position.clone();
    const target = preserve && orbit.target.clone();
    size();
    if (preserve && orbit.enabled) {
      camera.position.copy(position);
      orbit.target.copy(target);
      orbit.maxDistance = Math.max(orbit.maxDistance, position.distanceTo(target));
      orbit.update();
    }
  }
}).observe(host);
const capacity = $("capacity");
try {
  const saved = localStorage.getItem("atm.villa.capacity");
  if (["8", "12", "20"].includes(saved)) capacity.value = saved;
} catch {}
capacity.onchange = () => {
  try {
    localStorage.setItem("atm.villa.capacity", capacity.value);
  } catch {}
  rebuild();
};
function rebuild() {
  renderer.shadowMap.needsUpdate = true;
  const previousActors = actors;
  people.clear();
  (inVilla() ? scene : studio).add(people);
  actors = [];
  house.visible = inVilla();
  skies.enter(inVilla());
  if (villa)
    house.getObjectByName("canopy").visible = walk.active && !walk.inspecting;
  const preview = !inVilla() && room?.sample;
  const all = preview ? samples : roster();
  const limit = preview
    ? all.length
    : inVilla()
      ? Math.min(Number(capacity.value), villaCapacity)
      : 6;
  const start = Math.max(0, Math.floor(all.indexOf(active) / limit) * limit);
  const groups = $("seatGroups");
  groups.replaceChildren();
  if (!walk.active && mode === "house" && all.length > limit) {
    for (let i = 0; i < all.length; i += limit) {
      const members = all.slice(i, i + limit);
      const b = button(language === "zh" ? "第 " + (i / limit + 1) + " 组" : "Group " + (i / limit + 1), () => {
        if (i !== start && mayLeave()) select(members[0]);
      });
      b.title = members.map((a) => a.name).join("、");
      b.setAttribute("aria-pressed", i === start);
      b.disabled = busy;
      groups.append(b);
    }
  }
  const group =
    !walk.active && solo()
      ? preview || active
        ? [preview || active]
        : []
      : all.slice(start, start + limit);
  if (inVilla()) {
    if (villa.furnish(group.length)) {
      walk.layoutChanged();
      layoutChanged = true;
    }
    renderBoard();
  }
  for (const [i, a] of group.entries()) {
    const style = preview
      ? defaultStyle(a)
      : a === active
        ? draft
        : currentStyle(a);
    let v;
    if (inVilla()) {
      const old = previousActors[i];
      const key = JSON.stringify([a.id, style]);
      if (old?.stationKey === key) {
        v = old;
        people.add(v.root.parent, v.body);
      } else {
        v = seated(people, a, i, style);
        v.stationKey = key;
        if (old?.agent.id === a.id && old.stationKey) v.motion = old.motion;
      }
      lightStatus(v, signal(a)[1]);
    } else {
      const key = JSON.stringify([
        a.id,
        style,
        mode === "desk" || mode === "talk" ? mode : "standing",
      ]);
      const existing = previousActors.find((old) => old.previewKey === key);
      const root = existing?.body.parent ?? new T.Group();
      root.position.set((i - (group.length - 1) / 2) * 1.127, 0, 0);
      people.add(root);
      if (existing) {
        existing.agent = a;
        existing.studioMode = mode;
        actors.push(existing);
        continue;
      }
      v = figure(root, a.id, style, true);
      v.previewKey = key;
      if (mode === "desk") {
        Object.assign(
          v,
          deskFurniture(root, { id: a.id, side: 1, x: 0, z: 0 }),
        );
        shapes.soft(v.root, 0xf2c487, 0, 0.68, -0.67, 1.49, 0.12, 0.99);
        shapes.soft(v.root, 0xe8b884, 0, 0.32, -0.72, 1.1, 0.65, 0.66);
      } else if (mode !== "talk") accessories(v, style);
      if (a === visitorProfile) sunHat(v, style);
      v.motion = {
        stand: mode === "desk" ? 0 : 1,
        phase: mode === "desk" ? "desk" : "pose",
        yaw: Math.PI + yaw,
        x: 0,
        z: 0,
        stride: 0,
      };
    }
    if (inVilla() || mode === "desk") decorate(v, a);
    v.studioMode = inVilla() ? null : mode;
    v.style = style;
    v.agent = a;
    actors.push(v);
  }
  $("title").textContent = solo()
    ? (preview?.name ?? active?.name ?? tr("暂无成员"))
    : (mode === "team"
        ? preview
          ? tr("角色合影")
          : tr("团队合影")
        : tr("海滨别墅 · ") + group.length + tr(" 人")) +
      (all.length > limit
        ? "　" + (start / limit + 1) + " / " + Math.ceil(all.length / limit)
        : "");
  $("tip").textContent =
    mode === "house"
      ? all.length > limit
        ? tr("单击看详情 · 双击面对面 · 选人换组")
        : tr("单击看详情 · 双击面对面 · 双击空白复位")
      : mode === "talk"
        ? tr("移动鼠标引导视线")
        : tr("按住拖动旋转 · 双击复位");
  refreshCast();
  host.dataset.count = String(actors.length);
  host.dataset.view = walk.active ? "walk" : mode;
  invalidate = true;
}
function view(next) {
  if (next === "house") ensureVilla();
  room?.enter(next);
  mode = next;
  yaw = next === "one" ? -0.26 : 0;
  for (const b of host.querySelectorAll("nav button[data-view]"))
    b.setAttribute("aria-pressed", b.dataset.view === mode);
  size();
  rebuild();
}
for (const b of host.querySelectorAll("nav button[data-view]")) {
  b.setAttribute("aria-pressed", b.dataset.view === mode);
  b.onclick = () => view(b.dataset.view);
}
canvas.onpointerdown = (e) => {
  if (inVilla() || mode === "talk") return;
  drag = e.clientX;
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointerleave = () => {
  if (room) {
    room.aim.x = room.aim.y = 0;
  }
};
canvas.onpointermove = (e) => {
  if (mode === "talk" && !inVilla()) {
    room.aim.x = (e.offsetX * 2) / host.clientWidth - 1;
    room.aim.y = (e.offsetY * 2) / host.clientHeight - 1;
  }
  if (drag === undefined) return;
  yaw += (e.clientX - drag) * 0.012;
  drag = e.clientX;
  invalidate = true;
};
canvas.onlostpointercapture = () => (drag = undefined);
canvas.ondblclick = () => {
  if (walk.active || $("talk").open || picking.memberClick) return;
  if (mode === "house") return size();
  yaw = 0;
  invalidate = true;
};
let last = 0,
  lastShadow = 0;
const focusPoint = new T.Vector3();
renderLoop(renderer, (ms) => {
  if (walk.playingDarts) {
    if (!document.hidden) walk.renderDarts(ms, renderer);
    invalidate = true;
    return;
  }
  const previewing = !inVilla() && !closeUp.active;
  const still = previewing ? room.paused : reduce.matches;
  const overview = !previewing && !walk.active && !closeUp.active && !meeting.session && !social.stage && !social.menu;
  const background = overview && !document.hasFocus();
  const normal = background ? 110 : overview ? quality.idleInterval : 32;
  const interval = overview && window.tideWindowMode === "mini" ? Math.max(normal, 66) : normal;
  if (
    document.hidden ||
    host.dataset.characters === "loading" ||
    (!invalidate &&
      ((still &&
        !walk.moving &&
        !(inVilla() && actors.some((v) => v.motion.returning))) ||
        ms - last < interval))
  )
    return;
  if (graphics.value === "auto") {
    const next = adaptive.sample(ms, overview && !background && !still && window.tideWindowMode !== "mini");
    if (next) {
      quality = next;
      resizeBuffer(true);
      renderer.shadowMap.needsUpdate = true;
    }
  }
  const dt = Math.min(0.12, (ms - last) / 1000);
  if (
    inVilla() &&
    !closeUp.active &&
    !walk.inspecting &&
    !social.menu &&
    !social.stage
  ) {
    life.update(actors, meeting.session ? [meeting.session] : meetings, dt, {
      reduced: reduce.matches,
      layout: layoutChanged,
      wet: skies.wet,
      report: reports.update(
        actors,
        meeting.session ? null : walk.position,
        available() && !walk.carriedId,
        meetings,
      ),
      stale: stale || !connected,
      focus: walk.carriedId ?? social.focus ?? walk.seeking,
    });
    layoutChanged = false;
  }
  walk.update(ms);
  if (inVilla())
    villa.update(
      reduce.matches ? 0 : ms / 1000,
      walk.active ? walk.position : null,
      actors.filter((v) => v.motion.phase === "walk").map((v) => v.motion),
    );
  if (inVilla() && !reduce.matches && ms - lastShadow >= quality.shadowInterval) {
    renderer.shadowMap.needsUpdate = true;
    lastShadow = ms;
  }
  last = ms;
  invalidate = false;
  const time = previewing ? room.frame(dt) : still ? 1 : ms / 1000;
  for (const v of actors) {
    if (!inVilla()) {
      v.motion.yaw = Math.PI + yaw;
      if (mode === "desk") v.root.rotation.y = v.motion.yaw;
    }
    animate(v, time, still ? 0 : 1 / 30);
    if (inVilla()) v.body.position.y += ground(v.motion.z, v.motion.x);
    else if (!v.cast && mode !== "desk" && mode !== "talk") pose(v);
  }
  if (inVilla() && !closeUp.active) {
    social.update(walk.canGreet, dt);
    villa.swivelChairs(actors);
  }
  // Sample the shared rig only after gestures and facial cues have settled.
  for (const v of actors) {
    if (previewing && mode === "talk") room.rehearse(v);
    else if (!closeUp.active || v.agent.id !== closeUp.memberId)
      v.cast?.pose(time);
    if (previewing && (mode === "talk" || mode === "face")) {
      (v.cast?.head ?? v.head).getWorldPosition(focusPoint);
      camera.position.y = focusPoint.y + 0.07;
      camera.lookAt(0, focusPoint.y + (v.cast?.key === "yuki" ? 0.045 : 0), 0);
    }
    v.alignHand?.();
    v.alignHand = undefined;
  }
  if (closeUp.active) {
    closeUp.draw(ms);
    return;
  }
  if (meeting.session) {
    meeting.draw(ms);
    return;
  }
  const stage = social.stage;
  picking.frame(!stage && !walk.inspecting && !social.menu, walk.carriedId);
  if (stage) stage.render(renderer, walk.visitorRoot);
  else {
    const held = walk.carriedId;
    const actor = held && actors.find((v) => v.agent.id === held);
    const visible = actor?.body.visible;
    if (actor) actor.body.visible = false;
    try {
      renderView(inVilla() ? scene : studio);
      capturePhoto(canvas);
    } finally {
      if (actor) actor.body.visible = visible;
    }
  }
}, () => {
  invalidate = true;
  last = performance.now();
});
function button(text, onclick) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.onclick = onclick;
  return b;
}
const names = {
  face: tr("脸型"),
  expression: tr("表情"),
  cut: tr("发型"),
  hair: tr("发色"),
  skin: tr("肤色"),
  outfit: tr("服装"),
  cloth: tr("上衣"),
  pants: tr("下装"),
  accessory: tr("配饰"),
  accent: tr("点缀色"),
};
const options = { ...choices, accessory: [...choices.accessory, "straw"] };
for (const [slot, name] of Object.entries(names)) {
  const field = document.createElement("fieldset"),
    legend = document.createElement("legend"),
    list = document.createElement("div");
  legend.textContent = name;
  list.id = slot;
  for (const value of options[slot]) {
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
function syncIdentity() {
  syncPersonal();
  room?.sync(
    active,
    characterMode.value === "vrm",
    busy || dirty,
    active === visitorProfile,
  );
  const visible = (homeView || !room.sample) && !!active;
  $("identity").hidden = !visible;
  $("editor").hidden = homeView || !visible || characterMode.value === "vrm";
  if (!visible) return;
  $("characterPreset").disabled = busy || dirty || active === visitorProfile;
  $("characterPreset").value = active.characterId;
  $("toneRow").hidden = active === visitorProfile || active.trial;
  $("speakerRow").hidden = $("toneRow").hidden;
  const profile = voiceProfile(active.id);
  $("memberTone").value = profile.tone;
  $("memberSpeaker").value = profile.speaker;
  $("identityHint").textContent =
    dirty && characterMode.value === "vrm"
      ? tr("Q 版装扮尚未保存，请在系统设置切回 Q 版继续编辑。")
      : active === visitorProfile
        ? tr("漫游主角为岚。Q 版可单独搭配服装。")
        : active.trial
          ? tr("模拟成员 · 仅本页有效")
          : dirty
            ? tr("保存或重置当前装扮后再换角色。")
            : tr("角色和语气自动保存在本机。Q 版优先使用已保存的装扮。");
}
for (const [id, c] of Object.entries(characters)) {
  $("memberSpeaker").add(new Option(c.name + " · " + tr(speakers[id][2]), id));
  $("characterPreset").add(
    new Option(c.name + " · " + (c.gender === "female" ? tr("女") : tr("男")), id),
  );
}
$("characterPreset").onchange = () => {
  if (!active || active === visitorProfile || busy || dirty) return;
  const saved = bindCharacters.assign(active, $("characterPreset").value);
  select(active);
  if (!saved) $("identityHint").textContent = tr("角色仅本页有效");
};
$("memberTone").onchange = () => {
  try {
    setTone(active.id, $("memberTone").value);
    $("identityHint").textContent = tr("语气已保存，点试听查看效果。");
  } catch {
    $("memberTone").value = voiceProfile(active.id).tone;
    $("identityHint").textContent = tr("本机存储不可用，语气未保存");
  }
};
$("memberSpeaker").onchange = () => {
  if (!active || active.trial || active === visitorProfile) return;
  stopLine();
  try {
    setSpeaker(active.id, $("memberSpeaker").value);
    $("identityHint").textContent = tr("音色已保存，两种画风共用。");
  } catch {
    $("memberSpeaker").value = voiceProfile(active.id).speaker;
    $("identityHint").textContent = tr("本机存储不可用，音色未保存。");
  }
};
$("previewSpeaker").onclick = async () => {
  if (!active) return;
  $("voiceStatus").textContent = "";
  await speakLine("preview", active, "wave", {preview:true});
  $("identityHint").textContent = $("voiceStatus").textContent || tr("请检查角色音量。");
};

function controls() {
  syncIdentity();
  renderDirectory();
  $("clear").hidden = !examples.length;
  $("myLook").disabled = busy;
  $("add").disabled = busy || examples.length >= 36;
  $("members").disabled = busy || !active;
  $("contact").disabled = busy || !roster().length;
  $("contact").textContent = homeView
    ? tr("查看成员详情")
    : active === visitorProfile
      ? tr("选择成员对话")
      : tr("与所选成员对话");
  $("clear").disabled = busy;
  if (homeView || !active) return;
  for (const slot of Object.keys(choices)) {
    [...$(slot).children].forEach((b, i) => {
      const value = options[slot][i];
      if (value === "straw") b.hidden = active !== visitorProfile;
      b.setAttribute("aria-pressed", draft[slot] === value);
      b.disabled =
        busy || (slot === "accessory" && !compatible(draft.cut, value));
    });
  }
  for (const b of $("presets").children) b.disabled = busy;
  $("wearLook").disabled = $("keepLook").disabled = busy || !!active.trial;
  $("save").disabled = busy || !dirty;
  $("reset").disabled = busy;
  const profile = characterProfile(active);
  $("message").textContent = active.trial
    ? tr("模拟成员 · 仅本页有效")
    : (profile ? profile.name + " · " : "") +
      (dirty ? tr("待保存 · ") : "") +
      (active.localWardrobe ? tr("保存在本机沙盒") : tr("保存在此浏览器"));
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
  $("members").replaceChildren(
    ...(homeView ? all : [...all, visitorProfile]).map(
      (m) => new Option(m.name, m.id),
    ),
  );
}
function select(a) {
  active = a;
  draft = active ? { ...currentStyle(active) } : null;
  dirty = false;
  reset = false;
  updateMembers();
  $("members").value = a?.id ?? "";
  if (homeView)
    $("studioLink").href =
      "/villa.html" + (a ? "#" + encodeURIComponent(a.id) : "");
  controls();
  rebuild();
}
function mayLeave() {
  return !busy && (!dirty || confirm(tr("放弃尚未保存的形象修改？")));
}
$("members").onchange = () => {
  if (mayLeave())
    select(
      [...roster(), visitorProfile].find((a) => a.id === $("members").value),
    );
  else $("members").value = active.id;
};
$("myLook").onclick = () => {
  if (active !== visitorProfile) {
    if (!mayLeave()) return;
    select(visitorProfile);
  }
  view("one");
};
$("add").onclick = () => {
  if (!mayLeave()) return;
  const n = examples.length + 1;
  const a = {
    id: "trial:" + n,
    name: tr("模拟成员 ") + n,
    work: [],
    blocked: [],
    state: "idle",
    trial: true,
    localWardrobe: true,
  };
  examples.push(a);
  bindCharacters(roster());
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
        ? tr("已应用到模拟成员，仅本页有效")
        : tr("已保存 · ") + target.name
      : tr("未保存，请检查连接或浏览器存储");
  }
};
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
};
let meetings = [],
  topics = [],
  initial = true,
  scope = "";
function connection() {
  $("connection").classList.toggle("offline", !connected || !!stale);
  $("connection").textContent = connected
    ? scope + (stale ? tr(" · 快照过期") : "") + " · " + agents.length + tr(" 人")
    : tr("连接中断，等待重连");
}
window.addEventListener("storage", (e) => {
  if (
    e.key?.startsWith("atm.character.v1.") &&
    Object.hasOwn(characters, e.newValue)
  ) {
    const agent = roster().find((a) => preferenceKey("atm.character.v1.",a.id) === e.key);
    if (agent) {
      bindCharacters.assign(agent, e.newValue, false);
      if (!dirty && active === agent) select(active);
      else rebuild();
    }
  }
  if (e.key === "atm.coast.zone" && inVilla()) {
    renderBoard();
    invalidate = true;
  }
});
const events = new EventSource("/api/events");
events.addEventListener?.("workspace", reloadWorkspace);
events.onerror = () => {
  workspaceOffline();
  connected = false;
  $("loadScene").textContent = tr("连接中断，正在重试…");
  // Samples do not depend on the workspace stream.
  if (initial && room?.sample && !actors.length) rebuild();
  talk.sync(false);
  reports.disconnected();
  $("teamPing").hidden = true;
  meeting.sync();
  if (inVilla()) {
    renderBoard();
    invalidate = true;
  }
  connection();
};
events.onmessage = (e) => {
  const data = JSON.parse(e.data);
  localizeDemo(data);
  if (!workspaceStatus(data)) return;
  availableSpeech(data.voiceFiles, data.speechReady);
  memberSnapshot = data;
  teamButton.hidden = !data.canBind || data.demo;
  const resetReports = !connected || stale;
  meetings = data.meetings ?? [];
  topics = meetings
    .filter((m) => m.status === "in_progress")
    .slice(0, 2)
    .map((m) => m.title || tr("未命名会议"));
  agents = data.agents
    .slice()
    .sort(
      (a, b) =>
        (a.portrait ?? 6) - (b.portrait ?? 6) || a.id.localeCompare(b.id),
    );
  bindCharacters(roster());
  walk.snapshot(data, !connected || stale);
  scope = data.sandbox ? "atm-sandbox" : data.demo ? tr("演示") : data.canBind ? data.binding.label : tr("当前工作区");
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
  const locate = initial && homeView && id;
  initial = false;
  $("loadScene").hidden = true;
  const member =
    active === visitorProfile
      ? visitorProfile
      : roster().find((a) => a.id === id);
  if (!member || !dirty) select(member ?? agents[0]);
  else {
    active = member;
    updateMembers();
    $("members").value = member.id;
    rebuild();
  }
  tasksEnabled = !!(
    data.tasksEnabled &&
    data.sandbox &&
    data.chatEnabled &&
    !data.demo
  );
  reports.sync(data, resetReports);
  talk.sync(!!data.chatEnabled, data.issues ?? []);
  meeting.sync();
  if (locate && member) talk.open(member.id, undefined, undefined, true);
  if (locate && !member) $("tip").textContent = tr("未找到该成员，已回到当前分组");
};
size();
