import { monitor, names, quiet } from "./events.js";
const $ = (id) => document.getElementById(id);
export function alerts() {
  const read = monitor(),
    muted = new Set(),
    dialog = $("sounds");
  let audio,
    enabled = false,
    groupUntil = 0,
    successUntil = 0,
    hide,
    playing = [],
    people = new Map(),
    roster = "";
  const toggle = $("audio-toggle"),
    button = $("audio-settings");
  function stop() {
    for (const node of playing) node.stop();
    playing = [];
  }
  function disable() {
    enabled = false;
    stop();
    button.textContent = "静音";
    toggle.textContent = "开启提示音";
    toggle.setAttribute("aria-pressed", "false");
  }
  async function enable() {
    try {
      audio ??= new AudioContext();
      await audio.resume();
      enabled = true;
      button.textContent = "提示音已开";
      toggle.textContent = "关闭提示音";
      toggle.setAttribute("aria-pressed", "true");
      $("audio-message").textContent = "已启用，仅当前聚焦的页面发声。";
    } catch {
      disable();
      $("audio-message").textContent = "此浏览器无法播放声音，文字提示仍可用。";
    }
  }
  function play(kind) {
    if (
      !enabled ||
      document.hidden ||
      !document.hasFocus() ||
      audio.state !== "running"
    )
      return;
    const level = Number($("volume").value) / 100;
    if (!level) return;
    stop();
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
      playing.push(node);
      node.onended = () => {
        node.disconnect();
        gain.disconnect();
        playing = playing.filter((n) => n !== node);
      };
    }
  }
  button.onclick = () => dialog.showModal();
  toggle.onclick = async () => {
    if (enabled) {
      disable();
      $("audio-message").textContent = "已静音，文字提示保持开启。";
    } else await enable();
  };
  window.addEventListener("blur", stop);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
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
    if (!enabled) return ($("audio-message").textContent = "请先开启提示音。");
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
                  ? batch.length + " 项"
                  : (people.get(batch[0].agentId) ?? "未关联成员")),
            ]
          : [];
      })
      .join("　");
    $("event-note").textContent = text;
    clearTimeout(hide);
    hide = setTimeout(() => ($("event-note").textContent = ""), 5500);
    if (!enabled || document.hidden || !document.hasFocus()) return events;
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
      event &&
      (now >= groupUntil || event.kind === "failure") &&
      (event.kind !== "success" || now >= successUntil)
    ) {
      groupUntil = now + 350;
      if (event.kind === "success") successUntil = now + 3000;
      // Chromium may expose multiple focused windows. Never queue stale audio.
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
