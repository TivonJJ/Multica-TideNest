import { voiceProfile } from "./voice.js";
import { characters } from "./characters.js";

// Only these fixed, non-workspace lines are eligible for offline synthesis.
export const phrases = Object.freeze({
  hug: "呀！",
  carry: "哇！",
  cheer: "谢谢你！",
  wave: "嗨！",
  shake: "你好呀！",
});
export const voices = Object.freeze({
  rui: "Xiaoyi",
  mei: "Xiaomeng",
  lan: "Yunxi",
  cha: "Xiaozhen",
  yuki: "Xiaohan",
  aki: "Xiaoxiao",
  jin: "Xiaorui",
  heng: "Yunjian",
});

// Use animation time so interrupted actions can't leave delayed cues behind.
const cues = {
  hug: [
    [0.08, "fabric"],
    [0.34, "surprise"],
  ],
  carry: [
    [0.07, "fabric"],
    [0.24, "surprise"],
  ],
  kiss: [
    [1.08, "peck"],
    [1.56, "shy"],
  ],
  stroke: [[0.97, "shy"]],
  wave: [[0.32, "happy"]],
  shake: [[0.55, "happy"]],
  cheer: [[0.4, "happy"]],
  slap: [[0.47, "surprise"]],
  slam: [[0.62, "surprise"]],
};
export function actionSound(kind, agent, play) {
  const track = cues[kind] ?? [];
  let next = 0;
  return (age) => {
    while (next < track.length && age >= track[next][0]) {
      const name = track[next++][1];
      if (name === "fabric" || name === "peck") play(name);
      else play(name, agent, kind);
    }
  };
}

export function reactionClip(name, agent, kind) {
  const id = Object.hasOwn(voices, agent.characterId)
    ? agent.characterId
    : "aki";
  const male = characters[id].gender === "male";
  const profile = voiceProfile(agent.id);
  const sample = name === "shy" && male ? "happy" : name;
  return {
    local: "/audio/reactions/" + sample + (male ? "-m" : "-f") + ".mp3",
    azure: Object.hasOwn(phrases, kind)
      ? "/audio/azure/" + id + "-" + kind + ".mp3"
      : null,
    speed: Math.min(
      1.2,
      Math.max(0.84, profile.pitch * 0.72 + profile.rate * 0.28),
    ),
  };
}

export function reactionPlayer($) {
  let active;
  const volume = () => Number($("reactionVolume").value) / 100;
  function stop() {
    active?.pause();
    active = undefined;
  }
  async function play(name, agent, kind, preview = false) {
    if (!preview && !$("reactions").checked) return;
    if (!volume() || document.hidden || !document.hasFocus()) return;
    stop();
    const { local, azure, speed } = reactionClip(name, agent, kind);
    const usePack = $("reactionSource").value === "azure" && azure;
    const clip = (active = new Audio(usePack || local));
    clip.volume = volume();
    clip.preservesPitch = false;
    clip.playbackRate = speed;
    try {
      await clip.play();
    } catch {
      if (active !== clip || !usePack) return;
      $("soundStatus").textContent =
        "未找到 Azure 本地语音包，已使用内置回应。";
      clip.src = local;
      clip.playbackRate = speed;
      await clip.play().catch(() => {});
    }
  }
  $("reactions").onchange = stop;
  $("reactionSource").onchange = stop;
  $("reactionVolume").oninput = () => {
    if (active) active.volume = volume();
  };
  window.addEventListener("blur", stop);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  return play;
}
