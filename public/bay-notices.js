import { tr } from "./i18n.js";
import * as T from "three";
import { monitor, names } from "./events.js";
import { seatPosition } from "./walk.js";

// A successful run is not a completed issue. Require an observed transition
// in consecutive fresh snapshots, never infer it from missing history.
export function bayMonitor() {
  const read = monitor();
  let previous = new Map(),
    last;
  return (data, reset = false) => {
    const at = Date.parse(data.updatedAt);
    if (!Number.isFinite(at) || at < last) return [];
    const silent =
      reset || data.stale || last === undefined || at - last > 90000;
    const changes = read(data, silent).filter((e) => e.kind !== "start");
    const current = new Map();
    for (const issue of data.issues ?? []) {
      if (!issue.id) continue;
      current.set(issue.id, issue.status);
      if (
        !silent &&
        data.historyAvailable !== false &&
        issue.status === "done" &&
        ["blocked", "in_review"].includes(previous.get(issue.id))
      ) {
        changes.push({
          kind: "success",
          id: issue.id,
          agentId: issue.agentId,
          done: true,
        });
      }
    }
    previous = current;
    last = at;
    const rank = (e) =>
      e.kind === "failure" ? 0 : e.kind === "blocked" ? 1 : e.done ? 2 : 3;
    return changes.sort((a, b) => rank(a) - rank(b));
  };
}

const $ = (id) => document.getElementById(id);
export function bayNotices(scene, camera, actors, audio, onDemo, portrait) {
  const read = bayMonitor(),
    card = $("bayNotice"),
    panel = $("inspection");
  const marker = new T.Mesh(
    new T.TorusGeometry(0.84, 0.056, 8, 48),
    new T.MeshBasicMaterial({ color: 0xffac29 }),
  );
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  scene.add(marker);
  let item,
    pending,
    demo = false,
    shown = false,
    unavailable = false;
  function show(next) {
    if (!panel.hidden) {
      if (!pending || next.kind !== "success") pending = next;
      return;
    }
    if (
      item &&
      !item.demo &&
      !unavailable &&
      next.kind === "success" &&
      item.kind !== "success"
    )
      return;
    item = next;
    unavailable = false;
    card.hidden = false;
    card.dataset.kind = item.kind;
    $("summary").textContent =
      (item.demo ? tr("演示 · ") : "") +
      item.name +
      " · " +
      (item.done ? tr("任务完成") : names[item.kind]);
    portrait(card, item);
    audio.notify(item.kind, item);
  }
  function simulate() {
    if (!demo || !panel.hidden) return;
    shown = true;
    const team = actors();
    const agent = (
      team.find(
        (v) =>
          v.agent.state !== "offline" && !v.agent.work.length && !v.agent.trial,
      ) ??
      team.find((v) => v.motion.phase === "desk") ??
      team[0]
    )?.agent;
    show({
      demo: true,
      kind: "blocked",
      agentId: agent?.id,
      name: agent?.name ?? tr("海湾小队"),
      title: tr("海滨步道验收"),
      description: tr("等待确认木坡道与泳池之间的通行宽度。"),
    });
    if (agent && item?.demo) onDemo(item);
  }
  $("example").onclick = simulate;
  function snapshot(data, reset, active) {
    demo = !!data.demo;
    $("example").hidden = !demo;
    const changes = read(data, reset || data.stale);
    if (item && !item.demo && item.kind === "blocked") {
      const current = data.issues?.find((issue) => issue.id === item.id);
      unavailable = data.stale || current?.status !== "blocked";
    }
    if (!active || data.stale) return;
    const event = changes[0];
    if (!event) return;
    const name =
      data.agents.find((a) => a.id === event.agentId)?.name ?? tr("团队");
    const issue =
      event.done || event.kind === "blocked"
        ? data.issues?.find((i) => i.id === event.id)
        : null;
    show({
      ...event,
      name,
      title: issue?.title ?? names[event.kind],
      description: event.done
        ? tr("任务状态已更新为完成。")
        : issue
          ? tr("请在看板查看阻塞详情。")
          : tr("本条表示一次执行的结果。"),
    });
  }
  function inspect(resting) {
    if (!item || card.hidden) return false;
    card.hidden = true;
    panel.hidden = false;
    $("source").textContent = item.demo
      ? tr("本地模拟 · 不影响真实任务")
      : tr("团队动态 · 只读");
    $("subject").textContent = item.name + " · " + item.title;
    $("followReport").hidden = !item.agentId || unavailable;
    $("resume").textContent = resting ? tr("回到躺椅") : tr("返回漫游");
    $("resume").focus({ preventScroll: true });
    return true;
  }
  function frame() {
    const i = actors().findIndex((v) => v.agent.id === item.agentId);
    const { x, z } = i < 0 ? { x: 0, z: 0 } : seatPosition(i);
    marker.visible = i >= 0;
    marker.position.set(x, 0.975, z);
    const d = Math.max(i < 0 ? 19 : 8, 5 / camera.aspect);
    camera.position.set(x * 0.74, d, z + d * 0.65);
    camera.lookAt(x, 0.76, z);
    const description =
      unavailable && !item.demo
        ? tr("当前快照无法确认此阻塞，请查看看板。")
        : item.description;
    const detail =
      description +
      (i < 0
        ? tr(" 该成员不在当前分组。")
        : actors()[i].motion.phase === "desk"
          ? ""
          : tr(" 已标记工位，成员暂时离席。"));
    if ($("detail").textContent !== detail) $("detail").textContent = detail;
  }
  function clear(resume = false) {
    item = null;
    card.hidden = panel.hidden = true;
    marker.visible = false;
    unavailable = false;
    if (resume && pending) show(pending);
    pending = null;
  }
  return {
    arrival() {
      if (!item || card.hidden) return;
      const arrived = actors().some(
        (v) => v.agent.id === item.agentId && v.motion.phase === "report",
      );
      if ($("arrived").hidden === arrived) $("arrived").hidden = !arrived;
    },
    snapshot,
    inspect,
    frame,
    clear,
    arrive() {
      if (demo && !shown && !item) simulate();
    },
    get agentId() {
      return unavailable ? null : item?.agentId;
    },
    get open() {
      return !panel.hidden;
    },
  };
}
