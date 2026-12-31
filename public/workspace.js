import { tr } from "./i18n.js";
// The server owns the Multica connection. Browser preferences use only its
// opaque scope. No client-controlled workspace goes into a CLI command.
let office;
let deskScene;
export function setDeskScene(scene) {
  deskScene = scene;
}
let scope = "";
export async function openDesk(view, target, mount) {
  if (!office?.canBind || office.demo) return;
  const { open } = await import("./desk.js");
  if (!mount || mount.ready()) open(() => office, view, target, mount, deskScene);
}
let initialized = false;
export function preferenceKey(key, id) {
  return key + (scope ? scope + ":" : "") + id;
}
export function workspaceOffline() {
  if (office) office = { ...office, stale: true };
}
export function workspaceStatus(data) {
  const binding = data.binding;
  const next = data.demo
    ? ""
    : binding?.scope || (data.sandbox ? "sandbox" : "default");
  if (data.canBind && initialized && scope !== next) {
    reloadWorkspace();
    return false;
  }
  office = data;
  initialized = true;
  scope = next;
  const status = document.getElementById("workspaceStatus");
  if (!status) return true;
  if (data.canBind && !refresh) mountPicker(status);
  if (!data.canBind)
    status.nextElementSibling.textContent = tr(
      "当前启动方式固定了数据源。切换真实工作区请用 npm run local 或 macOS 版。",
    );
  if (data.canBind && !data.demo && !document.getElementById("openDesk")) {
    const button = document.createElement("button");
    button.type = "button";
    button.id = "openDesk";
    button.textContent = tr("管理工作区");
    button.onclick = () => openDesk();
    status.closest("fieldset").append(button);
  }
  const label = data.demo
    ? tr("演示数据")
    : data.sandbox
      ? "atm-sandbox"
      : binding?.label || tr("Multica 默认工作区");
  const access = data.demo
    ? tr("未连接 Multica")
    : !data.chatEnabled
      ? tr("只读")
      : data.tasksEnabled
        ? tr("对话与任务")
        : tr("可对话");
  const text = label + " · " + access;
  if (status.textContent !== text) status.textContent = text;
  return true;
}

// Every open view shares the local server. Tear down the old scene and its
// pending notifications before another team's first snapshot is processed.
let reloading = false;
export function reloadWorkspace() {
  if (reloading) return;
  reloading = true;
  const url = new URL(location.href);
  const tab = new URLSearchParams(url.hash.slice(1)).get("v");
  url.hash =
    url.pathname.endsWith("/dashboard.html") && tab
      ? "v=" + encodeURIComponent(tab)
      : "";
  history.replaceState(null, "", url);
  location.reload();
}

let refresh;
export function showWorkspaceChoices() {
  refresh?.();
}

function mountPicker(status) {
  const box = status.closest("fieldset");
  box.parentElement.prepend(box);
  box.className = "workspacePicker";
  const note = box.querySelector("p");
  note.textContent = tr("默认只读。切换后，连接到此服务的页面会一起刷新。");
  const controls = document.createElement("div");
  controls.innerHTML = `<label><select id="workspaceChoice" aria-label="${tr("选择工作区")}"></select>
    <button type="button" id="workspaceRefresh">${tr("刷新列表")}</button></label>
    <p role="status"></p><button id="workspaceConnect" type="button">${tr("绑定工作区")}</button>`;
  box.append(controls);
  const select = controls.querySelector("select");
  const hint = controls.querySelector("p");
  const retry = controls.querySelector("#workspaceRefresh");
  const apply = controls.querySelector("#workspaceConnect");
  let busy = false;
  function update() {
    select.disabled = retry.disabled = busy;
    apply.disabled = busy || select.value === scope;
    apply.textContent =
      select.value || !scope ? tr("绑定工作区") : tr("返回演示");
  }
  select.onchange = () => {
    hint.textContent = "";
    update();
  };
  const headers = { "X-TideNest": "workspace" };
  refresh = async () => {
    if (busy) return;
    busy = true;
    update();
    hint.textContent = tr("正在读取工作区…");
    select.replaceChildren(new Option(tr("演示数据"), ""));
    try {
      const res = await fetch("/api/workspaces", {
        headers,
        cache: "no-store",
      });
      const choices = await res.json();
      if (!res.ok) {
        hint.textContent =
          choices.code === "cli"
            ? tr("未找到 Multica CLI，请检查 MULTICA_BIN。")
            : choices.code === "profile"
              ? tr("请用 MULTICA_PROFILE 指定已登录的配置。")
              : tr("请检查 Multica 服务和登录状态，然后刷新列表。");
        return;
      }
      for (const row of choices) {
        const duplicate = choices.some(
          (other) => other !== row && other.label === row.label,
        );
        select.add(
          new Option(
            row.label + (duplicate ? " · " + row.scope.slice(-5) : ""),
            row.scope,
          ),
        );
      }
      hint.textContent = choices.length ? "" : tr("暂无可访问的工作区。");
      if (choices.some((row) => row.scope === scope)) select.value = scope;
    } catch {
      hint.textContent = tr("请检查 Multica 服务和登录状态，然后刷新列表。");
    } finally {
      busy = false;
      update();
    }
  };
  retry.onclick = refresh;
  apply.onclick = async () => {
    if (busy || select.value === scope) return;
    busy = true;
    update();
    hint.textContent = tr("正在验证连接并加载数据…");
    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ current: scope, scope: select.value }),
      });
      if (res.ok) return reloadWorkspace();
      if (res.status === 409) {
        hint.textContent = tr("其他页面正在切换工作区，请刷新页面。");
        return;
      }
      throw Error();
    } catch {
      hint.textContent = tr("连接失败，已保留当前工作区。请刷新列表重试。");
    } finally {
      busy = false;
      update();
    }
  };
  update();
  if (!box.parentElement.hidden && box.closest("dialog")?.open) refresh();
}

// Keep ordinary Return and IME candidate selection inside the composer.
export function chatShortcut(input, send) {
  send.setAttribute("aria-keyshortcuts", "Meta+Enter");
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !event.metaKey || event.isComposing ||
        event.keyCode === 229 || event.shiftKey || event.altKey || event.ctrlKey) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat && !send.disabled) send.click();
  });
}
