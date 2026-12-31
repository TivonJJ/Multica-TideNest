import { planCharts } from "./team-charts.js";
import { tr, locale } from "./i18n.js";
import { dashboard, success } from "./metrics.js";
import { glyph } from "./coastal-ui.js";

export function teamSpace(data, zone = "Asia/Shanghai") {
  const agents = data.agents ?? [];
  const members = new Map(agents.map((a) => [a.id, a]));
  const todos = Array.isArray(data.todos) ? data.todos : null;
  const dated = Number.isFinite(Date.parse(data.updatedAt));
  const visible =
    dated && data.historyAvailable !== false && Array.isArray(data.recent);
  const metrics = dated ? dashboard({ ...data, agents }, zone) : null;
  // A successful run does not mean that the associated task was closed.
  const issues = metrics && Array.isArray(data.issues) ? metrics.issues : null;
  const activity = [
    { status: "blocked", label: tr("需协助") },
    { status: "in_review", label: tr("待评审") },
    { status: "done", label: tr("已完成") },
  ].map(({ status, label }) => {
    const loaded =
      issues && (status !== "done" || data.historyAvailable !== false);
    const rows = !loaded
      ? null
      : status === "done"
        ? issues
            .filter((i) => i.status === status)
            .sort(
              (a, b) =>
                (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0),
            )
        : metrics.needs.filter((i) => i.status === status);
    return { label, rows };
  });
  const running = metrics
    ? new Set(
        metrics.running.map((r) => r.agentId).filter((id) => members.has(id)),
      )
    : new Set(
        agents
          .filter((a) => a.work?.some((w) => w.status === "running"))
          .map((a) => a.id),
      );
  const counts = [
    agents.length,
    running.size,
    agents.filter((a) => a.blocked?.length).length,
  ];
  const leaders = new Map();
  let wins = 0,
    losses = 0;
  if (visible)
    for (const r of metrics.today) {
      const a = members.get(r.agentId);
      if (!a) continue;
      if (!leaders.has(a.id))
        leaders.set(a.id, { id: a.id, name: a.name, wins: 0, losses: 0 });
      const row = leaders.get(a.id);
      if (success.has(r.status)) {
        row.wins++;
        wins++;
      } else {
        row.losses++;
        losses++;
      }
    }
  const ranking = [...leaders.values()].sort(
    (a, b) => b.wins - a.wins || a.name.localeCompare(b.name),
  );
  ranking.forEach((r, i) => {
    r.rank = i && ranking[i - 1].wins === r.wins ? ranking[i - 1].rank : i + 1;
  });
  const ratio =
    wins + losses ? Math.round((100 * wins) / (wins + losses)) + "%" : "—";
  const plans = planCharts(data.schedules ?? [], data.updatedAt);
  const clock = new Intl.DateTimeFormat(locale, {
    timeZone: zone,
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const agenda = plans.all.map((p) => ({
    ...p,
    label:
      p.status !== "active"
        ? tr("已暂停")
        : Number.isFinite(Date.parse(p.nextRunAt))
          ? clock.format(new Date(p.nextRunAt))
          : tr("时间待定"),
  }));
  return {
    plans,
    agenda,
    members,
    activity,
    counts,
    todos,
    todosPartial: data.todosPartial,
    ranking,
    wins,
    losses,
    ratio,
    visible,
    zone,
    partial: data.partial,
  };
}

const prompts = {
  clarify: tr("请先问我三个最关键的澄清问题，帮我明确用户、场景和成功标准。"),
  explore: tr("请提出三种不同的方案，比较各自的价值、取舍和最小验证方式。"),
  challenge: tr("请找出最可能出错的假设、遗漏的边界情况和低成本验证办法。"),
};
export function ideaPrompt(topic, mode) {
  return (
    tr("灵感讨论 · ") +
    topic.trim() +
    "\n" +
    prompts[mode] +
    tr("\n目前只讨论，请先回复，不修改代码或任务。")
  );
}

export function teamRooms({ talk, pause, available }) {
  const $ = (id) => document.getElementById(id);
  const panel = $("roomPanel"),
    list = $("roomList"),
    recipient = $("ideaMember"),
    text = $("ideaText");
  const tabs = $("roomTabs");
  for (const button of tabs.children)
    button.onclick = () => select(button.dataset.roomView);
  $("closeRoom").innerHTML = glyph("close");
  let model, signature;
  function render() {
    if (!panel.open || !model) return;
    const id = panel.dataset.room;
    const {
      members,
      activity,
      counts,
      todos,
      todosPartial,
      ranking,
      wins,
      losses,
      ratio,
      visible,
      zone,
      partial,
    } = model;
    function status(message) {
      $("roomStatus").textContent = available()
        ? message
        : tr("快照过期 · 暂停联系成员");
    }
    if (id === "ideas") {
      status(tr("仅准备草稿，确认后再发送"));
      const next = JSON.stringify(
        [...members.values()].map((a) => [a.id, a.name]),
      );
      if (signature !== next) {
        const old = recipient.value;
        recipient.replaceChildren(
          ...[...members.values()].map((a) => new Option(a.name, a.id)),
        );
        if (old) recipient.value = members.has(old) ? old : "";
        signature = next;
      }
      $("discuss").disabled =
        !available() || !recipient.value || !text.value.trim();
      return;
    }
    const stats = $("roomStats");
    const rank = id === "ranking";
    stats.replaceChildren();
    let labels, values, rows, empty;
    if (id === "plans") {
      status(zone + " · " + tr("下次触发"));
      labels = [tr("已启用"), tr("已暂停"), tr("未来 24 小时")];
      values = [
        model.plans.active.length,
        model.plans.paused.length,
        model.plans.upcoming.length,
      ];
      rows = model.agenda;
      empty = tr("暂无即将触发的日程");
    } else if (id === "activity") {
      status(tr("点击任务查看负责人") + (partial ? tr(" · 部分记录") : ""));
      labels = activity.map((group) => group.label);
      values = activity.map((group) => group.rows?.length);
      rows = activity.flatMap(({ label, rows }) =>
        (rows ?? []).map((row) => ({ ...row, label })),
      );
      empty = activity.some((group) => group.rows)
        ? tr("当前快照暂无团队动态")
        : tr("团队动态未载入");
    } else if (rank) {
      status(
        visible
          ? zone +
              tr(" · 按成功执行次数排名，同分并列") +
              (partial ? tr(" · 部分记录") : "")
          : tr("执行历史不可用"),
      );
      labels = [tr("成功"), tr("失败"), tr("成功率")];
      values = visible ? [wins, losses, ratio] : [];
      rows = ranking;
      empty = visible ? tr("今日暂无已结束的执行") : tr("当前快照没有执行历史");
    } else {
      status(
        tr("全员概览 · ") +
          (todos
            ? tr("待办 ") + todos.length + (todosPartial ? "+" : "") + tr(" 项")
            : tr("待办未载入")),
      );
      labels = [tr("成员"), tr("执行中"), tr("阻塞")];
      values = counts;
      rows = todos;
      empty = todos ? tr("暂无待办") : tr("当前快照没有待办数据");
    }
    labels.forEach((label, i) => {
      const cell = document.createElement("div"),
        value = document.createElement("strong");
      value.textContent = values[i] ?? "—";
      cell.append(label, value);
      stats.append(cell);
    });
    const top = list.scrollTop;
    list.replaceChildren();
    if (!rows?.length) list.textContent = empty;
    for (const r of rows ?? []) {
      const member = members.get(rank ? r.id : r.agentId);
      const b = document.createElement(member ? "button" : "div"),
        title = document.createElement("strong"),
        meta = document.createElement("small"),
        badge = document.createElement("span");
      badge.className = "roomBadge";
      badge.dataset.status = r.status || "";
      badge.textContent = rank ? "#" + r.rank : r.label || r.identifier || tr("待办");
      b.append(badge);
      if (rank) {
        title.textContent = r.name;
        meta.textContent = r.wins + tr(" 次成功 · ") + r.losses + tr(" 次失败");
        const bar = document.createElement("i");
        bar.style.width = (100 * r.wins) / Math.max(1, ranking[0].wins) + "%";
        b.append(bar);
      } else {
        title.textContent = r.title || tr("未命名任务");
        meta.textContent = [
          r.label && r.identifier,
          member?.name || tr("未关联成员"),
        ]
          .filter(Boolean)
          .join(" · ");
      }
      b.append(title, meta);
      if (member) {
        b.disabled = !available();
        b.onclick = () => {
          if (available()) {
            panel.close();
            talk.open(member.id, undefined, undefined, true);
            if (id === "plans")
              document.querySelector('#memberTabs [data-tab="plans"]')?.click();
          }
        };
      }
      list.append(b);
    }
    list.scrollTop = top;
  }
  recipient.onchange = text.oninput = render;
  $("discuss").onclick = () => {
    if (
      !available() ||
      !text.value.trim() ||
      !model.members.has(recipient.value)
    )
      return;
    const prompt = ideaPrompt(text.value, $("ideaMode").value);
    panel.close();
    if (!talk.brainstorm(recipient.value, prompt)) {
      panel.showModal();
      $("roomStatus").textContent = tr("正在处理上一条消息，请稍后再试");
    }
  };
  function select(id) {
    panel.dataset.room = id;
    $("roomTitle").textContent = id === "ideas" ? tr("灵感室") : tr("团队看板");
    $("roomStats").hidden = list.hidden = tabs.hidden = id === "ideas";
    $("ideaForm").hidden = id !== "ideas";
    for (const button of tabs.children)
      button.setAttribute(
        "aria-pressed",
        String(id === button.dataset.roomView),
      );
    render();
    list.scrollTop = 0;
  }
  function open(id) {
    if (!model || document.querySelector("dialog[open]")) return;
    pause();
    panel.showModal();
    select(id);
    if (id === "ideas") text.focus();
  }
  return {
    open,
    sync(next) {
      model = next;
      render();
    },
  };
}
