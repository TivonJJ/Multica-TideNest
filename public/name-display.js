const key = "atm.display.names";
export function nameDisplay(button, refresh, checkbox) {
  let visible = true;
  try {
    visible = localStorage.getItem(key) !== "off";
  } catch {}
  function update() {
    button.setAttribute("aria-pressed", String(visible));
    button.title = visible ? "隐藏头顶姓名" : "显示头顶姓名";
    if (checkbox) checkbox.checked = visible;
  }
  function toggle() {
    visible = !visible;
    try {
      localStorage.setItem(key, visible ? "on" : "off");
    } catch {}
    update();
    refresh();
  }
  button.onclick = toggle;
  if (checkbox) checkbox.onchange = toggle;
  window.addEventListener("storage", (e) => {
    if (e.key !== key && e.key !== null) return;
    visible = e.newValue !== "off";
    update();
    refresh();
  });
  update();
  return () => visible;
}
