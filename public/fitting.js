import { tr } from "./i18n.js";
import { models } from "./cast-profiles.js";
import { characters } from "./characters.js";
import { icon } from "./coastal-ui.js";
import { mouthLevel } from "./speech-motion.js";
import { reactFace, speakingMouth } from "./face.js";

const $ = (id) => document.getElementById(id);
const order = ["rui", "cha", "lan", "jin", "mei", "heng", "aki", "yuki"];
// Preview actors live outside the agent registry and event stream.
export const samples = order.map((characterId) => ({
  id: "look:" + characterId,
  characterId,
  name: characters[characterId].name,
  work: [],
  blocked: [],
  state: "idle",
  trial: true,
}));

export function fitting({ change, apply, invalidate, reduce }) {
  const query = new URLSearchParams(location.search);
  const trial = query.get("try");
  let selected =
    trial === null
      ? null
      : (samples.find((a) => a.characterId === trial) ?? samples[0]);
  let mode = ["desk", "face", "team", "talk"].includes(query.get("view"))
    ? query.get("view")
    : "one";
  let cue = 0,
    spoken = 0,
    clock = 0,
    paused = reduce.matches;
  const aim = { x: 0, y: 0 },
    gaze = { x: 0, y: 0, angle: 0 };
  const buttons = samples.map((a) => {
    const b = document.createElement("button");
    b.dataset.id = a.characterId;
    b.textContent = a.name;
    b.title = models[a.characterId].role;
    b.style.setProperty(
      "--tone",
      "#" + characters[a.characterId].style.cloth.toString(16).padStart(6, "0"),
    );
    b.onclick = () => choose(a);
    $("cast").append(b);
    return b;
  });
  function choose(member) {
    selected = member;
    change(mode === "house" || mode === "team" ? "one" : mode);
  }
  $("dress").onclick = () => choose(null);
  $("fitting").onclick = () => choose(selected ?? samples[0]);
  $("applyLook").onclick = () => apply(selected.characterId);
  function updatePause() {
    icon(
      "pausePose",
      paused ? "play" : "pause",
      paused ? tr("播放动作") : tr("暂停动作"),
    );
    $("pausePose").setAttribute("aria-pressed", paused);
    invalidate();
  }
  $("pausePose").onclick = () => {
    paused = !paused;
    updatePause();
  };
  reduce.addEventListener("change", () => {
    paused = reduce.matches;
    updatePause();
  });
  updatePause();
  let profile;
  function say(i) {
    cue = i;
    spoken = clock;
    $("demoLine").textContent = profile.replies[cue];
    for (const b of $("lines").querySelectorAll("button"))
      b.setAttribute("aria-pressed", Number(b.dataset.cue) === cue);
    invalidate();
  }
  for (const b of $("lines").querySelectorAll("button"))
    b.onclick = () => say(Number(b.dataset.cue));
  function sync(active, vrm, locked, visitor) {
    const trial = !!selected;
    $("styleLabel").textContent = vrm ? tr("成人 · 二次元") : tr("Q 版");
    $("dress").setAttribute("aria-pressed", !trial);
    $("fitting").setAttribute("aria-pressed", trial);
    $("fittingRoom").hidden = !trial;
    $("officePanel").classList.toggle("trying", trial);
    const model = models[(selected ?? active)?.characterId] ?? models.rui;
    if (model !== profile) {
      profile = model;
      say(0);
    }
    $("lines").hidden = mode !== "talk" || !(selected ?? active);
    if (!trial) return;
    for (const b of buttons)
      b.setAttribute("aria-pressed", b.dataset.id === selected.characterId);
    $("sampleName").textContent = profile.name + " · " + profile.role;
    $("outfit").textContent = vrm
      ? profile.outfit
      : tr("Q 版 · ") + profile.name + tr("的默认装扮");
    $("applyLook").disabled = locked || !active || visitor;
    $("applyLook").textContent =
      active && !visitor ? tr("应用给 ") + active.name : tr("应用给成员");
    $("applyHint").textContent = locked
      ? tr("请先在成员造型中保存当前装扮。")
      : !active || visitor
        ? tr("请在成员造型中先选择一位员工。")
        : tr("试穿不会改变绑定。应用后保留已有的 Q 版自定义装扮。");
  }
  function enter(next) {
    if (next === "house") selected = null;
    mode = next;
    aim.x = aim.y = gaze.x = gaze.y = 0;
    if (profile) say(0);
    const url = new URL(location.href);
    if (selected) {
      url.searchParams.set("try", selected.characterId);
      url.searchParams.set("view", next);
    } else {
      url.searchParams.delete("try");
      url.searchParams.delete("view");
    }
    history.replaceState(history.state, "", url);
  }
  function frame(dt) {
    if (!paused) {
      clock += dt;
      for (const k of ["x", "y"])
        gaze[k] += (aim[k] - gaze[k]) * (1 - Math.exp(-6 * dt));
    }
    return clock;
  }
  function rehearse(v) {
    const speech = paused ? 0 : mouthLevel(clock - spoken, 2.6);
    const mood = ["smile", "worried", "joy"][cue];
    if (!v.cast) speakingMouth(v.head);
    reactFace(v.head, !v.cast && speech > 0 ? null : mood);
    if (v.cast) v.cast.pose(clock, { mode: "talk", look: gaze, speech });
    else {
      v.head.rotation.y = gaze.x * 0.21;
      v.head.rotation.x = -gaze.y * 0.11;
      speakingMouth(v.head, speech || null);
    }
  }
  return {
    sync,
    enter,
    frame,
    rehearse,
    aim,
    get paused() {
      return paused;
    },
    get sample() {
      return selected;
    },
    get mode() {
      return mode;
    },
  };
}
