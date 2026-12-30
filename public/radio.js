import { reactionPlayer } from "./reaction-audio.js";

export function tone(audio, kind, level, playing) {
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
export function radio(onPlayback) {
  const records = [
    { id: "latte", title: "午后咖啡", genre: "轻爵士" },
    { id: "cove", title: "静海", genre: "氛围钢琴" },
  ];
  $("radio").innerHTML = `
  <legend>潮汐电台 · 本地循环</legend>
  <select id="station" hidden>${records.map(({ id, title }) => `<option value="${id}">${title}</option>`).join("")}</select>
  <div class="recordShelf" role="group" aria-label="选择唱片">
    ${records.map(({ id, title, genre }) => `<button type="button" data-record="${id}"><span aria-hidden="true"></span>${title}<small>${genre}</small></button>`).join("")}
  </div>
  <button id="listen" type="button" aria-pressed="false">播放音乐</button>
  <label>音乐音量 <input type="range" id="musicVolume" value="45"></label>
  <small role="status" id="radioState"></small>`;
  const track = new Audio(),
    btn = $("listen");
  const selector = $("station");
  const choices = $("radio").querySelectorAll("[data-record]");
  function selection() {
    for (const choice of choices)
      choice.setAttribute(
        "aria-pressed",
        String(choice.dataset.record === selector.value),
      );
  }
  for (const choice of choices)
    choice.onclick = () => {
      selector.value = choice.dataset.record;
      selector.dispatchEvent(new Event("change"));
    };
  selection();
  function display(record) {
    $("radio").dataset.playing = record?.id ?? "";
    onPlayback?.(record, () => track.currentTime / track.duration || 0);
  }
  track.addEventListener("playing", () => {
    if (
      enabled &&
      !track.paused &&
      track.currentSrc.endsWith("/" + selector.value + ".mp3")
    )
      display(records[selector.selectedIndex]);
  });
  for (const event of ["pause", "waiting", "emptied", "error"])
    track.addEventListener(event, () => display(null));
  track.loop = true;
  let enabled = false,
    ducked = false,
    timer,
    version = 0;
  function volume() {
    track.volume = (Number($("musicVolume").value) / 100) * (ducked ? 0.23 : 1);
  }
  $("musicVolume").oninput = volume;
  volume();
  async function update() {
    selection();
    const request = ++version;
    btn.textContent = enabled ? "暂停音乐" : "播放音乐";
    btn.setAttribute("aria-pressed", String(enabled));
    if ($("studioMix")) $("studioMix").dataset.playing = String(enabled);
    $("radioState").textContent = "";
    if (!enabled || document.hidden || !document.hasFocus())
      return track.pause();
    const url = "/audio/" + $("station").value + ".mp3";
    if (track.getAttribute("src") !== url) track.src = url;
    try {
      await track.play();
    } catch {
      if (request !== version) return;
      enabled = false;
      update();
      $("radioState").textContent = "音乐暂时无法播放，其他声音不受影响。";
    }
  }
  btn.onclick = () => {
    enabled = !enabled;
    update();
  };
  $("station").onchange = update;
  window.addEventListener("blur", () => {
    version++;
    track.pause();
  });
  window.addEventListener("focus", update);
  document.addEventListener("visibilitychange", update);
  return {
    duck() {
      ducked = true;
      volume();
      clearTimeout(timer);
      timer = setTimeout(() => {
        ducked = false;
        volume();
      }, 850);
    },
  };
}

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
    const gain =
      toggle.checked && document.hasFocus() && !document.hidden
        ? (exposure * Number(level.value)) / 100
        : 0;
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
        $("soundStatus").textContent = "海浪声暂不可用，其他声音不受影响。";
      });
    }
  }
  toggle.onchange = level.oninput = sync;
  window.addEventListener("focus", sync);
  window.addEventListener("blur", () => {
    started = false;
    water.pause();
  });
  document.addEventListener("visibilitychange", sync);
  return (p) => {
    const next = surfLevel(p);
    if (next === exposure) return;
    exposure = next;
    sync();
  };
}

export function villaAudio(onPlayback, selected) {
  const react = reactionPlayer($);
  $("tryReaction").onclick = () =>
    react(
      "surprise",
      selected?.() ?? { id: "preview", characterId: "aki" },
      "hug",
      true,
    );
  const station = radio(onPlayback),
    playing = new Set(),
    fx = new Map();
  let context;
  $("chimes").onchange = async () => {
    if (!$("chimes").checked) {
      for (const node of playing) node.stop();
      return;
    }
    try {
      context ??= new AudioContext();
      await context.resume();
    } catch {
      $("chimes").checked = false;
      $("soundStatus").textContent = "无法启用提示音，消息仍可查看。";
    }
  };
  function silence() {
    for (const node of playing) node.stop();
    for (const clip of fx.values()) clip.pause();
  }
  window.addEventListener("blur", silence);
  $("effects").onchange = () => {
    if (!$("effects").checked) for (const clip of fx.values()) clip.pause();
  };
  const trial = $("tryFx");
  trial.onclick = () => playEffect($("audition").value);
  function playEffect(name) {
    if (document.hidden || !document.hasFocus()) return;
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
        $("soundStatus").textContent = "动作音效暂不可用。";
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
      $("soundStatus").textContent = "动作音效暂不可用。";
    });
  }
  return {
    shore: seaBreeze(),
    effect(name, agent, kind) {
      if (agent) return react(name, agent, kind);
      if ($("effects").checked) playEffect(name);
    },
    notify(kind) {
      const level = Number($("ringVolume").value) / 100;
      if (
        !$("chimes").checked ||
        context?.state !== "running" ||
        !level ||
        !document.hasFocus() ||
        document.hidden
      )
        return;
      const now = performance.now();
      function play() {
        if (
          performance.now() - now > 500 ||
          !$("chimes").checked ||
          !document.hasFocus() ||
          document.hidden
        )
          return;
        station.duck();
        tone(context, kind, level, playing);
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
