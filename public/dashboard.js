import { localizeDemo } from "./demo-language.js";
import { tr, locale } from "./i18n.js";
import { openDesk, workspaceOffline, workspaceStatus, reloadWorkspace } from "./workspace.js";
import { alerts } from "./alerts.js";
import { teamCharts, planCharts } from "./team-charts.js";
import { settings, glyph } from "./coastal-ui.js";
import { dashboard, success, failure } from "./metrics.js";
import { home } from "./entry.js";
const bindPreferences = settings(false);
const notifyEvents = alerts();
bindPreferences();
const brandName = document.querySelector(".wordmark").textContent.trim();
const $ = (id) => document.getElementById(id);
$("home").onclick = () => {
  location.href = home;
};
$("villa").onclick = () => {
  location.href = "/villa.html";
};
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const labels = {
  unknown: tr("未知"),
  running: tr("执行中"),
  queued: tr("排队"),
  pending: tr("排队"),
  waiting_local_directory: tr("排队"),
  dispatched: tr("派发中"),
  active: tr("活跃"),
  idle: tr("空闲"),
  offline: tr("离线"),
  working: tr("工作中"),
  blocked: tr("阻塞"),
  in_review: tr("待评审"),
  paused: tr("暂停"),
  cancelled: tr("已取消"),
  canceled: tr("已取消"),
};
const status = (r) =>
  r.type === "schedule" && r.status === "active"
    ? tr("已启用")
    : r.type === "issue" && r.status === "done"
      ? tr("已完成")
      : success.has(r.status)
        ? tr("成功")
        : failure.has(r.status)
          ? tr("失败")
          : (labels[r.status] ?? tr("未知"));
const tone = (r) =>
  r.status === "blocked" || failure.has(r.status)
    ? "bad"
    : r.status === "in_review"
      ? "warn"
      : success.has(r.status) ||
          ["running", "active", "working"].includes(r.status)
        ? "good"
        : "";
let dateFormat;
const date = (t) => (Date.parse(t) ? dateFormat.format(new Date(t)) : tr("未知"));
const elapsed = (t) =>
  Date.parse(t)
    ? Math.max(
        0,
        Math.floor((Date.parse(data.updatedAt) - Date.parse(t)) / 60000),
      ) + tr(" 分钟")
    : tr("未知");
let data,
  m,
  rows,
  office,
  loading,
  filter = history.state?.filter ?? "",
  selected,
  online = false,
  backFocus;
const params = () =>
  new URLSearchParams(location.hash.slice(1) || location.search.slice(1));
function tab() {
  const q = params(),
    v = q.get("v");
  if (["3d", "agenda", "activity", "history", "output", "work"].includes(v))
    return v;
  return v
    ? "work"
    : q.has("s")
      ? "agenda"
      : q.has("p") || q.has("a")
        ? "3d"
        : "work";
}
const key = (r) => r.type + ":" + r.id;
const person = (r) => m.people.get(r.agentId);
const name = (r) => person(r)?.name ?? tr("未关联");
const title = (r) =>
  [
    r.identifier ?? r.issue?.identifier,
    r.title ??
      r.issue?.title ??
      r.about ??
      (r.kind === "chat"
        ? tr("对话")
        : r.type === "agent"
          ? tr("暂无执行")
          : tr("任务执行")),
  ]
    .filter(Boolean)
    .join(" ");
const when = (r) =>
  r.completedAt ?? r.startedAt ?? r.since ?? r.updatedAt ?? r.nextRunAt;
const link = (r) =>
  `<button class="item" data-key="${esc(key(r))}">${esc(title(r))}</button>`;
const badge = (r) => `<b class="${tone(r)}">${status(r)}</b>`;
function navigate(v, extra = {}) {
  const q = new URLSearchParams({ v, ...extra });
  // Clicks render immediately. Only history traversal should render again
  // via hashchange.
  const hash = "#" + q;
  if (location.hash !== hash) history.pushState(null, "", hash);
  else history.replaceState(null, "", hash);
}
let slices;
function slice(id, label, items) {
  slices.set(id, { label, items });
  return `data-filter="${esc(id)}" aria-pressed="${filter === id}"`;
}
function cards(items) {
  return (
    '<div class="metrics">' +
    items
      .map(
        ([key, label, list, display, color, icon]) =>
          `<button ${slice(key, label, list)} class="${color}"><span>${glyph(icon)}</span><div>${label}<strong>${display}</strong></div></button>`,
      )
      .join("") +
    "</div>"
  );
}
function bars(bins, agenda) {
  const max = Math.max(1, ...bins.map((h) => h.rows.length));
  const empty = bins.every((h) => !h.rows.length);
  return `<div class="bars">${empty ? '<span class="chartEmpty">' + glyph(agenda ? "clock" : "meeting") + (agenda ? tr("未来 24 小时暂无触发") : tr("近 12 小时暂无执行结果")) + "</span>" : ""}${bins
    .map(({ start, rows, failed = 0 }, i) => {
      const time = date(new Date(start).toISOString());
      const label = agenda
        ? time +
          " – " +
          date(new Date(start + 3 * 3600_000).toISOString()).slice(-5)
        : time + tr(" 执行结果");
      const tip =
        label +
        " · " +
        rows.length +
        (agenda ? tr(" 项") : tr(" 次，失败 ") + failed + tr(" 次"));
      return `<button ${slice(agenda ? "slot:" + i : String(start), label, rows)} title="${tip}" aria-label="${tip}">
      <small>${rows.length || "·"}</small>
      <i class="completed" style="height:${(80 * (rows.length - failed)) / max}px"></i><i class="failed" style="height:${(80 * failed) / max}px"></i>
      <small>${agenda ? time.slice(-5) : time.slice(-5, -3)}</small></button>`;
    })
    .join("")}</div>`;
}
function agendaSummary() {
  const { all, active, paused, upcoming, bins } = planCharts(
    rows.filter((r) => r.type === "schedule"),
    data.updatedAt,
  );
  return (
    cards([
      ["plans", tr("全部日程"), all, all.length, "blue", "calendar"],
      ["active", tr("已启用"), active, active.length, "good", "check"],
      ["upcoming", tr("未来 24 小时"), upcoming, upcoming.length, "warn", "clock"],
      ["paused", tr("已暂停"), paused, paused.length, "bad", "pause"],
    ]) +
    `<div class="panels agenda">
 <section><h2>${tr("触发分布")}<small>${tr("未来 24 小时 · 每 3 小时")}</small></h2>${bars(bins, true)}
 <small>${tr("按每项日程的下次触发统计 ·")} ${date(data.updatedAt)} ${tr("起")}</small></section>
 <section><h2>${tr("即将执行")}<small>${tr("未来 24 小时")}</small></h2><div class="queue">${upcoming.map((r) => `<div><time>${date(r.nextRunAt)}</time>${link(r)}<span>${esc(name(r))}</span></div>`).join("") || '<span class="chartEmpty">' + glyph("calendar") + (tr("暂无即将触发的日程") + "</span>")}</div></section></div>`
  );
}
function items(count) {
  return count + (locale === "en-US" && count === 1 ? " item" : tr(" 项"));
}
function summary() {
  slices = new Map();
  if (tab() === "agenda") {
    $("summary").innerHTML = agendaSummary();
    return;
  }
  const needs = (status) => m.needs.filter((r) => r.status === status);
  const members = rows.filter((r) => r.type === "agent");
  const { states, groups } = teamCharts(members, m.running);
  const colors = {
    working: "#16aa90",
    idle: "#79b6dd",
    blocked: "#f07b59",
    offline: "#b6c4bd",
    unknown: "#c797cc",
  };
  let offset = 0;
  const segments = [...states].map(([state, list]) => {
    const start = offset;
    offset += (list.length * 100) / (members.length || 1);
    return colors[state] + " " + start + "% " + offset + "%";
  });
  $("summary").innerHTML =
    cards([
      [
        "running",
        tr("正在执行"),
        m.running,
        m.workers + (" " + tr("人") + " <small>/ ") + m.running.length + (" " + tr("次") + "</small>"),
        "good",
        "members",
      ],
      [
        "blocked",
        tr("当前阻塞"),
        needs("blocked"),
        items(needs("blocked").length),
        "bad",
        "alert",
      ],
      [
        "in_review",
        tr("待评审"),
        needs("in_review"),
        items(needs("in_review").length),
        "warn",
        "clock",
      ],
      [
        "today",
        tr("今日成功"),
        m.today,
        m.today.length
          ? m.won + " <small>/ " + m.today.length + (" " + tr("次") + "</small>")
          : "—",
        "blue",
        "check",
      ],
    ]) +
    `<div class="panels">
 <section><h2>${tr("成员状态")}</h2><div class="distribution">
 <div class="donut" style="background:${members.length ? "conic-gradient(" + segments.join(",") + ")" : "#e3efea"}"><strong>${members.length}<small>${tr("成员")}</small></strong></div>
 <div class="stateLegend">${[...states].map(([state, list]) => `<button ${slice("people:" + state, labels[state], list)}><i style="background:${colors[state]}"></i>${labels[state]} <b>${list.length}</b></button>`).join("")}</div></div></section>
 <section><h2>${tr("小队负载")}<small>${tr("执行人数 / 成员")}</small></h2><div class="squads">${groups.map(({ squad, rows, busy }) => `<button ${slice("squad:" + squad, squad || tr("未分组"), rows)}><span>${esc(squad || tr("未分组"))}</span><b>${busy} / ${rows.length}</b><i style="--load:${(100 * busy) / rows.length}%"></i></button>`).join("") || tr("暂无成员")}</div></section>
 <section><h2>${tr("近 12 小时执行结果")}<small><span class="good">${tr("● 成功")}</span>　<span class="bad">${tr("● 失败")}</span></small></h2>${bars(m.hours, false)}</section></div>
 <section class="attention"><h2>${tr("需要介入")}<small>${m.needs.length} ${tr("项")}</small></h2><div class="needs">${m.needs.map((r) => `<div class="need">${badge(r)}${link(r)}<span>${esc(name(r))}</span><small>${elapsed(r.since)}</small></div>`).join("") || tr("当前没有待介入事项")}</div></section>`;
}
function options(id, all, items) {
  const el = $(id),
    value = el.value;
  const html =
    '<option value="">' +
    all +
    "</option>" +
    [...new Set(items.filter(Boolean))]
      .map((x) => `<option>${esc(x)}</option>`)
      .join("");
  if (el.innerHTML !== html) {
    el.innerHTML = html;
    el.value = value;
    if (el.selectedIndex < 0) el.selectedIndex = 0;
  }
}
function list() {
  const v = tab(),
    agenda = v === "agenda";
  const runs = rows.filter((r) => r.type === "run"),
    issues = rows.filter((r) => r.type === "issue");
  let show;
  if (filter && slices.has(filter)) show = slices.get(filter).items;
  else if (agenda) show = slices.get("plans").items;
  else if (v === "output") show = issues.filter((r) => r.status === "done");
  else if (v === "history") show = runs;
  else if (v === "activity") show = [...runs, ...issues].filter((r) => when(r));
  else
    show = [
      ...runs.filter((r) => !r.completedAt),
      ...rows.filter((r) => r.type === "agent" && !r.work.length),
    ];
  if (["history", "activity", "output"].includes(v))
    show.sort(
      (a, b) => (Date.parse(when(b)) || 0) - (Date.parse(when(a)) || 0),
    );
  options(
    "team",
    tr("全部团队"),
    data.agents.map((a) => a.squad),
  );
  options("state", tr("全部状态"), show.map(status));
  show = show.filter(
    (r) =>
      (!$("team").value || person(r)?.squad === $("team").value) &&
      (!$("state").value || status(r) === $("state").value) &&
      [name(r), title(r), r.id]
        .join(" ")
        .toLowerCase()
        .includes($("search").value.trim().toLowerCase()),
  );
  const current =
    !filter && !["history", "activity", "output", "agenda"].includes(v);
  const people = filter.startsWith("squad:") || filter.startsWith("people:");
  $("results").innerHTML =
    `<div class="meta">${filter ? `<button data-filter="">${esc(slices.get(filter)?.label)} ×</button> ` : ""}${show.length} ${tr("条 ·")} ${agenda ? tr("下次触发 ↑") : current ? `${tr("排队")} ${m.queued.length} ${tr("· 派发中")} ${m.dispatched.length}` : people ? tr("成员") : tr("按时间 ↓")}</div>
 <table><thead><tr><th>${tr("负责人")}</th><th>${agenda ? tr("日程") : people ? tr("所属小队") : tr("任务")}</th><th>${tr("状态")}</th><th class="extra">${v === "output" ? tr("交付链接") : agenda ? tr("上次执行") : tr("最近进展")}</th><th>${agenda ? tr("下次触发") : current ? tr("执行时长") : people ? tr("当前任务") : tr("时间")}</th></tr></thead>
 <tbody>${show.map((r) => `<tr data-key="${esc(key(r))}"><td>${esc(person(r)?.emoji)} ${esc(name(r))}</td><td>${people ? `<button class="item" data-key="${esc(key(r))}">${esc(r.squad || tr("未分组"))}</button>` : link(r)}</td><td>${badge(r)}</td><td class="extra">${esc(v === "output" ? tr("未关联") : agenda ? (r.lastRunAt ? date(r.lastRunAt) + (r.lastRun ? " · " + status(r.lastRun) : "") : "—") : (r.now ?? r.work?.[0]?.about ?? "—"))}</td><td>${agenda ? (r.status === "active" && r.nextRunAt ? date(r.nextRunAt) : "—") : people ? r.work.length : current ? (r.status === "running" ? elapsed(r.startedAt) : "—") : date(when(r))}</td></tr>`).join("")}</tbody></table>${show.length ? "" : ("<p>" + tr("暂无匹配记录") + "</p>")}`;
}
function detail(r) {
  const d = $("detail");
  if (!r) {
    selected = null;
    d.close();
    return;
  }
  selected = key(r);
  const issue = r.issueId ?? r.issue?.id ?? (r.type === "issue" ? r.id : null);
  const related = m.runs.filter((x) =>
    issue
      ? (x.issueId ?? x.issue?.id) === issue
      : x.id === r.id || (r.type === "agent" && x.agentId === r.agentId),
  );
  const events = related
    .flatMap((x) => [
      [x.startedAt, tr("开始执行")],
      [x.completedAt, status(x)],
    ])
    .concat([[r.since ?? r.updatedAt, status(r)]])
    .filter(([t]) => Date.parse(t))
    .sort((a, b) => Date.parse(b[0]) - Date.parse(a[0]))
    .slice(0, 3);
  d.innerHTML = `<button id="close">${tr("关闭 ×")}</button>${badge(r)}<h2>${esc(title(r))}</h2><p>${tr("负责人")}　${esc(name(r))}</p><p>${esc(r.now ?? "")}</p>
 ${r.type === "schedule" ? `<p>${tr("下次触发")}　${r.status === "active" && r.nextRunAt ? date(r.nextRunAt) : "—"}</p><p>${tr("上次执行")}　${r.lastRunAt ? date(r.lastRunAt) : "—"} ${r.lastRun ? badge(r.lastRun) : ""}</p>` : ""}
 <button id="locate" ${person(r) ? "" : "disabled"}>${person(r) ? tr("在别墅定位") : tr("未关联成员，无法定位")}</button>
 ${person(r) ? ("<button id=\"customize\">" + tr("设置形象") + "</button>") : ""}
 <h3>${tr("最近事件")}</h3>${events.map(([t, s]) => `<p>${date(t)}　${s}</p>`).join("") || tr("暂无时间记录")}
 <h3>${tr("关联执行")}</h3>${related.map((x) => `<p>${badge(x)}　${date(when(x))}<br><small>${esc(x.id)}</small></p>`).join("") || tr("暂无记录")}<h3>${tr("交付链接")}</h3>${tr("未关联")}`;
  if (data.canBind && !data.demo) {
    const button = document.createElement("button");
    button.textContent = tr("管理工作区");
    button.onclick = () => openDesk(r.type === "schedule" ? "plan" : issue ? "issue" : "agent",
      r.type === "schedule" ? r.id : issue || r.agentId);
    $("locate").before(button);
  }
  if (!d.open) {
    d.show();
    $("close").focus({ preventScroll: true });
  }
  $("close").onclick = closeDetail;
  if ($("customize"))
    $("customize").onclick = () => {
      location.href = "/villa.html#" + encodeURIComponent(r.agentId);
    };
  $("locate").onclick = () => {
    if (tab() === "3d") {
      office?.focus(r.agentId);
      return;
    }
    history.replaceState({ filter, scroll: window.scrollY }, "");
    location.href = home + "#" + encodeURIComponent(r.agentId);
  };
}
async function studio() {
  try {
    loading ??= import("./studio.js").then(({ createOffice }) =>
      createOffice($("scene"), {
        onSelect: (id) => {
          const q = params();
          if (id) q.set("a", id);
          else q.delete("a");
          q.delete("item");
          history.replaceState(null, "", "#" + q);
          if (!matchMedia("(max-width:760px)").matches)
            detail(rows.find((r) => r.type === "agent" && r.agentId === id));
        },
      }),
    );
    office = await loading;
    if (tab() !== "3d") return;
    const [mode, groupBy, ...parts] = (params().get("p") || "sede").split(":");
    const building = parts.join(":");
    const valid =
      ["machine", "runtime"].includes(groupBy) &&
      (mode === "bairro" ||
        (mode === "um" &&
          data.agents.some(
            (a) =>
              (groupBy === "machine"
                ? a.machine
                : a.machine + " · " + a.provider) === building,
          )));
    if (!valid && mode !== "sede")
      $("notice").textContent = tr("未找到该建筑，已返回总部。");
    office.setCampus(
      valid
        ? { mode, groupBy, key: building || null }
        : { mode: "sede", key: null },
    );
    office.setPaused(false);

    office.update(data);

    const id = params().get("a");
    office.setSelected(m.people.has(id) ? id : null);
    office.overview();
    if (id && m.people.has(id)) office.focus(id);
  } catch (e) {
    $("notice").textContent = tr("办公室加载失败，请检查 WebGL 和本地依赖。");
    console.error(e);
  }
}
let indexedSnapshot, indexedZone;
function indexSnapshot() {
  const zone = $("zone").value;
  if (indexedSnapshot === data && indexedZone === zone) return;
  if (indexedZone !== zone) {
    dateFormat = new Intl.DateTimeFormat(locale, {
      timeZone: zone,
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }
  indexedZone = zone;
  indexedSnapshot = data;
  m = dashboard(data, zone);
  for (const r of m.runs) r.type = "run";
  const issues = m.issues.map((i) => ({ ...i, type: "issue" }));
  m.needs = m.needs.map((i) => ({ ...i, type: "issue" }));
  rows = [
    ...m.runs,
    ...issues,
    ...data.schedules.map((s) => ({ ...s, type: "schedule" })),
    ...data.agents.map((a) => ({
      ...a,
      type: "agent",
      agentId: a.id,
      title: a.name,
      status: a.state,
    })),
  ];
}
function render(route = false, events = []) {
  if (!data) return;
  indexSnapshot();
  const v = tab(),
    scene = v === "3d",
    agenda = v === "agenda",
    q = params();
  $("connection").textContent =
    (data.demo ? tr("演示") : data.sandbox ? tr("沙盒") : tr("团队")) +
    " · " +
    data.agents.length +
    tr(" 人");
  $("scope").textContent =
    (data.demo ? tr("演示") : data.sandbox ? tr("atm-sandbox · 实时") : data.canBind ? data.binding.label : tr("当前工作区")) +
    tr(" · 只读") +
    (data.partial ? tr(" · 部分记录") : "");
  $("board").hidden = scene;
  $("studio").hidden = !scene;
  $("boardTitle").textContent = agenda ? tr("团队日程") : tr("团队看板");
  document.title =
    (scene ? tr("办公室预览") : $("boardTitle").textContent) + " · " + brandName;
  $("tabs").hidden = agenda;
  document
    .querySelectorAll("[data-tab]")
    .forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        b.dataset.tab ===
          (b.closest(".mast") && !scene && !agenda
            ? "work"
            : v === "2d"
              ? "work"
              : v),
      ),
    );
  if (route) {
    $("notice").textContent =
      data.historyAvailable === false ? tr("历史与产出仅在本机绑定工作区或启用登录保护后提供。") : "";
    const id =
      q.get("item") ??
      (q.has("s")
        ? "schedule:" + q.get("s")
        : q.has("a")
          ? "agent:" + q.get("a")
          : null);
    const item = rows.find((r) => key(r) === id);
    if (id && !item) $("notice").textContent = tr("未找到该记录，其他筛选已保留。");
    detail(scene && matchMedia("(max-width:760px)").matches ? null : item);
  } else if (selected) detail(rows.find((r) => key(r) === selected));
  if (scene) {
    if (route || !office) studio();
    else {
      office.update(data, events);
    }
    return;
  }
  office?.setPaused(true);
  const offsets = [".squads", ".queue", ".needs"].map((selector) => [
    selector,
    document.querySelector(selector)?.scrollTop,
  ]);
  summary();
  for (const [selector, top] of offsets) {
    const group = document.querySelector(selector);
    if (group && top) group.scrollTop = top;
  }
  if (filter && !slices.has(filter)) filter = "";
  list();
}
function reset() {
  filter = "";
  $("search").value = $("state").value = $("team").value = "";
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab],[data-key],[data-filter]");
  if (!b) return;
  if (b.dataset.tab) {
    reset();
    navigate(b.dataset.tab);
    if (b.closest(".homeLinks")) window.scrollTo(0, 0);
    render(true);
  } else if (b.dataset.key) {
    backFocus = b.dataset.key;
    const q = params();
    q.set("item", backFocus);
    history.replaceState({ filter }, "", "#" + q);
    detail(rows.find((r) => key(r) === b.dataset.key));
  } else {
    reset();
    if (b.dataset.filter) {
      const v =
        tab() === "agenda"
          ? "agenda"
          : b.dataset.filter === "today" || /^\d+$/.test(b.dataset.filter)
            ? "history"
            : "work";
      history.replaceState(null, "", "#v=" + v);
      detail(null);
    }
    filter = b.dataset.filter;
    history.replaceState({ filter }, "");
    render();
    if ($("results").getBoundingClientRect().top > innerHeight - 150)
      document.querySelector(".tools").scrollIntoView({ block: "start" });
  }
});
function closeDetail() {
  const q = params();
  q.set("v", tab());
  for (const k of ["a", "s", "item"]) q.delete(k);
  history.replaceState({ filter }, "", "#" + q);
  detail(null);
  document
    .querySelector("button[data-key=" + CSS.escape(backFocus ?? "none") + "]")
    ?.focus({ preventScroll: true });
}
window.onhashchange = () => {
  filter = history.state?.filter ?? "";
  render(true);
};
window.onkeydown = (e) => {
  if ($("sounds").open || $("desk")?.open || e.key !== "Escape") return;
  if (tab() === "3d") location.hash = "v=work";
  else closeDetail();
};
for (const id of ["team", "state", "search"]) $(id).oninput = list;
$("zone").onchange = () => render();
function sync() {
  const age = data
    ? Math.max(0, Math.floor((Date.now() - Date.parse(data.observedAt)) / 1000))
    : 0;
  if (!data) $("notice").textContent = tr("正在重新连接工作区…");
  $("sync").classList.toggle(
    "offline",
    !online || data?.stale || age > data?.pollSeconds * 2,
  );
  $("connection").classList.toggle(
    "offline",
    $("sync").classList.contains("offline"),
  );
  $("sync").textContent =
    (!online
      ? tr("连接中断 · ")
      : data.stale || age > data.pollSeconds * 2
        ? tr("快照过期 · ")
        : "") + (data ? age + tr(" 秒前同步") : tr("等待数据"));
}
function accept(next) {
  if (!workspaceStatus(next)) return;
  localizeDemo(next);
  if (data && next.updatedAt < data.updatedAt) return;
  const first = !data;
  const events = notifyEvents(next, !online || next.stale || data?.stale);
  const focus = document.activeElement;
  data = next;
  online = true;
  sync();
  render(first, events);
  if (first && history.state?.scroll) window.scrollTo(0, history.state.scroll);
  if (!focus.isConnected) {
    const attr = ["data-key", "data-filter"].find((a) => focus.hasAttribute(a));
    const replacement = focus.id
      ? $(focus.id)
      : attr
        ? [...document.querySelectorAll("button[" + attr + "]")].find(
            (b) => b.getAttribute(attr) === focus.getAttribute(attr),
          )
        : null;
    replacement?.focus({ preventScroll: true });
  }
}
let source;
async function refresh() {
  try {
    const res = await fetch("/api/office", {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw Error();
    accept(await res.json());
    if (!source) {
      source = new EventSource("/api/events");
      source.addEventListener?.("workspace", reloadWorkspace);
      source.onmessage = (e) => accept(JSON.parse(e.data));
      source.onerror = () => {
        workspaceOffline();
        online = false;
        sync();
      };
    }
  } catch {
    online = false;
    sync();
  }
  setTimeout(refresh, data ? 15000 : 3000);
}
refresh();
setInterval(sync, 1000);
