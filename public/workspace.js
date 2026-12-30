import { tr } from "./i18n.js";
// The server owns the Multica connection. Browser preferences use only its
// opaque scope. No client-controlled workspace goes into a CLI command.
let scope = "";
export function preferenceKey(key, id) {
  return key + (scope ? scope + ":" : "") + id;
}
export function workspaceStatus(data) {
  const binding = data.binding;
  const next = data.demo
    ? ""
    : binding?.scope || (data.sandbox ? "sandbox" : "default");
  scope = next;
  const status = document.getElementById("workspaceStatus");
  if (!status) return;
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
}
