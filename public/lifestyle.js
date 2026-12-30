import { tr } from "./i18n.js";
import { preferenceKey } from "./workspace.js";
import { validStyle, validVisitorStyle, visitorProfile } from "./cast.js";
import { shapes } from "./island.js";
const $ = (id) => document.getElementById(id);
const { group, soft, oval } = shapes;
const deskKey = (agent) => preferenceKey("tidenest.desk.v1.", agent.id);
const carpets = {
  sand: 0xffdfab,
  mint: 0xaeead0,
  rose: 0xffbfa7,
  blue: 0xabcfe2,
};
export function carpet(house) {
  const runner = house.getObjectByName("villa-carpet");
  if (runner)
    runner.material.color.setHex(
      carpets[$("carpetColor").value] ?? carpets.sand,
    );
}
function savedDesk(agent) {
  try {
    return localStorage.getItem(deskKey(agent)) || "plain";
  } catch {
    return "plain";
  }
}
export function decorate(v, agent) {
  if (!v.root) return;
  const selection = savedDesk(agent);
  if (selection === v.deskStyle) return;
  v.deskStyle = selection;
  v.ornament?.removeFromParent();
  if (selection === "plain") return;
  const g = (v.ornament = group(v.root, -0.48, 0.74, -0.84));
  if (selection === "books") {
    [0x246763, 0xffedc0, 0xee9877].forEach((c, i) => {
      soft(g, c, 0, 0.03 + i * 0.055, 0, 0.23, 0.053, 0.32).rotation.y =
        i * 0.14;
    });
  } else if (selection === "fox") {
    oval(g, 0xe58c45, 0, 0.073, 0, 0.142, 0.146, 0.13);
    oval(g, 0xe58c45, 0, 0.18, 0, 0.22, 0.17, 0.165);
    for (const side of [-1, 1]) {
      soft(g, 0xcd703a, side * 0.068, 0.254, 0, 0.062, 0.064, 0.05).rotation.z =
        0.78;
      oval(g, 0x452a29, side * 0.045, 0.18, 0.079, 0.022, 0.029, 0.018);
    }
    oval(g, 0xffe2bc, 0, 0.146, 0.072, 0.088, 0.047, 0.042);
  } else if (selection === "award") {
    soft(g, 0x204e54, 0, 0.038, 0, 0.205, 0.074, 0.155);
    soft(g, 0xd99840, 0, 0.105, 0, 0.045, 0.118, 0.045);
    for (let i = 0; i < 5; i++) {
      const t = (i * 2 * Math.PI) / 5;
      soft(
        g,
        0xffc451,
        0.047 * Math.sin(t),
        0.218 + 0.047 * Math.cos(t),
        0,
        0.067,
        0.124,
        0.046,
      ).rotation.z = -t;
    }
  }
}
export function personalize({ selected, look, tryOn, refresh }) {
  const slot = () =>
    preferenceKey(
      "tidenest.outfits.v1.",
      JSON.stringify([selected().id, $("lookSlot").value]),
    );
  const hint = (message) => ($("wardrobeHint").textContent = message);
  $("lookSlot").onchange = () => hint("");
  $("keepLook").onclick = () => {
    if (!selected()) return;
    try {
      if (
        localStorage.getItem(slot()) &&
        !confirm(tr("替换这个位置已保存的装扮？"))
      )
        return;
      localStorage.setItem(slot(), JSON.stringify(look()));
      hint(tr("已存到本机"));
    } catch {
      hint(tr("本机存储不可用"));
    }
  };
  $("wearLook").onclick = () => {
    if (!selected()) return;
    try {
      const style = JSON.parse(localStorage.getItem(slot()));
      const valid =
        selected() === visitorProfile ? validVisitorStyle : validStyle;
      if (!valid(style)) return hint(tr("该位置还没有装扮"));
      tryOn(style);
      hint(tr("待保存"));
    } catch {
      hint(tr("本机存储不可用"));
    }
  };
  $("deskDecor").onchange = () => {
    if (!selected()) return;
    try {
      localStorage.setItem(deskKey(selected()), $("deskDecor").value);
      refresh();
    } catch {
      $("identityHint").textContent = tr("本机存储不可用");
    }
  };
  window.addEventListener("storage", (e) => {
    if (e.key?.startsWith("tidenest.desk.v1.")) refresh();
  });
  return () => {
    const agent = selected();
    $("deskRow").hidden = !agent || agent.trial || agent === visitorProfile;
    if (agent) $("deskDecor").value = savedDesk(agent);
    hint("");
  };
}

// Capture immediately after rendering, without preserveDrawingBuffer, UI or
// a second context. Download only after a separate review of the actual frame.
export function photos(request) {
  let pending = false,
    url;
  const panel = $("photoPreview");
  function start() {
    if (!pending && !panel.open && request()) pending = true;
  }
  $("scenePhoto").onclick = start;
  window.addEventListener("keydown", (e) => {
    if (
      e.code !== "KeyP" ||
      e.repeat ||
      e.isComposing ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.target.closest?.("input,select,textarea,[contenteditable]") ||
      document.querySelector("dialog[open]")
    )
      return;
    start();
  });
  panel.onclose = () => {
    if (url) URL.revokeObjectURL(url);
    url = null;
    $("photoImage").removeAttribute("src");
  };
  return (canvas) => {
    if (!pending) return;
    pending = false;
    canvas.toBlob((blob) => {
      if (!blob || document.querySelector("dialog[open]")) return;
      url = URL.createObjectURL(blob);
      $("photoImage").src = $("photoFile").href = url;
      $("photoFile").download = "TideNest-" + Date.now() + ".png";
      panel.showModal();
    }, "image/png");
  };
}
