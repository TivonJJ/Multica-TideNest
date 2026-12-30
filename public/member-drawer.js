import { tr, locale } from "./i18n.js";
import { workDetail, renderWork } from "./work-detail.js";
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
  const issues = new Map(
    (snapshot.issues ?? [])
      .filter((i) => i.agentId === member.id)
      .map((i) => [i.id, i]),
  );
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
  return { active, past };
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
  let target, detailKey;
  let version = 0,
    session,
    rows,
    signature,
    live;
  const tab = () => panel.dataset.tab;
  const active = () => panel.classList.contains("drawer");
  function inspect(ref) {
    show("runs");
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
      available: available(),
      back: () => show("runs"),
      fetchTask: enabled() ? (issueId) => request("task", { issueId }) : null,
      discuss: (issueId, text) => {
        show("chat");
        discuss(issueId, text);
      },
    });
  }
  function runs() {
    body.replaceChildren(element("h3", tr("当前任务")));
    if (!rows.active.length)
      body.append(element("p", tr("当前快照没有执行或待处理的任务。")));
    for (const entry of rows.active) body.append(row(inspect, entry));
    body.append(element("h3", tr("最近执行")));
    if (snapshot().historyAvailable === false)
      body.append(element("p", tr("当前模式未提供执行历史。")));
    else if (!rows.past.length) body.append(element("p", tr("暂无近期执行记录。")));
    else {
      for (const entry of rows.past) body.append(row(inspect, entry));
      body.append(
        element("small", tr("最多显示最近 20 次执行，任务是否完成以看板为准。")),
      );
    }
  }
  function back() {
    const button = element("button", tr("‹ 会话列表"), "archiveBack");
    button.onclick = () => show("sessions");
    return button;
  }
  function retry(fn) {
    const button = element("button", tr("重新加载"));
    button.onclick = fn;
    body.append(element("p", tr("会话暂时不可用，请检查连接或访问权限。")), button);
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
      const data = await request("transcript", { handle: s.handle, before });
      if (token !== version) return;
      const oldHeight = body.scrollHeight;
      const lines = data.messages.map((m) => {
        const line = element("article", "", m.role);
        line.append(
          element(
            "small",
            (m.role === "user" ? tr("我") : selected().name) + "　" + date(m.at),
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
    if (!enabled()) {
      body.textContent = available()
        ? tr("历史会话仅在开启沙盒对话后可查看。")
        : tr("连接中断，已暂停读取。");
      return;
    }
    body.textContent = tr("正在读取会话…");
    try {
      const data = await request("sessions");
      if (token !== version) return;
      body.replaceChildren(element("small", tr("只读 · 含已归档会话")));
      if (!data.sessions.length) body.append(element("p", tr("暂无历史会话。")));
      for (const s of data.sessions) {
        const button = element("button", "", "archiveItem");
        button.append(
          element("strong", s.title),
          element(
            "small",
            [
              s.current ? tr("本次会话") : s.archived ? tr("已归档") : tr("会话"),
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
    session = target = null;
    panel.dataset.tab = name;
    for (const b of tabs)
      b.setAttribute("aria-pressed", String(name === b.dataset.tab));
    body.replaceChildren();
    body.hidden = name === "chat";
    body.scrollTop = 0;
    if (name === "runs") runs();
    if (name === "sessions") archives();
    if (name === "chat")
      $("transcript").scrollTop = $("transcript").scrollHeight;
  }
  function update() {
    if (!active() || !selected()) return;
    const m = selected();
    rows = workRows(m, snapshot());
    const first = rows.active[0];
    const text = first
      ? first[0] + " · " + first[1]
      : m.state === "offline"
        ? tr("已离线")
        : m.state === "working"
          ? tr("工作中 · 等待执行明细")
          : tr("暂无进行中的任务");
    $("memberNow").textContent = (available() ? "" : tr("快照已过期 · ")) + text;
    const key = JSON.stringify(rows);
    if (target) refreshDetail();
    else if (tab() === "runs" && signature !== key) runs();
    signature = key;
    const can = enabled();
    if (tab() === "sessions" && live !== can) show("sessions");
    live = can;
  }
  for (const b of tabs) b.onclick = () => show(b.dataset.tab);
  $("memberNow").onclick = () => show("runs");
  return {
    active,
    inspect,
    update,
    reset() {
      show("chat");
      update();
    },
    cancel() {
      if (target) {
        show("runs");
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
