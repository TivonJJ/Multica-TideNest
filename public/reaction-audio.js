import { delivery, speakLine, stopLine, setSpeechVolume } from "./voice.js";
import { speakers } from "./voice-lines.js";
export const voices = Object.fromEntries(
  Object.entries(speakers).map(([id, [voice]]) => [id, voice]),
);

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
  toss: [[0.3, "surprise"]],
  kiss: [
    [1.08, "peck"],
    [1.56, "shy"],
  ],
  stroke: [[0.97, "shy"]],
  wave: [[0.32, "happy"]],
  shake: [[0.55, "happy"]],
  cheer: [[0.4, "happy"]],
  slap: [[0.47, "surprise"]],
  scold: [[0.45, "surprise"]],
  slam: [[2.18, "surprise"]],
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
  const cue = delivery(agent, kind);
  const male = cue.gender === "male";
  const sample = name === "shy" && male ? "happy" : name;
  return {
    local: "/audio/reactions/" + sample + (male ? "-m" : "-f") + ".mp3",
    azure: "/audio/azure/" + cue.file,
    speed: cue.speed,
  };
}

export function reactionPlayer($) {
  const owner = {};
  function play(name, agent, kind, preview = false) {
    if (!preview && !$("reactions").checked) return;
    const { local } = reactionClip(name, agent, kind);
    return speakLine(owner, agent, kind, { fallback: local, preview });
  }
  $("reactions").onchange = () => stopLine(owner);
  $("reactionSource").onchange = () => stopLine();
  if ($("speechLanguage")) $("speechLanguage").onchange = () => stopLine();
  $("reactionVolume").oninput = () =>
    setSpeechVolume(Number($("reactionVolume").value) / 100);
  window.addEventListener("pagehide", () => stopLine(owner));
  return play;
}
