import { openDesk as launchDesk } from "./workspace.js";
import { tr, locale } from "./i18n.js";
import { planCharts } from "./team-charts.js";
import {
  workDetail,
  renderWork,
  memberIssues,
  stateName,
} from "./work-detail.js";
import { success, failure } from "./metrics.js";

const $ = (id) => document.getElementById(id);
const date = (value, seconds = false) => {
  const time = Date.parse(value);
  return Number.isFinite(time)
    ? new Date(time).toLocaleString(locale, {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        ...(seconds ? { second: "2-digit" } : {}),
      })
    : "";
};
function element(tag, text, style) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (style) el.className = style;
  return el;
}
function row(open, [label, title, extra, style = "", ref]) {
  const el = element(ref ? "button" : "article", "", "workRow " + style);
  if (ref) el.onclick = () => open(ref);
  el.append(element("b", label), element("strong", title));
  if (extra) el.append(element("small", extra));
  return el;
}
export function workRows(member, snapshot) {
  const issues = memberIssues(member, snapshot);
  const recent = (snapshot.recent ?? [])
    .filter((r) => r.agentId === member.id)
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));
  const ended = new Set(recent.map((r) => r.id).filter(Boolean));
  function title(r) {
    const issue = r.issue ?? issues.get(r.issueId);
    if (issue?.title)
      return [issue.identifier, issue.title].filter(Boolean).join(" · ");
    return (
      r.about ||
      r.label ||
      {
        chat: tr("会话"),
        direct: tr("指派任务"),
        issue: tr("任务执行"),
        autopilot: tr("自动执行"),
        heartbeat: tr("定期检查"),
      }[r.kind] ||
      tr("未提供任务标题")
    );
  }
  const active = member.work
    .filter((r) => !ended.has(r.id))
    .map((r) => {
      const queued =
        r.queued ||
        ["queued", "pending", "waiting_local_directory"].includes(r.status);
      const label =
        r.kind === "starting"
          ? tr("启动中")
          : queued
            ? tr("排队中")
            : r.status === "dispatched"
              ? tr("已分发")
              : tr("执行中");
      return [
        label,
        title(r),
        [!queued && date(r.startedAt), r.now].filter(Boolean).join(" · "),
        queued ? "pending" : "running",
        r.id ? { runId: r.id } : null,
      ];
    });
  for (const issue of member.blocked)
    active.push([
      tr("阻塞"),
      title({ issue }),
      tr("等待决策"),
      "pending",
      { issueId: issue.id },
    ]);
  for (const issue of issues.values())
    if (issue.status === "in_review")
      active.push([
        tr("待评审"),
        title({ issue }),
        date(issue.updatedAt),
        "",
        { issueId: issue.id },
      ]);
  const past = recent.slice(0, 20).map((r) => {
    const ok = success.has(r.status),
      failed = failure.has(r.status);
    return [
      ok
        ? tr("成功")
        : failed
          ? tr("失败")
          : r.status === "cancelled"
            ? tr("已取消")
            : tr("已结束"),
      title(r),
      date(r.completedAt),
      failed ? "failed" : "",
      { runId: r.id },
    ];
  });
  const updated = (i) => Date.parse(i.updatedAt ?? i.since) || 0;
  const tasks = [...issues.values()]
    .sort((a, b) => updated(b) - updated(a))
    .map((i) => [
      i.status === "done" ? tr("已完成") : stateName(i.status),
      title({ issue: i }),
      date(i.updatedAt ?? i.since),
      i.status === "blocked" ? "pending" : "",
      { issueId: i.id },
    ]);
  return { active, past, tasks };
}

export function memberPlans(member, snapshot) {
  const plans = (snapshot.schedules ?? []).filter(
    (s) => s.agentId === member.id,
  );
  return planCharts(plans, snapshot.updatedAt).all;
}

function planCard(plan) {
  const active = plan.status === "active";
  const label = active
    ? tr("已启用")
    : plan.status === "paused"
      ? tr("已暂停")
      : tr("状态待确认");
  const card = element("article", "", "planCard");
  const head = element("div", "", "planHead");
  head.append(element("strong", plan.title), element("small", label));
  card.append(head);
  if (active)
    card.append(
      element(
        "b",
        tr("下次触发") + "　" + (date(plan.nextRunAt) || tr("时间待定")),
      ),
    );
  const last = plan.lastRun;
  card.append(
    element(
      "small",
      [
        tr("上次执行"),
        date(plan.lastRunAt ?? last?.at) || "—",
        last && stateName(last.status),
      ]
        .filter(Boolean)
        .join("　"),
      failure.has(last?.status) ? "failed" : "",
    ),
  );
  const rules = (plan.triggers ?? []).filter((t) => t.cron);
  if (rules.length) {
    const details = element("details", "");
    details.append(element("summary", tr("触发规则")));
    for (const t of rules)
      details.append(
        element("code", [t.cron, t.tz].filter(Boolean).join(" · ")),
      );
    card.append(details);
  }
  return card;
}

export function memberDrawer({
  selected,
  available,
  enabled,
  request,
  snapshot,
  discuss,
}) {
  const panel = $("talk"),
    body = $("memberInfo"),
    tabs = [...$("memberTabs").children];
  let target, detailKey, results, plansKey;
  let query = "",
    taskMode = false,
    listTop = 0;
  let version = 0,
    session,
    rows,
    signature,
    live;
  const tab = () => panel.dataset.tab;
  const active = () => panel.classList.contains("drawer");
  function openDesk(view, ref) {
    if (!active()) return launchDesk(view, ref);
    const previous = tab() === "manage" ? "chat" : tab();
    const detail = target;
    show("manage");
    const ticket = version;
    return launchDesk(view, ref, {
      agentId: selected().id,
      ready: () => ticket === version && panel.open && active(),
      body,
      exit: () => detail ? inspect(detail) : show(previous),
    });
  }
  let access, lockTimer;
  async function archiveCall(auth, op, fields = {}) {
    const response = await fetch("/api/desk", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-TideNest": "desk" },
      body: JSON.stringify({ ...auth, op, ...fields }),
    });
    if (!response.ok) throw Error();
    return response.json();
  }
  function lockArchive() {
    clearTimeout(lockTimer);
    if (access?.token) void archiveCall(access, "lock").catch(() => {});
    access = null;
  }
  async function readArchive(op, fields) {
    if (!snapshot().canBind || snapshot().demo) return request(op, fields);
    if (!available()) throw Error();
    if (!access) {
      const auth = { agentId: selected().id, scope: snapshot().binding.scope };
      access = auth;
      try {
        auth.token = (await archiveCall(auth, "archiveAccess")).token;
      } catch (e) {
        if (access === auth) lockArchive();
        throw e;
      }
      if (auth !== access) {
        void archiveCall(auth, "lock").catch(() => {});
        throw Error();
      }
      lockTimer = setTimeout(() => show("chat"), 30 * 60000);
    }
    if (
      !access.token ||
      access.agentId !== selected().id ||
      access.scope !== snapshot().binding.scope
    )
      throw Error();
    return archiveCall(access, op, fields);
  }
  function inspect(ref) {
    listTop = tab() === "runs" ? body.scrollTop : 0;
    if (tab() !== "runs") show("runs");
    target = ref;
    detailKey = null;
    refreshDetail();
    body.scrollTop = 0;
  }
  function refreshDetail() {
    const model = workDetail(selected(), snapshot(), target);
    const key = JSON.stringify([model, available(), enabled()]);
    if (detailKey === key) return;
    detailKey = key;
    renderWork(body, model, {
      date,
      manage: snapshot().canBind && !snapshot().demo ? openDesk : null,
      available: available(),
      back: returnToList,
      fetchTask: enabled() ? (issueId) => request("task", { issueId }) : null,
      discuss: (issueId, text) => {
        show("chat");
        discuss(issueId, text);
      },
    });
  }
  function returnToList() {
    show("runs");
    body.scrollTop = listTop;
  }
  function runs() {
    const tools = element("div", "", "workTools");
    const search = element("input", "");
    search.type = "search";
    search.placeholder = tr("按标题、编号或状态搜索");
    search.setAttribute("aria-label", search.placeholder);
    search.value = query;
    search.oninput = () => {
      query = search.value;
      body.scrollTop = 0;
      paintRows();
    };
    const toggle = element("button", tr("任务记录"));
    toggle.setAttribute("aria-pressed", String(taskMode));
    toggle.onclick = () => {
      taskMode = !taskMode;
      toggle.setAttribute("aria-pressed", String(taskMode));
      body.scrollTop = 0;
      paintRows();
    };
    tools.append(search, toggle);
    results = element("div", "");
    body.replaceChildren(tools, results);
    paintRows();
  }
  function paintRows() {
    const needle = query.trim().toLowerCase();
    const matches = (entry) =>
      [...entry.slice(0, 3), entry[4]?.runId, entry[4]?.issueId]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    results.replaceChildren();
    function section(title, entries, empty) {
      const visible = entries.filter(matches);
      results.append(element("h3", title + " · " + visible.length));
      if (!visible.length)
        results.append(element("p", needle ? tr("暂无匹配记录") : empty));
      for (const entry of visible) results.append(row(inspect, entry));
    }
    if (taskMode) {
      section(tr("任务记录"), rows.tasks, tr("暂无匹配记录"));
      results.append(
        element("small", tr("仅显示当前快照中的任务，按最近更新排序。")),
      );
      return;
    }
    section(
      tr("当前任务"),
      rows.active,
      tr("当前快照没有执行或待处理的任务。"),
    );
    if (snapshot().historyAvailable === false)
      results.append(element("p", tr("当前模式未提供执行历史。")));
    else {
      section(tr("最近执行"), rows.past, tr("暂无近期执行记录。"));
      if (rows.past.length)
        results.append(
          element(
            "small",
            tr("最多显示最近 20 次执行，任务是否完成以看板为准。"),
          ),
        );
    }
  }
  function plans() {
    const items = memberPlans(selected(), snapshot());
    const key = JSON.stringify(items);
    if (plansKey === key) return;
    plansKey = key;
    body.replaceChildren(
      ...items.map((plan) => {
        const card = planCard(plan);
        if (snapshot().canBind && !snapshot().demo) {
          const edit = element("button", tr("管理日程"));
          edit.onclick = () => openDesk("plan", plan.id);
          card.append(edit);
        }
        return card;
      }),
    );
    if (!items.length) body.append(element("p", tr("暂无个人日程")));
  }
  function back() {
    const button = element("button", tr("‹ 会话列表"), "archiveBack");
    button.onclick = () => show("sessions");
    return button;
  }
  function retry(fn) {
    const button = element("button", tr("重新加载"));
    button.onclick = fn;
    body.append(
      element("p", tr("会话暂时不可用，请检查连接或访问权限。")),
      button,
    );
  }
  async function transcript(s, before = null) {
    const token = ++version;
    const first = !before;
    if (first) {
      session = s;
      body.replaceChildren(
        back(),
        element("h3", s.title),
        element("small", tr("只读记录 · 返回对话后继续当前会话")),
      );
    }
    const list = first
      ? element("div", "", "archiveMessages")
      : body.querySelector(".archiveMessages");
    if (first) body.append(list);
    const more = element("button", tr("读取中…"), "older");
    more.disabled = true;
    list.prepend(more);
    try {
      const data = await readArchive("transcript", {
        handle: s.handle,
        before,
      });
      if (token !== version) return;
      const oldHeight = body.scrollHeight;
      const lines = data.messages.map((m) => {
        const line = element("article", "", m.role);
        line.append(
          element(
            "small",
            (m.role === "user" ? tr("我") : selected().name) +
              "　" +
              date(m.at),
          ),
          element("p", m.content || tr("无文字内容")),
        );
        return line;
      });
      more.after(...lines);
      if (data.before) {
        more.disabled = false;
        more.textContent = tr("加载更早消息");
        more.onclick = () => {
          more.remove();
          transcript(s, data.before);
        };
      } else more.remove();
      if (!list.children.length) list.textContent = tr("暂无可显示的消息。");
      if (!first) body.scrollTop += body.scrollHeight - oldHeight;
      else body.scrollTop = 0;
    } catch {
      if (token !== version) return;
      more.textContent = tr("读取失败，点击重试");
      more.disabled = false;
      more.onclick = () => {
        more.remove();
        transcript(s, before);
      };
    }
  }
  async function archives() {
    const token = ++version;
    const local = snapshot().canBind && !snapshot().demo;
    if (local ? !available() : !enabled()) {
      body.textContent = available()
        ? tr("历史会话仅在开启沙盒对话后可查看。")
        : tr("连接中断，已暂停读取。");
      return;
    }
    body.textContent = tr("正在读取会话…");
    try {
      const data = await readArchive("sessions");
      if (token !== version) return;
      body.replaceChildren(element("small", tr("只读 · 含已归档会话")));
      if (!data.sessions.length)
        body.append(element("p", tr("暂无历史会话。")));
      for (const s of data.sessions) {
        const button = element("button", "", "archiveItem");
        button.append(
          element("strong", s.title),
          element(
            "small",
            [
              s.current
                ? tr("本次会话")
                : s.archived
                  ? tr("已归档")
                  : tr("会话"),
              date(s.at),
            ]
              .filter(Boolean)
              .join(" · "),
          ),
        );
        button.onclick = () => transcript(s);
        body.append(button);
      }
    } catch {
      if (token !== version) return;
      body.replaceChildren();
      retry(archives);
    }
  }
  function show(name) {
    version++;
    body.querySelector("#desk[open]")?.close();
    lockArchive();
    session = target = null;
    panel.dataset.tab = name;
    for (const b of tabs)
      b.setAttribute("aria-pressed", String(name === b.dataset.tab));
    body.replaceChildren();
    body.hidden = name === "chat";
    body.scrollTop = 0;
    plansKey = null;
    if (name === "plans") plans();
    if (name === "runs") runs();
    if (name === "sessions") archives();
    if (name === "chat")
      $("transcript").scrollTop = $("transcript").scrollHeight;
  }
  function update() {
    if (!active() || !selected()) return;
    const m = selected();
    if (snapshot().canBind && !snapshot().demo && !$("manageMember")) {
      const manage = element("button", tr("管理"), "");
      manage.id = "manageMember";
      manage.dataset.tab = "manage";
      tabs.push(manage);
      manage.type = "button";
      manage.onclick = () => openDesk("agent", selected().id);
      $("memberTabs").append(manage);
    }
    rows = workRows(m, snapshot());
    const first = rows.active[0];
    const text = first
      ? first[0] + " · " + first[1]
      : m.state === "offline"
        ? tr("已离线")
        : m.state === "working"
          ? tr("工作中 · 等待执行明细")
          : tr("暂无进行中的任务");
    $("memberNow").textContent =
      (available() ? "" : tr("快照已过期 · ")) + text;
    const key = JSON.stringify([rows, snapshot().historyAvailable]);
    if (target) refreshDetail();
    else if (tab() === "runs" && signature !== key) paintRows();
    else if (tab() === "plans") plans();
    signature = key;
    const can =
      snapshot().canBind && !snapshot().demo ? available() : enabled();
    if (tab() === "sessions" && live !== can) show("sessions");
    live = can;
  }
  for (const b of tabs) b.onclick = () => show(b.dataset.tab);
  $("memberNow").onclick = () => show("runs");
  return {
    active,
    openDesk,
    inspect,
    update,
    reset() {
      query = "";
      taskMode = false;
      show("chat");
      update();
    },
    cancel() {
      if (tab() === "manage") {
        const desk = body.querySelector("#desk");
        if (desk?.open) desk.close();
        else show("chat");
        return true;
      }
      if (target) {
        returnToList();
        return true;
      }
      if (session) {
        show("sessions");
        return true;
      }
      if (tab() !== "chat") {
        show("chat");
        return true;
      }
      return false;
    },
  };
}
