import { tr } from "./i18n.js";
// Only the explicit send button makes a submission. All borrowed workspace
// text is rendered as text, never interpreted as markup or instructions.
import { memberDrawer } from "./member-drawer.js";
import { cues } from "./voice.js";

export function conversation({
  roster,
  available,
  pause,
  view,
  assign,
  quote,
  snapshot,
}) {
  const $ = (id) => document.getElementById(id);
  const panel = $("talk"),
    to = $("recipient"),
    issues = $("blockers"),
    draft = $("draftMessage"),
    send = $("sendMessage"),
    status = $("talkStatus"),
    log = $("transcript"),
    fresh = $("freshChat");
  const voice = cues(view.reply, (id) => roster().find(a=>a.id===id));
  let report, agenda, latest, receipt, spokenReceipt;
  let live = false,
    busy = false,
    timer,
    version = 0,
    signature,
    lastLog;
  const selected = () => roster().find((a) => a.id === to.value);
  const enabled = () =>
    live && available() && !!selected() && !selected().trial;
  const drawer = memberDrawer({
    selected,
    available,
    enabled,
    request,
    snapshot,
    discuss(issueId, text) {
      if (busy || !available()) return;
      if (draft.value.trim()) {
        status.textContent = tr("已保留原草稿，请先处理后再从执行详情发起追问。");
        draft.focus();
        return;
      }
      if (issueId && !selected()?.blocked.some((i) => i.id === issueId)) return;
      report = agenda = null;
      $("reportText").hidden = true;
      issues.value = issueId;
      issues.onchange();
      insert(text);
    },
  });
  function setDrawer(on) {
    panel.classList.toggle("drawer", on);
    panel.setAttribute("aria-label", on ? tr("成员详情") : tr("面对面对话"));
    const swap = $("toggleView");
    swap.title = on ? tr("进入面对面对话") : tr("打开成员抽屉");
    swap.setAttribute("aria-label", swap.title);
    if (on) view.close(true);
    else if (selected()) view.focus(selected());
    drawer.reset();
    historyMode(false);
  }
  $("toggleView").onclick = () => setDrawer(!drawer.active());
  panel.addEventListener("click", (e) => {
    if (
      drawer.active() &&
      e.target === panel &&
      e.clientX < panel.getBoundingClientRect().left
    )
      panel.close();
  });
  const drafts = new Map();
  function remember() {
    if (to.value)
      drafts.set(to.value, {
        text: draft.value,
        issue: issues.value,
        fresh: fresh.checked,
      });
  }
  const managed = () => snapshot().canBind && !snapshot().demo && available() && selected() && !selected().trial;
  function controls() {
    const can = enabled();
    const member = selected();
    $("talkState").textContent = member?.blocked.length
      ? tr("有阻塞")
      : ({ working: tr("工作中"), offline: tr("离线"), idle: tr("空闲") }[member?.state] ??
        "");
    $("topic").hidden = !member?.blocked.length;
    $("assign").hidden = !!member?.trial;
    $("followUp").hidden = report?.status !== "done";
    $("quote").hidden = !agenda || !latest || busy;
    $("followUp").disabled = $("assign").disabled = busy;
    $("askWhy").hidden = !member?.blocked.length;
    $("askProgress").hidden = !!member?.blocked.length;
    $("showHistory").hidden = !can;
    fresh.parentElement.hidden = !can;
    $("talkMode").textContent = !available()
      ? tr("快照不可用，发送已暂停")
      : can
        ? tr("atm-sandbox · 发送会启动真实 Agent")
        : managed() ? tr("在管理面板核对后发送") : tr("只读预览 · 仅草稿");
    to.disabled = issues.disabled = draft.disabled = busy;
    $("askWhy").disabled = busy || !issues.value;
    $("askProgress").disabled = $("decide").disabled = busy;
    fresh.disabled = busy || !can;
    send.disabled = busy || (!can && !managed()) || !draft.value.trim();
    send.title = busy
      ? tr("发送中…")
      : can
        ? tr("发送到 Multica")
        : managed() ? tr("在管理面板核对后发送") : tr("预览模式，无法发送");
    send.setAttribute("aria-label", send.title);
    send.setAttribute("aria-busy", String(busy));
  }
  async function request(op, extra = {}) {
    const response = await fetch("/api/sandbox-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op, agentId: to.value, ...extra }),
    });
    if (!response.ok) throw Error();
    return response.json();
  }
  async function history(token) {
    clearTimeout(timer);
    if (token !== version || !panel.open || !enabled() || fresh.checked) return;
    try {
      const { messages, active, replyTo } = await request("history");
      const matched = receipt && receipt === replyTo;
      if (token !== version) return;
      if (
        matched &&
        messages.at(-1)?.role === "assistant" &&
        status.textContent === tr("已提交，等待 Multica 回复")
      )
        status.textContent = tr("已收到回复");
      const key = JSON.stringify([active, messages, matched]);
      if (key !== lastLog) {
        const last = messages.at(-1);
        latest = matched && last?.role === "assistant" ? last.content : null;
        if(lastLog && latest && spokenReceipt!==replyTo){
          spokenReceipt=replyTo;
          voice.say(to.value,"reply",{content:latest,receipt:replyTo});
        }
        controls();
        lastLog = key;
        log.replaceChildren(
          ...messages.map((m) => {
            const p = document.createElement("p");
            p.className = m.role;
            p.textContent = m.content;
            return p;
          }),
        );
        if (!messages.length)
          log.textContent = active ? tr("正在等待回复…") : tr("发送首条消息时创建会话");
        log.scrollTop =
          drawer.active() || panel.classList.contains("history")
            ? log.scrollHeight
            : 0;
      }
      if (active) timer = setTimeout(() => history(token), 3000);
    } catch {
      if (token === version)
        status.textContent = tr("暂时无法加载对话，请稍后重新打开。");
    }
  }
  async function detail() {
    const token = version,
      id = issues.value,
      box = $("issueInfo");
    box.hidden = !id;
    controls();
    if (!id) return;
    box.textContent = tr("发送时会附上所选阻塞任务的编号和标题。");
    if (!enabled()) return;
    try {
      const result = await request("issue", { issueId: id });
      if (token === version && id === issues.value)
        box.textContent =
          result.description || tr("没有任务描述，可以向成员询问。");
    } catch {
      if (token === version && id === issues.value)
        box.textContent = tr("无法确认最新任务详情，请核对当前阻塞。");
    }
  }
  function historyMode(show) {
    panel.classList.toggle("history", show);
    $("showHistory").setAttribute("aria-pressed", String(show));
    const historyButton = $("showHistory");
    historyButton.title = show ? tr("回到对话") : tr("对话记录");
    historyButton.setAttribute("aria-label", historyButton.title);
    log.scrollTop = show || drawer.active() ? log.scrollHeight : 0;
  }
  $("showHistory").onclick = () =>
    historyMode(!panel.classList.contains("history"));
  function load() {
    if (!drawer.active()) view.focus(selected());
    latest = null;
    historyMode(false);
    clearTimeout(timer);
    version++;
    const saved = drafts.get(to.value);
    draft.value = saved?.text ?? "";
    fresh.checked = !!saved?.fresh;
    const list = selected()?.blocked ?? [];
    issues.replaceChildren(
      ...list.map((i) => new Option(i.identifier + " · " + i.title, i.id)),
      new Option(tr("不关联任务"), ""),
    );
    issues.value =
      report?.status === "blocked"
        ? report.id
        : report || agenda
          ? ""
          : (saved?.issue ?? list[0]?.id ?? "");
    if (issues.selectedIndex < 0) issues.value = "";
    status.textContent =
      saved?.issue && saved.text && !issues.value
        ? tr("原阻塞已变化，已取消关联，请核对草稿。")
        : "";
    lastLog = "";
    log.textContent = !enabled()
      ? issues.value
        ? tr("这项任务正在等待决策。可以先拟一条消息，询问卡在哪里。")
        : tr("当前为预览模式，可以先写下要讨论的内容。")
      : fresh.checked
        ? tr("下一条消息将开启新会话。")
        : tr("读取会话…");
    const info = $("reportText");
    info.hidden = !report && !agenda;
    if (agenda) info.textContent = tr("会议 · ") + agenda;
    if (report) {
      const item = report,
        token = version;
      info.textContent =
        (item.status === "done" ? tr("已完成") : tr("待决策")) +
        " · " +
        item.identifier +
        " " +
        item.title +
        (item.demo ? "\n" + item.description : "");
      if (item.status === "done" && enabled()) {
        request("output", { issueId: item.id })
          .then(({ notes }) => {
            if (version === token)
              info.textContent +=
                "\n" +
                (notes.length
                  ? tr("负责人评论\n") + notes.join("\n")
                  : tr("未找到负责人评论，可以追问成果。"));
          })
          .catch(() => {
            if (version === token) info.textContent += tr("\n无法确认最新产出。");
          });
      }
    }
    detail();
    history(version);
  }
  let snapshotIssues = [];
  function sync(next, items = snapshotIssues) {
    snapshotIssues = items;
    next = next && available();
    const changed = live !== next;
    live = next;
    if (!panel.open || busy) return;
    const list = roster();
    const key = JSON.stringify(list.map((a) => [a.id, a.name, a.blocked]));
    let transitioned = false;
    if (report && !report.demo && available()) {
      const current = items.find(
        (i) => i.id === report.id && i.agentId === to.value,
      );
      transitioned =
        current?.status !== report.status || current?.title !== report.title;
      if (transitioned)
        report = ["blocked", "done"].includes(current?.status) ? current : null;
    }
    if (key !== signature || changed || transitioned) {
      const id = to.value;
      if (!selected()) {
        panel.close();
        return;
      }
      signature = key;
      remember();
      to.replaceChildren(...list.map((a) => new Option(a.name, a.id)));
      to.value = id;
      load();
      if (transitioned)
        status.textContent =
          report?.status === "done"
            ? tr("已同步 · 任务完成")
            : tr("任务信息有变化，请先核对草稿。");
    } else if (selected() && !drawer.active()) view.focus(selected());
    drawer.update();
    controls();
  }
  to.onchange = () => {
    voice.stop();
    receipt = report = agenda = null;
    drawer.reset();
    load();
  };
  $("quote").onclick = () => {
    if (latest && agenda) {
      quote(to.value, latest);
      $("quote").hidden = true;
      latest = null;
    }
  };
  $("assign").onclick = () =>
    managed() ? drawer.openDesk("create", { agentId:to.value, draft:draft.value.trim() }) :
      assign(selected(), draft.value.trim() || report?.title || agenda || "");
  $("followUp").onclick = () =>
    insert(
      tr("关于 ") +
        report.identifier +
        " " +
        report.title +
        tr("，请说明交付物、验证结果和建议的下一步。先只回复。"),
    );
  issues.onchange = () => {
    remember();
    detail();
  };
  draft.oninput = () => {
    remember();
    controls();
  };
  fresh.onchange = () => {
    remember();
    latest = null;
    version++;
    clearTimeout(timer);
    lastLog = "";
    detail();
    log.textContent = fresh.checked ? tr("下一条消息将开启新会话。") : tr("读取会话…");
    history(version);
  };
  function insert(text) {
    if (!draft.value.includes(text))
      draft.value = (
        draft.value.trimEnd() +
        (draft.value ? "\n" : "") +
        text
      ).slice(0, draft.maxLength);
    draft.oninput();
    draft.focus();
  }
  $("askProgress").onclick = () =>
    insert(tr("手头的工作进展如何？有什么需要我帮忙的吗？"));
  $("askWhy").onclick = () =>
    insert(
      tr("请说明当前任务的阻塞原因、已经尝试过的方案，以及需要我做出的决定。先只回复，不修改任务。"),
    );
  $("decide").onclick = () => insert(tr("我的决定是"));
  $("talkClose").onclick = () => panel.close();
  panel.oncancel = (e) => {
    if (drawer.active() && drawer.cancel()) {
      e.preventDefault();
      return;
    }
    if (panel.classList.contains("history")) {
      e.preventDefault();
      historyMode(false);
    }
  };
  // Native close events are queued and may arrive after a quick reopen.
  let needsCleanup = false;
  function cleanup() {
    if (panel.open || !needsCleanup) return;
    needsCleanup = false;
    receipt = report = agenda = latest = null;
    view.close();
    panel.classList.remove("drawer");
    drawer.reset();
    clearTimeout(timer);
    version++;
    remember();
    log.replaceChildren();
    lastLog = "";
  }
  panel.onclose = cleanup;
  send.onclick = async () => {
    if (managed() && draft.value.trim() && !busy) {
      const agentId = to.value, original = draft.value;
      return drawer.openDesk("sessions", {
        agentId, draft: original, issueId:issues.value,
        sent() {
          if (to.value === agentId && draft.value === original) {
            draft.value = "";
            remember();
            controls();
          }
        }
      });
    }
    if (!enabled() || busy || !draft.value.trim()) return;
    const id = to.value,
      token = ++version;
    busy = true;
    controls();
    clearTimeout(timer);
    try {
      const result = await request("send", {
        text: draft.value,
        issueId: issues.value,
        fresh: fresh.checked,
      });
      drafts.delete(id);
      if (token !== version) return;
      receipt = result.receipt;
      latest = null;
      draft.value = "";
      fresh.checked = false;
      lastLog = "sent";
      status.textContent = tr("已提交，等待 Multica 回复");
    } catch {
      if (token === version)
        status.textContent =
          tr("未确认送达。请先检查 Multica 会话，再决定是否重发。");
    } finally {
      busy = false;
      sync(live);
      if (token === version) history(token);
    }
  };
  return {
    sync,
    brainstorm(id, text) {
      if (!this.open(id, undefined, undefined, true)) return false;
      if (draft.value.trim()) {
        status.textContent = tr("已保留原草稿。处理后可回灵感室继续。");
        draft.focus();
        return true;
      }
      issues.value = "";
      issues.onchange();
      fresh.checked = true;
      fresh.onchange();
      insert(text);
      return true;
    },
    inspect(id, ref) {
      if (!this.open(id, undefined, undefined, true)) return false;
      drawer.inspect(ref);
      return true;
    },
    open(id, item, meeting, side = false) {
      const list = roster();
      if (
        !list.length ||
        panel.open ||
        busy ||
        (id && !list.some((a) => a.id === id))
      )
        return;
      cleanup();
      pause();
      report = item;
      agenda = meeting;
      to.replaceChildren(...list.map((a) => new Option(a.name, a.id)));
      if (list.some((a) => a.id === id)) to.value = id;
      signature = JSON.stringify(list.map((a) => [a.id, a.name, a.blocked]));
      setDrawer(side);
      panel.showModal();
      needsCleanup = true;
      load();
      if (report) voice.say(id, report.status,report);
      if (agenda && !draft.value)
        insert(
          tr("关于会议「") + agenda + tr("」，请简要说明进展、风险和建议。先只回复。"),
        );
      return true;
    },
  };
}
