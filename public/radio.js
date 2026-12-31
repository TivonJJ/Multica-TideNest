import { desktopAudio, sendAudio } from "./desktop-audio.js";
import { radio } from "./tuner.js";
export { radio };
import { tr } from "./i18n.js";
import { onAudioGesture } from "./audio-settings.js";
import { speakLine, stopLine } from "./voice.js";
import { reactionPlayer } from "./reaction-audio.js";

export function tone(audio, kind, level, playing) {
  if (desktopAudio()) {
    void sendAudio({ action: "chime", kind, level }).then((ok) => {
      if (!ok && audio?.state === "running") browserTone(audio, kind, level, playing);
    });
    return;
  }
  browserTone(audio, kind, level, playing);
}
function browserTone(audio, kind, level, playing) {
  const [frequency, duration] = {
    start: [640, 0.055],
    blocked: [340, 0.18],
    failure: [165, 0.27],
    success: [800, 0.095],
  }[kind];
  for (const delay of kind === "success" ? [0, 0.15] : [0]) {
    const node = audio.createOscillator(),
      gain = audio.createGain(),
      at = audio.currentTime + delay;
    node.frequency.value = frequency;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level * 0.14, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    node.connect(gain).connect(audio.destination);
    node.start(at);
    node.stop(at + duration + 0.01);
    playing.add(node);
    node.onended = () => {
      node.disconnect();
      gain.disconnect();
      playing.delete(node);
    };
  }
}

const $ = (id) => document.getElementById(id);
export function surfLevel(p) {
  if (!p) return 0;
  const open = Math.max(-p.z - 8.5, -p.x - 14);
  return Math.min(1, Math.max(0, open / 10));
}

function seaBreeze() {
  const toggle = $("ambience"),
    level = $("seaVolume");
  const water = new Audio();
  water.loop = true;
  let exposure = 0,
    started = false;
  function sync() {
    const gain = toggle.checked ? (exposure * Number(level.value)) / 100 : 0;
    water.volume = gain;
    if (!gain) {
      water.pause();
      started = false;
    } else if (!started) {
      started = true;
      if (!water.getAttribute("src")) water.src = "/audio/shore.mp3";
      water.play().catch((e) => {
        if (e.name === "AbortError") return;
        toggle.checked = false;
        started = false;
        $("soundStatus").textContent = tr("海浪声暂不可用，其他声音不受影响。");
      });
    }
  }
  toggle.onchange = level.oninput = sync;
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) sync();
  });
  window.addEventListener("pagehide", () => {
    started = false;
    water.pause();
  });
  return (p) => {
    const next = surfLevel(p);
    if (next === exposure) return;
    exposure = next;
    sync();
  };
}

export function villaAudio(onPlayback, selected) {
  const react = reactionPlayer($);
  const reports = {};
  $("taskVoice").onchange = () => stopLine(reports);
  window.addEventListener("pagehide", () => stopLine(reports));
  $("tryReaction").onclick = () => {
    const kind = $("reactionKind").value;
    const sound =
      kind === "stroke"
        ? "shy"
        : ["wave", "cheer", "done"].includes(kind)
          ? "happy"
          : "surprise";
    react(
      sound,
      selected?.() ?? { id: "preview", characterId: "aki" },
      kind,
      true,
    );
  };
  const station = radio(onPlayback),
    playing = new Set(),
    fx = new Map();
  let context;
  onAudioGesture(() => {
    if ($("chimes").checked) $("chimes").onchange();
  });
  $("chimes").onchange = async () => {
    if (!$("chimes").checked) {
      if (desktopAudio()) void sendAudio({ action: "silence" });
      for (const node of playing) node.stop();
      return;
    }
    try {
      context ??= new AudioContext();
      await context.resume();
    } catch {
      if (desktopAudio()) return;
      $("chimes").checked = false;
      $("soundStatus").textContent = tr("无法启用提示音，消息仍可查看。");
    }
  };
  function silence() {
    if (desktopAudio()) void sendAudio({ action: "silence" });
    for (const node of playing) node.stop();
    for (const clip of fx.values()) clip.pause();
  }
  window.addEventListener("pagehide", silence);
  $("effects").onchange = () => {
    if (!$("effects").checked) for (const clip of fx.values()) clip.pause();
  };
  const trial = $("tryFx");
  trial.onclick = () => playEffect($("audition").value);
  function playEffect(name) {
    if (name === "volley" || name === "spike" || name === "dart") {
      // A short, damped impact. Keep it on the effects slider, independent
      // of notification tones and radio volume.
      const level = Number($("fxVolume").value) / 100;
      if (!window.AudioContext || !level) return;
      try {
        context ??= new AudioContext();
        if (context.state === "suspended") context.resume().catch(() => {});
        const now = context.currentTime;
        const gain = context.createGain(),
          hit = context.createOscillator();
        const spike = name === "spike";
        const dart = name === "dart";
        if (dart) hit.type = "triangle";
        hit.frequency.setValueAtTime(dart ? 535 : spike ? 210 : 158, now);
        hit.frequency.exponentialRampToValueAtTime(
          62,
          now + (dart ? 0.037 : 0.093),
        );
        gain.gain.setValueAtTime(level * (spike ? 0.5 : 0.32), now);
        gain.gain.exponentialRampToValueAtTime(0.00001, now + 0.145);
        hit.connect(gain).connect(context.destination);
        hit.start(now);
        hit.stop(now + 0.15);
      } catch {
        $("soundStatus").textContent = tr("动作音效暂不可用。");
      }
      return;
    }
    if (!fx.has(name))
      fx.set(
        name,
        new Audio(
          "/audio/" + (name === "peck" ? "reactions/" : "") + name + ".mp3",
        ),
      );
    const sample = fx.get(name);
    sample.volume = Number($("fxVolume").value) / 100;
    sample.currentTime = 0;
    sample.play().catch(() => {
      $("soundStatus").textContent = tr("动作音效暂不可用。");
    });
  }
  return {
    shore: seaBreeze(),
    effect(name, agent, kind) {
      if (agent) return react(name, agent, kind);
      if ($("effects").checked) playEffect(name);
    },
    notify(kind, item) {
      if (document.documentElement.dataset.audioHost) return;
      const level = Number($("ringVolume").value) / 100;
      const status = item?.status ?? (item?.done ? "done" : item?.kind);
      const agent = item?.agentId && selected?.(item.agentId);
      const speak = () =>
        agent &&
        ["blocked", "done"].includes(status) &&
        $("taskVoice").checked &&
        !$("talk")?.open;
      const ring = () =>
        $("chimes").checked && (desktopAudio() || context?.state === "running") && level;
      if (!ring() && !speak()) return;
      const now = performance.now();
      function play() {
        if (performance.now() - now > 500) return;
        station.duck();
        if (ring()) tone(context, kind, level, playing);
        if (speak()) void speakLine(reports, agent, status, { detail: item });
      }
      if (navigator.locks)
        navigator.locks
          .request("atm-alert-" + kind, { ifAvailable: true }, async (lock) => {
            if (!lock) return;
            play();
            await new Promise((resolve) => setTimeout(resolve, 350));
          })
          .catch(() => {});
      else play();
    },
  };
}
