import { tr, locale } from "./i18n.js";
import { openDesk } from "./workspace.js";
import { glyph } from "./coastal-ui.js";
import { inbox, kinds, messageKey } from "./inbox.js";
import { bayMonitor } from "./bay-notices.js";
import { dailyBrief } from "./daily-brief.js";
import { faceAngle } from "./villa-life.js";

// Reserve a reachable standing spot. Measure from the saved dry approach
// even when the player is swimming or sitting on a sunbed.
export function approachPlayer(plan, p, previous) {
  if (
    previous &&
    Math.hypot(previous.target.x - p.x, previous.target.z - p.z) < 0.8 &&
    plan.free(previous) &&
    plan.clear(p, previous)
  )
    return previous;
  for (const offset of [0, 0.72, -0.72, 1.38, -1.38, 2.12, -2.12, Math.PI]) {
    const a = p.yaw + offset;
    const q = { x: p.x - Math.sin(a) * 1.47, z: p.z - Math.cos(a) * 1.47 };
    if (!plan.clear(p, q)) continue;
    return {
      ...q,
      key: "report" + q.x + "," + q.z,
      phase: "report",
      standing: true,
      target: { x: p.x, z: p.z },
      aisle: q,
      yaw: faceAngle(q, p),
      visit: { x: p.x, z: p.z, yaw: a, pitch: -0.05 },
    };
  }
  return null;
}
export function briefings({
  plan,
  open,
  pause,
  redraw,
  locate,
  portrait,
  ping,
  available,
}) {
  const $ = (id) => document.getElementById(id);
  const panel = $("reports"),
    read = bayMonitor();
  $("closeReports").innerHTML = glyph("close");
  $("markAll").insertAdjacentHTML("afterbegin", glyph("check"));
  const messages = inbox(() => localStorage),
    toast = $("teamPing");
  const stages = {
    blocked: tr("已阻塞"),
    in_progress: tr("进行中"),
    in_review: tr("待评审"),
    todo: tr("待开始"),
    backlog: tr("积压"),
    done: tr("已完成"),
    cancelled: tr("已取消"),
  };
  let tasks = [],
    managed = false;
  const filters = [...$("reportFilters").children];
  const search = $("taskFilter");
  search.oninput = () => {
    list();
    $("reportList").scrollTop = 0;
  };
  const editor = $("taskEditor");
  function edit(view, id) {
    if (!managed || !available() || editor.childElementCount) return;
    if (!panel.open) {
      panel.showModal();
      list();
    }
    const origin = document.activeElement;
    const top = $("reportList").scrollTop;
    return openDesk(view, id, {
      body: editor,
      tasks: true,
      setEditing: (active) => panel.toggleAttribute("data-editing", active),
      ready: () => panel.open && managed,
      exit() {
        list();
        $("reportList").scrollTop = top;
        (origin?.isConnected && panel.contains(origin) ? origin : search).focus({preventScroll:true});
      },
    });
  }
  panel.addEventListener("close", () => {
    // A queued close from opening the digest can arrive after we reopened.
    if (!panel.open) editor.querySelector("dialog[open]")?.close();
  });
  $("taskCreate").onclick = () => edit("create");
  $("reportTeam").onclick = () => openDesk();
  $("taskManage").onclick = () => edit("issues");
  let filter = "all",
    hideTimer,
    toastKey,
    rendered,
    items = [],
    queue = [],
    goal,
    until = 0,
    last = -Infinity,
    nextCheck = 0;
  const visited = new Set();
  const digest = dailyBrief(messages, available, visit);
  window.addEventListener("storage", (event) => {
    if (!messages.refreshRead(event.key)) return;
    queue = queue.filter((item) => item.demo || messages.isNew(item));
    list();
    redraw();
  });
  function simulate(item) {
    queue = queue.filter((i) => !i.demo);
    queue.unshift({
      ...item,
      id: "local:demo",
      identifier: tr("演示"),
      status: "blocked",
    });
    visited.delete("local:demo");
    goal = null;
    list();
    redraw();
  }
  function visit(item) {
    if (!available()) return;
    if (item.demo) {
      panel.close();
      speak(item.agentId, item, true);
      return;
    }
    if (managed && item.issueId && !item.runId) {
      messages.mark(item);
      queue = queue.filter((i) => messageKey(i) !== messageKey(item));
      list();
      redraw();
      void edit("issue", item.issueId);
      return;
    }
    if (!locate(item)) return;
    panel.close();
    messages.mark(item);
    queue = queue.filter((i) => messageKey(i) !== messageKey(item));
    list();
    redraw();
  }
  function list() {
    const demo = queue.filter((i) => i.demo);
    const count = messages.count + demo.length;
    const name = tr("任务管理") + (count ? " · " + count + tr(" 条未读") : "");
    for (const id of ["briefs", "walkBriefs"]) {
      const entry = $(id);
      entry.dataset.count = count > 99 ? "99+" : String(count);
      entry.setAttribute("aria-label", name);
      entry.title = name;
      if (id === "walkBriefs") entry.textContent = name;
      entry.classList.toggle("hasNews", count > 0);
    }
    if (
      !toast.hidden &&
      toastKey &&
      !messages.list("unread").some((i) => messageKey(i) === toastKey)
    )
      toast.hidden = true;
    if (!panel.open) return;
    $("markAll").disabled = !count;
    $("inboxStatus").textContent = count ? count + tr(" 未读") : "";
    $("reportOffline").hidden = available();
    const query = search.value.trim().toLowerCase();
    const matches = (i) =>
      !query ||
      [i.name, i.title, i.identifier].join(" ").toLowerCase().includes(query);
    const visible = [...demo, ...tasks].filter(matches);
    const alerts = {
      unread: [...demo, ...messages.list("unread")].filter(matches),
      failure: messages.list("failure").filter(matches),
    };
    let rows;
    for (const b of filters) {
      const key = b.dataset.kind;
      const group =
        alerts[key] ??
        (key === "all" ? visible : visible.filter((i) => i.status === key));
      b.dataset.total = String(group.length);
      if (key === filter) rows = group;
    }
    $("reportTeam").hidden = $("taskCreate").hidden = $("taskManage").hidden = !managed;
    $("reportTeam").disabled = $("taskCreate").disabled = $("taskManage").disabled = !available();
    const signature = JSON.stringify([
      available(),
      filter,
      rows,
      rows.map((i) => messages.isNew(i)),
    ]);
    if (rendered === signature) return;
    rendered = signature;
    const list = $("reportList");
    list.replaceChildren();
    if (!rows.length)
      list.textContent =
        filter === "unread" ? tr("没有未读消息。") : tr("暂无相关记录。");
    for (const item of rows) {
      const b = document.createElement("button"),
        badge = document.createElement("b"),
        title = document.createElement("strong"),
        meta = document.createElement("small");
      b.dataset.status = item.status;
      b.disabled = !available() || (!managed && item.linked === false);
      b.classList.toggle("unread", item.demo || messages.isNew(item));
      badge.textContent = stages[item.status] ?? kinds[item.status];
      title.textContent = item.title;
      const time = document.createElement("time");
      const date = Date.parse(item.at);
      if (Number.isFinite(date)) {
        time.dateTime = new Date(date).toISOString();
        time.textContent = new Date(date).toLocaleString(locale, {
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        });
      }
      meta.textContent = [item.name, item.identifier]
        .filter(Boolean)
        .join(" · ");
      if (b.classList.contains("unread"))
        b.setAttribute(
          "aria-label",
          [
            tr("未读"),
            badge.textContent,
            title.textContent,
            meta.textContent,
            time.textContent,
          ]
            .filter(Boolean)
            .join(" · "),
        );
      b.title = [item.title, meta.textContent, time.textContent]
        .filter(Boolean)
        .join(" · ");
      b.append(badge, title, meta, time);
      b.onclick = () => visit(item);
      list.append(b);
    }
  }
  $("reportFilters").onclick = (e) => {
    const b = e.target.closest("button[data-kind]");
    if (!b) return;
    filter = b.dataset.kind;
    for (const child of $("reportFilters").children)
      child.setAttribute("aria-pressed", String(child === b));
    list();
    $("reportList").scrollTop = 0;
  };
  $("markAll").onclick = () => {
    messages.mark();
    queue = [];
    list();
    redraw();
  };
  function announce(fresh) {
    if (
      !fresh.length ||
      panel.open ||
      document.querySelector("dialog[open]") ||
      !$("viewport").matches('[data-view="house"]')
    )
      return;
    const item =
      fresh.find((i) => i.status === "failure") ??
      fresh.find((i) => i.status === "blocked") ??
      fresh[0];
    toastKey = messageKey(item);
    toast.hidden = false;
    const heading = document.createElement("strong"),
      detail = document.createElement("span");
    heading.textContent = kinds[item.status] + " · " + item.name;
    detail.textContent = item.title;
    toast.replaceChildren(heading, detail);
    portrait(toast, item);
    toast.onclick = () => {
      const current = messages
        .list("unread")
        .find((i) => messageKey(i) === toastKey);
      if (current) visit(current);
      toast.hidden = true;
    };
    ping(
      item.status === "blocked"
        ? "blocked"
        : item.status === "failure"
          ? "failure"
          : "success",
      item,
    );
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => (toast.hidden = true), 6500);
  }
  function sync(data, reset) {
    const stamp = Date.parse(data.updatedAt);
    if (stamp < last) return;
    if (Number.isFinite(stamp)) last = stamp;
    managed = !!data.canBind && !data.demo;
    if (!data.stale || reset) {
      const people = new Map(data.agents.map((a) => [a.id, a.name]));
      const unique = new Map();
      for (const i of [
        ...(data.taskStages ?? []),
        ...(data.todos ?? []).map((t) => ({ ...t, status: "todo" })),
        ...(data.issues ?? []),
      ]) {
        if (!i.id || !Object.hasOwn(stages, i.status)) continue;
        const row = {
          ...i,
          issueId: i.id,
          linked: people.has(i.agentId),
          name: people.get(i.agentId) || tr("未关联成员"),
          at: i.updatedAt ?? i.since,
        };
        const old = unique.get(i.id);
        if (!old || !(Date.parse(old.at) > Date.parse(row.at)))
          unique.set(i.id, row);
      }
      tasks = [...unique.values()].sort(
        (a, b) =>
          Number(b.status === "blocked") - Number(a.status === "blocked") ||
          (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0),
      );
      $("taskPartial").hidden = !data.tasksPartial;
    }
    const changes = read(data, reset);
    const fresh = messages.sync(data, changes, reset);
    digest(data);
    items = data.stale
      ? []
      : messages.list().filter((i) => ["blocked", "done"].includes(i.status));
    if (data.stale) toast.hidden = true;
    else announce(fresh);
    queue = reset
      ? []
      : queue
          .map((old) =>
            old.demo && data.demo && !data.stale
              ? old
              : items.find(
                  (i) =>
                    old.id === i.id &&
                    old.agentId === i.agentId &&
                    old.status === i.status,
                ),
          )
          .filter(Boolean);
    for (const e of changes) {
      if (!e.done && e.kind !== "blocked") continue;
      const item = items.find((i) => i.id === e.id);
      if (item && messages.isNew(item) && !queue.includes(item)) {
        visited.delete(item.id);
        queue.push(item);
      }
    }
    queue.sort(
      (a, b) => Number(a.status === "done") - Number(b.status === "done"),
    );
    for (const id of visited)
      if (!queue.some((i) => i.id === id)) visited.delete(id);
    list();
  }
  function speak(id, item = queue.find((i) => i.agentId === id), side = false) {
    if (!open(id, item, undefined, side)) return;
    if (item) {
      messages.mark(item);
      queue = queue.filter((i) => i !== item);
      list();
      redraw();
    }
  }
  function update(actors, p, active, meetings) {
    const now = performance.now();
    const item = queue.find(
      (i) =>
        !visited.has(i.id) &&
        !meetings.some(
          (m) => m.status === "in_progress" && m.agents?.includes(i.agentId),
        ) &&
        actors.some(
          (v) =>
            v.agent.id === i.agentId &&
            v.agent.state !== "offline" &&
            !v.agent.work.length,
        ),
    );
    for (const v of actors)
      v.notice = active
        ? queue.find((i) => v.agent.id === i.agentId)?.status
        : null;
    if (!p || !item || !active || !$("visits").checked) {
      goal = null;
      return;
    }
    if (goal?.id !== item.id) {
      goal = { id: item.id };
      until = now + 70000;
      nextCheck = 0;
    }
    if (now >= until) {
      visited.add(item.id);
      goal = null;
      return;
    }
    if (
      now >= nextCheck ||
      !goal.place ||
      Math.hypot(p.x - goal.place.target.x, p.z - goal.place.target.z) > 2.4
    ) {
      goal.place = approachPlayer(plan, p, goal.place);
      nextCheck = now + 1200;
    }
    if (goal.place) return { id: item.agentId, place: goal.place };
  }
  $("walkBriefs").onclick = $("briefs").onclick = () => {
    pause();
    toast.hidden = true;
    search.value = "";
    filter = "all";
    for (const b of filters)
      b.setAttribute("aria-pressed", String(b.dataset.kind === filter));
    panel.showModal();
    list();
    $("reportList").scrollTop = 0;
  };
  function disconnected() {
    list();
    digest();
  }
  return { sync, speak, update, simulate, disconnected };
}
