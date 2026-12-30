import { tr } from "./i18n.js";
const key = "atm.display.names";
export function nameDisplay(control, refresh) {
  const checkbox = control.type === "checkbox";
  let visible = true;
  try {
    visible = localStorage.getItem(key) !== "off";
  } catch {}
  function update() {
    if (checkbox) control.checked = visible;
    else {
      control.setAttribute("aria-pressed", String(visible));
      control.title = visible ? tr("隐藏头顶姓名") : tr("显示头顶姓名");
    }
  }
  function toggle() {
    visible = checkbox ? control.checked : !visible;
    try {
      localStorage.setItem(key, visible ? "on" : "off");
    } catch {}
    update();
    refresh();
  }
  if (checkbox) control.onchange = toggle;
  else control.onclick = toggle;
  window.addEventListener("storage", (e) => {
    if (e.key !== key && e.key !== null) return;
    visible = e.newValue !== "off";
    update();
    refresh();
  });
  update();
  return () => visible;
}
