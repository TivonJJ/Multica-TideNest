import { success, failure } from "./metrics.js";

const states = {
  in_review: "待评审",
  blocked: "待决策",
  done: "已完成",
  in_progress: "进行中",
  todo: "待开始",
  backlog: "积压",
  cancelled: "已取消",
  canceled: "已取消",
  running: "执行中",
  dispatched: "已分发",
  pending: "排队中",
  queued: "排队中",
  waiting_local_directory: "排队中",
};
export function stateName(status) {
  return success.has(status)
    ? "执行成功"
    : failure.has(status)
      ? "执行失败"
      : (states[status] ?? "状态待确认");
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
    issueId &&
    ((snapshot.issues ?? []).find(
      (i) => i.agentId === member.id && i.id === issueId,
    ) ??
      (blocked ? { ...blocked, status: "blocked" } : run?.issue));
  if (!run && !issue) return null;
  const related = [...all.values()].filter((r) =>
    run ? r.id === run.id : (r.issueId ?? r.issue?.id) === issueId,
  );
  const timeline = [];
  function step(at, label) {
    if (Number.isFinite(Date.parse(at))) timeline.push({ at, label });
  }
  for (const r of related) {
    step(r.createdAt, "创建执行");
    step(r.dispatchedAt, "已分发");
    step(r.startedAt, "开始执行");
    step(r.completedAt, stateName(r.status));
  }
  if (issue)
    step(
      issue.updatedAt ?? issue.since,
      "任务更新 · " + (states[issue.status] ?? "状态待确认"),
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
      (run?.kind === "chat" ? "会话执行" : "任务执行"),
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
  { back, discuss, fetchTask, date, available },
) {
  const top = el("button", "‹ 执行列表", "archiveBack");
  top.onclick = back;
  body.replaceChildren(top);
  if (!model) {
    body.append(el("p", "记录已变化或不在当前快照中，请返回列表核对。"));
    return;
  }
  const { run, issue, issueId, timeline } = model;
  const card = el("section", "", "taskCard");
  const head = el("h3", ""),
    status = el("small", "");
  const content = el("section", "", "taskBody"),
    actions = el("div", "", "taskActions");
  card.append(status, head, content, actions);
  body.append(card, el("h3", "执行日志"));
  function paint(full, failed = false) {
    const current = full ?? issue;
    const title = [current?.identifier, current?.title || model.title]
      .filter(Boolean)
      .join(" · ");
    head.textContent = title;
    const taskState = current?.status;
    status.textContent = [
      taskState && "任务 · " + (states[taskState] ?? "状态待确认"),
      run && stateName(run.status),
      issue?.project,
    ]
      .filter(Boolean)
      .join("　");
    content.replaceChildren();
    if (current?.description) content.append(el("p", current.description));
    if (run?.now) content.append(el("p", run.now));
    if (["in_review", "done"].includes(taskState)) {
      content.append(el("b", "成果 · 负责人评论"));
      if (current?.notes?.length)
        for (const note of current.notes) content.append(el("p", note));
      else if (!failed)
        content.append(
          el(
            "p",
            full
              ? "暂无负责人评论，可追问交付情况。"
              : fetchTask
                ? "正在核对成果…"
                : "当前快照未提供成果正文。",
          ),
        );
    }
    actions.replaceChildren();
    const button = (name, text) => {
      const b = el("button", name);
      b.disabled = !available;
      b.onclick = () => discuss(model.blocked ? issueId : "", text);
      actions.append(b);
    };
    if (model.blocked && !failure.has(run?.status)) {
      button(
        "询问阻塞",
        "请说明阻塞的原因、已尝试的方案和需要我做的决定。先只回复。",
      );
      button("给出决策", "我的决定是");
    } else {
      const failed = failure.has(run?.status),
        finished = ["done", "in_review"].includes(taskState);
      const question = failed
        ? "请说明这次执行失败的原因、影响和建议的恢复步骤。"
        : finished
          ? "请说明交付物、验证结果和需要我确认的内容。"
          : "请说明当前进度、风险和下一步。";
      button(
        failed ? "追问失败原因" : finished ? "追问成果" : "询问进度",
        "关于「" +
          title +
          "」" +
          (run?.startedAt ? " " + date(run.startedAt, true) + " 的执行" : "") +
          "，" +
          question +
          "先只回复。",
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
        content.append(el("p", "无法核对最新详情，请检查任务状态和负责人。"));
      });
  }
  if (!timeline.length) body.append(el("p", "当前快照未提供执行时间。"));
  for (const entry of timeline) {
    const line = el("div", "", "logStep");
    line.append(el("time", date(entry.at, true)), el("span", entry.label));
    body.append(line);
  }
  body.append(el("small", "仅显示快照内的时间与状态，最多 32 条。"));
}
