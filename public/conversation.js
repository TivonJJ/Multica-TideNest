// Only the explicit send button makes a submission. All borrowed workspace
// text is rendered as text, never interpreted as markup or instructions.
export function conversation({ roster, available, pause }) {
  const $ = (id) => document.getElementById(id);
  const panel = $("talk"),
    to = $("recipient"),
    issues = $("blockers"),
    draft = $("draftMessage"),
    send = $("sendMessage"),
    status = $("talkStatus"),
    log = $("transcript"),
    fresh = $("freshChat");
  let live = false,
    busy = false,
    timer,
    version = 0,
    signature,
    lastLog;
  const selected = () => roster().find((a) => a.id === to.value);
  const enabled = () =>
    live && available() && !!selected() && !selected().trial;
  const drafts = new Map();
  function remember() {
    if (to.value)
      drafts.set(to.value, {
        text: draft.value,
        issue: issues.value,
        fresh: fresh.checked,
      });
  }
  function controls() {
    const can = enabled();
    $("talkMode").textContent = !available()
      ? "快照不可用，发送已暂停"
      : can
        ? "atm-sandbox · 消息会触发真实 Agent 运行"
        : "只读预览 · 仅草拟，未连接真实会话";
    to.disabled = issues.disabled = draft.disabled = busy;
    $("askWhy").disabled = busy || !issues.value;
    $("decide").disabled = busy;
    fresh.disabled = busy || !can;
    send.disabled = busy || !can || !draft.value.trim();
    send.textContent = busy ? "发送中…" : can ? "发送到 Multica" : "仅预览";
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
      const { messages, active } = await request("history");
      if (token !== version) return;
      if (
        messages.at(-1)?.role === "assistant" &&
        status.textContent === "已提交，等待 Multica 回复"
      )
        status.textContent = "已收到回复";
      const key = JSON.stringify([active, messages]);
      if (key !== lastLog) {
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
          log.textContent = active ? "正在等待回复…" : "发送首条消息时创建会话";
        log.scrollTop = log.scrollHeight;
      }
      if (active) timer = setTimeout(() => history(token), 3000);
    } catch {
      if (token === version)
        status.textContent = "暂时无法加载对话，请稍后重新打开。";
    }
  }
  async function detail() {
    const token = version,
      id = issues.value,
      box = $("issueInfo");
    box.hidden = !id;
    controls();
    if (!id) return;
    box.textContent = "发送时会附上所选阻塞任务的编号和标题。";
    if (!enabled()) return;
    try {
      const result = await request("issue", { issueId: id });
      if (token === version && id === issues.value)
        box.textContent =
          result.description || "没有任务描述，可以向成员询问。";
    } catch {
      if (token === version && id === issues.value)
        box.textContent = "无法确认最新任务详情，请核对当前阻塞。";
    }
  }
  function load() {
    clearTimeout(timer);
    version++;
    const saved = drafts.get(to.value);
    draft.value = saved?.text ?? "";
    fresh.checked = !!saved?.fresh;
    const list = selected()?.blocked ?? [];
    issues.replaceChildren(
      ...list.map((i) => new Option(i.identifier + " · " + i.title, i.id)),
      new Option("不关联任务", ""),
    );
    issues.value = saved?.issue ?? list[0]?.id ?? "";
    if (issues.selectedIndex < 0) issues.value = "";
    status.textContent =
      saved?.issue && !issues.value
        ? "原阻塞已变化，已取消关联，请核对草稿。"
        : "";
    lastLog = "";
    log.textContent = !enabled()
      ? "当前成员的阻塞任务来自看板快照。"
      : fresh.checked
        ? "下一条消息将开启新会话。"
        : "读取会话…";
    detail();
    history(version);
  }
  function sync(next) {
    next = next && available();
    const changed = live !== next;
    live = next;
    if (!panel.open || busy) return;
    const list = roster();
    const key = JSON.stringify(list.map((a) => [a.id, a.name, a.blocked]));
    if (key !== signature || changed) {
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
    }
    controls();
  }
  to.onchange = load;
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
    version++;
    clearTimeout(timer);
    lastLog = "";
    detail();
    log.textContent = fresh.checked ? "下一条消息将开启新会话。" : "读取会话…";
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
  $("askWhy").onclick = () =>
    insert(
      "请说明当前任务的阻塞原因、已经尝试过的方案，以及需要我做出的决定。先只回复，不修改任务。",
    );
  $("decide").onclick = () => insert("我的决定是");
  $("talkClose").onclick = () => panel.close();
  panel.onclose = () => {
    clearTimeout(timer);
    version++;
    remember();
    log.replaceChildren();
    lastLog = "";
  };
  send.onclick = async () => {
    if (!enabled() || busy || !draft.value.trim()) return;
    const id = to.value,
      token = ++version;
    busy = true;
    controls();
    clearTimeout(timer);
    try {
      await request("send", {
        text: draft.value,
        issueId: issues.value,
        fresh: fresh.checked,
      });
      drafts.delete(id);
      if (token !== version) return;
      draft.value = "";
      fresh.checked = false;
      lastLog = "";
      status.textContent = "已提交，等待 Multica 回复";
    } catch {
      if (token === version)
        status.textContent =
          "未确认送达。请先检查 Multica 会话，再决定是否重发。";
    } finally {
      busy = false;
      sync(live);
      if (token === version) history(token);
    }
  };
  return {
    sync,
    open(id) {
      const list = roster();
      if (
        !list.length ||
        panel.open ||
        busy ||
        (id && !list.some((a) => a.id === id))
      )
        return;
      pause();
      to.replaceChildren(...list.map((a) => new Option(a.name, a.id)));
      if (list.some((a) => a.id === id)) to.value = id;
      signature = JSON.stringify(list.map((a) => [a.id, a.name, a.blocked]));
      panel.showModal();
      load();
    },
  };
}
