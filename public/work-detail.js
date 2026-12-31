import { language, tr } from "./i18n.js";
import { success, failure } from "./metrics.js";

const states = {
  in_review: tr("待评审"),
  blocked: tr("待决策"),
  done: tr("已完成"),
  in_progress: tr("进行中"),
  todo: tr("待开始"),
  backlog: tr("积压"),
  cancelled: tr("已取消"),
  canceled: tr("已取消"),
  running: tr("执行中"),
  dispatched: tr("已分发"),
  pending: tr("排队中"),
  queued: tr("排队中"),
  waiting_local_directory: tr("排队中"),
};
export function stateName(status) {
  return success.has(status)
    ? tr("执行成功")
    : failure.has(status)
      ? tr("执行失败")
      : (states[status] ?? tr("状态待确认"));
}

export function memberIssues(member, snapshot) {
  const issues = new Map();
  for (const i of snapshot.taskStages ?? [])
    if (i.agentId === member.id) issues.set(i.id, i);
  for (const i of snapshot.todos ?? [])
    if (i.agentId === member.id) issues.set(i.id, { ...i, status: "todo" });
  for (const i of member.blocked)
    if (i.id) issues.set(i.id, { ...i, status: "blocked" });
  for (const i of snapshot.issues ?? [])
    if (i.agentId === member.id) issues.set(i.id, i);
  return issues;
}

export function workDetail(member, snapshot, ref) {
  const all = new Map();
  for (const r of member.work) if (r.id) all.set(r.id, r);
  for (const r of snapshot.recent ?? [])
    if (r.agentId === member.id && r.id) all.set(r.id, r);
  const run = all.get(ref.runId);
  if (ref.runId && !run) return null;
  const issueId = run?.issueId ?? run?.issue?.id ?? ref.issueId;
  const blocked = member.blocked.find((i) => i.id === issueId);
  const issue =
    issueId && (memberIssues(member, snapshot).get(issueId) ?? run?.issue);
  if (!run && !issue) return null;
  const related = [...all.values()].filter((r) =>
    run ? r.id === run.id : (r.issueId ?? r.issue?.id) === issueId,
  );
  const timeline = [];
  function step(at, label) {
    if (Number.isFinite(Date.parse(at))) timeline.push({ at, label });
  }
  for (const r of related) {
    step(r.createdAt, tr("创建执行"));
    step(r.dispatchedAt, tr("已分发"));
    step(r.startedAt, tr("开始执行"));
    step(r.completedAt, stateName(r.status));
  }
  if (issue)
    step(
      issue.updatedAt ?? issue.since,
      tr("任务更新 · ") + (states[issue.status] ?? tr("状态待确认")),
    );
  timeline.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return {
    issueId,
    issue,
    run,
    timeline: timeline.slice(0, 32),
    title:
      issue?.title ??
      run?.about ??
      (run?.kind === "chat" ? tr("会话执行") : tr("任务执行")),
    blocked: !!blocked && issue?.status === "blocked",
  };
}

function el(tag, text, cls) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

export function renderWork(
  body,
  model,
  { back, discuss, fetchTask, date, available, manage },
) {
  const top = el("button", tr("‹ 执行列表"), "archiveBack");
  top.onclick = back;
  body.replaceChildren(top);
  if (!model) {
    body.append(el("p", tr("记录已变化或不在当前快照中，请返回列表核对。")));
    return;
  }
  const { run, issue, issueId, timeline } = model;
  const card = el("section", "", "taskCard");
  const head = el("h3", ""),
    status = el("small", "");
  const content = el("section", "", "taskBody"),
    actions = el("div", "", "taskActions");
  card.append(status, head, content, actions);
  body.append(card, el("h3", tr("执行日志")));
  function paint(full, failed = false) {
    const current = full ?? issue;
    const title = [current?.identifier, current?.title || model.title]
      .filter(Boolean)
      .join(" · ");
    head.textContent = title;
    const taskState = current?.status;
    status.textContent = [
      taskState && tr("任务 · ") + (states[taskState] ?? tr("状态待确认")),
      run && stateName(run.status),
      issue?.project,
    ]
      .filter(Boolean)
      .join("　");
    content.replaceChildren();
    if (current?.description) content.append(el("p", current.description));
    if (run?.now) content.append(el("p", run.now));
    if (["in_review", "done"].includes(taskState)) {
      content.append(el("b", tr("成果 · 负责人评论")));
      if (current?.notes?.length)
        for (const note of current.notes) content.append(el("p", note));
      else if (!failed)
        content.append(
          el(
            "p",
            full
              ? tr("暂无负责人评论，可追问交付情况。")
              : fetchTask
                ? tr("正在核对成果…")
                : tr("当前快照未提供成果正文。"),
          ),
        );
    }
    actions.replaceChildren();
    if (manage && (issueId || run?.id)) {
      const open = el("button", issueId ? tr("管理任务") : tr("执行步骤"));
      open.onclick = () =>
        manage(issueId ? "issue" : "steps", issueId || run.id);
      actions.append(open);
      if (!fetchTask) return;
    }
    const button = (name, text) => {
      const b = el("button", name);
      b.disabled = !available;
      b.onclick = () => discuss(model.blocked ? issueId : "", text);
      actions.append(b);
    };
    if (model.blocked && !failure.has(run?.status)) {
      button(
        tr("询问阻塞"),
        tr("请说明阻塞的原因、已尝试的方案和需要我做的决定。先只回复。"),
      );
      button(tr("给出决策"), tr("我的决定是"));
    } else {
      const failed = failure.has(run?.status),
        finished = ["done", "in_review"].includes(taskState);
      const question = failed
        ? tr("请说明这次执行失败的原因、影响和建议的恢复步骤。")
        : finished
          ? tr("请说明交付物、验证结果和需要我确认的内容。")
          : tr("请说明当前进度、风险和下一步。");
      button(
        failed
          ? tr("追问失败原因")
          : finished
            ? tr("追问成果")
            : tr("询问进度"),
        tr("关于「") +
          title +
          (language === "en" ? "”" : "」") +
          (run?.startedAt
            ? " " + date(run.startedAt, true) + tr(" 的执行")
            : "") +
          (language === "en" ? ", " : "，") +
          question +
          tr(" 先只回复。"),
      );
    }
  }
  paint();
  if (fetchTask && issueId) {
    // The response may finish after a recipient or tab change. Only update
    // this detached-safe card, never the current composer's data.
    fetchTask(issueId)
      .then((full) => {
        if (card.isConnected) paint(full);
      })
      .catch(() => {
        if (!card.isConnected) return;
        paint(null, true);
        content.append(
          el("p", tr("无法核对最新详情，请检查任务状态和负责人。")),
        );
      });
  }
  if (!timeline.length) body.append(el("p", tr("当前快照未提供执行时间。")));
  for (const entry of timeline) {
    const line = el("div", "", "logStep");
    line.append(el("time", date(entry.at, true)), el("span", entry.label));
    body.append(line);
  }
  body.append(el("small", tr("仅显示快照内的时间与状态，最多 32 条。")));
}
