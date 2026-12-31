import { chatShortcut } from "./workspace.js";
import { tr } from "./i18n.js";
import { stateName } from "./work-detail.js";
import { failure } from "./metrics.js";

const issueState = (status) =>
  status === "done" ? tr("已完成") : stateName(status);
const taskTitle = (i) => [i?.identifier, i?.title].filter(Boolean).join(" · ");
const stamp = (r) => r.completedAt || r.startedAt || r.updatedAt || r.createdAt;
const newest = (a, b) =>
  (Date.parse(stamp(b)) || 0) - (Date.parse(stamp(a)) || 0);

export function teamRows(data) {
  const recent = data.historyAvailable === false ? [] : (data.recent ?? []);
  const ended = new Set(
    recent
      .filter((r) => r.completedAt)
      .map((r) => r.id)
      .filter(Boolean),
  );
  const issues = new Map(
    [...(data.taskStages ?? []), ...(data.issues ?? [])].map((i) => [i.id, i]),
  );
  const members = data.agents
    .map((a) => {
      const runs = (a.work ?? []).filter((r) => !ended.has(r.id));
      const active =
        runs.some((r) => r.status === "running") ||
        (!a.work?.length && a.state === "working");
      const needs = [...issues.values()].filter(
        (i) =>
          i.agentId === a.id && ["in_review", "blocked"].includes(i.status),
      );
      const idle =
        !active && !runs.length && !needs.length && a.state === "idle";
      return {
        a,
        runs,
        needs,
        active,
        idle,
        rank: active ? 0 : needs.length ? 1 : runs.length ? 2 : idle ? 3 : 4,
      };
    })
    .sort((a, b) => a.rank - b.rank);
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  const done =
    data.historyAvailable === false
      ? []
      : [...issues.values()].filter((i) => i.status === "done").sort(newest);
  const today = done.filter(
    (i) =>
      Number.isFinite(Date.parse(i.updatedAt)) &&
      Number.isFinite(Date.parse(data.updatedAt)) &&
      day.format(Date.parse(i.updatedAt)) ===
        day.format(Date.parse(data.updatedAt)),
  );
  return { members, issues, done, today, recent };
}

export function overview({
  body,
  view,
  snapshot,
  request,
  node,
  button,
  time,
  scene,
  taskNote,
  locate,
  state,
  busy,
  perform,
  navigate,
}) {
  const main = node("div", "", "teamMain"),
    list = node("div", "", "teamList"),
    summary = node("div", "", "teamSummary"),
    layout = node("div", "", "teamLayout"),
    side = node("aside", "", "teamSide"),
    head = node("div", "", "teamTop"),
    title = node("h3"),
    sync = node("small"),
    detail = node("div"),
    steps = node("div", "", "teamSteps"),
    chat = node("div", "", "teamChat"),
    messages = node("div", "", "teamMessages"),
    draft = node("textarea"),
    status = node("small");
  const saved = (state[view] ??= { filter: "all", search: "" });
  const search = node("input");
  search.type = "search";
  search.placeholder = tr("搜索成员或任务");
  search.setAttribute("aria-label", search.placeholder);
  search.value = saved.search;
  head.append(title, sync);
  const tools = node("div", "", "teamTools");
  tools.append(
    search,
    button(tr("新建任务"), () => navigate("create", null, saved.id), "primary"),
  );
  main.append(head, summary, tools, list);
  layout.append(main, side);
  body.append(layout);
  const close = button(
    "×",
    () => {
      saved.collapsed = true;
      paint(true);
    },
    "sideClose",
  );
  close.setAttribute("aria-label", tr("关闭详情"));
  const info = node("div", "", "teamInfo");
  info.append(detail, steps);
  side.append(close, info, chat);
  const send = button(tr("发送消息"), submit, "primary");
  chatShortcut(draft, send);
  draft.placeholder = tr("说点什么…");
  send.title = tr("⌘ Enter 发送 · Enter 换行");
  draft.maxLength = 2000;
  draft.setAttribute("aria-label", tr("消息"));
  status.setAttribute("role", "status");
  chat.append(node("strong", tr("一对一对话")), messages, draft, status, send);
  let stopped = false,
    signature,
    selected,
    runKey,
    chatId,
    messageKey,
    pendingHistory = false,
    nextHistory = 0,
    nextSteps = 0,
    loadingSteps = false,
    reading = false;
  const previews = new Map(),
    turns = (state.turns ??= new Map()),
    slots = new Map();
  const valid = () => !stopped && body.isConnected;
  const live = () => valid() && !document.hidden && !snapshot().stale;
  const titleFor = (r, issues) =>
    taskTitle(issues.get(r.issueId) ?? r.issue) ||
    r.about ||
    previews.get(r.id)?.about ||
    r.label ||
    {
      chat: tr("会话执行"),
      autopilot: tr("自动执行"),
      heartbeat: tr("定期检查"),
    }[r.kind] ||
    tr("任务执行");
  function pick(member, run, issue) {
    saved.id = member?.a.id;
    saved.run = run?.id;
    saved.issue = issue?.id;
    saved.collapsed = false;
    paint(true);
    if (layout.clientWidth < 740) close.focus({ preventScroll: true });
    void readSteps();
    void history();
  }
  const faces =
    scene &&
    new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries)
          if (isIntersecting && target.isConnected) {
            faces.unobserve(target);
            void scene.portrait(target, target.dataset.agent);
          }
      },
      { root: list },
    );
  function person(m) {
    const { a, active, runs, needs, idle } = m;
    const r = runs.find((x) => x.status === "running") ?? runs[0];
    const badge = active
      ? tr("工作中")
      : r?.kind === "starting"
        ? tr("启动中")
        : r
          ? stateName(r.status)
          : needs.length
            ? stateName(needs[0].status)
            : idle
              ? tr("空闲")
              : a.state === "offline"
                ? tr("离线")
                : tr("状态待确认");
    const b = button("", () => pick(m, r), "teamPerson");
    b.dataset.tone = active ? "work" : needs.length ? "attention" : "rest";
    b.dataset.member = a.id;
    b.setAttribute(
      "aria-pressed",
      String(!saved.collapsed && saved.id === a.id),
    );
    let slot = slots.get(a.id);
    if (!slot) {
      slot = node("span", a.emoji || Array.from(a.name)[0], "teamFace");
      slots.set(a.id, slot);
      slot.dataset.agent = a.id;
      faces?.observe(slot);
    }
    const name = node("strong", a.name);
    const label = node("span", badge, "teamBadge");
    b.append(slot, name, label);
    const action = r
      ? titleFor(r, model.issues)
      : needs.length
        ? taskTitle(needs[0])
        : active
          ? tr("工作中 · 等待执行明细")
          : a.squad || tr("暂无进行中的任务");
    b.append(node("span", action, "teamTask"));
    const now = r?.now || previews.get(r?.id)?.now;
    if (now && now !== action) b.append(node("small", now, "teamNow"));
    const meta = node("small");
    if (r?.startedAt && r.status === "running") {
      const elapsed = node("span");
      elapsed.dataset.started = r.startedAt;
      meta.append(elapsed);
    }
    if (runs.length > 1)
      meta.append(
        (meta.childNodes.length ? " · " : "") +
          runs.length +
          " " +
          tr("执行记录"),
      );
    if (needs.length)
      meta.append(
        (meta.childNodes.length ? " · " : "") +
          tr("需协助") +
          " " +
          needs.length,
      );
    b.append(meta, node("span", "›", "teamArrow"));
    return b;
  }
  function eventRow(i, run = false) {
    const m = model.members.find((x) => x.a.id === i.agentId);
    const b = button(
      "",
      () =>
        m
          ? pick(m, run ? i : null, run ? null : i)
          : navigate(run ? "steps" : "issue", run ? i : i.id),
      "teamEvent",
    );
    b.append(
      node(
        "span",
        run ? stateName(i.status) : issueState(i.status),
        "teamBadge",
      ),
      node("strong", run ? titleFor(i, model.issues) : taskTitle(i)),
      node("small", [m?.a.name, time(stamp(i))].filter(Boolean).join(" · ")),
    );
    if (failure.has(i.status) || i.status === "blocked")
      b.dataset.tone = "attention";
    return b;
  }
  let model;
  function paint(force = false) {
    const data = snapshot();
    if (!valid()) return;
    sync.textContent =
      (data.stale
        ? tr("快照已过期，请等待同步。")
        : tr("最近同步") + " " + time(data.updatedAt)) +
      (data.partial ? " · " + tr("部分记录") : "");
    const key = JSON.stringify([
      data.agents,
      data.recent,
      data.taskStages,
      data.issues,
      data.historyAvailable,
      data.stale,
      new Date(data.updatedAt).toDateString(),
    ]);
    if (!force && key === signature) return;
    signature = key;
    model = teamRows(data);
    const { members, issues, done, today, recent } = model;
    const work = members.filter((m) => m.active),
      idle = members.filter((m) => m.idle),
      needs = [...issues.values()].filter((i) =>
        ["blocked", "in_review"].includes(i.status),
      );
    title.textContent = tr(
      { overview: "团队总览", activity: "工作动态", output: "成果中心" }[view],
    );
    const counts =
      view === "overview"
        ? [
            ["all", tr("全部成员"), members.length],
            ["work", tr("工作中"), work.length],
            ["needs", tr("待处理"), needs.length],
            ["idle", tr("空闲"), idle.length],
            [
              "today",
              tr("今日完成"),
              data.historyAvailable === false ? "—" : today.length,
            ],
          ]
        : view === "activity"
          ? [
              ["all", tr("全部"), null],
              ["running", tr("执行中"), null],
              ["failed", tr("执行失败"), null],
            ]
          : [
              ["all", tr("已完成"), done.length],
              ["today", tr("今日完成"), today.length],
            ];
    summary.replaceChildren(
      ...counts.map(([k, t, n]) => {
        const b = button("", () => {
          saved.filter = k;
          saved.scrollTop = list.scrollTop = 0;
          paint(true);
        });
        b.append(node("span", t));
        if (n !== null) b.append(node("b", n));
        b.setAttribute("aria-pressed", String(k === saved.filter));
        b.dataset.filter = k;
        return b;
      }),
    );
    let m = members.find((x) => x.a.id === saved.id);
    if (
      !saved.id &&
      view === "overview" &&
      members.length &&
      layout.clientWidth >= 740
    ) {
      m = members[0];
      saved.id = m.a.id;
    }
    const q = saved.search.toLowerCase().trim();
    const match = (...v) => v.join(" ").toLowerCase().includes(q);
    const entries = [];
    const add = (label, rows) => {
      if (rows.length)
        entries.push(node("h4", label + " · " + rows.length), ...rows);
    };
    if (view === "activity") {
      const runs = [
        ...members.flatMap((x) =>
          x.runs.map((r) => ({ ...r, agentId: x.a.id })),
        ),
        ...recent,
      ].sort(newest);
      add(
        tr("执行记录"),
        runs
          .filter(
            (r) =>
              (saved.filter === "all" ||
                (saved.filter === "failed"
                  ? failure.has(r.status)
                  : r.status === "running")) &&
              match(
                members.find((x) => x.a.id === r.agentId)?.a.name,
                titleFor(r, issues),
              ),
          )
          .map((r) => eventRow(r, true)),
      );
    } else if (view === "output" || ["today", "needs"].includes(saved.filter)) {
      const rows =
        saved.filter === "today"
          ? today
          : saved.filter === "needs"
            ? needs
            : done;
      add(
        saved.filter === "needs" ? tr("待处理") : tr("已完成"),
        rows
          .filter((i) =>
            match(
              taskTitle(i),
              members.find((x) => x.a.id === i.agentId)?.a.name,
            ),
          )
          .map((i) => eventRow(i)),
      );
    } else {
      const shown = (
        saved.filter === "work"
          ? work
          : saved.filter === "idle"
            ? idle
            : members
      ).filter((x) =>
        match(
          x.a.name,
          x.a.squad,
          ...x.runs.map((r) => titleFor(r, issues)),
          ...x.needs.map(taskTitle),
        ),
      );
      for (const [rank, label] of [
        tr("工作中"),
        tr("待处理"),
        tr("排队中"),
        tr("空闲"),
        tr("其他成员"),
      ].entries())
        add(label, shown.filter((x) => x.rank === rank).map(person));
    }
    const focused = list.contains(document.activeElement)
      ? document.activeElement.dataset.member
      : null;
    const offset = list.scrollTop || saved.scrollTop || 0;
    list.replaceChildren(
      ...(entries.length ? entries : [node("p", tr("暂无匹配记录"))]),
    );
    if (focused)
      entries
        .find((x) => x.dataset.member === focused)
        ?.focus({ preventScroll: true });
    list.scrollTop = offset;
    updateElapsed();
    side.hidden = !m || !!saved.collapsed;
    layout.classList.toggle("split", !side.hidden);
    if (side.hidden) {
      selected = null;
      scene?.stop();
      return;
    }
    const run =
      [...m.runs, ...recent.filter((r) => r.agentId === m.a.id)].find(
        (r) => r.id && r.id === saved.run,
      ) ?? (!saved.issue ? m.runs[0] : null);
    const issue = saved.issue
      ? issues.get(saved.issue)
      : (issues.get(run?.issueId) ?? run?.issue ?? (!run ? m.needs[0] : null));
    selected = { m, run, issue };
    if (chatId !== m.a.id) {
      scene?.stop();
      chatId = m.a.id;
      messageKey = null;
      draft.value = state.drafts.get(chatId) || "";
      messages.replaceChildren();
      status.textContent = "";
      nextHistory = 0;
    }
    draft.disabled = !!data.stale;
    send.disabled = !!data.stale || !draft.value.trim();
    const heading = node("h3", m.a.name);
    detail.replaceChildren(heading);
    if (m.runs.length + m.needs.length > 1) {
      const choices = node("div", "", "teamChoices");
      for (const r of m.runs)
        choices.append(
          button(
            titleFor(r, issues),
            () => pick(m, r),
            r === run ? "primary" : "",
          ),
        );
      for (const i of m.needs)
        choices.append(
          button(
            taskTitle(i),
            () => pick(m, null, i),
            i === issue ? "primary" : "",
          ),
        );
      detail.append(choices);
    }
    if (run || issue) {
      detail.append(
        node("strong", issue ? taskTitle(issue) : titleFor(run, issues)),
      );
      const meta = node(
        "small",
        [
          run && stateName(run.status),
          issue && [tr("任务"), issueState(issue.status)].join(" · "),
          time(stamp(run || issue)),
        ]
          .filter(Boolean)
          .join(" · "),
      );
      detail.append(meta);
    } else
      detail.append(
        node(
          "p",
          m.active ? tr("工作中 · 等待执行明细") : tr("暂无进行中的任务"),
        ),
      );
    const actions = node("div", "", "teamActions");
    const open = (v, id) => navigate(v, id, m.a.id);
    const issueId = issue?.id || run?.issueId;
    if (issueId)
      actions.append(button(tr("管理任务"), () => open("issue", issueId)));
    else actions.append(button(tr("安排任务"), () => open("create")));
    if (run?.id)
      actions.append(
        button(tr("执行步骤"), () =>
          open("steps", { id: run.id, status: run.status, issueId }),
        ),
      );
    actions.append(button(tr("对话"), () => draft.focus()));
    if (locate) actions.append(button(tr("定位成员"), () => locate(m.a.id)));
    detail.append(actions);
    const next = JSON.stringify([
      chatId,
      run?.id,
      run?.status,
      issueId,
      issue?.updatedAt,
    ]);
    if (next !== runKey) {
      runKey = next;
      nextSteps = 0;
      info.scrollTop = 0;
      steps.textContent = run?.id || issueId ? tr("读取中…") : "";
    }
  }
  async function readSteps() {
    const r = selected?.run;
    const issue = selected?.issue;
    if (
      !live() ||
      (!r?.id && !issue?.id) ||
      loadingSteps ||
      Date.now() < nextSteps
    )
      return;
    const key = runKey;
    loadingSteps = true;
    try {
      if (!r?.id) {
        const data = await request("issue", { id: issue.id });
        if (!live() || key !== runKey) return;
        nextSteps = Infinity;
        steps.replaceChildren(
          node("h4", tr("任务说明")),
          taskNote(data.issue.description || tr("暂无记录")),
        );
        for (const c of data.comments
          .filter((c) => c.author === selected.m.a.id)
          .slice(-3)
          .reverse())
          steps.append(node("small", time(c.at)), taskNote(c.text));
        return;
      }
      const { items } = await request("steps", { id: r.id });
      if (!live() || key !== runKey) return;
      nextSteps =
        r.status === "running" || r.status === "dispatched"
          ? Date.now() + 5000
          : Infinity;
      const rows = items
        .filter(
          (x) =>
            ["text", "tool_use", "tool_result"].includes(x.kind) || !x.kind,
        )
        .slice(-12)
        .reverse();
      steps.replaceChildren(node("h4", tr("最近动作")));
      if (!rows.length) steps.append(node("small", tr("暂无执行明细")));
      for (const x of rows) {
        const entry = node("div");
        entry.append(
          node(
            "small",
            [
              time(x.at),
              x.kind === "tool_result"
                ? tr("工具返回")
                : x.kind === "tool_use"
                  ? tr("调用工具") + " · " + x.type
                  : tr("输出"),
            ]
              .filter(Boolean)
              .join(" · "),
          ),
          node("p", x.text?.slice(0, 240)),
        );
        steps.append(entry);
      }
    } catch {
      if (valid() && key === runKey) {
        steps.textContent = tr("暂时无法读取执行记录");
        nextSteps = Date.now() + 15000;
      }
    } finally {
      loadingSteps = false;
    }
  }
  async function preview() {
    if (reading || view !== "overview") return;
    const due = (r) =>
      r.id &&
      r.status === "running" &&
      !r.now &&
      (!previews.has(r.id) || Date.now() - previews.get(r.id).at > 30000);
    const m = model.members.find((x) => x.runs.some(due));
    if (!m) return;
    const r = m.runs.find(due);
    reading = true;
    try {
      const result = await request("progress", { agentId: m.a.id, id: r.id });
      previews.set(r.id, { ...result, at: Date.now() });
      if (live() && !busy()) paint(true);
    } catch {
      previews.set(r.id, { at: Date.now() });
    } finally {
      reading = false;
    }
  }
  async function history() {
    if (!live() || !selected || pendingHistory || Date.now() < nextHistory)
      return;
    const id = chatId,
      turn = turns.get(id);
    pendingHistory = true;
    try {
      const data = await request("history", { agentId: id, receipt: turn });
      if (!live() || !selected || id !== chatId || turn !== turns.get(id))
        return;
      nextHistory = Date.now() + (data.active ? 3000 : 15000);
      if (turn && data.replyTo === turn) {
        status.textContent = tr("已收到回复");
        turns.delete(id);
        const last = data.messages.at(-1);
        if (selected && last?.role === "assistant")
          scene?.reply(id, { receipt: turn, content: last.content });
      } else if (turn && data.failed) {
        status.textContent = tr("执行失败");
        turns.delete(id);
      } else if (turn && data.steps?.length) {
        const x = data.steps.at(-1);
        status.textContent =
          [x.tool, x.text].filter(Boolean).join(" · ") || tr("工具返回");
      }
      const log = data.messages.slice(-8);
      const key = JSON.stringify(log);
      if (messageKey !== key) {
        messageKey = key;
        messages.replaceChildren(
          ...log.map((x) => node("p", x.content, x.role)),
        );
        messages.scrollTop = messages.scrollHeight;
      }
    } catch {
      if (valid() && id === chatId) {
        nextHistory = Date.now() + 12000;
        status.textContent = tr("暂时无法加载对话，请稍后重新打开。");
      }
    } finally {
      pendingHistory = false;
    }
  }
  draft.oninput = () => {
    state.drafts.set(chatId, draft.value);
    send.disabled = !draft.value.trim();
  };
  function submit() {
    const id = chatId,
      text = draft.value.trim();
    if (!live() || !text || !selected || busy()) return;
    perform(async () => {
      try {
        const result = await request("send", {
          agentId: id,
          text,
          confirm: true,
        });
        if (!valid()) return;
        turns.set(id, result.receipt);
        state.drafts.delete(id);
        draft.value = "";
        send.disabled = true;
        nextHistory = 0;
        status.textContent = tr("已提交，等待 Multica 回复");
      } catch {
        status.textContent = tr(
          "未确认送达。请先检查 Multica 会话，再决定是否重发。",
        );
      }
    });
  }
  list.onscroll = () => {
    saved.scrollTop = list.scrollTop;
  };
  search.oninput = () => {
    saved.search = search.value;
    saved.scrollTop = list.scrollTop = 0;
    paint(true);
  };
  function tick() {
    if (!valid() || busy() || document.hidden) return;
    paint();
    updateElapsed();
    if (!live()) return;
    void readSteps();
    void preview();
    void history();
  }
  function updateElapsed() {
    for (const el of list.querySelectorAll("[data-started]")) {
      const secs = Math.max(
        0,
        Math.floor(
          ((snapshot().stale ? Date.parse(snapshot().updatedAt) : Date.now()) -
            Date.parse(el.dataset.started)) /
            1000,
        ),
      );
      if (Number.isFinite(secs))
        el.textContent =
          tr("已运行") +
          " " +
          [Math.floor(secs / 3600), Math.floor(secs / 60) % 60, secs % 60]
            .map((n) => String(n).padStart(2, "0"))
            .join(":");
    }
  }
  paint(true);
  const timer = setInterval(tick, 1000);
  setTimeout(tick, 0);
  return () => {
    stopped = true;
    faces?.disconnect();
    scene?.stop();
    clearInterval(timer);
  };
}
