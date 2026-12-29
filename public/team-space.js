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
  return {
    members,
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
  clarify: "请先问我三个最关键的澄清问题，帮我明确用户、场景和成功标准。",
  explore: "请提出三种不同的方案，比较各自的价值、取舍和最小验证方式。",
  challenge: "请找出最可能出错的假设、遗漏的边界情况和低成本验证办法。",
};
export function ideaPrompt(topic, mode) {
  return (
    "灵感讨论 · " +
    topic.trim() +
    "\n" +
    prompts[mode] +
    "\n目前只讨论，请先回复，不修改代码或任务。"
  );
}

export function teamRooms({ talk, pause, available }) {
  const $ = (id) => document.getElementById(id);
  const panel = $("roomPanel"),
    list = $("roomList"),
    recipient = $("ideaMember"),
    text = $("ideaText");
  const names = {
    whiteboard: "团队白板",
    ranking: "今日执行榜",
    ideas: "灵感室",
  };
  $("closeRoom").innerHTML = glyph("close");
  let model, signature;
  function render() {
    if (!panel.open || !model) return;
    const id = panel.dataset.room;
    const {
      members,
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
    $("roomStatus").textContent = !available()
      ? "快照过期 · 暂停联系成员"
      : id === "ranking"
        ? visible
          ? zone +
            " · 按成功执行次数排名，同分并列" +
            (partial ? " · 部分记录" : "")
          : "执行历史不可用"
        : id === "ideas"
          ? "仅准备草稿，确认后再发送"
          : "全员概览 · " +
            (todos
              ? "待办 " + todos.length + (todosPartial ? "+" : "") + " 项"
              : "待办未载入");
    if (id === "ideas") {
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
    (rank ? ["成功", "失败", "成功率"] : ["成员", "执行中", "阻塞"]).forEach(
      (label, i) => {
        const cell = document.createElement("div"),
          value = document.createElement("strong");
        value.textContent = rank
          ? visible
            ? [wins, losses, ratio][i]
            : "—"
          : counts[i];
        cell.append(label, value);
        stats.append(cell);
      },
    );
    const top = list.scrollTop;
    list.replaceChildren();
    const rows = rank ? ranking : todos;
    if (!rows?.length)
      list.textContent = rank
        ? visible
          ? "今日暂无已结束的执行"
          : "当前快照没有执行历史"
        : todos
          ? "暂无待办"
          : "当前快照没有待办数据";
    for (const r of rows ?? []) {
      const member = members.get(rank ? r.id : r.agentId);
      const b = document.createElement(member ? "button" : "div"),
        title = document.createElement("strong"),
        meta = document.createElement("small");
      if (rank) {
        title.textContent = r.rank + "　" + r.name;
        meta.textContent = r.wins + " 次成功 · " + r.losses + " 次失败";
        const bar = document.createElement("i");
        bar.style.width = (100 * r.wins) / Math.max(1, ranking[0].wins) + "%";
        b.append(bar);
      } else {
        title.textContent = r.title || "未命名任务";
        meta.textContent = [r.identifier, member?.name || "未关联成员"]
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
      $("roomStatus").textContent = "正在处理上一条消息，请稍后再试";
    }
  };
  function open(id) {
    if (!model || !names[id] || document.querySelector("dialog[open]")) return;
    pause();
    panel.dataset.room = id;
    $("roomTitle").textContent = names[id];
    $("roomStats").hidden = list.hidden = id === "ideas";
    $("ideaForm").hidden = id !== "ideas";
    panel.showModal();
    render();
    list.scrollTop = 0;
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
