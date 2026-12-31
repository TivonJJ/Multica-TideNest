import { tr } from "./i18n.js";
import { glyph } from "./coastal-ui.js";

// Only the main frame of the macOS host owns this connection. The normal
// player keeps its own volume, playback preference and voice ducking.
export function desktopMusic(root, stations, { enter, update, exit }) {
  const bridge = window.webkit?.messageHandlers?.tideMusic;
  if (!bridge || window !== top) return;
  root.classList.add("macFM");
  const find = (selector) => root.querySelector(selector);
  find(".fmTabs").insertAdjacentHTML(
    "afterbegin",
    '<button type="button" data-source="music">Apple Music</button>',
  );
  const panel = document.createElement("div");
  panel.dataset.shelf = "music";
  panel.innerHTML = `
    <div class="amHead"><strong>Apple Music</strong>
      <button type="button" id="fmConnect"><span></span></button>
    </div>
    <small role="status"></small>
    <div class="amCategories">
      <button type="button" data-am="radio">${tr("电台")}</button>
      <button type="button" data-am="picks">${tr("精选歌单")}</button>
      <button type="button" data-am="library">${tr("资料库")}</button>
      <button type="button" data-am="recommendations">${tr("为你推荐")}</button>
    </div>
    <div class="amItems"></div>`;
  find(".fmStations").append(panel);
  const connect = find("#fmConnect"),
    label = find("#fmConnect span"),
    note = panel.querySelector("small"),
    items = find(".amItems"),
    record = find(".fmRecord"),
    localVolume = find("#musicVolume"),
    volume = localVolume.cloneNode();
  volume.id = "macVolume";
  volume.setAttribute("aria-label", tr("「音乐」App 音量"));
  volume.hidden = true;
  localVolume.after(volume);

  const help = tr(
    "连接后，可在这里控制 Mac 上的「音乐」。首次连接需允许自动化。",
  );
  const connectLabel = tr("连接「音乐」");
  label.textContent = connectLabel;
  note.textContent = help;
  let track,
    timer,
    speaking = false,
    revision = 0,
    ready = false;
  const post = (message) => bridge.postMessage(message).catch(() => null);

  function leave(pause = false, message = help) {
    if (!track) return;
    clearTimeout(timer);
    revision++;
    if (pause && ready && track.playing) void post({ action: "pause" });
    void post({ action: "disconnect" });
    delete root.dataset.linked;
    track = null;
    ready = false;
    record.replaceChildren();
    label.textContent = connectLabel;
    note.textContent = message;
    volume.hidden = true;
    browse("radio");
    localVolume.hidden = false;
    exit();
  }

  async function artwork(current, key) {
    const result = await post({ action: "artwork" });
    if (!result?.artwork?.startsWith("data:image/jpeg;base64,")) return;
    const image = new Image();
    image.alt = "";
    image.src = result.artwork;
    try {
      await image.decode();
    } catch {
      return;
    }
    if (track !== current || track.key !== key) return;
    track.cover = image;
    record.replaceChildren(image);
    update(track.playing, true);
  }

  async function send(action, params = {}) {
    if (!track || (!ready && action !== "connect")) return;
    if (action === "play" && track.empty) {
      note.textContent = tr("队列为空，请选择歌单或电台。");
      return browse("library");
    }
    clearTimeout(timer);
    const request = ++revision;
    const result = await post({ action, ...params });
    if (request !== revision) return;
    if (typeof result?.playing !== "boolean") {
      if (result?.error === "denied")
        return leave(
          false,
          tr(
            "请在系统设置 → 隐私与安全性 → 自动化中允许 TideNest 控制「音乐」，再重新连接。",
          ),
        );
      if (result?.error === "closed")
        return leave(false, tr("「音乐」已退出。点连接可重新打开。"));
      if (!ready || action === "sync")
        return leave(false, tr("暂时无法连接「音乐」，请重试。"));
      note.textContent = tr(
        "「音乐」无法执行此操作，请在 App 中检查播放队列。",
      );
    } else {
      if (speaking && result.playing && !track.playing) void post({action:"duck"});
      ready = true;
      label.textContent = tr("断开连接");
      volume.disabled = false;
      if (!volume.matches(":active")) volume.value = result.volume;
      const { title, artist, album, playing, duration, position } = result;
      const key = JSON.stringify([title, artist, album]);
      const changed = track.key !== key;
      const refresh =
        changed || playing !== track.playing || !!duration !== !!track.duration;
      Object.assign(track, {
        key,
        empty: !title && !playing,
        playing,
        title: title || (playing ? "Apple Music" : tr("尚未播放")),
        genre: artist || album || "Apple Music",
        live: !!title && !duration,
        duration: duration || 0,
        currentTime: position || 0,
      });
      if (changed) {
        record.replaceChildren();
        track.cover = null;
        if (title) void artwork(track, key);
      }
      if (refresh || action !== "sync")
        note.textContent =
          [artist, album].filter(Boolean).join(" · ") ||
          (title || playing
            ? tr("断开连接后，「音乐」会继续播放。")
            : tr("队列为空，请选择歌单或电台。"));
      update(playing, refresh);
    }
    // One poll at a time. A newer command or a source change retires this reply.
    timer = setTimeout(() => send("sync"), document.hidden ? 4000 : 1000);
  }

  async function ensureConnection() {
    if (track) return ready;
    track = { id: "music", title: "Apple Music", genre: tr("正在连接…") };
    label.textContent = tr("取消连接");
    note.textContent = tr("正在连接…");
    localVolume.hidden = volume.disabled = true;
    volume.hidden = false;
    root.dataset.linked = "true";
    enter(track);
    await send("connect");
    return ready;
  }
  connect.onclick = () => (track ? leave() : ensureConnection());
  let browseId = 0;
  const categories = panel.querySelectorAll("[data-am]");
  function row(name, tag, badge, action, params) {
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = `<b></b><span></span><em></em>${action === "catalog" ? "↗" : glyph("play")}`;
    button.querySelector("b").textContent = badge;
    button.querySelector("span").textContent = name;
    button.querySelector("em").textContent = tag;
    if (action === "station") button.dataset.stream = params.station;
    button.onclick = async () => {
      if (!(await ensureConnection()) || !items.contains(button)) return;
      if (action !== "catalog") return send(action, params);
      const current = track;
      const opened = await post({ action, ...params });
      if (current === track)
        note.textContent = opened
          ? tr("已在「音乐」中打开，如未自动播放，请点播放。")
          : tr("暂时无法打开，请检查 Apple Music。");
    };
    items.append(button);
  }
  async function browse(category) {
    const id = ++browseId;
    for (const tab of categories)
      tab.setAttribute("aria-pressed", String(tab.dataset.am === category));
    items.replaceChildren();
    items.scrollTop = 0;
    if (category === "radio") {
      for (const [key, title, icon] of [
        ["one", "1", "1"],
        ["chill", "Chill", "≈"],
        ["hits", "Hits", "✦"],
      ])
        row("Apple Music " + title, "Apple Music", icon, "catalog", { key });
      for (const station of stations)
        row(station.title, station.genre, "FM", "station", {
          station: station.id,
        });
      return;
    }
    if (category === "picks") {
      row(tr("咖啡馆日常"), tr("风潮音乐"), "☕︎", "catalog", { key: "coffee" });
      row("The Apple Music 1 List", "Apple Music", "1", "catalog", {
        key: "list",
      });
      return;
    }
    items.textContent = tr("正在加载…");
    if (!(await ensureConnection()) || id !== browseId) {
      if (id === browseId) items.textContent = tr("连接后再试");
      return;
    }
    const data = await post({ action: category });
    if (id !== browseId) return;
    items.replaceChildren();
    const library = category === "library";
    if (!data?.items?.length) {
      items.textContent = library
        ? tr("没有可用歌单，请在「音乐」中添加歌单或选择电台。")
        : tr("个性化推荐暂不可用，请检查 MusicKit 授权，或选择精选歌单。");
      if (!library)
        row(tr("在「音乐」中查看推荐"), "Apple Music", "♪", "catalog", {
          key: "home",
        });
      return;
    }
    for (const { name, index, key, type } of data.items)
      if (library) row(name, tr("播放"), "♫", "playlist", { index, name });
      else
        row(
          name,
          type === "station" ? tr("电台") : tr("歌单"),
          "♪",
          "catalog",
          { key },
        );
  }
  for (const button of categories)
    button.onclick = () => browse(button.dataset.am);
  browse("radio");
  volume.onchange = () => send("volume", { value: Number(volume.value) });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && ready) void send("sync");
  });
  return {
    send,
    leave,
    speech(on) {
      speaking = on;
      if (ready && (!on || track?.playing)) void post({ action: on ? "duck" : "restore" });
    },
    get active() {
      return !!track;
    },
  };
}
