import { encounters, rememberGesture } from "./personality.js";
import { tr } from "./i18n.js";
import { responseText } from "./voice.js";
import { actionSound } from "./reaction-audio.js";
import { actionWheel } from "./action-wheel.js";
import { reactFace } from "./face.js";
import { throwSpace } from "./throw-space.js";
import { duelPanel } from "./duel.js";
import { stuntStage, stuntDuration } from "./stunt.js";
import * as T from "three";
import { shapes } from "./island.js";
import { aimedAt, faceAngle, angleDelta, labels } from "./villa-life.js";

const { group, oval } = shapes;
const mix = T.MathUtils.lerp,
  step = T.MathUtils.smoothstep;

export function expressionFor(action) {
  if (!action) return null;
  const { age, kind } = action;
  if (kind === "slap")
    return age < 0.39
      ? null
      : age < 0.63
        ? "shock"
        : age < 1.57
          ? "hurt"
          : "worried";
  if (kind === "scold") return age < 0.52 ? "shock" : "worried";
  const role = action.source?.agent.characterId;
  if (kind === "wave") {
    if (role === "jin" || role === "heng") return "smile";
    if (role === "mei" || role === "cha") return age < 1.24 ? "joy" : "wink";
    return age < 1.24 ? "wink" : "smile";
  }
  if (kind === "cheer") {
    if (role === "yuki") return age < 0.72 ? "shock" : "wink";
    if (role === "jin" || role === "aki") return age < 0.4 ? null : "smile";
    return "joy";
  }
  if (kind === "shake") return "smile";
  return null;
}

function handRig(scene) {
  const hand = group(scene, 0, 0, 0);
  hand.visible = false;
  oval(hand, 0x17786e, 0, 0, 0.34, 0.214, 0.19, 0.58);
  oval(hand, 0xfff5da, 0, 0, 0.123, 0.206, 0.185, 0.098);
  oval(hand, 0xf7bb90, 0, 0, 0.012, 0.132, 0.169, 0.213);
  oval(hand, 0xf7bb90, -0.057, 0.049, -0.016, 0.078, 0.079, 0.128);
  return hand;
}
function pose(v, camera, hand, action, dt, turn, visitor) {
  const m = v.motion;
  const delta = turn
    ? angleDelta(faceAngle(m, visitor ?? camera.position) - m.yaw)
    : 0;
  v.turn =
    m.phase === "walk" ? 0 : mix(v.turn ?? 0, delta, Math.min(1, dt * 10));
  v.body.rotation.y += v.turn;
  v.swivel.rotation.y = m.phase === "desk" ? v.turn : 0;
  const { shoulder, elbow, wrist } = v.limbs[1];
  v.limbs[0].shoulder.rotation.z = -0.18;
  shoulder.rotation.z = 0.18;
  elbow.rotation.z = 0;
  if (!action) return;
  const { kind, age } = action;
  const weight =
    T.MathUtils.smoothstep(age, 0, 0.37) *
    (1 - T.MathUtils.smoothstep(age, 1.46, 1.94));
  const oscillation = Math.sin(age * 11) * weight;
  if (kind === "shake") {
    v.rise = m.stand + (1 - m.stand) * weight;
    if (!visitor) camera.rotation.x += (1 - m.stand) * 0.146 * weight;
    v.body.position.y += (1 - m.stand) * 0.24 * weight;
    v.limbs.forEach(({ hip, knee, ankle }) => {
      hip.rotation.x *= 1 - weight;
      knee.rotation.x *= 1 - weight;
      ankle.rotation.x = -hip.rotation.x - knee.rotation.x;
    });
    shoulder.rotation.x = mix(
      shoulder.rotation.x,
      0.98 + 0.113 * oscillation,
      weight,
    );
    elbow.rotation.x = mix(elbow.rotation.x, 0.79, weight);
    shoulder.rotation.z = mix(0.18, -0.28, weight);
    wrist.rotation.x = -shoulder.rotation.x - elbow.rotation.x;
    // Follow the actual palm in world space, including the rise and shake.
    if (!visitor)
      v.alignHand = () => {
        const contact = v.cast
          ? v.cast.hands[1].getWorldPosition(new T.Vector3())
          : wrist.localToWorld(new T.Vector3(0, -0.036, -0.055));
        const origin = new T.Vector3(0.31, -0.38, -0.04)
          .applyQuaternion(camera.quaternion)
          .add(camera.position);
        hand.position.lerpVectors(origin, contact, weight);
        hand.lookAt(origin);
        hand.visible = weight > 0.01;
      };
  } else if (kind === "slap" || kind === "scold") {
    const bounce = Math.max(0, age - 0.44);
    const recoil = bounce ? Math.sin(15 * bounce) * Math.exp(-3.2 * bounce) : 0;
    v.head.rotation.z = 0.44 * recoil;
    v.head.rotation.y += recoil * 0.72;
    v.head.rotation.x += 0.11 * oscillation;
    for (const eye of v.eyes) eye.scale.y *= 1 - Math.abs(recoil);
    if (kind === "slap") {
      const palm = v.limbs[0],
        w = step(age, 0.49, 0.89) * weight;
      palm.shoulder.rotation.x = mix(palm.shoulder.rotation.x, 1.24, w);
      palm.shoulder.rotation.z = mix(-0.18, -0.38, w);
      palm.elbow.rotation.x = mix(palm.elbow.rotation.x, 1.86, w);
      v.head.rotation.z -= 0.15 * w;
    } else {
      v.head.rotation.x -= 0.24 * weight;
      v.head.rotation.y += 0.2 * oscillation;
    }
    if (!visitor && kind === "slap" && age < 0.72) {
      v.alignHand = () => {
        const spot = v.cast
          ? v.cast.head.localToWorld(new T.Vector3(-0.066, 0.051, -0.08))
          : v.head.localToWorld(new T.Vector3(-0.29, -0.055, -0.32));
        const from = new T.Vector3(0.62, -0.31, -0.28)
          .applyQuaternion(camera.quaternion)
          .add(camera.position);
        const swing =
          T.MathUtils.smoothstep(age, 0.14, 0.44) *
          (1 - T.MathUtils.smoothstep(age, 0.44, 0.7));
        hand.position.lerpVectors(from, spot, swing);
        hand.lookAt(from);
        hand.visible = true;
      };
    }
  } else if (kind === "wave") {
    shoulder.rotation.x = mix(shoulder.rotation.x, 0.34, weight);
    shoulder.rotation.z = mix(0.18, 1.37, weight);
    elbow.rotation.z = weight * (1.49 + 0.43 * oscillation);
    elbow.rotation.x = mix(elbow.rotation.x, 0.18, weight);
    v.head.rotation.z = 0.1 * weight;
  } else {
    shoulder.rotation.x = mix(
      shoulder.rotation.x,
      1.22 + 0.21 * oscillation,
      weight,
    );
    elbow.rotation.x = mix(elbow.rotation.x, 1.62, weight);
    shoulder.rotation.z = mix(0.18, 0.76, weight);
    v.head.rotation.x += oscillation * 0.14;
  }
}

export function hasLineOfSight(ray, house, actors, origin, v) {
  const m = v.motion;
  const to = new T.Vector3(m.x, 1.34 + m.stand * 0.24, m.z).sub(origin);
  ray.far = to.length() - 0.12;
  ray.set(origin, to.normalize());
  // Include glazing and monitor backs. Empty space above low desks is clear.
  const blockers = [];
  house.traverseVisible((o) => {
    if (o.isMesh) blockers.push(o);
  });
  return (
    !ray.intersectObjects(blockers, false).length &&
    !actors.some(
      (other) =>
        ray.intersectObject(other.screen, true).length ||
        (other !== v && ray.intersectObject(other.head, true).length),
    )
  );
}

export function socialControls({
  castPool,
  plan,
  scene,
  house,
  camera,
  canvas,
  getActors,
  visitorStyle,
  thirdView = () => null,
  onGrab,
  play,
  onTalk,
  enabled,
  reduce,
}) {
  const $ = (id) => document.getElementById(id);
  const chat = $("chat"),
    hint = $("greet"),
    reply = $("reply"),
    hand = handRig(scene);
  const ray = new T.Raycaster();
  let stage;
  const wheel = actionWheel(chat, close);
  const arena = duelPanel($("duel"), reset);
  let current,
    openId,
    action,
    changed = false;
  const eyes = new T.Vector3();
  const greet = encounters();
  function target() {
    if (!enabled()) return null;
    const p = thirdView();
    // The chase camera may be several metres behind the visitor, across a
    // partition. Always use the visitor's own reach and line of sight.
    if (p) eyes.set(p.x, 1.54 + p.height, p.z);
    else eyes.copy(camera.position);
    const view = {
      x: eyes.x,
      y: eyes.y,
      z: eyes.z,
      yaw: p?.yaw ?? camera.rotation.y,
      pitch: camera.rotation.x,
      third: !!p,
    };
    return aimedAt(getActors(), view, (v) =>
      hasLineOfSight(ray, house, getActors(), eyes, v),
    );
  }
  function close() {
    openId = null;
    chat.hidden = true;
    changed = true;
    canvas.focus({ preventScroll: true });
  }
  function reset() {
    if (!chat.hidden) close();
    if (current) reactFace(current.head);
    arena.close();
    stage?.clear();
    canvas.classList.remove("stunt");
    action = null;
    current = null;
    hand.visible = false;
    hint.hidden = reply.hidden = true;
    changed = true;
  }
  function canShake(v) {
    const { x, z, phase } = v.motion;
    const from = thirdView() ?? camera.position;
    const d = Math.hypot(from.x - x, from.z - z);
    return d >= 0.87 && d <= 1.32 && ["desk", "coffee", "sea"].includes(phase);
  }
  function open(holding = false, held = false) {
    if (!current || action || target()?.agent.id !== current.agent.id)
      return false;
    openId = current.agent.id;
    hint.hidden = true;

    $("partner").textContent =
      current.agent.name + " · " + labels[current.motion.phase];
    const shake = !holding && canShake(current);
    for (const button of chat.querySelectorAll(
      '[data-gesture="slap"],[data-gesture="slam"],[data-gesture="duel"],[data-gesture="carry"],[data-gesture="hug"],[data-gesture="kiss"],[data-gesture="stroke"]',
    ))
      button.disabled = holding;
    chat.querySelector('[data-gesture="shake"]').disabled = !shake;
    wheel.show(null, held);
    return true;
  }
  $("dismiss").onclick = close;
  for (const button of chat.querySelectorAll("[data-gesture]")) {
    button.onclick = () => {
      const kind = button.dataset.gesture,
        v = target();
      if (v && v.agent.id === openId && (kind !== "shake" || canShake(v))) {
        if (kind === "talk") {
          close();
          onTalk(v.agent.id);
          return;
        }
        if (kind === "carry" || kind === "hug") {
          close();
          onGrab(v, kind);
          return;
        }
        if (["slam", "duel", "kiss", "stroke"].includes(kind)) {
          const place = v.motion.at;
          const spot =
            kind === "slam"
              ? throwSpace(plan, place)
              : kind === "kiss" || kind === "stroke"
                ? {
                    x: eyes.x,
                    z: eyes.z,
                    yaw: Math.atan2(eyes.z - place.z, place.x - eyes.x),
                  }
                : null;
          if (kind === "slam" && !spot) {
            $("gestureHint").textContent = tr("附近空间不足，可以试试擂台 PK");
            return;
          }
          stage ??= stuntStage(castPool);
          stage.start(
            visitorStyle(),
            v.style,
            spot
              ? {
                  world: scene,
                  house,
                  source: v,
                  spot,
                  place,
                  visitor: eyes.clone(),
                }
              : null,
            v.agent.characterId,
          );
          if (kind === "duel") arena.open(v.agent.name, reduce.matches);
        }
        action = {
          kind,
          id: openId,
          age: 0,
          source: v,
          sound: actionSound(kind, v.agent, play),
        };
        if (kind !== "duel") {
          if (!v.agent.trial) rememberGesture(v.agent.id, kind);
          action.line = responseText(v.agent,kind);
          reply.textContent = v.agent.name + "　" + action.line;
          reply.hidden = false;
        }
      }
      close();
    };
  }
  function update(active, dt) {
    hand.visible = false;
    changed = false;
    current = active ? target() : null;
    const id = current?.agent.id;
    if (openId && openId !== id) close();
    if (action) {
      action.age += dt;
      if (
        action.id !== id ||
        action.source !== current ||
        (action.kind !== "duel" &&
          action.age >
            (action.kind === "slam"
              ? stuntDuration
              : action.kind === "kiss" || action.kind === "stroke"
                ? 2.85
                : 2.15)) ||
        (action.kind === "shake" && !canShake(current))
      ) {
        arena.close();
        stage?.clear();
        action = null;
        reply.hidden = true;
      }
    }
    if (action) action.sound(action.age);
    const performing = ["slam", "duel", "kiss", "stroke"].includes(
      action?.kind,
    );
    canvas.classList.toggle("stunt", performing);
    if (action?.kind === "kiss" || action?.kind === "stroke")
      stage.affectionFrame(
        reduce.matches ? 1.16 : action.age,
        camera.aspect,
        action.kind === "stroke",
      );
    if (action?.kind === "duel")
      stage.duelFrame(arena.update(dt), camera.aspect, reduce.matches);
    if (action?.kind === "slam") {
      const t = reduce.matches ? 3.09 : action.age;
      stage.frame(t, camera.aspect);
      const message =
        current.agent.name +
        "　" +
        (t < 1.3 ? tr("诶？等一下！") : t < 2.18 ? tr("哇啊——！") : action.line);
      if (reply.textContent !== message) reply.textContent = message;
    }
    const greeting = greet(current, dt, !reduce.matches && !action && !openId && chat.hidden);
    hint.hidden = !current || !chat.hidden || !!action;
    if (!hint.hidden) {
      const label =
        current.agent.name + " · " + (greeting?.line ?? labels[current.motion.phase]) + tr("　E 互动");
      if (hint.textContent !== label) hint.textContent = label;
    }
    for (const v of getActors()) {
      v.rise = undefined;
      v.attentive = current === v;
      const reaction = v === current ? action ?? greeting : null;
      const mood =
        v.notice === "done"
          ? "joy"
          : v.motion.phase === "coffee"
            ? "smile"
            : v.agent.blocked.length && !v.agent.work.length
              ? "worried"
              : null;
      reactFace(v.head, reaction ? expressionFor(reaction) : mood);
      if (v.turn || v === current || v.gesturing) {
        pose(
          v,
          camera,
          hand,
          reaction && !performing && !reduce.matches ? reaction : null,
          reduce.matches ? 1 : dt,
          v === current,
          thirdView(),
        );
        v.gesturing = !!reaction;
        if (!v.gesturing && Math.abs(v.turn) < 0.001) v.turn = 0;
      }
    }
  }
  return {
    update,
    reset,
    open,
    close,
    tools(buttons, held, label, key = "E") {
      $("partner").textContent = label;
      wheel.show(buttons, held, key);
    },
    wheelKey: wheel.key,
    releaseWheel: wheel.release,
    duelKey: arena.key,
    get gesture() {
      if (!action || !current || reduce.matches || !thirdView()) return null;
      return {
        kind: action.kind,
        age: action.age,
        yaw: faceAngle(thirdView(), current.motion),
      };
    },
    get stage() {
      return ["slam", "duel", "kiss", "stroke"].includes(action?.kind)
        ? stage
        : null;
    },
    get online() {
      return enabled();
    },
    get menu() {
      return !chat.hidden;
    },
    get focus() {
      return current?.agent.id;
    },
    get moving() {
      return changed || !!action;
    },
  };
}
