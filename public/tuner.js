import { tr } from "./i18n.js";
import { soundOn, saveSound, onAudioGesture } from "./audio-settings.js";
import { glyph } from "./coastal-ui.js";

// Only local selections are restored. A network connection always needs a
// deliberate station choice in this tab. No stream proxy or workspace data.
const local = [
  { id: "latte", title: tr("午后咖啡"), genre: tr("轻爵士") },
  { id: "cove", title: tr("静海"), genre: tr("氛围钢琴") },
];
const live = [
  ["marseille_frioul", tr("弗里乌尔群岛"), tr("法国 · 海岸")],
  ["jasper_ridge_birdcast", tr("贾斯珀岭"), tr("美国 · 鸟鸣")],
  ["emporda_aiguamolls", tr("恩波达湿地"), tr("西班牙 · 湿地")],
  ["zwolle_nature_reserve_langenholte", "Langenholte", tr("荷兰 · 自然保护区")],
].map(([id, title, genre]) => ({ id, title, genre, live: true }));
const guides = [
  ["groovesalad", "Groove Salad", tr("舒缓节拍")],
  ["dronezone", "Drone Zone", tr("太空氛围")],
  ["secretagent", "Secret Agent", tr("复古谍影")],
];
const catalog = { local, live };
const tabs = { local: tr("唱片"), live: tr("自然直播"), web: tr("音乐电台") };

// Icecast responses have no end or content length. Some browsers keep probing
// the file indefinitely. Feed chunks to their streaming MP3 parser.
function connectMic(audio, id, fail) {
  const url = "https://locus.creacast.com:9443/" + id + ".mp3";
  if (!globalThis.MediaSource?.isTypeSupported("audio/mpeg")) {
    audio.src = url;
    return;
  }
  const media = new MediaSource();
  const objectUrl = URL.createObjectURL(media);
  const controller = new AbortController();
  const { signal } = controller;
  media.addEventListener(
    "sourceopen",
    async () => {
      try {
        const buffer = media.addSourceBuffer("audio/mpeg");
        const response = await fetch(url, {
          signal,
          credentials: "omit",
          referrerPolicy: "no-referrer",
        });
        if (!response.ok) throw Error("Microphone offline");
        const reader = response.body.getReader();
        // Backpressure keeps the queue bounded even in a background tab.
        const updated = () =>
          new Promise((resolve) =>
            buffer.addEventListener("updateend", resolve, {
              once: true,
              signal,
            }),
          );
        while (!signal.aborted) {
          const { done, value } = await reader.read();
          if (signal.aborted) return;
          if (done) return media.endOfStream();
          if (
            buffer.buffered.length &&
            audio.currentTime - buffer.buffered.start(0) > 45
          ) {
            buffer.remove(0, audio.currentTime - 15);
            await updated();
          }
          if (signal.aborted) return;
          buffer.appendBuffer(value);
          await updated();
        }
      } catch {
        if (!signal.aborted) fail();
      }
    },
    { once: true, signal },
  );
  audio.src = objectUrl;
  return () => {
    controller.abort();
    URL.revokeObjectURL(objectUrl);
  };
}

export function radio(onPlayback) {
  const $ = (id) => document.getElementById(id);
  const root = $("radio");
  root.innerHTML = `
    <legend>TideNest FM</legend>
    <select id="station" hidden>${local.map((r) => `<option value="${r.id}">${r.title}</option>`).join("")}</select>
    <div class="fmDeck">
      <div class="fmRecord" aria-hidden="true"></div>
      <div class="fmInfo">
        <div id="fmSource"></div>
        <strong id="fmTitle"></strong>
        <div class="fmTransport">
          <button type="button" id="fmPrev" aria-label="${tr("上一台")}">${glyph("previous")}</button>
          <button type="button" id="listen"></button>
          <button type="button" id="fmNext" aria-label="${tr("下一台")}">${glyph("next")}</button>
        </div>
      </div>
    </div>
    <div class="fmMix">
      <label>${glyph("sound")}<input type="range" id="musicVolume" aria-label="${tr("音乐音量")}" value="45"></label>
      <label>${glyph("clock")}<select id="fmTimer" aria-label="${tr("定时暂停")}">
        <option value="0">${tr("定时暂停")}</option>
        ${[15, 30, 60].map((n) => `<option value="${n}">${n} min</option>`).join("")}
      </select></label>
    </div>
    <div id="radioState" role="status"></div>
    <div class="fmTabs" role="group" aria-label="${tr("选择音源")}">
      ${Object.entries(tabs)
        .map(
          ([id, label]) =>
            `<button type="button" data-source="${id}">${label}</button>`,
        )
        .join("")}
    </div>
    <div class="fmStations">
      ${Object.entries(catalog)
        .map(
          ([key, items]) => `<div data-shelf="${key}">
        ${items
          .map(
            (r, i) => `<button type="button" data-record="${r.id}">
          <b>0${i + 1}</b><span>${r.title}</span><em>${r.genre}</em>${glyph(r.live ? "radio" : "play")}
        </button>`,
          )
          .join("")}
        ${key === "live" ? `<small>${tr("点选后直连户外麦克风，收音点偶尔会离线。")} <a target="_blank" rel="noopener noreferrer" href="https://locusonus.org/soundmap/">Locus Sonus Vitae ↗</a></small>` : `<small>${tr("本地循环播放。消息提示响起时，音乐会自动调低。")}</small>`}
      </div>`,
        )
        .join("")}
      <div data-shelf="web">
        ${guides
          .map(
            ([
              id,
              title,
              genre,
            ]) => `<a href="https://somafm.com/${id}/" target="_blank" rel="noopener noreferrer">
          ${glyph("radio")}<span>${title}</span><em>${genre}</em>↗</a>`,
          )
          .join("")}
        <small>${tr("在 SomaFM 官网收听，打开后暂停本页电台。")}</small>
      </div>
    </div>`;
  const selector = $("station"),
    btn = $("listen"),
    status = $("radioState");
  const sources = root.querySelectorAll("[data-source]");
  const shelves = root.querySelectorAll("[data-shelf]");
  function show(key) {
    for (const b of sources)
      b.setAttribute("aria-pressed", String(b.dataset.source === key));
    for (const el of shelves) el.inert = el.dataset.shelf !== key;
  }
  for (const b of sources) b.onclick = () => show(b.dataset.source);
  show("local");

  let selected = local[0],
    enabled = soundOn("music"),
    unlocked = false;
  let track,
    disconnect,
    buffering,
    sleep,
    duckTimer,
    ducked = false;
  function volume() {
    if (track)
      track.volume =
        (Number($("musicVolume").value) / 100) * (ducked ? 0.23 : 1);
  }
  $("musicVolume").oninput = volume;
  function reflect() {
    $("fmTitle").textContent = selected.title;
    $("fmSource").textContent =
      (selected.live ? "LIVE" : "VINYL") + " · " + selected.genre;
    root.dataset.tone = selected.live ? "live" : selected.id;
    for (const row of root.querySelectorAll("[data-record]"))
      row.setAttribute(
        "aria-pressed",
        String(row.dataset.record === selected.id),
      );
    btn.innerHTML = glyph(enabled ? "pause" : "play");
    btn.setAttribute("aria-label", enabled ? tr("暂停音乐") : tr("播放音乐"));
    btn.setAttribute("aria-pressed", String(enabled));
    if ($("studioMix")) $("studioMix").dataset.playing = String(enabled);
  }
  function display(playing) {
    root.dataset.playing = playing ? selected.id : "";
    const audio = track;
    onPlayback?.(playing ? selected : null, () =>
      Number.isFinite(audio?.duration) && audio.duration
        ? audio.currentTime / audio.duration
        : 0,
    );
  }
  function stop(discard = false) {
    clearTimeout(buffering);
    const audio = track;
    if (audio) {
      if (discard || selected.live) track = null;
      audio.pause();
      if (!track) {
        disconnect?.();
        disconnect = undefined;
        audio.removeAttribute("src");
        audio.load();
      }
    }
    display(false);
  }
  function pause(discard = false) {
    enabled = false;
    stop(discard);
    reflect();
    status.textContent = "";
    clearTimeout(sleep);
    $("fmTimer").value = "0";
  }
  function start() {
    reflect();
    if (!enabled || !unlocked) return;
    const audio = track ?? new Audio();
    const current = () => track === audio && enabled;
    const fail = () => {
      if (!current()) return;
      pause(true);
      status.textContent = selected.live
        ? tr("收音点暂时离线，请重试或换台。")
        : tr("音乐暂时无法播放，其他声音不受影响。");
    };
    const waiting = () => {
      if (!current()) return;
      display(false);
      clearTimeout(buffering);
      if (selected.live) {
        status.textContent = tr("正在连接…");
        buffering = setTimeout(fail, 12000);
      }
    };
    if (!track) {
      track = audio;
      audio.loop = !selected.live;
      audio.onplaying = () => {
        if (!current() || audio.paused) return;
        clearTimeout(buffering);
        status.textContent = "";
        display(true);
      };
      audio.onwaiting = waiting;
      audio.onended = audio.onerror = fail;
      audio.onpause = () => {
        if (current() && audio.paused) display(false);
      };
      if (selected.live) disconnect = connectMic(audio, selected.id, fail);
      else audio.src = "/audio/" + selected.id + ".mp3";
    }
    volume();
    if (!audio.paused) return;
    if (selected.live) waiting();
    Promise.resolve(audio.play()).catch(fail);
  }
  function choose(record, manual) {
    if (!record) return;
    if (record !== selected) stop(true);
    selected = record;
    status.textContent = "";
    if (manual) {
      enabled = unlocked = true;
      saveSound("music", true);
    }
    show(selected.live ? "live" : "local");
    start();
  }
  function tune(record) {
    choose(record, true);
    if (!record.live) {
      selector.value = record.id;
      // Notify the shared preference store, without broadcasting live choices.
      selector.dispatchEvent(new Event("change"));
    }
  }
  selector.onchange = () => {
    const next = local.find((row) => row.id === selector.value);
    if (next !== selected && !selected.live) choose(next, false);
  };
  for (const [key, items] of Object.entries(catalog)) {
    for (const record of items)
      root.querySelector(
        `[data-shelf="${key}"] [data-record="${record.id}"]`,
      ).onclick = () => tune(record);
  }
  for (const link of root.querySelectorAll('[data-shelf="web"] a'))
    link.onclick = () => pause();
  function skip(delta) {
    const items = selected.live ? live : local;
    tune(
      items[(items.indexOf(selected) + items.length + delta) % items.length],
    );
  }
  $("fmPrev").onclick = () => skip(-1);
  $("fmNext").onclick = () => skip(1);
  btn.onclick = () => {
    if (enabled) pause();
    else {
      enabled = unlocked = true;
      start();
    }
    saveSound("music", enabled);
  };
  $("fmTimer").onchange = () => {
    clearTimeout(sleep);
    const minutes = Number($("fmTimer").value);
    if (minutes) sleep = setTimeout(pause, minutes * 60000);
  };
  reflect();
  onAudioGesture((e) => {
    unlocked = true;
    if (enabled && !root.contains(e.target)) start();
  });
  window.addEventListener("pagehide", () =>
    selected.live ? pause() : stop(true),
  );
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && !selected.live) start();
  });
  return {
    duck() {
      ducked = true;
      volume();
      clearTimeout(duckTimer);
      duckTimer = setTimeout(() => {
        ducked = false;
        volume();
      }, 850);
    },
  };
}
