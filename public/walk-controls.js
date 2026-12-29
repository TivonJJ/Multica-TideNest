import { visitor, room, stops } from "./walk.js";

export function walkControls({
  plan,
  canvas,
  host,
  camera,
  selected,
  social,
  enter,
  exit,
}) {
  const $ = (id) => document.getElementById(id);
  const keys = new Set(),
    moves = ["KeyW", "KeyA", "KeyS", "KeyD"];
  let player,
    drag,
    wasLocked = false,
    last,
    goal,
    seat,
    changed = false;
  const locked = () => document.pointerLockElement === canvas;
  canvas.tabIndex = -1;
  function pause() {
    keys.clear();
    drag = null;
    last = undefined;
    player?.stop();
    goal = null;
    changed = true;
  }
  function leave() {
    if (!player) return;
    pause();
    social.reset();
    player = null;
    wasLocked = false;
    if (locked()) document.exitPointerLock();
    host.classList.remove("walking");
    document.querySelector("aside").inert = false;
    document.querySelector("header").inert = false;
    exit();
  }
  function dragHint() {
    $("lookHint").textContent = "鼠标未锁定，按住拖动环视";
  }
  document.addEventListener("pointerlockerror", dragHint);
  function start() {
    if (player) return;
    player = visitor(
      plan,
      matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    $("lookHint").textContent = "拖动环视或单击锁定鼠标";
    if (!canvas.requestPointerLock) dragHint();
    host.classList.add("walking");
    document.querySelector("aside").inert = true;
    document.querySelector("header").inert = true;
    enter();
    canvas.focus({ preventScroll: true });
  }
  $("walk").onclick = start;
  $("leave").onclick = leave;
  for (const b of host.querySelectorAll("[data-stop]")) {
    b.onclick = () => {
      if (!player) return;
      pause();
      const agent = selected();
      if (b.dataset.stop === "desk" && !agent) return;
      const target =
        b.dataset.stop === "desk" ? agent.goal.visit : stops[b.dataset.stop];
      if (player.go(target)) {
        goal = b;
        seat = agent;
      }
      canvas.focus({ preventScroll: true });
    };
  }
  function interact() {
    if (!player || !social.open()) return false;
    pause();
    if (locked()) {
      wasLocked = false;
      document.exitPointerLock();
      $("lookHint").textContent = "拖动环视或单击锁定鼠标";
    }
    return true;
  }
  $("greet").onclick = interact;
  window.addEventListener("keydown", (e) => {
    if (social.menu) {
      if (e.key === "Escape") {
        e.preventDefault();
        social.close();
      }
      return;
    }
    if (e.key === "Escape" && player) {
      e.preventDefault();
      leave();
      return;
    }
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.target.closest?.(
        "input, textarea, select, [contenteditable=true], form",
      )
    )
      return;
    if (e.code === "Digit5" && !e.repeat) {
      start();
      return;
    }
    if (!player) return;
    if (e.code === "KeyE" && !e.repeat) {
      interact();
      return;
    }
    if (e.code === "Space" && e.target.closest?.("button")) return;
    if (moves.includes(e.code)) {
      if (!keys.size) last = performance.now();
      keys.add(e.code);
      player.stop();
      goal = null;
    } else if (e.code === "Space") {
      if (!e.repeat) player.jump();
    } else return;
    e.preventDefault();
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => {
    pause();
    social.reset();
  });
  document.addEventListener("visibilitychange", pause);
  document.addEventListener("pointerlockchange", () => {
    if (locked()) {
      if (!player) document.exitPointerLock();
      else {
        wasLocked = true;
        $("lookHint").textContent = "移动鼠标环视 · Esc 退出漫游";
      }
    } else if (wasLocked) leave();
  });
  document.addEventListener("mousemove", (e) => {
    if (locked()) {
      player?.look(e.movementX, e.movementY);
      changed = true;
    }
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (!player || social.menu || e.button !== 0) return;
    if (locked()) {
      interact();
      return;
    }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!player || locked() || drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    drag.moved = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    player.look(dx, dy);
    changed = true;
  });
  canvas.addEventListener("lostpointercapture", () => (drag = null));
  canvas.addEventListener("pointerup", async (e) => {
    if (!player || drag?.id !== e.pointerId || drag.moved || social.menu)
      return;
    try {
      if (interact() || e.pointerType !== "mouse") return;
      await canvas.requestPointerLock?.();
    } catch {
      dragHint();
    }
  });
  function update(ms) {
    if (!player) return;
    const agent = selected();
    const desk = $("visit");
    if (desk.disabled !== !agent) desk.disabled = !agent;
    const label = agent ? "找 " + agent.name : "工位";
    if (desk.textContent !== label) desk.textContent = label;
    if (
      goal === desk &&
      (seat?.id !== agent?.id || seat?.index !== agent?.index)
    )
      pause();
    if (goal === desk && agent && seat?.goal !== agent.goal) {
      if (!player.go(agent.goal.visit)) pause();
    }
    seat = agent;
    const dt =
      last === undefined ? 0 : Math.max(0, Math.min(0.2, (ms - last) / 1000));
    changed = false;
    last = ms;
    player.advance(dt, keys);
    const p = player.position;
    camera.position.set(p.x, 1.55 + p.height, p.z);
    camera.rotation.set(p.pitch, p.yaw, 0, "YXZ");
    if (!player.navigating) goal = null;
    const title = room(p) + (goal ? "　→　" + goal.textContent : "");
    if ($("location").textContent !== title) $("location").textContent = title;
    for (const b of host.querySelectorAll("[data-stop]")) {
      const pressed = String(b === goal);
      if (b.getAttribute("aria-pressed") !== pressed)
        b.setAttribute("aria-pressed", pressed);
    }
  }
  return {
    layoutChanged() {
      if (!player) return;
      pause();
      if (!plan.free(player.position))
        player = visitor(
          plan,
          matchMedia("(prefers-reduced-motion: reduce)").matches,
        );
    },
    get active() {
      return !!player;
    },
    get guiding() {
      return !!goal;
    },
    get seeking() {
      return goal === $("visit") ? seat?.id : null;
    },
    get moving() {
      return (
        player &&
        (changed ||
          social.moving ||
          keys.size ||
          player.navigating ||
          player.airborne)
      );
    },
    update,
  };
}
