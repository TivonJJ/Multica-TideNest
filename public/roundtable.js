import { tr } from "./i18n.js";
import * as T from "three";
import { speakingMouth, reactFace } from "./face.js";
import { mouthLevel } from "./speech-motion.js";
import { activity } from "./motion.js";

export function statusLine(agent) {
  const task = agent.blocked[0];
  if (task) return tr("等待决策 · ") + task.identifier + " " + task.title;
  const running = agent.work.find((w) => w.status === "running");
  if (running)
    return tr("正在执行 · ") + (running.issue?.title || tr("快照未提供标题"));
  return (
    {
      idle: tr("空闲，暂无进行中的工作。"),
      waiting: tr("有任务正在排队。"),
      offline: tr("成员离线。"),
    }[activity(agent)] ?? tr("暂无工作详情。")
  );
}
export function roundtable({
  actors,
  prepare,
  renderBoard,
  redraw,
  available,
  ask,
  assign,
  host,
  scene,
  renderer,
  visitor,
  reduce,
}) {
  const $ = (id) => document.getElementById(id);
  const invite = $("invite"),
    panel = $("roundtable"),
    topic = $("agenda"),
    notes = $("minutes");
  const lens = new T.PerspectiveCamera(42, 1, 0.1, 120);
  const dims = new T.Vector2();
  let session,
    speaker,
    start,
    label,
    archive = "";
  const guests = () =>
    actors().filter(
      (v) =>
        session?.agents.includes(v.agent.id) && v.agent.state !== "offline",
    );
  const current = () => guests().find((v) => v.agent.id === speaker);
  const picker = $("guestPicker"),
    search = $("guestSearch");
  search.oninput = () => {
    const term = search.value.trim().toLowerCase();
    for (const row of $("guests").children)
      row.hidden = !row.textContent.toLowerCase().includes(term);
    $("guestEmpty").hidden = !!$("guests").querySelector("label:not([hidden])");
    $("guests").scrollTop = 0;
  };
  picker.ontoggle = () => {
    if (picker.open) search.focus({ preventScroll: true });
  };
  function launch() {
    prepare();
    const entries = actors().filter(
      (v) => v.agent.state !== "offline" && !v.agent.trial,
    );
    $("guests").replaceChildren(
      ...entries.map(({ agent }, i) => {
        const l = document.createElement("label"),
          input = document.createElement("input");
        input.type = "checkbox";
        input.value = agent.id;
        input.checked = i < Math.min(3, entries.length);
        l.append(input, agent.name);
        input.onchange = validate;
        return l;
      }),
    );
    picker.open = false;
    search.value = "";
    search.oninput();
    $("lastMinutes").hidden = !archive;
    $("lastMinutes").textContent = archive;
    validate();
    invite.showModal();
  }
  const checked = () =>
    Array.from($("guests").querySelectorAll(":checked"), (el) => el.value);
  function validate() {
    const ids = checked();
    const chips = [];
    for (const input of $("guests").querySelectorAll("input")) {
      input.disabled = !input.checked && ids.length >= 6;
      if (!input.checked) continue;
      const name = input.parentElement.textContent;
      const chip = document.createElement("button");
      chip.type = "button";
      chip.setAttribute("aria-label", tr("移除 ") + name);
      chip.textContent = name + " ×";
      chip.onclick = () => {
        input.checked = false;
        validate();
        picker.querySelector("summary").focus();
      };
      chips.push(chip);
    }
    $("guestChips").replaceChildren(...chips);
    $("begin").disabled =
      !available() ||
      !topic.value.trim() ||
      ids.length < 1 ||
      ids.length > 6 ||
      ids.some(
        (id) =>
          !actors().some(
            (v) => v.agent.id === id && v.agent.state !== "offline",
          ),
      );
    $("guestCount").textContent = available()
      ? (ids.length === 6 ? tr("已满 ") : tr("已选 ")) + ids.length + " / 6"
      : tr("快照不可用");
  }
  function record(text) {
    notes.value += (notes.value ? "\n" : "") + text;
    notes.scrollTop = notes.scrollHeight;
  }
  function turn(id) {
    speaker = id;
    const v = current();
    start = null;
    label = v ? statusLine(v.agent) : tr("参会成员暂不可用");
    $("floorName").textContent = v?.agent.name ?? tr("等待成员");
    $("statement").textContent = label;
    if (v) record(tr("〔快照〕") + v.agent.name + "　" + label);
    for (const b of $("turns").children)
      b.setAttribute("aria-pressed", String(b.value === id));
    renderBoard();
    redraw();
  }
  function sync() {
    if (invite.open) validate();
    if (!session) return;
    const group = guests();
    $("turns").replaceChildren(
      ...group.map(({ agent }) => {
        const b = document.createElement("button");
        b.value = agent.id;
        b.textContent = agent.name;
        b.onclick = () => turn(agent.id);
        b.setAttribute("aria-pressed", String(agent.id === speaker));
        return b;
      }),
    );
    if (!current()) turn(group[0]?.agent.id);
    else if (available() && label !== statusLine(current().agent)) {
      label = statusLine(current().agent);
      $("statement").textContent = label;
    }
    $("nextTurn").disabled = group.length < 2;
    $("conferenceAsk").disabled = $("makeAction").disabled =
      !current() || !available();
    $("conferenceStatus").textContent = available()
      ? tr("本地会议 · 发言摘要来自快照")
      : tr("连接中断 · 保留纪要");
  }
  topic.oninput = validate;
  $("gather").onclick = $("walkGather").onclick = launch;
  $("begin").onclick = () => {
    validate();
    if ($("begin").disabled) return;
    session = {
      agents: checked(),
      title: topic.value.trim(),
      status: "in_progress",
    };
    $("meetingTitle").textContent = session.title;
    notes.value =
      session.title +
      tr("\n参会　") +
      guests()
        .map((v) => v.agent.name)
        .join("、");
    speaker = null;
    invite.close();
    host.classList.add("inSession");
    panel.showModal();
    sync();
    redraw();
  };
  $("nextTurn").onclick = () => {
    const group = guests();
    if (group.length)
      turn(group[(group.indexOf(current()) + 1) % group.length].agent.id);
  };
  $("interject").onclick = () => {
    if (!$("remark").value.trim()) return;
    record(tr("〔主持人〕") + $("remark").value.trim());
    $("remark").value = "";
    start = -Infinity;
  };
  $("conferenceAsk").onclick = () => {
    if (current()) ask(speaker, session.title);
  };
  $("makeAction").onclick = () => {
    if (current())
      assign(current().agent, $("remark").value.trim() || session.title);
  };
  $("finish").onclick = () => panel.close();
  panel.onclose = () => {
    archive = notes.value;
    $("remark").value = "";
    speaker = session = null;
    host.classList.remove("inSession");
    renderBoard();
    redraw();
  };
  $("exportMinutes").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([notes.value], { type: "text/plain;charset=utf-8" }),
    );
    a.download = tr("海景会议纪要.txt");
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  function draw(ms) {
    const v = current(),
      w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    const portrait = w <= 760;
    renderer.getSize(dims);
    if (dims.x !== w || dims.y !== h) renderer.setSize(w, h);
    lens.position.set(10.92, portrait ? 4.85 : 3.78, portrait ? 3.15 : 1.86);
    lens.lookAt(11.03, 1.31, -4.32);
    lens.near = portrait ? 5.17 : 3.45;
    lens.aspect = w / h;
    lens.fov = portrait
      ? Math.max(48, (2 * Math.atan(2.98 / (7 * lens.aspect)) * 180) / Math.PI)
      : 44;
    lens.setViewOffset(
      w,
      h,
      portrait ? 0 : Math.min(211, w * 0.21),
      portrait ? h * 0.215 : 0,
      w,
      h,
    );
    const group = guests();
    const seated = group.filter(
      (person) => person.motion.phase === "meeting",
    ).length;
    const status = available()
      ? tr("本地会议 · 快照摘要 · 已入座 ") + seated + "/" + group.length
      : tr("连接中断 · 保留纪要");
    if ($("conferenceStatus").textContent !== status)
      $("conferenceStatus").textContent = status;
    const speaking = v?.motion.phase === "meeting";
    const pin = $("floorPin");
    pin.hidden = !speaking;
    if (speaking) {
      lens.updateMatrixWorld();
      const pt = (v.cast?.head ?? v.head).getWorldPosition(new T.Vector3());
      const front = v.motion.z > -4;
      pt.y += front ? -0.39 : 0.67;
      pt.project(lens);
      pin.style.left = (pt.x + 1) * 50 + "%";
      pin.style.top = (1 - pt.y) * 50 + "%";
      if (pin.textContent !== v.agent.name) pin.textContent = v.agent.name;
    }
    if (speaking && start === null) start = ms;
    const age = (ms - start) / 1000;
    const gesture = speaking && !reduce.matches && age < 3.8;
    if (gesture) {
      reactFace(v.head);
      const speech = mouthLevel(age, 3.8);
      if (!v.cast) speakingMouth(v.head, speech);
      v.head.rotation.x += 0.08 * Math.sin(age * 6);
      v.limbs[0].shoulder.rotation.x = 0.65 + 0.32 * Math.sin(age * 3) ** 2;
      v.cast?.pose(ms / 1000, { mode: "present", speech });
    }
    const hidden = [
      scene.getObjectByName("conferenceLights"),
      visitor(),
      scene.getObjectByName("canopy"),
    ].filter((o) => o?.visible);
    try {
      hidden.forEach((o) => (o.visible = false));
      renderer.render(scene, lens);
    } finally {
      hidden.forEach((o) => (o.visible = true));
      if (gesture && !v.cast) speakingMouth(v.head);
    }
  }
  return {
    sync,
    draw,
    get session() {
      return session;
    },
    get speaker() {
      return current()?.agent.name;
    },
    quote(id, text) {
      if (session && current() && id === speaker)
        record("〔Multica〕" + current().agent.name + "　" + text);
    },
    created(name, title, key) {
      if (session) record(tr("〔待办 ") + key + "〕" + name + "　" + title);
    },
  };
}
