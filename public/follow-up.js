import { tr } from "./i18n.js";
const $ = (id) => document.getElementById(id);
export function followUp({ enabled, roster, record }) {
  const panel = $("actionItem"),
    title = $("actionTitle"),
    owner = $("owner"),
    submit = $("confirmTask"),
    status = $("taskStatus");
  let busy = false,
    confirmed = false;
  function reset() {
    confirmed = false;
    submit.textContent = tr("核对待办");
    status.textContent = enabled()
      ? tr("将分配给所选成员，放入 atm-sandbox 积压列表，不启动执行。")
      : tr("仅生成本页待办。真实创建需以 sandbox:tasks 启动。");
    submit.disabled = busy || !title.value.trim() || !owner.value;
  }
  function open(agent, text) {
    if (busy) return;
    owner.replaceChildren(
      ...roster()
        .filter((a) => !a.trial)
        .map((a) => new Option(a.name, a.id)),
    );
    owner.value = agent.id;
    title.value = text.slice(0, 160);
    reset();
    panel.showModal();
  }
  title.oninput = owner.onchange = reset;
  panel.oncancel = (e) => {
    if (busy) e.preventDefault();
  };
  $("closeTask").onclick = () => {
    if (!busy) panel.close();
  };
  submit.onclick = async () => {
    const agent = roster().find((a) => a.id === owner.value && !a.trial);
    const text = title.value.trim();
    if (!agent || !text || busy) return;
    const live = enabled();
    if (
      !confirmed ||
      confirmed.mode !== live ||
      confirmed.name !== agent.name
    ) {
      confirmed = { mode: live, name: agent.name };
      status.textContent =
        (live ? tr("真实创建 · atm-sandbox") : tr("本地演练")) +
        " · " +
        agent.name +
        "\n" +
        text;
      submit.textContent = live ? tr("确认创建真实待办") : tr("保存本地待办");
      return;
    }
    busy = owner.disabled = title.disabled = submit.disabled = true;
    try {
      let key = tr("本地");
      if (live) {
        const res = await fetch("/api/sandbox-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            op: "create",
            agentId: agent.id,
            title: text,
            confirm: "backlog",
          }),
        });
        if (!res.ok) throw Error();
        key = (await res.json()).identifier;
        if (!key) throw Error();
      }
      record(agent.name, text, key);
      const row = document.createElement("p");
      row.textContent = key + " · " + agent.name + " · " + text;
      $("actionLog").prepend(row);
      status.textContent = tr("已记录 · ") + key;
      submit.textContent = tr("已记录");
    } catch {
      status.textContent =
        tr("未确认创建结果，请先在 Multica 核对，避免重复创建。");
    } finally {
      busy = owner.disabled = title.disabled = false;
      confirmed = false;
    }
  };
  return open;
}
