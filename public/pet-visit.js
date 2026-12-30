import { tr } from "./i18n.js";
import * as T from "three";
import { reach } from "./arm-contact.js";
import { ground, relative } from "./bay.js";
import { shapes } from "./island.js";

const names = { cat: tr("橘猫"), dog: tr("小狗"), lizard: tr("蜥蜴") };
const hint = () => document.getElementById("animalHint");
export function petVisit(scene, plan, camera, play) {
  let animals,
    near,
    pet,
    action,
    age = 0,
    jumpHeight = 0,
    held = false;
  const pos = new T.Vector3();
  const start = new T.Vector3();
  const step = T.MathUtils.smoothstep;
  const treat = shapes.group(scene, 0, 0, 0);
  treat.visible = false;
  shapes.oval(treat, 0xffbc68, 0, 0, 0, 0.12, 0.08, 0.08);
  for (const side of [-1, 1])
    shapes.oval(treat, 0xffde99, side * 0.065, 0, 0, 0.05, 0.105, 0.088);
  let originalScale;
  function onLap(active) {
    if (active && !originalScale) {
      originalScale = pet.scale.clone();
      // Tuck the full-size walking silhouette down into a curled lap pose.
      pet.scale.multiplyScalar(pet.userData.animal === "lizard" ? 0.87 : 0.67);
    } else if (!active && originalScale) {
      pet.scale.copy(originalScale);
      originalScale = null;
    }
    pet.userData.lap = active;
  }
  function release() {
    if (pet) {
      delete pet.userData.handled;
      onLap(false);
      delete pet.userData.lap;
      pet.rotation.x = pet.rotation.z = 0;
      pet.userData.attentionUntil = performance.now() + 1200;
    }
    pet = action = near = null;
    jumpHeight = 0;
    held = treat.visible = false;
  }
  function touchable(o, p) {
    if (!o.visible || o.scale.x < 0.42) return false;
    const dx = o.position.x - p.x,
      dz = o.position.z - p.z,
      d = Math.hypot(dx, dz);
    return (
      d < 1.96 &&
      (d < 0.7 || -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw) > d * 0.32) &&
      plan.clear(p, o.position)
    );
  }
  function show(p, menu, can, third, dt) {
    animals ??= Object.keys(names)
      .map((key) => scene.getObjectByName(key))
      .filter(Boolean);
    if (action === "menu" && !menu) {
      if (held) action = "hug";
      else release();
    }
    if (action && action !== "menu") {
      age += dt;
      if (age > 1.65 && !held) release();
      else if (age > 1.65) action = "hug";
    }
    near = can ? animals.find((o) => touchable(o, p)) : null;
    const target = pet ?? near;
    const button = hint();
    button.hidden = !target || menu;
    if (!target) return;
    const kind = target.userData.animal;
    const label =
      names[kind] +
      " · " +
      (action === "feed"
        ? tr("好吃！ ♥")
        : action === "pet"
          ? tr("好舒服 ♥")
          : held
            ? pet.userData.lap
              ? tr("趴在腿上　长按 E 互动")
              : tr("抱着走　长按 E 互动")
            : tr("互动　E"));
    if (button.textContent !== label) button.textContent = label;
    if (!pet) return;
    if (held && !pet.userData.lap) {
      if (third) {
        pos.set(0, 0.63, -0.39);
        carrier.localToWorld(pos);
        pet.rotation.set(0, carrier.rotation.y + 1.28, 0);
      } else {
        // Anchor the pet in camera space, including pitch, so looking down
        // doesn't push its face below the screen.
        const lift = kind === "lizard" ? 0.405 : 0.27 + 0.46 * pet.scale.x;
        pos
          .set(-0.083, -lift, -1.04)
          .applyQuaternion(camera.quaternion)
          .add(camera.position);
        pet.quaternion.copy(camera.quaternion);
        pet.rotateY(2.32);
        pet.rotateX(0.21);
      }
      // Smooth the pickup and turns, never the shared vertical jump.
      const height = p.height ?? 0;
      pet.position.y += height - jumpHeight;
      jumpHeight = height;
      pet.position.lerp(pos, 1 - Math.exp(-dt * 14));
      pet.rotateZ(0.046 * Math.sin(age * 4));
    } else if (!held) {
      const turn =
        Math.atan2(pet.position.x - p.x, pet.position.z - p.z) - pet.rotation.y;
      pet.rotation.y +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 12));
      if (action === "pet" || action === "feed") {
        const d = Math.hypot(p.x - start.x, p.z - start.z);
        if (d > 2.18) return release();
        const distance = kind === "lizard" ? 0.87 : 0.99;
        const move = 1 - distance / Math.max(d, 0.01);
        const point = {
          x: start.x + (p.x - start.x) * move,
          z: start.z + (p.z - start.z) * move,
        };
        if (d > 0.01 && plan.clear(start, point)) {
          pos.set(point.x, ground(point.z, point.x), point.z);
          pet.position.lerpVectors(start, pos, step(age, 0, 0.46));
        }
      }
    }
    treat.visible = action === "feed" && age < 1.22;
    if (treat.visible) {
      pos.set(0, kind === "lizard" ? 0.135 : 0.43, -0.52);
      pet.localToWorld(pos);
      treat.position.copy(pos);
      treat.position.y += 0.33 * Math.max(0, 1 - age * 2);
    }
  }
  function drop(p) {
    if (!held) return;
    const q =
      [-0.86, -0.48, 0]
        .map((d) => relative(p, 0, d))
        .find((q) => plan.clear(p, q)) ?? p;
    pet.position.set(q.x, ground(q.z, q.x), q.z);
    pet.userData.restUntil = performance.now() + 2500;
    release();
  }
  function stroke() {
    if (!pet || (action === "pet" && age < 1.2)) return false;
    play(pet.userData.animal);
    start.copy(pet.position);
    action = "pet";
    age = 0;
    pet.userData.fedUntil = performance.now() + 1550;
    return true;
  }
  function options(p, selected = pet ?? near) {
    if (
      !selected ||
      !names[selected.userData.animal] ||
      (held && selected !== pet) ||
      (!held && !touchable(selected, p))
    )
      return;
    if (pet && selected !== pet) release();
    pet = selected;
    pet.userData.handled = true;
    action = "menu";
    const button = (id, textContent) => ({
      id,
      textContent,
      click() {
        if (!pet) return;
        if (id === "pet") return stroke();
        play(pet.userData.animal);
        if (id === "drop") return drop(p);
        if (id === "lift") held = true;
        start.copy(pet.position);
        action = id;
        age = 0;
        pet.userData.fedUntil = performance.now() + 1550;
      },
    });
    return {
      name: names[pet.userData.animal],
      buttons: [
        button("pet", tr("抚摸")),
        held ? button("drop", tr("放下")) : button("lift", tr("抱起")),
        button("feed", tr("喂食")),
      ],
    };
  }
  let carrier;
  function pose(v) {
    carrier = v.body;
    if (!pet || (!held && action === "menu")) return;
    onLap(held && v.resting);
    if (pet.userData.lap) {
      jumpHeight = 0;
      // Use the actual lap in both views. Aim the head toward the right hand.
      pos.set(
        0,
        (v.cast ? 0.77 : 0.65) - 0.045 * pet.scale.x,
        v.cast ? -0.29 : -0.31,
      );
      pet.position.copy(carrier.localToWorld(pos));
      pet.rotation.set(0, carrier.rotation.y - 1.24, 0);
      return;
    }
    const bend = held
      ? step(age, 0, 0.32)
      : step(age, 0, 0.49) * (1 - step(age, 1.18, 1.65));
    if (!held) {
      const here = carrier.getWorldPosition(new T.Vector3());
      const yaw =
        Math.atan2(here.x - pet.position.x, here.z - pet.position.z) -
        carrier.rotation.y;
      carrier.rotation.y += Math.atan2(Math.sin(yaw), Math.cos(yaw)) * bend;
      const low = pet.userData.animal === "lizard";
      const knee = (low ? 1.12 : 0.86) * bend;
      v.spine.rotation.x = -(low ? 1.01 : 0.73) * bend;
      v.head.rotation.x = -0.11 * bend;
      v.body.position.y -= (v.cast ? 0.81 : 0.55) * (1 - Math.cos(knee));
      for (const leg of v.limbs) {
        leg.hip.rotation.x = knee;
        leg.knee.rotation.x = -2 * knee;
        leg.ankle.rotation.x = knee;
      }
    }
    for (const [i, arm] of v.limbs.entries()) {
      if (!held && !i) continue;
      arm.shoulder.rotation.x = held ? 0.61 : 0.95 * bend;
      arm.shoulder.rotation.z = (i ? 1 : -1) * (0.18 - 0.32 * bend);
      arm.elbow.rotation.x = held ? 0.89 : 0.42 * bend;
    }
  }
  function touch(v) {
    if (!pet) return;
    const lap = pet.userData.lap;
    if (lap) {
      const support = pet.localToWorld(new T.Vector3(0.13, 0.17, 0.29));
      reach(v, 0, support);
    } else if (action !== "pet") return;
    const head = pet.getObjectByName("pet-head");
    if (!head) return;
    const weight =
      action === "pet"
        ? step(age, 0.08, 0.41) * (1 - step(age, 1.23, 1.62))
        : 0;
    const stroke = Math.cos((age - 0.41) * 10.4);
    const crown = pet.userData.animal === "lizard" ? 0.102 : 0.196;
    const point = head.localToWorld(
      new T.Vector3(
        -0.025,
        crown + 0.04 + 0.014 * stroke,
        -0.045 + 0.1 * stroke,
      ),
    );
    if (lap) {
      // The VRM palm extends inward from the wrist. Keep the fingers on the crown.
      if (v.cast)
        point.add(
          new T.Vector3(0.075, -0.017, 0.028).applyQuaternion(
            carrier.quaternion,
          ),
        );
      const back = pet.localToWorld(
        new T.Vector3(
          0.075,
          pet.userData.animal === "lizard" ? 0.2 : 0.395,
          -0.019,
        ),
      );
      reach(v, 1, back.lerp(point, weight));
    } else reach(v, 1, point, weight);
  }
  return {
    show,
    pose,
    touch,
    stroke,
    drop,
    release,
    options,
    get held() {
      return held;
    },
    get active() {
      return !!pet;
    },
    get nearby() {
      return !!(near || pet);
    },
  };
}
