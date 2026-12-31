import { mixer } from "./fm-mixer.js";
import { desktopMusic } from "./desktop-music.js";
import { audioNavigation, bindNavigation } from "./audio-navigation.js";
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
  ["jeju_georo", tr("济州岛"), tr("韩国 · 村落")],
  ["gair_wood_001", "Gair Wood", tr("英国 · 林地")],
  ["wicken_wicken_fen", "Wicken Fen", tr("英国 · 湿地")],
  ["amsterdam_hydrophile_1", tr("阿姆斯特丹"), tr("荷兰 · 水下")],
  ["zwolle_nature_reserve_langenholte", "Langenholte", tr("荷兰 · 自然保护区")],
].map(([id, title, genre]) => ({ id, title, genre, live: true }));
const music = [
  {
    id: "piano",
    title: "Old Forge Piano",
    genre: tr("古典钢琴"),
    live: true,
    web: true,
  },
  {
    id: "global",
    title: "Old Forge Global",
    genre: tr("古典与早期爵士"),
    live: true,
    web: true,
  },
];
const space = [
  ["4915-clipped", tr("月背看地球升起")],
  ["52-jeremy-stars-depth", tr("星星的远近与明暗")],
  ["46-clipped", tr("用地质学描述一块饼干")],
  ["52-jeremy-pulses-of-light", tr("日冕中的光脉冲")],
  ["53-part-1-clipped", tr("日食中的月球")],
  ["11-ck-sobeautiful-final", tr("地球像镜子，月球像海绵")],
].map(([clip, title]) => ({
  id: "orbit-" + clip,
  title,
  genre: "NASA · Artemis II",
  url: `https://www.nasa.gov/wp-content/uploads/2026/10/art002a0000${clip}.mp3`,
}));
const catalog = { local, live, web: music, space };
const tabs = {
  local: tr("唱片"),
  live: tr("自然"),
  web: tr("电台"),
  space: tr("太空"),
  mix: tr("氛围"),
};
const credits = {
  live: "Locus Sonus Vitae · " + tr("点选后直连户外麦克风，收音点偶尔会离线。"),
  web: "Old Forge Radio · " + tr("点选后直连电台。"),
  space: "NASA · " + tr("阿耳忒弥斯二号绕月飞行英文原声。"),
};

// Icecast responses have no end or content length. Some browsers keep probing
// the file indefinitely. Feed chunks to their streaming MP3 parser.
function connectStream(audio, url, fail) {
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
  bindNavigation();
  const root = document.getElementById("radio");
  const shared =
    parent !== window &&
    window.frameElement?.id === "tideView" &&
    parent.tidePlayer?.attach(root, window, onPlayback);
  if (shared) return shared;
  let manualChoice = false;
  const $ = (id) => root.querySelector("#" + id) ?? document.getElementById(id);
  root.innerHTML = `
    <legend>TideNest FM</legend>
    <select id="station" hidden>${local.map((r) => `<option value="${r.id}">${r.title}</option>`).join("")}</select>
    <div class="fmDeck">
      <div class="fmRecord" aria-hidden="true"></div>
      <div class="fmInfo">
        <div class="fmMeta"><span id="radioState" role="status"></span><span id="fmSource"></span></div>
        <strong id="fmTitle"></strong>
        <div class="fmTransport">
          <button type="button" id="fmPrev" aria-label="${tr("上一台")}">${glyph("previous")}</button>
          <button type="button" id="listen"></button>
          <button type="button" id="fmNext" aria-label="${tr("下一台")}">${glyph("next")}</button>
        </div>
      </div>
      <input type="range" id="fmSeek" hidden min="0" step="0.1" value="0" aria-label="${tr("播放进度")}">
    </div>
    <div class="fmMix">
      <label>${glyph("sound")}<input type="range" id="musicVolume" aria-label="${tr("音乐音量")}" value="45"></label>
      <label>${glyph("clock")}<select id="fmTimer" aria-label="${tr("定时暂停")}">
        <option value="0">${tr("定时暂停")}</option>
        ${[15, 30, 60].map((n) => `<option value="${n}">${n} min</option>`).join("")}
      </select></label>
    </div>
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
        ${
          credits[key]
            ? `<small>${credits[key]}</small>`
            : `<button type="button" id="importAudio">${glyph("play")}${tr("选择本机音乐")}</button>
        <div id="fmQueue"></div>
        <input type="file" accept="audio/*" id="audioFiles" hidden multiple>
        <small>${tr("文件不上传，歌单和收藏仅保留在当前会话。")}</small>`
        }
      </div>`,
        )
        .join("")}
      <div data-shelf="mix" id="fmLayers"></div>
    </div>`;

  const selector = $("station"),
    btn = $("listen"),
    status = $("radioState");
  const mac = desktopMusic(root, music, {
    enter(record) {
      stop(true);
      selected = record;
      enabled = false;
      status.textContent = tr("正在连接…");
      reflect();
    },
    update(playing, changed) {
      enabled = playing;
      if (!changed) return progress();
      status.textContent = "";
      reflect();
      display(playing);
    },
    exit() {
      selected = local.find((item) => item.id === selector.value) ?? local[0];
      pause(true);
    },
  });
  if (mac) {
    root.querySelector('[data-source="mix"]').remove();
    $("fmLayers").remove();
  }
  const layers = mac ? null : mixer($("fmLayers"));
  const sources = root.querySelectorAll("[data-source]");
  const shelves = root.querySelectorAll("[data-shelf]");
  function show(key) {
    for (const b of sources)
      b.setAttribute("aria-pressed", String(b.dataset.source === key));
    for (const el of shelves) el.inert = el.dataset.shelf !== key;
  }
  for (const b of sources) b.onclick = () => show(b.dataset.source);
  show(mac ? "music" : "local");

  const radioBridge = window.webkit?.messageHandlers?.tideRadio;
  let nativeId = 0,
    nextId = 0;
  const files = [];
  let selected = local[0],
    enabled = !mac && soundOn("music"),
    unlocked = false;
  let track,
    disconnect,
    buffering,
    sleep,
    duckTimer,
    ducked = false;
  const level = () =>
    (Number($("musicVolume").value) / 100) * (ducked ? 0.25 : 1);
  function volume() {
    if (nativeId)
      void radioBridge
        .postMessage({ action: "volume", id: nativeId, level: level() })
        .catch(() => {});
    if (track) track.volume = level();
  }
  $("musicVolume").oninput = volume;
  const seek = $("fmSeek");
  function progress() {
    const audio = mac?.active ? selected : track;
    const ready =
      (mac?.active || selected.url || selected.file) &&
      Number.isFinite(audio?.duration) &&
      audio.duration > 0;
    seek.hidden = !ready;
    if (!ready) return;
    seek.max = audio.duration;
    if (!seek.matches(":active")) seek.value = audio.currentTime;
    const clock = (n) =>
      Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
    const elapsed = clock(Number(seek.value)) + " / " + clock(audio.duration);
    seek.setAttribute("aria-valuetext", elapsed);
    $("fmSource").textContent = elapsed + " · " + selected.genre;
  }
  seek.oninput = () => {
    if (track && (selected.url || selected.file))
      track.currentTime = Number(seek.value);
  };
  seek.onchange = () => {
    if (mac?.active) void mac.send("seek", { value: Number(seek.value) });
  };
  function reflect() {
    $("fmTitle").title = selected.title;
    $("fmTitle").textContent = selected.title;
    $("fmSource").textContent =
      (selected.live
        ? "LIVE"
        : mac?.active
          ? "Apple Music"
          : selected.url
            ? "PLAY"
            : "VINYL") +
      " · " +
      selected.genre;
    progress();
    root.dataset.tone = selected.live ? "live" : selected.id;
    for (const row of root.querySelectorAll("[data-record]"))
      row.setAttribute(
        "aria-pressed",
        String(row.dataset.record === selected.id),
      );
    btn.innerHTML = glyph(enabled ? "pause" : "play");
    btn.setAttribute("aria-label", enabled ? tr("暂停音乐") : tr("播放音乐"));
    btn.setAttribute("aria-pressed", String(enabled));
    if (mac) {
      $("fmPrev").setAttribute(
        "aria-label",
        mac.active ? tr("上一首") : tr("上一台"),
      );
      $("fmNext").setAttribute(
        "aria-label",
        mac.active ? tr("下一首") : tr("下一台"),
      );
    }
    for (const row of $("fmQueue").querySelectorAll(".fmTrack"))
      row.setAttribute("aria-pressed", String(row.record === selected));
    if ($("studioMix")) $("studioMix").dataset.playing = String(enabled);
  }
  let childPlayback;
  function display(playing) {
    root.dataset.playing = playing ? selected.id : "";
    const audio = mac?.active ? selected : track;
    const fraction = () =>
      Number.isFinite(audio?.duration) && audio.duration
        ? audio.currentTime / audio.duration
        : 0;
    onPlayback?.(playing ? selected : null, fraction);
    childPlayback?.(playing ? selected : null, fraction);
  }
  function stop(discard = false) {
    clearTimeout(buffering);
    if (nativeId) {
      void radioBridge
        .postMessage({ action: "stop", id: nativeId })
        .catch(() => {});
      nativeId = 0;
      disconnect?.();
      disconnect = undefined;
    }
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
    if (layers?.active()) return;
    clearTimeout(sleep);
    $("fmTimer").value = "0";
  }
  function start(retry = false) {
    if (mac?.active) return;
    reflect();
    if (!enabled || !unlocked || nativeId) return;
    const native = selected.web && radioBridge && !retry;
    const id = native ? ++nextId : 0;
    const audio = native ? null : (track ?? new Audio());
    const current = () =>
      enabled && (native ? nativeId === id : track === audio);
    const fail = () => {
      if (!current()) return;
      // Retry once on a different playback path, keeping the sleep timer.
      if (
        selected.web &&
        !retry &&
        (native || globalThis.MediaSource?.isTypeSupported("audio/mpeg"))
      ) {
        stop(true);
        start(true);
        return;
      }
      pause(true);
      status.textContent = tr("播放失败，点播放重试");
    };
    const waiting = () => {
      if (!current()) return;
      display(false);
      clearTimeout(buffering);
      if (selected.live || selected.url) {
        status.textContent = retry ? tr("正在重连…") : tr("正在连接…");
        buffering = setTimeout(fail, 12000);
      }
    };
    const playing = () => {
      if (!current() || audio?.paused) return;
      clearTimeout(buffering);
      status.textContent = "";
      display(true);
    };
    if (native) {
      nativeId = id;
      const receive = ({ detail }) => {
        if (!current() || detail?.id !== id) return;
        if (detail.state === "playing") playing();
        else if (detail.state === "waiting") waiting();
        else fail();
      };
      window.addEventListener("tidenest-radio", receive);
      disconnect = () => window.removeEventListener("tidenest-radio", receive);
      waiting();
      radioBridge
        .postMessage({
          action: "play",
          station: selected.id,
          id,
          level: level(),
        })
        .then((ok) => {
          if (!ok) fail();
        })
        .catch(fail);
      return;
    }
    if (!track) {
      track = audio;
      audio.loop = local.includes(selected);
      if (selected.url || selected.file)
        audio.ondurationchange = audio.ontimeupdate = progress;
      audio.onplaying = playing;
      audio.onwaiting = waiting;
      audio.onerror = fail;
      audio.onended = selected.url
        ? () => {
            if (current()) pause(true);
          }
        : selected.file
          ? () => {
              if (current()) skip(1);
            }
          : fail;
      audio.onpause = () => {
        if (current() && audio.paused) display(false);
      };
      if (selected.file) {
        const url = URL.createObjectURL(selected.file);
        audio.src = url;
        disconnect = () => URL.revokeObjectURL(url);
      } else if (selected.live) {
        const url = selected.web
          ? "https://radio.oldforge.tech/listen/" + selected.id + "/radio.mp3"
          : "https://locus.creacast.com:9443/" + selected.id + ".mp3";
        if (selected.web && (!retry || radioBridge)) audio.src = url;
        else disconnect = connectStream(audio, url, fail);
      } else if (selected.url) audio.src = selected.url;
      else audio.src = "/audio/" + selected.id + ".mp3";
    }
    volume();
    if (!audio.paused) return;
    if (selected.live || selected.url) waiting();
    Promise.resolve(audio.play()).catch(fail);
  }
  function choose(record, manual) {
    if (!record) return;
    if (mac?.active) mac.leave(true);
    if (
      record === selected &&
      enabled &&
      (nativeId || (track && !track.paused))
    )
      return;
    if (record !== selected || record.file) stop(true);
    selected = record;
    status.textContent = "";
    if (manual) {
      manualChoice = enabled = unlocked = true;
      saveSound("music", true);
    }
    if (manual || !mac) show(selected.shelf ?? "local");
    start();
  }
  function tune(record) {
    choose(record, true);
    if (local.includes(record)) {
      selector.value = record.id;
      // Notify the shared preference store, without broadcasting live choices.
      selector.dispatchEvent(new Event("change"));
    }
  }
  selector.onchange = () => {
    const next = local.find((row) => row.id === selector.value);
    if (next !== selected && local.includes(selected)) choose(next, false);
  };
  for (const [key, items] of Object.entries(catalog)) {
    for (const record of items) {
      record.shelf = key;
      root.querySelector(
        `[data-shelf="${key}"] [data-record="${record.id}"]`,
      ).onclick = () => tune(record);
    }
  }
  $("importAudio").onclick = () => $("audioFiles").click();
  $("audioFiles").onchange = (event) => {
    const list = [...event.target.files];
    if (!list.length) return;
    const added = list.map((file) => ({ id: "file", file, title: file.name }));
    files.push(...added);
    favoritesOnly = false;
    event.target.value = "";
    queue();
    tune(added[0]);
  };
  let shuffle = false,
    favoritesOnly = false;
  function queue() {
    const box = $("fmQueue");
    box.replaceChildren();
    if (!files.length) return;
    function button(parent, label, click) {
      const el = document.createElement("button");
      el.type = "button";
      el.textContent = label;
      el.onclick = click;
      parent.append(el);
      return el;
    }
    const random = button(box, tr("随机播放"), () => {
      shuffle = !shuffle;
      random.setAttribute("aria-pressed", String(shuffle));
    });
    random.setAttribute("aria-pressed", String(shuffle));
    const favorites = files.filter((item) => item.favorite);
    if (!favorites.length) favoritesOnly = false;
    if (favorites.length) {
      const filter = button(box, tr("只听收藏"), () => {
        favoritesOnly = !favoritesOnly;
        queue();
        if (favoritesOnly && !selected.favorite) tune(favorites[0]);
      });
      filter.setAttribute("aria-pressed", String(favoritesOnly));
    }
    files.forEach((item, index) => {
      if (favoritesOnly && !item.favorite) return;
      item.genre = index + 1 + " / " + files.length;
      const row = document.createElement("div");
      const song = button(row, item.title, () =>
        item === selected ? btn.click() : tune(item),
      );
      song.className = "fmTrack";
      song.record = item;
      song.setAttribute("aria-pressed", String(item === selected));
      song.title = item.title;
      const star = button(row, item.favorite ? "★" : "☆", () => {
        item.favorite = !item.favorite;
        queue();
      });
      star.setAttribute("aria-label", tr("收藏") + " " + item.title);
      star.setAttribute("aria-pressed", String(!!item.favorite));
      button(row, "×", () => {
        if (selected === item) {
          pause(true);
          selected = local[0];
        }
        files.splice(index, 1);
        queue();
        reflect();
      }).setAttribute("aria-label", tr("移除") + " " + item.title);
      box.append(row);
    });
  }
  function skip(delta) {
    if (mac?.active) return mac.send(delta > 0 ? "next" : "previous");
    const items = selected.file
      ? favoritesOnly
        ? files.filter((item) => item.favorite)
        : files
      : catalog[selected.shelf];
    if (!items.includes(selected)) return tune(items[0]);
    if (selected.file && shuffle && delta > 0 && items.length > 1)
      delta = 1 + Math.floor(Math.random() * (items.length - 1));
    tune(
      items[(items.indexOf(selected) + items.length + delta) % items.length],
    );
  }
  $("fmPrev").onclick = () => skip(-1);
  $("fmNext").onclick = () => skip(1);
  btn.onclick = () => {
    if (mac?.active) return mac.send(enabled ? "pause" : "play");
    if (enabled) pause();
    else {
      manualChoice = enabled = unlocked = true;
      start();
    }
    saveSound("music", enabled);
  };
  $("fmTimer").onchange = () => {
    clearTimeout(sleep);
    const minutes = Number($("fmTimer").value);
    if (minutes)
      sleep = setTimeout(() => {
        layers?.stop();
        if (mac?.active) {
          $("fmTimer").value = "0";
          return mac.send("pause");
        }
        pause();
      }, minutes * 60000);
  };
  reflect();
  onAudioGesture((e) => {
    unlocked = true;
    if (enabled && !root.contains(e.target)) start();
  });
  if (layers) window.addEventListener("pagehide", layers.stop);
  window.addEventListener("pagehide", () => {
    if (mac?.active) return mac.leave();
    selected.live || selected.url ? pause() : stop(true);
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && !selected.live && !selected.url) start();
  });
  const player = {
    root,
    attachPlayback(callback) {
      childPlayback = callback;
      if (callback) display(!!root.dataset.playing);
    },
    explicit: () =>
      mac?.active ||
      (manualChoice && enabled) ||
      layers?.active() ||
      files.length > 0,
    speech(playing) {
      clearTimeout(duckTimer);
      const apply = () => {
        if (ducked === playing) return;
        ducked = playing;
        volume();
        mac?.speech(playing);
      };
      if (playing) apply();
      else duckTimer = setTimeout(apply, 240);
    },
  };
  audioNavigation(player);
  return player;
}
