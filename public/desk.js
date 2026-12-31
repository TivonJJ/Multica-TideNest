import { overview } from "./team-overview.js";
import { stateName } from "./work-detail.js";
import { success, failure } from "./metrics.js";
import { tr, locale } from "./i18n.js";

const statuses = {
  backlog: "积压",
  todo: "待开始",
  in_progress: "进行中",
  in_review: "待评审",
  blocked: "阻塞",
  done: "已完成",
  cancelled: "已取消",
};
const priorities = {
  none: "无",
  low: "低",
  medium: "中",
  high: "高",
  urgent: "紧急",
};
const modes = { create_issue: "创建任务", run_only: "仅执行" };
const time = (t) =>
  Number.isFinite(Date.parse(t)) ? new Date(t).toLocaleString(locale) : "";
const label = (s) => (statuses[s] ? tr(statuses[s]) : s || "—");
function node(tag, text = "", cls = "") {
  const n = document.createElement(tag);
  n.textContent = text;
  n.className = cls;
  return n;
}
// Format common task notes without interpreting workspace HTML or opening links.
function taskNote(text) {
  const box = node("div", "", "taskNote");
  let code;
  for (const line of (text || "").split("\n")) {
    if (line.startsWith("```")) {
      if (code) code = null;
      else box.append(code = node("pre"));
      continue;
    }
    if (code) {
      code.append(line + "\n");
      continue;
    }
    if (!line.trim()) continue;
    const heading = /^#{1,6}\s+/.test(line);
    const block = node(heading ? "h4" : "p");
    const content = line.replace(/^#{1,6}\s+/, "").replace(/^[-*]\s+/, "• ");
    for (const part of content.split(/(\*\*[^*]+\*\*|`[^`]+`)/))
      block.append(part.startsWith("**") && part.endsWith("**") && part.length>4
        ? node("strong",part.slice(2,-2))
        : part.startsWith("`") && part.endsWith("`") && part.length>2
          ? node("code",part.slice(1,-1)) : part);
    box.append(block);
  }
  return box;
}
function button(text, click, cls = "") {
  const n = node("button", text, cls);
  n.type = "button";
  n.onclick = click;
  return n;
}
function field(parent, title, value = "", type = "text") {
  const wrap = node("label", tr(title));
  const input = node(
    typeof type === "object"
      ? "select"
      : type === "textarea"
        ? "textarea"
        : "input",
  );
  if (input.tagName === "SELECT") {
    for (const [key, name] of Object.entries(type))
      input.add(new Option(name, key));
    if (value && !Object.hasOwn(type, value))
      input.add(new Option(value, value));
  } else if (input.tagName === "INPUT") input.type = type;
  input.value = value ?? "";
  wrap.append(input);
  parent.append(wrap);
  return input;
}
const translated = (obj) =>
  Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, tr(v)]));
export function open(snapshot, first = "overview", target, mount, scene) {
  if (document.getElementById("desk")) return;
  const dialog = node("dialog"),
    heading = node("div", "", "deskHead"),
    nav = node("div", "", "deskNav"),
    body = node("div", "", "deskPage"),
    note = node("div", "", "deskNote");
  dialog.id = "desk";
  if (!mount) dialog.classList.add("teamDesk");
  let stopOverview;
  const drafts = new Map();
  const overviewState = { drafts };
  dialog.setAttribute("aria-label", tr("管理工作区"));
  note.setAttribute("role", "status");
  const { scope, label: team } = snapshot().binding;
  const people = Object.fromEntries(
    snapshot().agents.map((a) => [a.id, a.name]),
  );
  const initialAgent = target?.agentId || target;
  let agent = Object.hasOwn(people, initialAgent)
    ? initialAgent
    : Object.keys(people)[0];
  let token,
    busy = false,
    timer,
    query = "",
    lastList,
    previous = [];
  const close = button("×", () => dialog.close());
  close.setAttribute("aria-label", tr("关闭"));
  if (mount?.tasks) {
    close.textContent = tr("‹ 任务列表");
    close.setAttribute("aria-label", tr("返回任务列表"));
    heading.append(close, node("strong", team + " · " + tr("任务管理")));
  } else heading.append(node("strong", team + " · " + tr("管理工作区")), close);
  dialog.append(heading, nav, note, body);
  function escape(e) {
    if (!dialog.open || e.key !== "Escape" || e.isComposing) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!busy && !e.repeat) dialog.close();
  }
  if (mount) {
    // The inline dialog is nonmodal. Escape can target the document after
    // replacing a focused button, so handle it above the enclosing drawer.
    window.addEventListener("keydown", escape, true);
    mount.body.append(dialog);
    dialog.show();
    mount.setEditing?.(true);
  } else {
    document.body.append(dialog);
    dialog.showModal();
  }
  async function request(op, args = {}) {
    if (snapshot().stale || snapshot().binding?.scope !== scope)
      throw Error(tr("快照已过期，请等待同步。"));
    const reply = await fetch("/api/desk", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-TideNest": "desk" },
      body: JSON.stringify({ token, ...args, op, scope }),
    });
    if (reply.status === 403) throw Error(tr("管理已锁定，请关闭后重新打开。"));
    if (reply.status === 409) throw Error(tr("数据已变化，请重新打开并核对。"));
    if (reply.status === 400) throw Error(tr("请检查输入内容。"));
    if (!reply.ok)
      throw Error(tr("操作未确认，请在 Multica 核对权限和最新状态。"));
    const data = await reply.json();
    if (!dialog.open && op !== "lock") {
      if (op === "openPanel")
        void request("lock", { token: data.token }).catch(() => {});
      throw Error(tr("管理已锁定，请关闭后重新打开。"));
    }
    return data;
  }
  dialog.onclose = () => {
    window.removeEventListener("keydown", escape, true);
    stopOverview?.();
    clearTimeout(timer);
    dialog.remove();
    mount?.setEditing?.(false);
    if (mount?.ready()) mount.exit();
    if (token) void request("lock").catch(() => {});
  };
  dialog.oncancel = (e) => {
    if (busy) e.preventDefault();
  };
  async function perform(fn) {
    if (busy) return;
    busy = close.disabled = nav.inert = body.inert = true;
    note.textContent = tr("处理中…");
    try {
      const result = await fn();
      note.textContent = result || "";
    } catch (e) {
      note.textContent = e.message || tr("请检查输入内容。");
    } finally {
      busy = close.disabled = nav.inert = body.inert = false;
    }
  }
  function save(parent, name, op, payload, after, context = "") {
    parent.append(
      button(
        tr(name),
        () =>
          perform(async () => {
            const args = payload();
            const summary = [
              args.title,
              people[args.agentId],
              args.status && label(args.status),
              args.priority && tr(priorities[args.priority]),
              args.dueDate,
              args.ids && args.ids.length + " × " + label(args.status),
              args.cron,
              args.zone,
              args.wake && tr("提及并唤醒负责人"),
            ]
              .filter(Boolean)
              .join(" · ");
            if (
              !confirm(
                [
                  team,
                  tr(name),
                  context,
                  summary,
                  tr("将修改真实工作区，可能启动成员执行。确认继续？"),
                ]
                  .filter(Boolean)
                  .join("\n"),
              )
            )
              return;
            const result = await request(op, { ...args, confirm: true });
            try {
              await after?.(result);
            } catch {
              return tr("已提交，列表刷新失败。请核对最新状态，避免重复提交。");
            }
            if (result.ruleUnconfirmed)
              return tr(
                "日程已创建，触发规则未确认。请打开该日程核对规则，勿重复创建。",
              );
            return result.failed?.length
              ? tr("未完成") + " · " + result.failed.join(", ")
              : tr("已提交") +
                  (result.identifier ? " · " + result.identifier : "");
          }),
        "primary",
      ),
    );
  }
  const tabs = {
    ...(!mount && { overview: "团队总览", activity: "工作动态", output: "成果中心" }),
    issues: "任务",
    plans: "日程",
    runs: "执行",
    sessions: "对话",
    agent: "成员",
  };
  const group = {
    issue: "issues",
    create: "issues",
    plan: "plans",
    steps: "runs",
    transcript: "sessions",
  };
  const back = () =>
    perform(async () => {
      const [name, ref, top] = previous.pop();
      await render(name, ref);
      body.scrollTop = top;
    });
  let current;
  function go(name, ref, reset = false) {
    return perform(async () => {
      if (reset) previous = [];
      else previous.push([...current, body.scrollTop]);
      await render(name, ref);
    });
  }
  function card(text) {
    const box = node("section");
    if (text) box.append(node("h3", text));
    body.append(box);
    return box;
  }
  function row(parent, title, meta, click) {
    const line = click
      ? button("", click, "deskRow")
      : node("div", "", "deskRow");
    line.append(node("strong", title), node("small", meta));
    parent.append(line);
    return line;
  }
  function memberPicker(view) {
    const wrap = node("div", "", "memberPicker");
    const panel = node("div", "", "memberMenu");
    const search = node("input");
    const list = node("div", "", "memberOptions");
    const title = node("span", tr("成员"));
    const trigger = button("", () => toggle(panel.hidden), "memberTrigger");
    title.id = "memberPickerLabel";
    trigger.id = "memberPickerButton";
    panel.id = "memberPickerMenu";
    trigger.setAttribute("aria-labelledby", title.id + " " + trigger.id);
    trigger.setAttribute("aria-controls", panel.id);
    search.type = "search";
    search.placeholder = tr("搜索员工");
    search.setAttribute("aria-label", search.placeholder);
    list.setAttribute("role", "group");
    list.setAttribute("aria-labelledby", title.id);
    const members = Object.entries(people);
    function identity(parent, name) {
      const avatar = node("span", Array.from(name.trim())[0] || "·", "memberInitial");
      avatar.setAttribute("aria-hidden", "true");
      parent.append(avatar, node("span", name));
      parent.title = name;
    }
    function populate() {
      const q = search.value.trim().toLowerCase();
      const matches = members.filter(([, name]) => name.toLowerCase().includes(q));
      list.replaceChildren(...matches.map(([id, name]) => {
        const option = button("", async () => {
          toggle(false);
          if (id !== agent) {
            agent = id;
            await go(view, null, true);
          }
          body.querySelector(".memberTrigger")?.focus({ preventScroll: true });
        });
        identity(option, name);
        if (id === agent) option.setAttribute("aria-current", "true");
        return option;
      }));
      if (!matches.length) list.append(node("small", tr("暂无匹配记录")));
      list.scrollTop = 0;
    }
    function toggle(open) {
      panel.hidden = !open;
      trigger.setAttribute("aria-expanded", String(open));
      if (!open) return;
      search.value = "";
      populate();
      search.focus({ preventScroll: true });
      const current = list.querySelector("[aria-current]");
      if (current) list.scrollTop = current.offsetTop - list.clientHeight / 2;
    }
    search.oninput = populate;
    wrap.onkeydown = (e) => {
      if (e.isComposing) return;
      if (e.key === "Escape" && !panel.hidden) {
        e.preventDefault();
        e.stopPropagation();
        toggle(false);
        trigger.focus();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (panel.hidden) toggle(true);
        const down = e.key === "ArrowDown";
        const next = list.contains(e.target)
          ? down ? e.target.nextElementSibling : e.target.previousElementSibling
          : down ? list.firstElementChild : list.lastElementChild;
        if (next?.tagName === "BUTTON") next.focus();
        else search.focus();
      } else if (e.key === "Enter" && e.target === search) {
        e.preventDefault();
        list.querySelector("button")?.click();
      }
    };
    identity(trigger, people[agent]);
    toggle(false);
    panel.append(search, list);
    wrap.append(title, trigger, panel);
    body.append(wrap);
  }
  function dismissPicker(event) {
    const picker = body.querySelector(".memberPicker");
    if (picker && !picker.contains(event.target)) {
      picker.querySelector(".memberMenu").hidden = true;
      picker.querySelector(".memberTrigger").setAttribute("aria-expanded", "false");
    }
  }
  dialog.addEventListener("pointerdown", dismissPicker);
  dialog.addEventListener("focusin", dismissPicker);
  function who(view) {
    if (mount && agent === mount.agentId) return;
    if (!mount && agent) return memberPicker(view);
    const picker = field(body, "成员", agent, people);
    picker.onchange = () => {
      agent = picker.value;
      go(view, null, true);
    };
  }
  function log(parent, rows, context = {}) {
    if (!rows.length) parent.append(node("small", tr("暂无记录")));
    const data = snapshot();
    const issues = new Map((data.issues ?? []).map((i) => [i.id, i]));
    const plans = new Map((data.schedules ?? []).map((p) => [p.id, p]));
    const types = {
      schedule: "定时执行",
      autopilot: "定时执行",
      manual: "手动执行",
      chat: "对话",
      issue: "任务",
    };
    for (const r of rows) {
      const key = r.taskId || r.id;
      const issue = context.issue ?? issues.get(r.issueId);
      const plan = context.plan ?? plans.get(r.scheduleId);
      const kind = tr(types[r.kind] || "执行记录");
      const title =
        [issue?.identifier, issue?.title].filter(Boolean).join(" · ") ||
        plan?.title ||
        r.title ||
        r.trigger ||
        kind + " · " + String(key).slice(0, 8);
      const line = button(
        "",
        () =>
          go("steps", {
            id: key,
            issueId: context.issue?.id || r.issueId,
            status: r.status,
          }),
        "deskRow deskRun",
      );
      const state = node("span", stateName(r.status), "runState");
      state.dataset.tone = success.has(r.status)
        ? "success"
        : failure.has(r.status)
          ? "failure"
          : "neutral";
      const info = node("span", "", "runInfo");
      info.append(node("strong", title));
      const meta = [
        kind,
        people[r.agentId || plan?.agentId],
        r.trigger || r.title,
        r.error,
      ].filter((v) => v && v !== title && !title.startsWith(v + " · "));
      if (meta.length)
        info.append(node("small", [...new Set(meta)].join(" · ")));
      const stamp = time(r.at || r.completedAt || r.startedAt || r.createdAt);
      line.append(state, info, node("time", stamp));
      parent.append(line);
      if (r.issueId && !context.issue)
        parent.append(button(tr("管理任务"), () => go("issue", r.issueId)));
    }
  }
  async function render(view, ref) {
    stopOverview?.();
    stopOverview = null;
    current = [view, ref];
    body.dataset.page = view;
    body.replaceChildren();
    body.scrollTop = 0;
    if (mount) mount.body.scrollTop = 0;
    for (const tab of nav.children)
      tab.setAttribute(
        "aria-pressed",
        String(tab.dataset.view === (group[view] || view)),
      );
    if (previous.length) body.append(button(tr("‹ 返回"), back));
    if (["overview", "activity", "output"].includes(view)) {
      stopOverview = overview({
        body, view, snapshot, request, node, button, time, scene, taskNote,
        locate: scene && !document.querySelector("#talk[open]") ? id => {
          dialog.close();
          scene.locate(id);
        } : null,
        state: overviewState, busy: () => busy, perform,
        navigate(name, id, member) {
          agent = member;
          go(name, id);
        },
      });
    } else if (view === "issues") {
      const form = node("form");
      body.append(form);
      const input = field(form, "搜索标题、正文和评论", query, "search");
      form.onsubmit = (e) => {
        e.preventDefault();
        query = input.value.trim();
        go("issues", null, true);
      };
      const search = button(tr("搜索"), null);
      search.type = "submit";
      form.append(
        search,
        button(tr("新建任务"), () => go("create")),
      );
      const result = await request("issues", { query });
      lastList = result.items;
      const selected = new Set();
      const tools = card(tr("批量修改状态") + " · " + lastList.length);
      const status = field(tools, "状态", "todo", translated(statuses));
      save(
        tools,
        "应用到所选任务",
        "bulk",
        () => {
          if (!selected.size || selected.size > 50)
            throw Error(tr("请选择 1 至 50 项任务。"));
          return { ids: [...selected], status: status.value };
        },
        () => render("issues"),
      );
      const list = card(query ? tr("搜索结果 · 最多 50 条") : tr("最近更新"));
      let end = 0;
      const more = button(tr("加载更多"), paint);
      function paint() {
        more.remove();
        for (const i of lastList.slice(end, end + 50)) {
          const wrap = node("div", "", "deskSelect");
          const box = node("input");
          box.type = "checkbox";
          box.setAttribute("aria-label", i.identifier || i.title);
          box.onchange = () => {
            if (box.checked) selected.add(i.id);
            else selected.delete(i.id);
            tools.querySelector("button").textContent =
              tr("应用到所选任务") + " · " + selected.size;
          };
          wrap.append(box);
          row(
            wrap,
            [i.identifier, i.title].filter(Boolean).join(" · "),
            [label(i.status), people[i.assignee], time(i.activityAt)]
              .filter(Boolean)
              .join(" · "),
            () => go("issue", i.id),
          );
          list.append(wrap);
        }
        end += 50;
        if (end < lastList.length) list.append(more);
      }
      paint();
      if (!lastList.length) list.append(tr("暂无匹配记录"));
    } else if (view === "create") {
      const box = card(tr("新建任务"));
      const owner = field(box, "负责人", agent, people);
      const title = field(box, "标题"),
        text = field(box, "任务说明", ref?.draft || "", "textarea");
      save(
        box,
        "创建任务",
        "create",
        () => ({ agentId: owner.value, title: title.value, text: text.value }),
        () => {
          query = "";
          previous = [];
          return render("issues");
        },
      );
    } else if (view === "issue") {
      const {
        issue: i,
        comments,
        runs,
        timeline,
      } = await request("issue", { id: ref });
      const box = card([i.identifier, i.title].filter(Boolean).join(" · "));
      box.append(taskNote(i.description));
      box.classList.add("issueFields");
      const keep =
        i.assigneeType && i.assigneeType !== "agent"
          ? { keep: tr("保留当前负责人") }
          : {};
      const fields = {
        status: field(box, "状态", i.status, translated(statuses)),
        priority: field(
          box,
          "优先级",
          i.priority || "none",
          translated(priorities),
        ),
        agentId: field(box, "负责人", keep.keep ? "keep" : i.assignee || "", {
          ...keep,
          "": tr("未分配"),
          ...people,
        }),
        dueDate: field(box, "截止日期", i.dueDate?.slice(0, 10), "date"),
      };
      const diff = changes(fields);
      const reload = () => render("issue", ref);
      save(
        box,
        "保存任务",
        "update",
        () => ({ id: ref, updatedAt: i.updatedAt, ...diff() }),
        reload,
        i.identifier,
      );
      const chat = card(tr("评论"));
      chat.classList.add("issueDiscussion");
      for (const c of comments)
        row(chat, people[c.author] || c.authorType, time(c.at)).append(
          taskNote(c.text),
        );
      const text = field(chat, "添加评论", "", "textarea");
      const wake =
        i.assigneeType === "agent" && people[i.assignee]
          ? field(chat, "提及并唤醒负责人", "", "checkbox")
          : null;
      save(
        chat,
        "发送评论",
        "comment",
        () => ({
          id: ref,
          text: text.value,
          wake: !!wake?.checked,
          agentId: i.assignee,
        }),
        reload,
        i.identifier,
      );
      const runsCard = card(tr("关联执行"));
      log(runsCard, runs, { issue: i });
      const history = card(tr("最近事件"));
      const columns = node("div", "", "issueColumns"),
        info = node("div"),
        discussion = node("div");
      info.append(box, runsCard);
      discussion.append(chat, history);
      columns.append(info, discussion);
      body.append(columns);
      for (const e of timeline)
        row(
          history,
          e.action + " " + (e.to || ""),
          [e.actor, time(e.at)].join(" · "),
        );
    } else if (view === "plans") {
      body.append(button(tr("新建日程"), () => go("plan")));
      const list = card(tr("团队日程"));
      for (const p of snapshot().schedules)
        row(
          list,
          p.title,
          [
            people[p.agentId],
            p.status === "active"
              ? time(p.nextRunAt) || tr("时间待定")
              : tr("已暂停"),
          ].join(" · "),
          () => go("plan", p.id),
        );
    } else if (view === "plan") {
      const source = snapshot().schedules.find((p) => p.id === ref);
      const p = ref ? await request("plan", { id: ref }) : {};
      const box = card(ref ? tr("管理日程") : tr("新建日程"));
      const fields = {
        title: field(box, "标题", p.title || source?.title),
        text: field(box, "执行指令", p.text, "textarea"),
        agentId: field(
          box,
          "负责人",
          ref ? source?.agentId || "" : agent,
          ref ? { "": tr("保留当前负责人"), ...people } : people,
        ),
        mode: field(
          box,
          "执行方式",
          p.mode || source?.mode || "run_only",
          translated(modes),
        ),
      };
      if (ref)
        fields.status = field(box, "状态", p.status || source?.status, {
          active: tr("已启用"),
          paused: tr("已暂停"),
        });
      const diff = changes(fields, !ref);
      function rule(box, r) {
        const cron = field(
          box,
          "Cron · 分 时 日 月 周",
          r?.cron || "0 9 * * 1-5",
        );
        const zone = field(
          box,
          "时区",
          r?.zone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        );
        return () => ({ cron: cron.value, zone: zone.value });
      }
      const initial = !ref && rule(box);
      const reload = () => render("plan", ref);
      save(
        box,
        "保存日程",
        "planSave",
        () => ({ id: ref, ...diff(), ...(initial && initial()) }),
        ref
          ? reload
          : () => {
              previous = [];
              return render("plans");
            },
      );
      if (!ref) return;
      save(
        box,
        "立即执行一次",
        "trigger",
        () => ({ id: ref }),
        reload,
        p.title,
      );
      for (const r of [...p.rules, null]) {
        const ruleBox = card(r ? tr("触发规则") : tr("添加触发规则"));
        const values = rule(ruleBox, r);
        save(
          ruleBox,
          r ? "更新规则" : "添加触发规则",
          "rule",
          () => ({ id: ref, ruleId: r?.id, ...values() }),
          reload,
        );
      }
      log(card(tr("最近执行")), p.runs, {
        plan: { ...source, title: p.title || source?.title },
      });
    } else if (view === "runs") {
      who(view);
      const { items } = await request("runs", { agentId: agent });
      log(card(tr("最近执行")), items);
    } else if (view === "steps") {
      const r = typeof ref === "string" ? { id: ref } : ref;
      const box = card(tr("执行步骤"));
      if (r.issueId) {
        const active = [
          "running",
          "dispatched",
          "queued",
          "pending",
          "waiting_local_directory",
        ].includes(r.status);
        save(
          box,
          active ? "取消执行" : "重新执行",
          active ? "cancel" : "rerun",
          () => ({ id: r.id, issueId: r.issueId }),
          () => render("issue", r.issueId),
          r.id,
        );
      }
      const { items } = await request("steps", { id: r.id });
      for (const item of items)
        row(box, item.type, time(item.at)).append(node("p", item.text));
      if (!items.length) box.append(tr("暂无记录"));
    } else if (view === "agent") {
      if (people[ref]) agent = ref;
      who(view);
      const actions = node("div", "", "memberActions");
      body.append(actions);
      actions.append(
        button(tr("新建任务"), () => go("create")),
        button(tr("对话"), () => go("sessions")),
        button(tr("设置形象"), () => {
          location.href = "/villa.html#" + encodeURIComponent(agent);
        }),
      );
      const a = await request("agent", { agentId: agent });
      const box = card(people[agent]);
      const diff = changes({
        model: field(box, "模型", a.model),
        instructions: field(box, "成员指令", a.instructions, "textarea"),
      });
      save(
        box,
        "保存成员设置",
        "agentSave",
        () => ({ agentId: agent, updatedAt: a.updatedAt, ...diff() }),
        () => render("agent"),
      );
      const skills = card(tr("技能"));
      for (const s of a.skills)
        row(skills, s.name, s.assigned ? tr("已启用") : "").append(
          skillButton(s),
        );
      function skillButton(s) {
        const holder = node("span");
        save(
          holder,
          s.assigned ? "移除技能" : "添加技能",
          "skill",
          () => ({ agentId: agent, id: s.id, add: !s.assigned }),
          () => render("agent"),
          s.name,
        );
        return holder;
      }
    } else if (view === "sessions") {
      who(view);
      const box = card(tr("当前对话"));
      const { messages } = await request("history", { agentId: agent });
      for (const m of messages)
        row(box, m.role === "user" ? tr("我") : people[agent], "").append(
          node("p", m.content),
        );
      const draft = ref?.agentId === agent ? ref : null;
      if (draft?.issueId)
        box.append(
          node(
            "small",
            snapshot()
              .agents.find((a) => a.id === agent)
              ?.blocked.find((i) => i.id === draft.issueId)?.title || "",
          ),
        );
      const text = field(box, "消息", draft?.draft || "", "textarea");
      const fresh = field(box, "新建会话", "", "checkbox");
      save(
        box,
        "发送消息",
        "send",
        () => ({
          agentId: agent,
          text: text.value,
          fresh: fresh.checked,
          issueId: draft?.issueId,
        }),
        () => {
          draft?.sent?.();
          return render(view);
        },
        people[agent],
      );
      box.append(button(tr("刷新"), () => go(view, null, true)));
      const list = card(tr("历史会话"));
      for (const s of (await request("sessions", { agentId: agent })).sessions)
        row(list, s.title, time(s.at), () =>
          go("transcript", { ...s, agentId: agent }),
        );
    } else if (view === "transcript") {
      const box = card(ref.title);
      async function page(before) {
        const result = await request("transcript", {
          agentId: ref.agentId,
          handle: ref.handle,
          before,
        });
        const block = node("div");
        for (const m of result.messages)
          row(
            block,
            m.role === "user" ? tr("我") : people[ref.agentId],
            time(m.at),
          ).append(node("p", m.content));
        if (result.before)
          block.prepend(
            button(tr("加载更多"), (e) => {
              const more = e.currentTarget;
              perform(async () => {
                await page(result.before);
                more.remove();
              });
            }),
          );
        box.querySelector("h3").after(block);
      }
      await page();
    }
  }
  function changes(fields, all = false) {
    const keys = Object.entries(fields).map(([key, el]) => [key, el, el.value]);
    return () => {
      const diff = Object.fromEntries(
        keys
          .filter(([, el, old]) => all || old !== el.value)
          .map(([key, el]) => [key, el.value]),
      );
      if (!Object.keys(diff).length) throw Error(tr("没有更改"));
      return diff;
    };
  }
  function loadPanel() {
    return perform(async () => {
      body.replaceChildren();
      try {
        if (!token) {
          token = (await request("openPanel")).token;
          timer = setTimeout(() => dialog.close(), 1800000);
          for (const [key, title] of Object.entries(tabs)) {
            const tab = button(tr(title), () => go(key, null, true));
            tab.dataset.view = key;
            nav.append(tab);
          }
        }
        await render(first, target);
      } catch (error) {
        body.replaceChildren(button(tr("重新加载"), loadPanel));
        throw error;
      }
    });
  }
  void loadPanel();
}
