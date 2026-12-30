import { characters } from "./characters.js";
import { carryRig } from "./carry.js";
import { walkStep, jogStep } from "./motion.js";
import { court } from "./recreation.js";
import { activityModels } from "./activity-models.js";
import * as T from "three";
import { resetHands, reach } from "./arm-contact.js";
import { figure, shapes, animate } from "./island.js";
import { tailor } from "./sculpt.js";

import { counter, tables, ground } from "./bay.js";
const { mesh, round, oval, group } = shapes;

// Rotate around the pelvis, so the cushion supports both rigs at any angle.
function restPose(v, seat, floor, adult, recline, time, lap) {
  const { x, z, yaw, kind, height = 0.449 } = seat;
  const lounger = !kind || kind === "deck";
  const flat = recline && (kind === "bench" || kind === "sofa");
  const stretched = flat || lounger;
  const lean = flat
    ? 1.48
    : !recline
      ? 0.045
      : !kind
        ? 0.84
        : kind === "deck"
          ? 1.16
          : kind === "stool"
            ? -0.12
            : 0.21;
  const pivot = adult ? 0.665 : 0.545;
  const back = flat
    ? -0.04
    : lounger
      ? 0.12
      : kind === "sofa"
        ? -0.33
        : kind === "bench"
          ? -0.21
          : kind === "chair"
            ? -0.09
            : 0;
  const offset = back - pivot * Math.sin(lean);
  v.body.rotation.x = lean;
  v.body.position.set(
    x + Math.sin(yaw) * offset,
    floor + height + (adult ? 0.097 : 0.108) - pivot * Math.cos(lean),
    z + Math.cos(yaw) * offset,
  );
  const breath = Math.sin(time * 1.82);
  const shift = Math.sin(time * 0.78);
  const glance = Math.sin(time * 0.49) ** 3;
  const ease = stretched ? 0.35 : 1;
  v.spine.rotation.set(
    (lap ? -0.14 : 0) + 0.021 * breath + 0.032 * shift * ease,
    lap ? -0.065 : 0.091 * glance * ease,
    0.038 * shift * ease,
  );
  v.head.rotation.set(
    (stretched ? -lean * 0.24 : -lean * 0.55) +
      (lap ? -0.38 : 0) +
      0.03 * breath,
    lap ? -0.21 + 0.07 * glance : 0.26 * glance,
    0.046 * Math.sin(time * 0.93),
  );
  for (const [i, l] of v.limbs.entries()) {
    l.hip.rotation.x = (stretched ? 1.63 : 1.48) - lean;
    const forward = i ? 0.16 + 0.09 * shift : -0.08 - 0.04 * shift;
    l.knee.rotation.x = stretched ? -0.13 : -1.45 + forward;
    l.ankle.rotation.x = stretched ? -1.24 : -0.03 - forward * 0.8;
    l.shoulder.rotation.x = stretched ? (adult ? 0.055 : 0.18) : 0.39 - lean;
    l.shoulder.rotation.z = (i ? 1 : -1) * (stretched ? 0.11 : 0.14);
    l.elbow.rotation.x = stretched ? 0.17 : 1.03;
    l.wrist.rotation.x = -0.06;
  }
}

// Share garment geometry and materials, leaving the player's joints intact.
function hangOutfit(rack, v, style) {
  rack.clear();
  const omit = new Set([
    v.neck,
    v.waist,
    v.head,
    ...v.limbs.map((l) => l.wrist),
  ]);
  function garment(part) {
    const copy = part.clone(false);
    for (const child of part.children)
      if (!omit.has(child)) copy.add(garment(child));
    return copy;
  }
  const top = garment(v.spine);
  top.position.set(-0.192, 1.095, 0);
  top.scale.set(1.19, 1.36, 0.54);
  rack.add(top);
  for (const [i, leg] of v.limbs.entries()) {
    const shoe = leg.ankle.clone();
    shoe.position.set(-0.31 + i * 0.267, 0.27, 0.021);
    shoe.rotation.set(0, 0, 0);
    rack.add(shoe);
    shapes.soft(
      rack,
      style.pants,
      0.405,
      0.266 + i * 0.096,
      0,
      0.431,
      0.109,
      0.412,
    );
  }
}
export function visitorBody(scene, house, camera, play, castPool) {
  let rack;
  const root = group(scene, 0, 0, 0);
  root.visible = false;
  const activities = activityModels(root, castPool);
  const carry = carryRig(root, play, castPool);
  let regular, water, signature, wardrobe;
  function dress(style) {
    rack ??= house.getObjectByName("pool-outfit");
    const key = JSON.stringify(style);
    if (signature === key) return;
    if (regular) {
      regular.cast?.dispose();
      water.cast?.dispose();
      root.remove(regular.body, water.body);
    }
    signature = key;
    regular = figure(root, "visitor", style);
    regular.body.name = "visitor-casual";
    sunHat(regular, style);
    wardrobe = style;
    water = figure(root, "visitor", {
      ...style,
      accessory: "none",
      outfit: "swim",
      cloth: 0x159caa,
      pants: 0x22486b,
    });
    water.body.name = "visitor-swim";
    for (const v of [regular, water]) {
      v.agent = {
        work: [],
        blocked: [],
        characterId: v === water ? "sport" : "lan",
      };
      v.performer = true;
      v.motion = { stand: 1, stride: 0 };
    }
  }
  const cup = group(root, 0, 0, 0);
  mesh(
    cup,
    new T.CylinderGeometry(0.097, 0.07, 0.23, 32),
    0xfff4df,
    0,
    0.115,
    0,
    1,
    1,
    1,
  );
  mesh(cup, round, 0x158c80, 0, 0.115, 0, 0.182, 0.111, 0.182);
  mesh(cup, round, 0xfffaf0, 0, 0.224, 0, 0.21, 0.022, 0.21);
  mesh(cup, round, 0x753b22, 0, 0.238, 0, 0.181, 0.008, 0.181);
  for (let i = -1; i <= 1; i++) {
    oval(
      cup,
      0xf8ce8d,
      0,
      0.243,
      i * 0.029,
      0.11 - Math.abs(i) * 0.044,
      0.004,
      0.03,
    );
  }
  const ray = new T.Raycaster(),
    back = new T.Vector3(),
    target = new T.Vector3();
  let lastX,
    lastZ,
    facing,
    zoom = 3.08,
    previousCup,
    transfer = 0;
  const origin = new T.Vector3();
  function render(p, visit, third, t, dt, reduce) {
    root.visible = true;
    const bed = visit.seat;
    const a = visit.sports.activity;
    const swimming = a?.type === "pool";
    if (rack) {
      const style = castPool?.() ? characters.lan.style : wardrobe;
      if (swimming && rack.userData.style !== style) {
        // Use the corresponding folded outfit even after a poolside switch.
        const dressed =
          style === wardrobe
            ? regular
            : figure(new T.Group(), "visitor", style);
        hangOutfit(rack, dressed, style);
        rack.userData.style = style;
      }
      rack.visible = swimming;
    }
    water.body.visible = swimming || a?.type === "shower" || !!a?.game;
    regular.body.visible = !water.body.visible;
    const v = water.body.visible ? water : regular;
    resetHands(v);
    const base = a?.position ?? bed ?? p;
    const y = ground(base.z, base.x) + (bed ? 0 : p.height);
    const d = Math.hypot(base.x - lastX, base.z - lastZ);
    const walking = !bed && (!a || a.game) && d > 0.0001 && d < 0.85;
    if (carry.active?.landing) {
      const { time, point } = carry.active.landing;
      const delta = point.yaw + Math.PI - facing;
      facing +=
        Math.atan2(Math.sin(delta), Math.cos(delta)) *
        T.MathUtils.smoothstep(time, 0, 0.42);
    } else if (
      carry.active?.origin &&
      carry.active.age < 0.55 &&
      !carry.active.flight
    ) {
      const origin = carry.active.origin.position;
      const turn = Math.atan2(p.x - origin.x, p.z - origin.z) - facing;
      facing +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) *
        (reduce ? 1 : 1 - Math.exp(-dt * 14));
    } else if (visit.gesture) facing = visit.gesture.yaw;
    else if (carry.active?.flight) facing = p.yaw;
    else if (bed) facing = bed.yaw;
    else if (a?.game) facing = court.yaw;
    else if (a?.type === "fishing") facing = Math.PI / 2;
    else if (!third || a || facing === undefined) facing = p.yaw;
    else if (walking) {
      const dir = Math.atan2(lastX - base.x, lastZ - base.z);
      const delta = dir - facing;
      facing +=
        Math.atan2(Math.sin(delta), Math.cos(delta)) *
        (reduce ? 1 : 1 - Math.exp(-dt * 17));
    }
    // Locked cameras (especially the court) can move sideways or backwards.
    // Project the actual displacement into the avatar's facing direction.
    const dx = walking ? (base.x - lastX) / d : 0;
    const dz = walking ? (base.z - lastZ) / d : 0;
    lastX = base.x;
    lastZ = base.z;
    const jog = walking && dt > 0 && d / dt > 2.15;
    const stride = walking
      ? (v.motion.stride * (jog ? jogStep : walkStep)) /
          (v.motion.jog ? jogStep : walkStep) +
        d
      : 0;
    Object.assign(v.motion, {
      ...base,
      yaw: facing,
      forward: walking ? -dx * Math.sin(facing) - dz * Math.cos(facing) : 1,
      sideways: dx * Math.cos(facing) - dz * Math.sin(facing),
      phase: walking ? "walk" : "stand",
      stride,
      jog,
    });
    v.body.rotation.set(0, facing, 0, "YXZ");
    v.limbs[0].shoulder.rotation.z = -0.18;
    animate(v, reduce ? 1 : t, reduce ? 0 : dt);
    v.body.position.y += y;
    if (a?.type === "shower") {
      v.body.position.y += 0.06;
      if (third) v.body.rotation.y = -Math.PI / 2 + 0.22;
    }
    // Move the torso behind the eyes when looking down. The camera stays on
    // the walkable side of walls even at the edge of the collision margin.
    if (!third && !bed && !a) {
      const lean = T.MathUtils.smoothstep(-p.pitch, 0.48, 1.45);
      v.body.translateZ(0.355 * lean);
      for (const limb of v.limbs) {
        limb.shoulder.rotation.x += 0.13 * lean;
      }
    }
    // The adult rig's collar is at the old eye height. Keep the body
    // behind the view without moving the camera through nearby walls.
    if (!third && !a?.game && castPool?.())
      v.body.translateZ(swimming ? 0.11 : 0.21);
    if (!a && !bed && p.height > 0) {
      v.limbs.forEach((leg, i) => {
        leg.hip.rotation.x = i ? 0.36 : 0.78;
        leg.knee.rotation.x = i ? -0.86 : -0.61;
        leg.ankle.rotation.x = -0.15;
        leg.shoulder.rotation.x = i ? 0.34 : 1.22;
      });
    }
    const drink = visit.advance(dt);
    const adult = !!castPool?.();
    v.busyArms = !!(carry.active || a?.game || visit.pet?.held);
    v.cupHeld = visit.cup === "hand";
    cup.scale.setScalar(adult ? 0.73 : 1);
    cup.visible = visit.cup !== "bag";
    if (previousCup === "bag" || !cup.visible) transfer = 0;
    else if (
      previousCup !== undefined &&
      previousCup !== visit.cup &&
      !reduce
    ) {
      origin.copy(cup.position);
      transfer = 0.33;
    }
    previousCup = visit.cup;
    v.resting = !!bed;
    const lap = bed && visit.pet?.held;
    const restTime = reduce ? 0 : t;
    if (bed) restPose(v, bed, y, adult, visit.reclined, restTime, lap);
    const arm = v.limbs[1];
    if (visit.cup === "hand") {
      const sip = reduce ? 0 : drink;
      arm.shoulder.rotation.z = (bed ? 0.44 : 0.26) - sip * (bed ? 0.58 : 0.41);
      arm.shoulder.rotation.x = 1.27 - v.body.rotation.x + sip * 0.4;
      if (adult && !bed) arm.shoulder.rotation.x -= 0.24 * (1 - sip);
      arm.elbow.rotation.x = 1.02 + 0.43 * sip;
      arm.wrist.rotation.x =
        -v.body.rotation.x -
        v.spine.rotation.x -
        arm.shoulder.rotation.x -
        arm.elbow.rotation.x;
      arm.wrist.localToWorld(cup.position.set(-0.106, -0.123, -0.072));
      cup.rotation.set(0, facing, 0, "YXZ");
      cup.rotation.x = sip * 0.51;
    } else {
      arm.shoulder.rotation.z = 0.18;
      if (cup.visible)
        cup.position.copy(
          visit.cup === "counter" ? counter : tables[visit.cup],
        );
      cup.rotation.set(0, 0, 0);
    }
    v.offset = swimming ? -0.34 : undefined;
    const sample = () => castPool?.()?.present(v, t);
    activities(visit.sports, v, dt, sample);
    if (visit.gesture) {
      const { kind, age } = visit.gesture,
        arm = v.limbs[1];
      const w =
        T.MathUtils.smoothstep(age, 0, 0.32) *
        (1 - T.MathUtils.smoothstep(age, 1.44, 1.94));
      arm.shoulder.rotation.x =
        (kind === "shake" ? 1.38 : kind === "slap" ? 1.52 : 0.68) * w;
      arm.shoulder.rotation.z =
        0.18 +
        w *
          (kind === "wave"
            ? 1.05
            : kind === "slap"
              ? Math.cos(age * 6) * 0.95
              : -0.36);
      arm.elbow.rotation.x =
        (kind === "shake" ? 0.29 + 0.15 * Math.sin(age * 11) : 1.13) * w;
      v.busyArms = true;
    }
    carry.render(v, p, reduce, y);
    visit.pet?.pose(v);
    if (a?.type !== "fishing") sample();
    carry.support(v);
    if (bed && !visit.reclined && !lap) {
      // Keep each palm on its thigh while the upper body shifts.
      for (const side of [0, 1]) {
        if (side && v.cupHeld) continue;
        const slide = 0.033 * Math.sin(restTime * 0.77 + side * 2.5);
        const wrist = new T.Vector3(
          side ? 0.115 : -0.12,
          adult ? 0.81 : 0.689,
          (side ? -0.25 : -0.206) + slide,
        );
        reach(v, side, v.body.localToWorld(wrist));
      }
    }
    visit.pet?.touch(v);
    if (v.cast && bed && !visit.reclined) {
      for (const [i, hand] of v.cast.hands.entries()) {
        if (i && v.cupHeld) continue;
        const side = i ? 1 : -1;
        const palm = new T.Quaternion().setFromEuler(
          new T.Euler(-0.2, side * (lap ? 2.55 : 1.86), 0),
        );
        hand.quaternion
          .copy(hand.parent.getWorldQuaternion(new T.Quaternion()).invert())
          .multiply(v.body.quaternion)
          .multiply(palm);
      }
    }
    if (v.cast && visit.cup === "hand") {
      v.cast.hands[1].getWorldPosition(cup.position);
      cup.position.add(
        target
          .set(-0.053, -0.073, -0.038)
          .applyAxisAngle(T.Object3D.DEFAULT_UP, facing),
      );
    }
    if (transfer > 0) {
      transfer = Math.max(0, transfer - dt);
      const progress = T.MathUtils.smoothstep(transfer, 0, 0.33);
      cup.position.lerp(origin, progress);
      cup.position.y += 0.12 * Math.sin(progress * Math.PI);
    }
    v.head.visible = third;
    v.cast?.firstPerson(!third && !a?.game);
    if (a?.game) {
      v.head.visible = true;
      camera.position.set(
        Math.max(6.85, 3.45 + 4.6 / camera.aspect),
        4.35,
        court.z + 0.58,
      );
      camera.lookAt(0, 0.72, court.z);
      return;
    }
    const eye = new T.Vector3(
      base.x,
      swimming ? 0.57 : y + (bed ? 1.36 : v.cast ? 1.65 : 1.55),
      base.z,
    );
    if (swimming) {
      eye.x -= 0.47 * Math.sin(p.yaw);
      eye.z -= 0.47 * Math.cos(p.yaw);
    }
    if (bed) {
      (v.cast?.head ?? v.head).getWorldPosition(eye);
      eye.add(
        new T.Vector3(
          0,
          lap ? 0.19 : 0.12,
          lap ? -0.093 : -0.14,
        ).applyQuaternion(v.body.quaternion),
      );
    }
    camera.position.copy(eye);
    camera.rotation.set(p.pitch, p.yaw, 0, "YXZ");
    if (!third) return;
    const angle = T.MathUtils.clamp(
      p.pitch + (bed ? 0.04 : swimming ? -0.39 : -0.18),
      -1.2,
      swimming ? -0.19 : 0.12,
    );
    // From the open side of the chair, the umbrella frames the villa.
    const yaw =
      p.yaw +
      (carry.active?.flight ? 0.64 : 0) +
      (bed ? (bed.x < 0 ? 2.36 : -2.36) : 0);
    target.set(
      base.x,
      carry.active
        ? y + 1.42
        : swimming
          ? 0.42
          : y + (bed ? (bed.height ?? 0.449) + 0.36 : 1.06),
      base.z,
    );
    if (carry.active?.flight) {
      const pool = carry.active.flight.pool;
      target.lerp(new T.Vector3(pool.x, 1.69, pool.z), 0.5);
    }
    camera.rotation.set(angle, yaw, 0, "YXZ");
    back.set(0, 0, 1).applyQuaternion(camera.quaternion);
    ray.set(target, back);
    const range = carry.active
      ? Math.max(
          zoom,
          carry.active.flight ? Math.max(4.64, 3.42 / camera.aspect) : 3.69,
        )
      : zoom;
    ray.far = range + 0.18;
    const hits = ray.intersectObject(house, true);
    const distance = Math.max(
      0.25,
      Math.min(range, (hits[0]?.distance ?? Infinity) - 0.18),
    );
    if (distance < 0.83) {
      v.head.visible = false;
      v.cast?.firstPerson(true);
      camera.rotation.set(p.pitch, p.yaw, 0, "YXZ");
    } else camera.position.copy(target).addScaledVector(back, distance);
  }
  return {
    root,
    carry,
    dress,
    render,
    hide() {
      root.visible = false;
    },
    reset() {
      if (rack) rack.visible = false;
      facing = undefined;
      previousCup = undefined;
      transfer = 0;
      lastX = lastZ = undefined;
    },
    zoom(delta) {
      zoom = T.MathUtils.clamp(zoom + delta * 0.003, 2.1, 5.8);
    },
  };
}

// A single profiled shell. The back edge sits lower than the front so the
// brim follows the nape without hiding the eyebrows in the front view.
export function sunHat(v, style) {
  if (style.accessory !== "straw") return;
  const bob = style.cut === "bob",
    curl = style.cut === "curl";
  const hat = group(v.head, 0, curl ? 0.236 : 0.218, 0.013);
  hat.rotation.x = 0.109;
  hat.scale.set(bob ? 1.052 : curl ? 1.034 : 1, 1, curl ? 1.036 : 1);

  tailor(
    hat,
    0xe7af60,
    [
      [-0.018, 0.353, 0.333, 0, 0, 0.61],
      [-0.026, 0.469, 0.425, 0, 0, 0.78],
      [-0.049, 0.552, 0.511, 0, 0.004, 0.86],
      [-0.059, 0.589, 0.557, 0, 0.006, 0.91],
      [-0.052, 0.604, 0.568, 0, 0.006],
      [-0.036, 0.604, 0.568, 0, 0.006],
      [-0.029, 0.594, 0.558, 0, 0.006],
      [-0.013, 0.541, 0.501, 0, 0.003],
      [0.012, 0.465, 0.43],
      [0.032, 0.447, 0.423],
      [0.159, 0.42, 0.394],
      [0.222, 0.38, 0.357],
      [0.262, 0.33, 0.31],
      [0.284, 0.259, 0.248],
      [0.294, 0.14, 0.128],
      [0.297, 0.001],
    ],
    4,
  );
  tailor(hat, 0xcf572d, [
    [0.015, 0.446, 0.423],
    [0.02, 0.456, 0.431],
    [0.031, 0.458, 0.432],
    [0.099, 0.443, 0.414],
    [0.109, 0.44, 0.412],
    [0.111, 0.428, 0.402],
  ]);
  for (let i = 0; i < 5; i++) {
    const y = 0.129 + i * 0.025,
      w = 0.432 - i * 0.009 - i * i * 0.0013;
    tailor(hat, 0xe0a254, [
      [y, w, w - 0.024],
      [y + 0.005, w - 0.001, w - 0.025],
    ]);
  }
  const knot = group(hat, 0.192, 0.064, 0.387);
  knot.rotation.y = 0.48;
  for (const s of [-1, 1]) {
    oval(knot, 0xe06a36, s * 0.062, 0.009, 0, 0.136, 0.078, 0.047).rotation.z =
      s * 0.24;
  }
  oval(knot, 0xf1914a, 0, 0, 0.012, 0.068, 0.074, 0.054);
}
