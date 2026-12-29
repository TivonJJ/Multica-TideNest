import { alerts } from "./alerts.js";
const notifyEvents = alerts();
import { dashboard, success, failure } from "./metrics.js";
const $ = (id) => document.getElementById(id);
$("villa").onclick = () => { location.href = "/villa.html"; };
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const labels = {
  running: "执行中",
  queued: "排队",
  pending: "排队",
  waiting_local_directory: "排队",
  dispatched: "派发中",
  active: "活跃",
  idle: "空闲",
  offline: "离线",
  working: "工作中",
  blocked: "阻塞",
  in_review: "待评审",
  paused: "暂停",
  cancelled: "已取消",
  canceled: "已取消",
};
const status = (r) =>
  r.type === "issue" && r.status === "done"
    ? "已完成"
    : success.has(r.status)
      ? "成功"
      : failure.has(r.status)
        ? "失败"
        : (labels[r.status] ?? "未知");
const tone = (r) =>
  r.status === "blocked" || failure.has(r.status)
    ? "bad"
    : r.status === "in_review"
      ? "warn"
      : success.has(r.status) || r.status === "running"
        ? "good"
        : "";
const date = (t) =>
  Date.parse(t)
    ? new Date(t).toLocaleString("zh-CN", {
        timeZone: $("zone").value,
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
    : "未知";
const elapsed = (t) =>
  Date.parse(t)
    ? Math.max(
        0,
        Math.floor((Date.parse(data.updatedAt) - Date.parse(t)) / 60000),
      ) + " 分钟"
    : "未知";
let data,
  m,
  rows,
  office,
  loading,
  filter = "",
  selected,
  online = false,
  previous,
  scroll = 0,
  backFilter = "",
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
const name = (r) => person(r)?.name ?? "未关联";
const title = (r) =>
  [
    r.identifier ?? r.issue?.identifier,
    r.title ??
      r.issue?.title ??
      r.about ??
      (r.kind === "chat"
        ? "对话"
        : r.type === "agent"
          ? "暂无执行"
          : (r.issueId ?? "任务执行")),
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
  location.hash = q.toString();
}
function summary() {
  const n = (s) => m.needs.filter((i) => i.status === s).length;
  const max = Math.max(1, ...m.hours.map((h) => h.rows.length));
  const cards = [
    [
      "running",
      "正在执行",
      m.workers + " 人 / " + m.running.length + " 次",
      "good",
    ],
    ["blocked", "当前阻塞", n("blocked") + " 项", "bad"],
    ["in_review", "待评审", n("in_review") + " 项", "warn"],
    [
      "today",
      "今日成功",
      m.today.length ? m.won + " / " + m.today.length : "—",
      "",
    ],
  ];
  $("summary").innerHTML =
    `<div class="metrics">${cards.map(([k, l, v, c]) => `<button data-filter="${k}">${l}<strong class="${c}">${v}</strong></button>`).join("")}</div>
 <div class="split"><section><h2>需要介入 · ${m.needs.length}</h2>${m.needs.map((r) => `<div class="need">${badge(r)}${link(r)}<span>${esc(name(r))}</span><small>${elapsed(r.since)}</small></div>`).join("") || "当前没有待介入事项"}</section>
 <section><h2>执行结果 <small>近 12 小时 · <span class="good">成功</span> / <span class="bad">失败</span></small></h2>
 <div class="bars">${m.hours.map((h) => `<button data-filter="${h.start}" title="${date(new Date(h.start).toISOString())} · 共 ${h.rows.length} 次，失败 ${h.failed} 次"><small>${h.rows.length}/${h.failed}</small><i style="height:${(60 * h.failed) / max}px"></i><i style="height:${(60 * (h.rows.length - h.failed)) / max}px"></i>${date(new Date(h.start).toISOString()).slice(-5, -3)}</button>`).join("")}</div><small>柱顶为总数 / 失败数 · 按完成时间</small></section></div>`;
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
  if (filter === "today") show = m.today;
  else if (filter === "running") show = m.running;
  else if (filter === "blocked" || filter === "in_review")
    show = m.needs.filter((r) => r.status === filter);
  else if (filter)
    show = m.hours.find((h) => String(h.start) === filter)?.rows ?? [];
  else if (agenda)
    show = rows
      .filter((r) => r.type === "schedule")
      .sort((a, b) => Date.parse(a.nextRunAt) - Date.parse(b.nextRunAt));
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
    "全部团队",
    data.agents.map((a) => a.squad),
  );
  options("state", "全部状态", show.map(status));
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
  $("results").innerHTML =
    `<div class="meta">${filter ? `<button data-filter="">清除筛选 ×</button> ` : ""}${show.length} 条 · ${agenda ? "下次触发 ↑" : current ? `排队 ${m.queued.length} · 派发中 ${m.dispatched.length}` : "按时间 ↓"}</div>
 <table><thead><tr><th>负责人</th><th>${agenda ? "日程" : "任务"}</th><th>状态</th><th class="extra">${v === "output" ? "交付链接" : "最近进展"}</th><th>${agenda ? "下次触发" : current ? "执行时长" : "时间"}</th></tr></thead>
 <tbody>${show.map((r) => `<tr data-key="${esc(key(r))}"><td>${esc(person(r)?.emoji)} ${esc(name(r))}</td><td>${link(r)}</td><td>${badge(r)}</td><td class="extra">${esc(v === "output" ? "未关联" : (r.now ?? "—"))}</td><td>${current ? (r.status === "running" ? elapsed(r.startedAt) : "—") : date(when(r))}</td></tr>`).join("")}</tbody></table>${show.length ? "" : "<p>暂无匹配记录</p>"}`;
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
      [x.startedAt, "开始执行"],
      [x.completedAt, status(x)],
    ])
    .concat([[r.since ?? r.updatedAt, status(r)]])
    .filter(([t]) => Date.parse(t))
    .sort((a, b) => Date.parse(b[0]) - Date.parse(a[0]))
    .slice(0, 3);
  d.innerHTML = `<button id="close">关闭 ×</button>${badge(r)}<h2>${esc(title(r))}</h2><p>负责人　${esc(name(r))}</p><p>${esc(r.now ?? "")}</p>
 ${r.nextRunAt ? "下次触发 " + date(r.nextRunAt) : ""}
 <button id="locate" ${person(r) ? "" : "disabled"}>${person(r) ? "在办公室定位" : "未关联成员，无法定位"}</button>
 ${person(r) ? '<button id="customize">设置形象</button>' : ""}
 <h3>最近事件</h3>${events.map(([t, s]) => `<p>${date(t)}　${s}</p>`).join("") || "暂无时间记录"}
 <h3>关联执行</h3>${related.map((x) => `<p>${badge(x)}　${date(when(x))}<br><small>${esc(x.id)}</small></p>`).join("") || "暂无记录"}<h3>交付链接</h3>未关联`;
  if (!d.open) {
    d.show();
    $("close").focus({ preventScroll: true });
  }
  $("close").onclick = closeDetail;
  if ($("customize")) $("customize").onclick = () => {
    location.href = "/villa.html#" + encodeURIComponent(r.agentId);
  };
  $("locate").onclick = () => {
    if (tab() === "3d") {
      office?.focus(r.agentId);
      return;
    }
    previous = location.hash || "#v=work";
    backFilter = filter;
    scroll = window.scrollY;
    navigate("3d", { a: r.agentId, item: selected });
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
      $("notice").textContent = "未找到该建筑，已返回总部。";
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
    $("notice").textContent = "办公室加载失败，请检查 WebGL 和本地依赖。";
    console.error(e);
  }
}
function render(route = false, events = []) {
  if (!data) return;
  m = dashboard(data, $("zone").value);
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
  const v = tab(),
    scene = v === "3d",
    agenda = v === "agenda",
    q = params();
  $("scope").textContent =
    (data.demo ? "演示" : data.sandbox ? "atm-sandbox · 实时" : "当前工作区") +
    " · 只读" +
    (data.partial ? " · 部分记录" : "");
  $("board").hidden = scene;
  $("studio").hidden = !scene;
  $("summary").hidden = $("tabs").hidden = agenda;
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
      data.historyAvailable === false ? "历史与产出需启用登录保护。" : "";
    const id =
      q.get("item") ??
      (q.has("s")
        ? "schedule:" + q.get("s")
        : q.has("a")
          ? "agent:" + q.get("a")
          : null);
    const item = rows.find((r) => key(r) === id);
    if (id && !item) $("notice").textContent = "未找到该记录，其他筛选已保留。";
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
  summary();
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
    previous = null;
    navigate(b.dataset.tab);
    if (tab() !== "3d") render(true);
  } else if (b.dataset.key) {
    backFocus = b.dataset.key;
    const q = params();
    q.set("item", backFocus);
    history.replaceState(null, "", "#" + q);
    detail(rows.find((r) => key(r) === b.dataset.key));
  } else {
    reset();
    if (b.dataset.filter) {
      const v = ["running", "blocked", "in_review"].includes(b.dataset.filter)
        ? "work"
        : "history";
      history.replaceState(null, "", "#v=" + v);
      detail(null);
    }
    filter = b.dataset.filter;
    render();
    $("results").scrollIntoView({ block: "nearest" });
  }
});
function closeDetail() {
  const q = params();
  q.set("v", tab());
  for (const k of ["a", "s", "item"]) q.delete(k);
  history.replaceState(null, "", "#" + q);
  detail(null);
  document
    .querySelector("button[data-key=" + CSS.escape(backFocus ?? "none") + "]")
    ?.focus({ preventScroll: true });
}
window.onhashchange = () => {
  const returning = tab() !== "3d" && previous;
  filter = returning ? backFilter : "";
  render(true);
  if (returning) {
    window.scrollTo(0, scroll);
    previous = null;
  }
};
window.onkeydown = (e) => {
  if ($("sounds").open || e.key !== "Escape") return;
  if (tab() === "3d") location.hash = previous || "v=work";
  else closeDetail();
};
for (const id of ["team", "state", "search"]) $(id).oninput = list;
$("zone").onchange = () => render();
function sync() {
  const age = data
    ? Math.max(0, Math.floor((Date.now() - Date.parse(data.observedAt)) / 1000))
    : 0;
  $("sync").textContent =
    (!online
      ? "连接中断 · "
      : data.stale || age > data.pollSeconds * 2
        ? "快照过期 · "
        : "") + (data ? age + " 秒前同步" : "等待数据");
}
function accept(next) {
  if (data && next.updatedAt < data.updatedAt) return;
  const first = !data;
  const events = notifyEvents(next, !online || next.stale || data?.stale);
  const focus = document.activeElement;
  data = next;
  online = true;
  sync();
  render(first, events);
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
      source.onmessage = (e) => accept(JSON.parse(e.data));
      source.onerror = () => {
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
