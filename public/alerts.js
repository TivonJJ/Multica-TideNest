import { desktopAudio, sendAudio } from "./desktop-audio.js";
import { tr } from "./i18n.js";
import { soundOn, saveSound, onAudioGesture } from "./audio-settings.js";
import { radio, tone } from "./radio.js";
import { monitor, names, quiet } from "./events.js";
const $ = (id) => document.getElementById(id);
export function alerts() {
  const station = radio(),
    read = monitor(),
    muted = new Set();
  let audio,
    enabled = soundOn("chimes"),
    groupUntil = 0,
    successUntil = 0,
    hide,
    playing = new Set(),
    people = new Map(),
    roster = "";
  const toggle = $("audio-toggle"),
    button = $("audio-settings");
  function stop() {
    if (desktopAudio()) void sendAudio({ action: "silence" });
    for (const node of playing) node.stop();
    playing.clear();
  }
  function disable() {
    enabled = false;
    stop();
    button.dataset.sound = "off";
    toggle.textContent = tr("开启提示音");
    toggle.setAttribute("aria-pressed", "false");
  }
  function showEnabled() {
    button.dataset.sound = "on";
    toggle.textContent = tr("关闭提示音");
    toggle.setAttribute("aria-pressed", "true");
  }
  if (enabled) showEnabled();
  else disable();
  onAudioGesture(() => { if (enabled) enable(); });
  async function enable() {
    enabled = true;
    showEnabled();
    try {
      audio ??= new AudioContext();
      await audio.resume();
      if (!enabled) return;
      $("audio-message").textContent = tr("已启用，切换窗口后仍可接收提示音。");
    } catch {
      if (desktopAudio()) return;
      disable();
      $("audio-message").textContent = tr("此浏览器无法播放声音，文字提示仍可用。");
    }
  }
  function play(kind) {
    if (!enabled || (!desktopAudio() && audio?.state !== "running")) return;
    const level = Number($("volume").value) / 100;
    if (!level) return;
    stop();
    station.duck();
    tone(audio, kind, level, playing);
  }

  window.addEventListener("storage", e => {
    if (e.key !== "atm.sound.chimes" && e.key !== null) return;
    if (!soundOn("chimes")) disable();
    else if (!enabled) enable();
  });
  toggle.onclick = async () => {
    saveSound("chimes", !enabled);
    if (enabled) {
      disable();
      $("audio-message").textContent = tr("已静音，文字提示保持开启。");
    } else await enable();
  };
  window.addEventListener("pagehide", stop);
  for (const [kind, label] of Object.entries(names)) {
    const row = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = true;
    box.id = "event-" + kind;
    row.append(box, label);
    $("event-types").append(row);
    $("sample").add(new Option(label, kind));
  }
  $("preview").onclick = async () => {
    if (!enabled) return ($("audio-message").textContent = tr("请先开启提示音。"));
    play($("sample").value);
  };
  const member = $("audio-member");
  member.onchange = () => ($("mute-member").checked = muted.has(member.value));
  $("mute-member").onchange = (e) => {
    if (e.target.checked) muted.add(member.value);
    else muted.delete(member.value);
  };
  return (snapshot, reset) => {
    people = new Map(snapshot.agents.map((a) => [a.id, a.name]));
    const key = JSON.stringify([...people]);
    if (key !== roster) {
      roster = key;
      const selected = member.value;
      member.replaceChildren(
        ...[...people].map(([id, name]) => new Option(name, id)),
      );
      if (people.has(selected)) member.value = selected;
      $("mute-member").disabled = !people.size;
      member.onchange();
    }
    const events = read(snapshot, reset);
    if (!events.length) return events;
    const text = Object.keys(names)
      .flatMap((kind) => {
        const batch = events.filter((e) => e.kind === kind);
        return batch.length
          ? [
              names[kind] +
                " · " +
                (batch.length > 1
                  ? batch.length + tr(" 项")
                  : (people.get(batch[0].agentId) ?? tr("未关联成员"))),
            ]
          : [];
      })
      .join("　");
    $("event-note").textContent = text;
    clearTimeout(hide);
    hide = setTimeout(() => ($("event-note").textContent = ""), 5500);
    if (!enabled) return events;
    const clock = new Intl.DateTimeFormat("en-GB", {
      timeZone: $("zone").value,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date());
    if (quiet(clock, $("quiet-start").value, $("quiet-end").value))
      return events;
    const now = performance.now();
    const event = events.find(
      (e) => !muted.has(e.agentId) && $("event-" + e.kind).checked,
    );
    if (
      !document.documentElement.dataset.audioHost && event &&
      (now >= groupUntil || event.kind === "failure") &&
      (event.kind !== "success" || now >= successUntil)
    ) {
      groupUntil = now + 350;
      if (event.kind === "success") successUntil = now + 3000;
      // One notification across tabs, without queuing stale audio.
      if (navigator.locks) {
        navigator.locks
          .request(
            "atm-alert-" + event.kind,
            { ifAvailable: true },
            async (lock) => {
              if (!lock || performance.now() - now > 500) return;
              play(event.kind);
              await new Promise((resolve) => setTimeout(resolve, 350));
            },
          )
          .catch(() => {});
      } else play(event.kind);
    }
    return events;
  };
}
