// Each glyph is drawn in a 24-unit square. Sector zero points up.
const icons = {
  talk: "M3 4h18v13h-9l-6 4v-4H3ZM7 9h10M7 13h6",
  wave: "M5 13 3 9q0-3 2-1l4 4-3-8q1-2 3-1l3 7-1-8q2-1 3 1l1 7 1-6q2-1 3 1l-1 8 3-3q3-1 1 3l-4 7q-7 6-13-7",
  shake:
    "M2 8l5-3 6 1 4-1 5 4-2 7-3 1-3 3-4-1-6-4z M13 6l-5 5q1 3 5 0l6 5 M13 15l3 3",
  cheer: "M12 21 3 12C-2 4 7 1 12 7 17 1 26 4 21 12Z",
  carry: "M3 11l4-4m-4 4 4 4m14-4-4-4m4 4-4 4M12 22V8m-4 4 4-4 4 4M6 3h12",
  duel: "M3 3l4 1 13 13-3 3L4 7ZM14 18l5-5M21 3l-4 1-4 4m-4 5-5 5 2 2 5-5m6-4 3-4 1-4M4 13l6 6",
  slam: "M12 2v12m-5-5 5 5 5-5M2 12l4 7 6-2 6 2 4-7M5 22h14",
  slap: "M2 10l6-2 2-6 4 5 7-1-3 6 4 6-8-1-4 5-1-6z",
  scold: "M3 4h18v13h-9l-6 4v-4H3ZM8 8v3m0 3h.1m5-5q1-3 4-1 1 2-2 3m0 3h.1",
  route: "M3 21l7-17 11-1-5 10zM8 17l4-6 4-2",
  perspective: "M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  soundButton:
    "M9 17V5l11-3v13M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  visit: "M4 21q0-12 8-12t8 12M16 5a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  table: "M3 4v7h15m-6-6 6 6-6 6M4 20h16",
  drink: "M5 4h14l-2 17H7ZM7 10h11",
  use: "M12 2v20M2 12h20",
};
const turn = Math.PI * 2;
export function sliceAt(x, y, n) {
  if (Math.hypot(x, y) < 0.45) return -1;
  return (Math.round((Math.atan2(x, -y) * n) / turn) + n) % n;
}
export function actionWheel(panel, cancel) {
  const svg = panel.querySelector("svg"),
    choice = panel.querySelector("#wheelChoice"),
    hint = panel.querySelector("#gestureHint");
  let buttons = [],
    sectors = [],
    index = -1,
    held = false,
    dx = 0,
    dy = 0;
  const gestures = [...panel.querySelectorAll("[data-gesture]")];
  function select(i) {
    if (i === index) return;
    index = i;
    buttons.forEach((b, j) => {
      sectors[j].classList.toggle("lit", j === i && !b.disabled);
      b.classList.toggle("lit", j === i && !b.disabled);
    });
    const b = buttons[i];
    choice.textContent = b ? b.textContent : "选择动作";
    hint.textContent = b?.disabled
      ? "暂不可用"
      : held
        ? "松开 E 确认"
        : "点击选择 · Esc 返回";
  }
  function show(tools, hold) {
    dx = dy = 0;
    held = hold;
    panel.hidden = false;
    for (const b of gestures) b.hidden = !!tools;
    panel.querySelectorAll("[data-tool]").forEach((b) => b.remove());
    buttons = tools
      ? tools.map((target) => {
          const b = document.createElement("button");
          b.textContent =
            { visit: "找成员", soundButton: "电台" }[target.id] ??
            target.textContent.trim().split(/\s+/)[0];
          b.disabled = target.disabled;
          b.dataset.tool = target.id;
          b.onclick = () => {
            cancel();
            target.click();
          };
          panel.append(b);
          return b;
        })
      : gestures;
    const step = turn / buttons.length;
    svg.replaceChildren();
    sectors = buttons.map((b, i) => {
      const a = i * step;
      const xy = (r, t) => [r * Math.sin(t), -r * Math.cos(t)];
      const start = a - step / 2 + 0.011,
        end = a + step / 2 - 0.011;
      const path = document.createElementNS(svg.namespaceURI, "path");
      path.setAttribute(
        "d",
        "M" +
          xy(98, start) +
          " A98 98 0 0 1 " +
          xy(98, end) +
          " L" +
          xy(47, end) +
          " A47 47 0 0 0 " +
          xy(47, start) +
          " Z",
      );
      path.classList.toggle("muted", b.disabled);
      svg.append(path);
      const [x, y] = xy(36, a);
      b.style.left = 50 + x + "%";
      b.style.top = 50 + y + "%";
      if (!b.querySelector("svg")) {
        const glyph = document.createElementNS(svg.namespaceURI, "svg");
        glyph.setAttribute("viewBox", "0 0 24 24");
        glyph.setAttribute("aria-hidden", "true");
        const line = document.createElementNS(svg.namespaceURI, "path");
        line.setAttribute("d", icons[b.dataset.gesture ?? b.dataset.tool]);
        glyph.append(line);
        b.prepend(glyph);
      }
      b.onfocus = () => select(i);
      return path;
    });
    index = -2;
    select(-1);
    panel.querySelector("#dismiss").focus({ preventScroll: true });
  }
  function point(e) {
    const r = panel.getBoundingClientRect();
    const x = ((e.clientX - r.left) * 2) / r.width - 1,
      y = ((e.clientY - r.top) * 2) / r.height - 1;
    return !held && Math.hypot(x, y) > 1 ? -1 : sliceAt(x, y, buttons.length);
  }
  window.addEventListener("pointermove", (e) => {
    if (!panel.hidden && !document.pointerLockElement) select(point(e));
  });
  window.addEventListener("mousemove", (e) => {
    if (panel.hidden || !document.pointerLockElement) return;
    // Some browsers report the OS cursor warp as the first locked move.
    if (Math.hypot(e.movementX, e.movementY) > 320) return;
    dx += e.movementX / 90;
    dy += e.movementY / 90;
    const distance = Math.max(1, Math.hypot(dx, dy) / 2);
    dx /= distance;
    dy /= distance;
    select(sliceAt(dx, dy, buttons.length));
  });
  svg.onclick = (e) => {
    const i = point(e);
    if (i >= 0) buttons[i].click();
    else cancel();
  };
  return {
    show,
    release() {
      if (panel.hidden || !held) return;
      held = false;
      if (index < 0 || buttons[index].disabled) cancel();
      else buttons[index].click();
    },
    key(code) {
      if (code === "Escape") cancel();
      else if (code === "ArrowRight" || code === "ArrowDown")
        select((index + 1) % buttons.length);
      else if (code === "ArrowLeft" || code === "ArrowUp")
        select((Math.max(0, index) + buttons.length - 1) % buttons.length);
      else if (code === "Enter" || code === "Space") {
        if (index >= 0) buttons[index].click();
        else cancel();
      } else if (/^Digit[1-9]$/.test(code))
        buttons[Number(code.at(-1)) - 1]?.click();
      else return false;
      return true;
    },
  };
}
