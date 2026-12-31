import { tr } from "./i18n.js";
import { dartLine } from "./darts.js";
import { dartGame } from "./dart-game.js";
import { walkBack } from "./villa-life.js";
import { lookLock } from "./look-lock.js";
import { petVisit } from "./pet-visit.js";
import { nearestPool } from "./recreation.js";
import { beachVisit } from "./bay.js";
import { visitorBody } from "./visitor-body.js";
import { villaAudio } from "./radio.js";
import { bayNotices } from "./bay-notices.js";
import { visitor, room, stops, teamScreenSide } from "./walk.js";

export function walkControls({
  isFullscreen,
  ensureVilla,
  castPool,
  portrait,
  pick,
  onPlayback,
  openRoom,
  speak,
  simulate,
  plan,
  canvas,
  host,
  camera,
  scene,
  house,
  actors,
  visitorStyle,
  voiceAgent,
  selected,
  social,
  enter,
  exit,
}) {
  const $ = (id) => document.getElementById(id);
  const sensitivity = $("lookSensitivity");
  function look(dx, dy) {
    const factor = sensitivity.valueAsNumber / 100;
    player?.look(dx * factor, dy * factor);
    changed = true;
  }
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const audio = villaAudio(onPlayback, voiceAgent);
  const body = visitorBody(scene, house, camera, audio.effect, castPool);
  const carry = body.carry;
  let darts;
  let priorView = false;
  function endCarry(result) {
    if (result) {
      const v = actors().find((v) => v.agent.id === result.id);
      if (v) walkBack(v.motion, result.point, plan);
    }
    carry.release();
    pause();
    perspective(priorView);
  }
  function putDown() {
    if (carry.active?.flight) return;
    pause();
    carry.lower(player.position, plan, actors());
  }
  const notices = bayNotices(scene, camera, actors, audio, simulate, portrait);
  const tour = host.querySelector(".tour");
  let roof;
  let visit,
    third = false;
  const keys = new Set(),
    moves = ["KeyW", "KeyA", "KeyS", "KeyD"];
  let player,
    drag,
    last,
    goal,
    seat,
    changed = false;
  canvas.tabIndex = -1;
  let holdTimer, holdCode;
  const pet = petVisit(scene, plan, camera, audio.effect);
  const memberPanel = $("walkMembers").popoverTargetElement;
  const browsingMembers = () => memberPanel.matches(":popover-open");
  const mouse = lookLock(
    canvas,
    () => !!player,
    () =>
      notices.open ||
      browsingMembers() ||
      !$("directions").hidden ||
      !!document.querySelector("dialog[open]") ||
      !!social.stage ||
      (social.menu && !holdCode),
    () => {
      cancelPress();
      pause();
      if (social.menu) social.close();
    },
  );
  memberPanel.addEventListener("toggle", () => mouse.resume());
  const { locked } = mouse;
  function fixedCamera() {
    const a = visit?.sports.activity;
    return !!a?.game || a?.type === "fishing";
  }
  function cancelPress() {
    clearTimeout(holdTimer);
    holdCode = null;
  }
  function routes(show) {
    $("directions").hidden = !show;
    $("route").setAttribute("aria-expanded", String(show));
    if (show) release();
    else canvas.focus({ preventScroll: true });
  }
  $("route").onclick = () => routes($("directions").hidden);
  function canPet() {
    return (
      player &&
      !carry.active &&
      !visit.sports.activity &&
      (visit.bed < 0 || pet.held) &&
      visit.cup !== "hand" &&
      !goal &&
      !player.airborne &&
      !notices.open &&
      !social.stage
    );
  }
  function prepareWheel(held) {
    if (held && locked()) pause();
    else release();
  }
  function petMenu(target, held = false) {
    if (!canPet() || social.menu) return false;
    const menu = pet.options(player.position, target);
    if (!menu) return false;
    prepareWheel(held);
    social.tools(menu.buttons, held, menu.name);
    return true;
  }
  function wheel(held, system = false) {
    if (
      !player ||
      notices.open ||
      social.menu ||
      social.stage ||
      carry.active?.flight ||
      document.querySelector("dialog[open]")
    )
      return;
    routes(false);
    if (!system) {
      if ((pet.held || !social.focus) && pet.nearby && petMenu(undefined, held))
        return;
      if (
        !visit.sports.activity &&
        !carry.active &&
        visit.bed < 0 &&
        social.open(visit.cup === "hand", held)
      ) {
        prepareWheel(held);
        return;
      }
    }
    const ids = system
      ? [
          "route",
          "visit",
          "perspective",
          "walkMembers",
          "soundButton",
          "walkBriefs",
          "walkGather",
          "walkSettings",
          "leave",
          "walkExpand",
        ]
      : ["use", "drink", "table", "spike"];
    const options = ids.map($).filter((b) => !b.hidden);
    if (!options.length)
      return mouse.flash(tr("靠近成员、动物或可互动的物品 · X 系统"));
    prepareWheel(held);
    social.tools(
      options,
      held,
      system ? tr("漫游系统") : tr("附近互动"),
      system ? "X" : "E",
    );
  }
  $("openWheel").onclick = () => wheel(false, true);
  $("animalHint").onclick = () => petMenu();
  $("spike").onclick = () => use("spike");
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
    cancelPress();
    routes(false);
    social.reset();
    if (carry.active) {
      carry.lower(player.position, plan, actors());
      endCarry({
        id: carry.active.id,
        point: carry.active.landing?.point ?? player.position,
      });
    }
    pet.drop(player.position);
    player = null;
    audio.shore(null);
    body.hide();
    body.reset();
    notices.clear();
    tour.classList.remove("inspecting", "resting", "playing");
    mouse.clear();
    pet.release();
    host.classList.remove("walking");
    $("officePanel").inert = false;
    if (browsingMembers()) memberPanel.hidePopover();
    document.querySelector("header").inert = false;
    exit();
  }
  function start(event) {
    if (player) return;
    ensureVilla();
    roof = house.getObjectByName("canopy");
    visit = beachVisit(audio.effect, plan, actors);
    visit.pet = pet;
    body.reset();
    body.dress(visitorStyle());
    perspective(false);
    player = visitor(plan, reduce.matches);
    $("lookHint").textContent = tr("按 L 锁定鼠标 · 拖动环视");

    host.classList.add("walking");
    if (!$("officePanel").popover) $("officePanel").inert = true;
    document.querySelector("header").inert = true;
    enter();
    canvas.focus({ preventScroll: true });
    if (
      event?.pointerType !== "touch" &&
      matchMedia("(any-pointer: fine)").matches
    )
      mouse.request();
  }
  $("walk").onclick = start;
  $("leave").onclick = leave;
  for (const b of host.querySelectorAll("[data-stop]")) {
    b.onclick = () => {
      if (
        !player ||
        carry.active?.flight ||
        carry.active?.landing ||
        social.stage
      )
        return;
      routes(false);
      pause();
      visit.sports.stop(player.position);
      if (visit.bed >= 0) visit.use("e", player.position);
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
  function release(manual = false) {
    pause();
    mouse.suspend(manual);
  }
  function frameLap() {
    if (pet.held && visit.bed >= 0)
      player.position.pitch = third ? -0.29 : -1.24;
  }
  function perspective(next) {
    third = next;
    frameLap();
    $("perspective").setAttribute("aria-pressed", String(third));
    $("perspective").dataset.tip = third
      ? tr("切换第一人称 · V")
      : tr("切换第三人称 · V");
    changed = true;
  }
  $("perspective").onclick = () => perspective(!third);
  function nearby(p) {
    if (pet.active || visit.sports.activity || carry.active || visit.bed >= 0)
      return;
    if (
      Math.abs(p.x - dartLine.x) < 0.92 &&
      Math.abs(p.z - dartLine.z) < 0.85 &&
      Math.cos(p.yaw) < -0.35
    )
      return ["darts", tr("玩飞镖")];
    if (visit.actions(p).chair >= 0) return;
    if (Math.abs(p.x + 10.84) < 1.68 && p.z > 0.5 && p.z < 2.9)
      return ["radio", tr("选择唱片")];
    if (room(p) === tr("灵感室")) return ["ideas", tr("讨论灵感")];
    const side = teamScreenSide(p);
    if (side)
      return [side, side === "whiteboard" ? tr("查看团队看板") : tr("查看团队动态")];
  }
  function use(key) {
    if (pet.held) {
      if (key === "r") {
        pet.drop(player.position);
        changed = true;
        return true;
      }
      if (key === "f" && canPet() && !social.menu) return pet.stroke();
    }
    if (carry.active && !notices.open) {
      if (key === "r") {
        putDown();
        return true;
      }
      if (
        key === "f" &&
        !goal &&
        !player.airborne &&
        carry.toss(player.position)
      ) {
        pause();
        return true;
      }
      return false;
    }
    if (!player || player.airborne || goal || notices.open || social.menu)
      return false;
    const station = key === "e" && nearby(player.position);
    if (station) {
      openRoom(station[0]);
      return true;
    }
    const before = visit.sports.activity;
    if (!visit.use(key, player.position)) return false;
    if (key === "e") frameLap();
    const game = visit.sports.activity?.game;
    if (!before && game) {
      const choice = selected()?.id;
      const roster = actors().filter((v) => v.agent.state !== "offline");
      const partner = roster.find((v) => v.agent.id === choice) ?? roster[0];
      if (partner)
        game.opponent = {
          name: partner.agent.name,
          characterId: partner.agent.characterId,
          style: partner.style,
        };
    }
    if (key === "e" && !pet.held && visit.bed >= 0 && !visit.seat.kind)
      notices.arrive();
    if (before !== visit.sports.activity || key === "e") pause();
    changed = true;
    return true;
  }
  function clickScene() {
    if (carry.active) {
      use("f");
      return true;
    }
    if (visit.sports.activity) {
      use(visit.sports.activity.type === "shower" ? "e" : "f");
      return true;
    }
    return interact() || use("f");
  }
  function interact() {
    if (pet.held) return use("e") || petMenu();
    if (!social.focus && pet.nearby && petMenu()) return true;
    // In third person the highlighted member takes priority over the room
    // hotspot, just as when holding E. The separate object button still works.
    if (!(third && social.focus) && use("e")) return true;
    if (
      !player ||
      visit.sports.activity ||
      notices.open ||
      !social.open(visit.cup === "hand")
    )
      return false;
    release();
    return true;
  }
  $("use").onclick = () => use("e");
  $("table").onclick = () => use("r");
  let reeling = false;
  $("drink").onclick = (e) => {
    if (!reeling || !e.detail) use("f");
  };
  $("drink").onpointerdown = (e) => {
    reeling = visit.sports.activity?.phase === "fight";
    if (reeling) {
      $("drink").setPointerCapture(e.pointerId);
      keys.add("ReelPointer");
    }
  };
  $("drink").onlostpointercapture = () => keys.delete("ReelPointer");
  function inspect() {
    if (!player || !notices.inspect(visit.bed >= 0)) return;
    routes(false);
    release();
    social.reset();
    body.hide();
    roof.visible = false;
    audio.shore(null);
    tour.classList.add("inspecting");
  }
  function resume() {
    notices.clear(true);
    roof.visible = true;
    tour.classList.remove("inspecting");
    canvas.focus({ preventScroll: true });
    changed = true;
  }
  $("bayNotice").onclick = inspect;
  $("followReport").onclick = () => {
    const id = notices.agentId;
    resume();
    if (id) speak(id);
  };
  $("resume").onclick = resume;
  $("stay").onclick = leave;
  $("mix").onclose = () => {
    if (player) canvas.focus({ preventScroll: true });
    changed = true;
  };
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!player || !third || notices.open || fixedCamera()) return;
      e.preventDefault();
      body.zoom(e.deltaY);
      changed = true;
    },
    { passive: false },
  );
  $("greet").onclick = () => wheel(false);
  window.addEventListener("keydown", (e) => {
    if (browsingMembers() || document.querySelector("dialog[open]")) return;
    // The wheel takes focus after the initial keydown. Consume auto-repeat
    // there too, otherwise AppKit treats it as unhandled text input.
    if (player && e.repeat && ["KeyX","KeyE"].includes(e.code) &&
        !e.isComposing && !e.metaKey && !e.altKey && !e.ctrlKey &&
        !e.target.closest?.("input,textarea,select,[contenteditable=true]")) {
      e.preventDefault();
      return;
    }
    if (
      player &&
      locked() &&
      e.key === "Escape" &&
      !social.menu &&
      !social.stage
    ) {
      e.preventDefault();
      release(true);
      return;
    }
    if (notices.open) {
      if (e.key === "Escape") {
        e.preventDefault();
        resume();
      }
      return;
    }
    if (social.menu) {
      if (social.wheelKey(e.code)) e.preventDefault();
      return;
    }
    if (player && !$("directions").hidden) {
      if (["Escape", "KeyG"].includes(e.code)) {
        e.preventDefault();
        routes(false);
        return;
      }
      if (moves.includes(e.code) || e.code === "KeyE") routes(false);
    }
    if (
      social.stage ||
      carry.active?.flight ||
      carry.active?.landing ||
      (carry.active && e.key === "Escape")
    ) {
      if (social.stage && !e.repeat && social.duelKey(e.code))
        e.preventDefault();
      if (e.key === "Escape" || e.code === "KeyR") {
        e.preventDefault();
        if (carry.active) putDown();
        else social.reset();
      }
      return;
    }
    if (e.key === "Escape" && player) {
      e.preventDefault();
      if (fixedCamera() || pet.held) return use("r");
      if (!isFullscreen()) leave();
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
    if (e.code === "KeyI" && !e.repeat && !e.isComposing) {
      e.preventDefault();
      if (player) leave();
      else start(e);
      return;
    }
    if (!player && !e.repeat && e.code === "KeyM")
      return $("studioMix").click();
    if (!player) return;
    if (
      e.code === "KeyL" &&
      !e.repeat &&
      !e.isComposing &&
      $("directions").hidden
    ) {
      e.preventDefault();
      if (locked()) release(true);
      else mouse.request();
      return;
    }
    if (locked() && e.code === "Tab") {
      e.preventDefault();
      release(true);
      return;
    }
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      keys.add(e.code);
      return;
    }
    if (!e.repeat) {
      if (e.code === "KeyV" && !carry.active && !visit.sports.activity?.game)
        return perspective(!third);
      if (e.code === "KeyM") return $("soundButton").click();
      if (e.code === "KeyN") {
        if ($("bayNotice").hidden && !$("example").hidden) $("example").click();
        else inspect();
        return;
      }
      if (e.code === "KeyG") return routes(true);
      if (e.code === "KeyF") {
        keys.add("KeyF");
        return use("f");
      }
      if (e.code === "KeyR") return use("r");
    }
    if (["KeyE", "KeyX"].includes(e.code) && !e.repeat && !holdCode) {
      e.preventDefault();
      holdCode = e.code;
      holdTimer = setTimeout(() => {
        holdTimer = null;
        if (holdCode) wheel(true, holdCode === "KeyX");
      }, 220);
      return;
    }
    if (e.code === "Space" && visit.sports.activity?.game) {
      e.preventDefault();
      if (!e.repeat) use("spike");
      return;
    }
    if (e.code === "Space" && visit.bed >= 0) {
      e.preventDefault();
      if (!e.repeat) use("space");
      return;
    }
    if (e.code === "Space" && e.target.closest?.("button")) return;
    if (visit.bed >= 0) return;
    if (moves.includes(e.code)) {
      if (!moves.some((k) => keys.has(k)) && !visit.sports.activity)
        last = performance.now();
      keys.add(e.code);
      player.stop();
      goal = null;
    } else if (e.code === "Space") {
      if (!e.repeat && !visit.sports.activity) player.jump();
    } else return;
    e.preventDefault();
  });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
    if (e.code !== holdCode) return;
    const held = holdTimer === null;
    cancelPress();
    if (held) {
      social.releaseWheel();
      if (social.stage && locked()) release();
      return;
    }
    if (
      !social.menu &&
      player &&
      !notices.open &&
      !social.stage &&
      !document.querySelector("dialog[open]")
    ) {
      if (e.code === "KeyX") wheel(false, true);
      else if (!interact()) wheel(false);
    }
  });
  window.addEventListener("blur", () => {
    cancelPress();
    pause();
    if (social.menu) social.close();
  });
  document.addEventListener("visibilitychange", () => {
    cancelPress();
    pause();
  });
  document.addEventListener("mousemove", (e) => {
    if (e.isTrusted && document.documentElement.hasAttribute("data-native-look")) return;
    if (locked() && !social.menu && !social.stage && !fixedCamera()) {
      look(e.movementX, e.movementY);
    }
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (
      !player ||
      notices.open ||
      social.menu ||
      !$("directions").hidden ||
      social.stage ||
      e.button !== 0
    )
      return;
    if (visit.sports.activity?.phase === "fight") {
      keys.add("ReelPointer");
      if (!locked()) canvas.setPointerCapture(e.pointerId);
      return;
    }
    if (locked()) {
      if (visit.sports.activity || !pick(e)) clickScene();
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
    if (fixedCamera()) return;
    look(dx, dy);
  });
  canvas.addEventListener("lostpointercapture", () => (drag = null));
  for (const event of ["pointerup", "pointercancel"])
    window.addEventListener(event, () => keys.delete("ReelPointer"));
  canvas.addEventListener("pointerup", async (e) => {
    if (!player || drag?.id !== e.pointerId || drag.moved || social.menu)
      return;
    if (
      (!visit.sports.activity && pick(e)) ||
      clickScene() ||
      e.pointerType !== "mouse"
    )
      return;
    await mouse.request();
  });
  function update(ms) {
    if (!player || document.querySelector("dialog[open]:not(#mix)")) return;
    if (notices.open) {
      changed = false;
      notices.frame();
      return;
    }
    notices.arrival();
    const agent = selected();
    const desk = $("visit");
    if (desk.disabled !== !agent) desk.disabled = !agent;
    const label = agent ? tr("找 ") + agent.name : tr("工位");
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
    const p = player.position;
    visit.checkSeat(p);
    const sport = visit.sports.activity;
    if (
      carry.active &&
      (!social.online ||
        !actors().some(
          (v) => v.agent.id === carry.active.id && v.agent.state !== "offline",
        ))
    )
      endCarry();
    if (
      !sport &&
      !carry.active?.flight &&
      (!carry.active?.landing || player.airborne) &&
      !social.stage
    )
      // putDown() stops horizontal movement, but gravity must finish the jump.
      player.advance(dt, keys);
    if (carry.active && !$("mix").open) {
      const result = carry.advance(p, dt);
      if (!carry.active) endCarry(result);
    }
    if (!$("mix").open && !social.menu && $("directions").hidden)
      visit.sports.advance(p, dt, keys);
    const scoreboard = $("volleyScore");
    scoreboard.hidden = !sport?.game;
    if (sport?.game) {
      const g = sport.game;
      const name = g.opponent?.name ?? tr("茶");
      const label = scoreboard.lastElementChild;
      if (label.textContent !== name) {
        label.textContent = name;
        label.title = name + tr(" · AI 陪练");
      }
      const middle =
        g.phase === "over" ? tr("终场") : g.rally ? g.rally + tr(" 拍") : tr("抢 3 分");
      for (const [i, value] of [
        [1, String(g.you)],
        [2, middle],
        [3, String(g.rival)],
      ]) {
        if (scoreboard.children[i].textContent !== value)
          scoreboard.children[i].textContent = value;
      }
    }
    const gauge = $("lineGauge");
    gauge.hidden = sport?.phase !== "fight";
    if (!gauge.hidden) {
      const [progress, tension] = gauge.querySelectorAll("progress");
      progress.value = sport.progress;
      tension.value = sport.tension;
      gauge.classList.toggle("warning", sport.tension >= 0.73);
    }

    if (sport?.type === "pool")
      p.pitch = Math.max(-0.64, Math.min(0.48, p.pitch));
    if (!third && visit.bed >= 0) {
      const yaw = visit.seat.yaw;
      p.yaw = yaw + Math.max(-1.42, Math.min(1.42, p.yaw - yaw));
      p.pitch = Math.max(pet.held ? -1.44 : -0.97, Math.min(0.65, p.pitch));
    }
    audio.shore(p);
    visit.gesture = third ? social.gesture : null;
    body.render(p, visit, third, ms / 1000, dt, reduce.matches);
    pet.show(p, social.menu, canPet(), third, dt);
    $("spike").hidden = sport?.game?.phase !== "return";
    $("spike").classList.toggle("ready", !!sport?.game?.canSpike());
    tour.classList.toggle("resting", visit.bed >= 0);
    tour.classList.toggle("playing", !!sport || !!carry.active?.flight);
    $("perspective").hidden = !!sport?.game || !!carry.active;
    const status = carry.status(p) || visit.sports.status(p);
    $("sportStatus").hidden = !status || (player.navigating && !carry.active);
    if ($("sportStatus").textContent !== status)
      $("sportStatus").textContent = status;
    const a = carry.active
      ? {
          f:
            !carry.active.flight && !carry.active.landing && nearestPool(p)
              ? tr("抛进泳池")
              : null,
          r: carry.active.flight || carry.active.landing ? null : tr("放下"),
        }
      : visit.commands(p);
    for (const [id, label, key] of [
      ["use", nearby(p)?.[1] ?? a.e, "E"],
      ["drink", a.f, "F"],
      ["table", a.r, "R"],
    ]) {
      const b = $(id);
      b.hidden =
        !label ||
        (pet.nearby && !pet.held) ||
        (!(carry.active && key === "R") &&
          (player.navigating || player.airborne));
      const shortcut = third && social.focus && id === "use" ? tr("点击") : key;
      if (label && b.textContent !== label + "　" + shortcut)
        b.textContent = label + "　" + shortcut;
    }
    $("drink").disabled = visit.sipping;
    $("bayActions").hidden = social.menu;

    if (!player.navigating) goal = null;
    const title =
      (sport
        ? {
            pool: tr("淡水泳池"),
            shower: tr("露天淋浴"),
            volley: tr("沙滩排球"),
            fishing: tr("西岸垂钓"),
          }[sport.type]
        : visit.bed >= 0
          ? !visit.seat.kind
            ? tr("伞下躺椅")
            : room(p) + (visit.reclined ? tr(" · 休憩") : tr(" · 就座"))
          : room(p)) + (goal ? "　→　" + goal.textContent : "");
    if ($("location").textContent !== title) $("location").textContent = title;
    const routeTip = title + tr(" · 带路 G");
    if ($("route").dataset.tip !== routeTip) $("route").dataset.tip = routeTip;
    for (const b of host.querySelectorAll("[data-stop]")) {
      const pressed = String(b === goal);
      if (b.getAttribute("aria-pressed") !== pressed)
        b.setAttribute("aria-pressed", pressed);
    }
  }
  return {
    leave,
    playDarts() {
      if (player) {
        if (pet.active || carry.active || visit.sports.activity || notices.open)
          return;
        release();
      }
      darts ??= dartGame({
        scene,
        canvas,
        castPool,
        visitorStyle,
        play: audio.effect,
        reduce,
      });
      darts.start();
    },
    get playingDarts() {
      return darts?.active;
    },
    renderDarts(ms, renderer) {
      darts.draw(ms, renderer, body.root, actors());
    },
    petMenu,
    forTalk() {
      cancelPress();
      if (!player) return;
      routes(false);
      release();
      social.reset();
    },
    notify: audio.notify,
    effect: audio.effect,
    grab(v, kind) {
      if (
        !player ||
        carry.active ||
        pet.active ||
        visit.cup === "hand" ||
        visit.sports.activity ||
        visit.bed >= 0
      )
        return;
      pause();
      priorView = third;
      carry.grab(v, kind);
      player.position.pitch = -0.11;
      perspective(true);
    },
    get visitorRoot() {
      return body.root;
    },
    get carriedId() {
      return notices.open ? null : (carry.active?.id ?? null);
    },
    snapshot(data, reset) {
      notices.snapshot(data, reset, !!player);
    },
    get inspecting() {
      return notices.open;
    },
    get canGreet() {
      return (
        player &&
        !pet.active &&
        !$("talk").open &&
        !carry.active &&
        !goal &&
        !notices.open &&
        !visit.sports.activity &&
        visit.bed < 0 &&
        !player.airborne
      );
    },
    get thirdView() {
      return third && player ? player.position : null;
    },
    get position() {
      return player?.position;
    },
    layoutChanged() {
      if (!player) return;
      pause();
      if (!plan.free(player.position)) player = visitor(plan, reduce.matches);
    },
    get active() {
      return !!player;
    },

    get seeking() {
      return goal === $("visit") ? seat?.id : null;
    },
    get moving() {
      return (
        player &&
        (changed ||
          (!notices.open &&
            !$("mix").open &&
            (pet.active ||
              visit.sipping ||
              visit.sports.moving ||
              carry.active)) ||
          social.moving ||
          keys.size ||
          player.navigating ||
          player.airborne)
      );
    },
    update,
  };
}
