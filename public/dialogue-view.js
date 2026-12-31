import { tr } from "./i18n.js";
import * as T from "three";
import { figure, animate } from "./island.js";
import { currentStyle } from "./cast.js";
import { speakingMouth, reactFace } from "./face.js";
import { mouthLevel, replyMood, waitingPose } from "./speech-motion.js";
import { reach, resetHands } from "./arm-contact.js";
import { labels } from "./villa-life.js";

// A second lens on the same scene keeps OrbitControls and the player's
// camera completely independent of the conversation framing.
export function dialogueView({
  host,
  renderer,
  scene,
  studio,
  people,
  visitor,
  actors,
  inVilla,
  reduce,
  redraw,
  syncCast,
  resize,
}) {
  const lens = new T.PerspectiveCamera(40, 1, 0.05, 100);
  const center = new T.Vector3(),
    direction = new T.Vector3(),
    rotation = new T.Quaternion();
  const panel = document.getElementById("talk"),
    place = document.getElementById("talkPlace");
  const fill = new T.HemisphereLight(0xfff6ec, 0xffdbc1, 0.58);
  const pointer = new T.Vector2(),
    look = new T.Vector2();
  let id,
    remote,
    start,
    leaving,
    exitTimer,
    lastFrame,
    mood,
    fadeTimer,
    duration = 1600,
    waitStart,
    responseAt = -Infinity,
    original;
  const dimensions = new T.Vector2();
  function focus(agent) {
    if (leaving) {
      start = performance.now() - progress(performance.now()) * 570;
      clearTimeout(exitTimer);
      leaving = null;
      host.classList.remove("departing");
    }
    if (!original) {
      original = [host.clientWidth, host.clientHeight];
      host.classList.add("conversing");
    }
    const previous = remote;
    if (agent.id !== id) {
      id = agent.id;
      remote = null;
      start = performance.now();
      lastFrame = start;
      waitStart = null;
      responseAt = -Infinity;
      pointer.set(0, 0);
      look.set(0, 0);
    }
    const local = actors().find((v) => v.agent.id === id);
    if (!local && !remote) {
      const root = new T.Group();
      remote = figure(root, id, currentStyle(agent), true);
      remote.motion = {
        phase: "pose",
        stand: 1,
        yaw: Math.PI,
        x: 0,
        z: 0,
        stride: 0,
      };
    }
    if (local) remote = null;
    if (remote) remote.agent = agent;
    if (previous !== remote) syncCast?.();
    redraw();
  }
  panel.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse")
      pointer.set(
        (2 * e.clientX) / innerWidth - 1,
        (2 * e.clientY) / innerHeight - 1,
      );
  });
  panel.addEventListener("pointerleave", () => pointer.set(0, 0));
  function progress(now) {
    return T.MathUtils.clamp(
      leaving ? leaving.from - (now - leaving.at) / 570 : (now - start) / 570,
      0,
      1,
    );
  }
  function close(immediate = false) {
    if (!original) return;
    if (immediate || reduce.matches || document.hidden) return finish();
    if (leaving) return;
    const at = performance.now(),
      from = progress(at);
    leaving = { at, from };
    host.classList.add("departing");
    exitTimer = setTimeout(finish, from * 570);
    redraw();
  }
  function finish() {
    clearTimeout(exitTimer);
    leaving = null;
    host.classList.remove("departing");
    if (!original) return;
    clearTimeout(fadeTimer);
    host.classList.remove("conversing");
    const [w, h] = original;
    const hadRemote = !!remote;
    original = remote = id = null;
    if (hadRemote) syncCast?.();
    if (w !== host.clientWidth || h !== host.clientHeight) resize();
    else renderer.setSize(w, h);
    renderer.shadowMap.needsUpdate = true;
    redraw();
  }
  function draw(ms) {
    const local = actors().find((v) => v.agent.id === id);
    const v = local ?? remote;
    if (!v) return;
    const villa = local && inVilla();
    const world = villa ? scene : studio;
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.getSize(dimensions);
    if (w !== dimensions.x || h !== dimensions.y) renderer.setSize(w, h);
    const compact = w <= 720 && h > w;
    const still = reduce.matches;
    const t = still ? 0 : ms / 1000;
    const enter = still ? 1 : 1 - Math.pow(1 - progress(ms), 3);
    const age = (ms - responseAt) / 1000;
    const speaking = !still && age >= 0 && age < duration / 1000;
    const speech = speaking ? mouthLevel(age, duration / 1000) : 0;
    const expression = age >= 0 && age < duration / 1000 + 0.45 ? mood : null;
    const originalMood = v.head.userData.mood;
    reactFace(v.head, speaking && !v.cast ? null : expression);
    const waiting = !still && !speaking && panel.dataset.waiting;
    if (!waiting) waitStart = null;
    else waitStart ??= ms;
    const pose = waiting ? waitingPose((ms - waitStart) / 1000, waiting === "working") : null;
    const nod = speaking ? 0.08 * Math.sin(age * 9) * Math.exp(-age * 1.7) : (pose?.nod ?? 0);
    const tilt = pose?.tilt ?? 0;
    const raise = pose?.raise ?? 0;
    const label = villa
      ? (labels[v.motion.phase] ?? tr("别墅"))
      : local
        ? tr("形象工作室")
        : tr("远程连线");
    if (place.textContent !== label) place.textContent = label;
    if (!local) {
      studio.add(v.body.parent);
      animate(v, t, still ? 0 : 1 / 30);
    }
    // Only pose the joints for this render. The saved style, including the
    // original expression, and the live motion graph stay intact.
    const head = v.head.rotation.clone(),
      spine = v.spine.rotation.clone();
    const atDesk = villa && v.motion.phase === "desk";
    const hidden = [
      visitor(),
      ...(atDesk ? [v.screen, v.lamp] : []),
      ...(!local
        ? [people]
        : !villa
          ? actors()
              .filter((other) => other !== v)
              .map((other) => other.body)
          : []),
    ].filter((o) => o?.visible);
    const shadow = renderer.shadowMap.autoUpdate;
    // MToon needs less fill than the original workroom materials.
    const lights = v.cast
      ? world.children
          .filter((o) => o.isLight)
          .map((light) => [light, light.intensity])
      : [];
    try {
      hidden.forEach((o) => (o.visible = false));
      fill.intensity = v.cast ? 0.14 : 0.58;
      for (const [light, intensity] of lights)
        light.intensity = intensity * (villa ? 0.83 : 0.58);
      world.add(fill);
      const elapsed = Math.max(0, ms - lastFrame) / 1000;
      lastFrame = ms;
      if (still) look.set(0, 0);
      else look.lerp(pointer, 1 - Math.exp(-6 * elapsed));
      const x = look.x * (waiting ? 0.25 : 1) + (pose?.x ?? 0);
      const y = look.y * (waiting ? 0.25 : 1) + (pose?.y ?? 0);
      const angle = 0.23 + (1 - enter) * 0.19;
      v.spine.rotation.set(0.014 * Math.sin(t * 2.2), angle * 0.27, 0);
      v.head.rotation.set(
        0.058 + nod + 0.014 * Math.sin(t * 2) - y * 0.052,
        angle * 0.73 + x * 0.075,
        0.028 * Math.sin(t * 1.4) + tilt,
      );
      if (speaking && !v.cast) speakingMouth(v.head, speech);
      v.body.getWorldQuaternion(rotation);
      if (v.cast) {
        v.cast.pose(t, {
          mode: "talk",
          look: { x: x * 0.58, y: y * 0.56, angle, nod, tilt, raise },
          speech,
        });
        v.cast.head.getWorldPosition(center);
      } else v.body.localToWorld(center.set(0, 1.34, 0));
      if (raise) {
        const offset = v.cast
          ? new T.Vector3(0.011, -0.155, -0.172)
          : new T.Vector3(0.018, -0.245, -0.46);
        reach(v, 1, offset.applyQuaternion(rotation).add(center), raise);
      }
      direction
        .set(-Math.sin(angle), 0.065, -Math.cos(angle))
        .normalize()
        .applyQuaternion(rotation);
      const distance = v.cast
        ? (compact ? 1.46 : 1.02) + 0.3 * (1 - enter)
        : (compact ? 3.95 : 2.64) + 0.72 * (1 - enter);
      lens.position.copy(center).addScaledVector(direction, distance);
      lens.lookAt(center);
      // Keep the full desk surface. Elsewhere clip foreground furniture.
      lens.near = distance - (v.cast ? 0.41 : atDesk ? 1.75 : 0.68);
      lens.setViewOffset(
        w,
        h,
        compact ? 0 : w * 0.198,
        compact ? h * 0.224 : h * 0.069,
        w,
        h,
      );
      renderer.shadowMap.autoUpdate = !villa;
      renderer.render(world, lens);
    } finally {
      if (raise) resetHands(v);
      if (speaking && !v.cast) speakingMouth(v.head);
      reactFace(v.head, originalMood);
      v.head.rotation.copy(head);
      v.spine.rotation.copy(spine);
      hidden.forEach((o) => (o.visible = true));
      for (const [light, intensity] of lights) light.intensity = intensity;
      fill.removeFromParent();
      if (!local) v.body.parent.removeFromParent();
      renderer.shadowMap.autoUpdate = shadow;
    }
  }
  return {
    focus,
    close,
    draw,
    reply(length = 1600, kind) {
      duration = length;
      mood = replyMood(kind);
      responseAt = performance.now();
      clearTimeout(fadeTimer);
      if (mood && reduce.matches) fadeTimer = setTimeout(redraw, length + 470);
      redraw();
    },
    get memberId() {
      return id;
    },
    get remote() {
      return remote;
    },
    get active() {
      return !!original;
    },
  };
}
