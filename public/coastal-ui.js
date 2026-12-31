import { showWorkspaceChoices } from "./workspace.js";
import { tr, localizeShell, languagePicker } from "./i18n.js";
import { followWeather } from "./local-weather.js";
import { bindSound } from "./audio-settings.js";
import { nameDisplay } from "./name-display.js";
const $ = (id) => document.getElementById(id);
const paths = {
  previous: '<path d="M5 5v14M19 5 8 12l11 7Z" fill="currentColor"/>',
  next: '<path d="M19 5v14M5 5l11 7-11 7Z" fill="currentColor"/>',
  house: '<path d="M2 11 12 3l10 8M5 9v11h5v-6h4v6h5V9"/>',
  board:
    '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9v6m4-6v3m4-3v5"/>',
  shirt: '<path d="m8 3-6 3 2 6 3-1v10h10V11l3 1 2-6-6-3a4 4 0 0 1-8 0Z"/>',
  reset: '<path d="M3 4v6h6M3 10a9 9 0 1 1 2.3 8"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  route:
    '<circle cx="12" cy="12" r="9.5"/><path d="m16.5 7.5-2.8 6.2-6.2 2.8 2.8-6.2z"/>',
  wheel:
    '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6m0 6v6m-8.5-13 6 3m5 2 6 3m0-8-6 3m-5 2-6 3"/>',
  camera:
    '<path d="m7 7 2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"/><circle cx="12" cy="13" r="3.5"/>',
  exit: '<path d="M11 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6m-1-8h11m-4-4 4 4-4 4"/>',
  alert: '<path d="M10 4q2-3 4 0l8 14q1 3-2 3H4q-3 0-2-3zM12 9v5m0 3v.2"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v5m8-5v5M3 11h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  pause: '<circle cx="12" cy="12" r="9"/><path d="M9 9v6m6-6v6"/>',
  gear: '<path d="m9 4 .7-2h4.6l.7 2 2.2 1.3 2.1-.4 2.3 4-1.5 1.6v3l1.5 1.6-2.3 4-2.1-.4L15 20l-.7 2H9.7L9 20l-2.2-1.3-2.1.4-2.3-4 1.5-1.6v-3L2.4 8.9l2.3-4 2.1.4Z"/><circle cx="12" cy="12" r="3.4"/>',
  walk: '<circle cx="14" cy="4" r="2"/><path d="m6 13 1-4 5-2 4 4 3 1M12 7l-2 7 5 3 1 5M10 14l-2 5-4 2"/>',
  expand: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  shrink: '<path d="M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6"/>',
  members:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a7 6 0 0 1 14 0v1H2Zm14-15a3.5 3.5 0 0 1 0 6.5m2 3a5 5 0 0 1 4 5.5h-2"/>',
  meeting:
    '<rect x="3" y="4" width="18" height="13" rx="3"/><path d="M12 17v4m-4 0h8M7 12l3-3 3 2 4-4"/>',
  tasks: '<rect x="4" y="4" width="16" height="17" rx="3"/><path d="m7 10 1.5 1.5 2.5-3M14 10h3M7 16h3m4 0h3"/>',
  bell: '<path d="M4 17c-1-1 2-3 2-6V9a6 6 0 1 1 12 0v2c0 3 3 5 2 6H4ZM10 20a2.3 2.3 0 0 0 4 0M12 3V2"/>',
  radio:
    '<rect x="2.5" y="7" width="19" height="14" rx="3"/><path d="m5 7 13-5m-3 11h3m-3 3h2"/><circle cx="8.6" cy="14" r="3.1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
};
export function glyph(key) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
    paths[key] +
    "</svg>"
  );
}
export function icon(id, key, label) {
  const b = $(id);
  b.classList.add("gameIcon");
  b.innerHTML = glyph(key);
  b.setAttribute("aria-label", label);
  b.dataset.tip = label;
}
const weatherFields = `<fieldset class="climateOptions">
<legend>${tr("别墅环境")}</legend>
<div class="skySwatch"><i></i><strong id="skyLabel">${tr("白天 · 晴朗")}</strong></div>
<label>${tr("时间")}<select id="dayTime">
<option value="auto">${tr("跟随本机时间")}</option><option value="day">${tr("白天")}</option><option value="dawn">${tr("清晨")}</option><option value="dusk">${tr("日落")}</option><option value="night">${tr("夜晚")}</option>
</select></label><label>${tr("天气")}<select id="weather"><option value="auto">${tr("跟随本机位置")}</option><option value="clear">${tr("晴朗")}</option><option value="cloudy">${tr("多云")}</option><option value="snow">${tr("下雪")}</option><option value="rain">${tr("小雨")}</option><option value="storm">${tr("雷雨")}</option></select></label>
<section id="localWeather">
<button id="weatherSync" type="button">${tr("允许定位")}</button>
<small id="weatherHint" role="status"></small>
<small>${tr("仅发送保留一位小数的经纬度到")} <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>${tr("，每 15 分钟更新。")}</small>
</section>
</fieldset>`;

// Share only non-sensitive settings. A stored preference never starts playback.
function preferences() {
  const fields = {
    characterMode: "characters",
    graphicsQuality: "quality",
    lookSensitivity: "lookSensitivity",
    carpetColor: "carpet",
    animateNotices: "noticeAnimation",
    dayTime: "time",
    weather: "weather",
    musicVolume: "music",
    station: "station",
    seaVolume: "waves",
    fxVolume: "fx",
    reactionVolume: "reactionVolume",
    reactionSource: "reactionSource",
    speechLanguage: "speechLanguage",
    ringVolume: "ring",
    volume: "ring",
    zone: "zone",
  };
  for (const [id, name] of Object.entries(fields)) {
    const el = $(id);
    if (!el) continue;
    const key = "atm.coast." + name;
    const toggle = el.type === "checkbox";
    function apply(value) {
      if (toggle) {
        if (value === "off" || value === "on") el.checked = value === "on";
        return;
      }
      if (value == null || el.value === value) return;
      if (
        el.options
          ? !Array.from(el.options).some((o) => o.value === value)
          : !/^\d{1,3}$/.test(value) ||
            Number(value) < Number(el.min || 0) ||
            Number(value) > Number(el.max || 100)
      )
        return;
      el.value = value;
      el.dispatchEvent(new Event(el.options ? "change" : "input"));
    }
    const restore = () => {
      try {
        apply(localStorage.getItem(key));
      } catch {}
    };
    restore();
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) restore();
    });
    el.addEventListener(el.options ? "change" : "input", () => {
      try {
        localStorage.setItem(key, toggle ? (el.checked ? "on" : "off") : el.value);
      } catch {}
    });
    window.addEventListener("storage", (e) => {
      if (e.key === key) apply(e.newValue);
    });
  }
}

export function settings(villa) {
  localizeShell();
  if (villa) for (const id of ["effects", "ambience", "rainSound", "chimes", "reactions", "dialogVoice", "taskVoice"]) bindSound($(id));
  const links = document.querySelectorAll(".homeLinks :is(a,button)");
  const symbolsByPage = ["house", "board", "calendar", "shirt"];
  links.forEach((link, i) =>
    link.insertAdjacentHTML("afterbegin", glyph(symbolsByPage[i])),
  );
  const dialog = $(villa ? "mix" : "sounds"),
    form = dialog.querySelector("form");
  const button = villa ? "settingsButton" : "audio-settings";
  const close = form.querySelector("button");
  if (!close.id) close.id = "closeSettings";
  icon(close.id, "close", tr("关闭设置"));
  icon(button, "gear", tr("系统设置"));
  const title = form.querySelector("h2");
  title.textContent = tr("系统设置");
  const tabs = document.createElement("div");
  tabs.className = "settingTabs";
  const sky = document.createElement("section");
  sky.innerHTML = weatherFields + `<fieldset>
    <legend>${tr("沉浸漫游")}</legend>
    <div class="lookSpeed">
      <label for="lookSensitivity">${tr("鼠标灵敏度")}</label>
      <output id="lookValue" for="lookSensitivity">100%</output>
      <button type="button" id="resetLookSpeed">${tr("恢复默认")}</button>
      <input type="range" id="lookSensitivity" min="25" max="250" step="5" value="100">
    </div>
  </fieldset><fieldset>
    <legend>${tr("3D 画面")}</legend>
    <label>${tr("画质")}<select id="graphicsQuality">
      <option value="auto">${tr("自动画质")}</option>
      <option value="eco">${tr("节能")}</option>
      <option value="balanced">${tr("均衡")}</option>
      <option value="high" selected>${tr("高清")}</option>
      <option value="ultra">${tr("极致")}</option>
    </select></label>
    <small>${tr("自动画质根据全景流畅度调整。节能和均衡关闭接触阴影，节能还会降低全景刷新率。")}</small>
    <label>${tr("走廊地毯")}<select id="carpetColor">
      <option value="sand">${tr("暖沙")}</option>
      <option value="mint">${tr("薄荷绿")}</option>
      <option value="rose">${tr("珊瑚粉")}</option>
      <option value="blue">${tr("海盐蓝")}</option>
    </select></label>
    ${villa ? `<button type="button" id="scenePhoto">${tr("拍摄场景 · P")}</button><small>${tr("保存无界面的照片，画面可能包含任务大屏。")}</small>` : ""}
  </fieldset>`;
  const sensitivity = sky.querySelector("#lookSensitivity");
  const value = sky.querySelector("#lookValue");
  function showSensitivity() {
    value.value = sensitivity.value + "%";
    sensitivity.setAttribute("aria-valuetext", value.value);
  }
  showSensitivity();
  sensitivity.addEventListener("input", showSensitivity);
  sky.querySelector("#resetLookSpeed").onclick = () => {
    sensitivity.value = sensitivity.defaultValue;
    sensitivity.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const radio = $("radio"),
    audio = document.createElement("section");
  audio.className = "audioControls";
  for (const child of [...form.children])
    if (![title, close, radio].includes(child)) audio.append(child);
  const content = document.createElement("div");
  content.className = "settingContent";
  const characters = document.createElement("section");
  characters.innerHTML = `<fieldset>
    <legend>${tr("别墅成员")}</legend>
    <label>${tr("角色风格")}<select id="characterMode">
      <option value="q">${tr("Q 版")}</option>
      <option value="vrm">${tr("成人比例 · 二次元")}</option>
    </select></label>
    <label><input id="showNames" type="checkbox" checked>${tr("显示头顶姓名")}</label>
    <label><input id="animateNotices" type="checkbox" checked>${tr("动态消息头像")}</label>
    <p id="characterStatus" role="status"></p>
    <p>${tr("八位角色各有 Q 版和二次元造型，按成员固定在本机。漫游、对话和新通知跟随画风。Q 版自定义装扮会保留。")}</p>
    <a href="/villa.html?view=team&amp;try=rui">${tr("在形象工作室看合影 ↗")}</a>
  </fieldset>`;
  const binding = document.createElement("fieldset");
  binding.innerHTML = ("<legend>" + tr("Multica 工作区") + "</legend><strong id=\"workspaceStatus\">" + tr("正在读取绑定…") + "</strong><p>" + tr("由当前服务绑定。角色和音色偏好保存在本机。") + "</p>");
  const workspace = document.createElement("section");
  workspace.append(binding);
  content.append(workspace);
  content.append(sky, characters, audio, radio);
  form.append(tabs, content);
  languagePicker(form);
  const panels = { sky, characters, workspace, audio, radio };
  const labels = {
    sky: tr("天气"),
    characters: tr("角色"),
    workspace: tr("工作区"),
    audio: tr("声音"),
    radio: tr("电台"),
  };
  const symbols = {
    sky: "sun",
    characters: "members",
    workspace: "board",
    audio: "sound",
    radio: "radio",
  };
  function choose(id) {
    for (const [name, el] of Object.entries(panels)) el.hidden = name !== id;
    for (const tab of tabs.children)
      tab.setAttribute("aria-pressed", String(tab.dataset.section === id));
    dialog.dataset.section = id;
    if (id === "workspace") showWorkspaceChoices();
    content.scrollTop = 0;
  }
  for (const [key, label] of Object.entries(labels)) {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.dataset.section = key;
    tab.innerHTML = glyph(symbols[key]) + label;
    tab.onclick = () => choose(key);
    tabs.append(tab);
  }
  const note = document.createElement("small");
  note.className = "settingNote";
  note.textContent = tr("首次点击或按键后播放。声音开关保存在本机。");
  content.append(note);
  const open = (id) => {
    choose(id);
    if (!dialog.open) dialog.showModal();
  };
  const shortcut = document.createElement("button");
  shortcut.id = "workspaceButton";
  shortcut.type = "button";
  shortcut.textContent = tr("工作区");
  shortcut.setAttribute("aria-haspopup", "dialog");
  shortcut.onclick = () => open("workspace");
  $("connection").before(shortcut);
  $(button).onclick = () => open(villa ? "sky" : "audio");
  if (villa) {
    for (const id of ["walkSky", "sceneSettings", "walkSettings"])
      $(id).onclick = () => open("sky");
    $("studioMix").onclick = () => open("radio");
    $("soundButton").onclick = () => open("radio");
  } else {
    nameDisplay($("showNames"), () => {});
  }
  choose("sky");
  return () => {
    preferences();
    followWeather();
  };
}
