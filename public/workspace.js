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
    ? "演示数据"
    : data.sandbox
      ? "atm-sandbox"
      : binding?.label || "Multica 默认工作区";
  const access = data.demo
    ? "未连接 Multica"
    : !data.chatEnabled
      ? "只读"
      : data.tasksEnabled
        ? "对话与任务"
        : "可对话";
  const text = label + " · " + access;
  if (status.textContent !== text) status.textContent = text;
}
