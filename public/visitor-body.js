import * as T from "three";
import { figure, shapes, animate } from "./island.js";
import { tailor } from "./sculpt.js";

import { counter, tables, lounges, ground, beachY } from "./bay.js";
const { mesh, round, oval, group } = shapes;

export function visitorBody(scene, house, camera) {
  const root = group(scene, 0, 0, 0);
  root.visible = false;
  let v, signature;
  function dress(style) {
    const key = JSON.stringify(style);
    if (signature === key) return;
    if (v) root.remove(v.body);
    signature = key;
    v = figure(root, "visitor", style);
    v.agent = { work: [], blocked: [] };
    v.motion = { stand: 1, stride: 0 };
    sunHat(v, style);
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
    const bed = lounges[visit.bed];
    const base = bed ?? p;
    const y = bed ? beachY : ground(p.z) + p.height;
    const d = Math.hypot(base.x - lastX, base.z - lastZ);
    const walking = !bed && d > 0.0001 && d < 0.7;
    if (!third || walking || facing === undefined || bed)
      facing = bed ? bed.yaw : p.yaw;
    lastX = base.x;
    lastZ = base.z;
    const stride = walking ? v.motion.stride + d : 0;
    Object.assign(v.motion, {
      ...base,
      yaw: facing,
      phase: walking ? "walk" : "stand",
      stride,
    });
    animate(v, reduce ? 1 : t, reduce ? 0 : dt);
    v.body.position.y += y;
    // Move the torso behind the eyes when looking down. The camera stays on
    // the walkable side of walls even at the edge of the collision margin.
    if (!third && !bed) {
      const lean = T.MathUtils.smoothstep(-p.pitch, 0.48, 1.45);
      v.body.translateZ(0.355 * lean);
      for (const limb of v.limbs) {
        limb.shoulder.rotation.x += 0.13 * lean;
      }
    }
    v.spine.rotation.x = bed ? 0.79 : 0;
    v.head.rotation.x = bed ? -0.41 : 0;
    const drink = visit.advance(dt);
    if (bed) {
      v.body.position.y = y + 0.04;
      for (const limb of v.limbs) {
        limb.hip.rotation.x = 1.7;
        limb.knee.rotation.x = -0.24;
        limb.ankle.rotation.x = -1.22;
        limb.shoulder.rotation.x = 0.44;
        limb.elbow.rotation.x = 0.17;
      }
    }
    if (previousCup !== undefined && previousCup !== visit.cup && !reduce) {
      origin.copy(cup.position);
      transfer = 0.33;
    }
    previousCup = visit.cup;
    const arm = v.limbs[1];
    if (visit.cup === "hand") {
      const sip = reduce ? 0 : drink;
      arm.shoulder.rotation.z = (bed ? 0.44 : 0.26) - sip * (bed ? 0.58 : 0.41);
      arm.shoulder.rotation.x = (bed ? 0.41 : 1.27) + sip * 0.4;
      arm.elbow.rotation.x = 1.02 + 0.43 * sip;
      arm.wrist.rotation.x =
        -v.spine.rotation.x - arm.shoulder.rotation.x - arm.elbow.rotation.x;
      arm.wrist.localToWorld(cup.position.set(-0.106, -0.123, -0.072));
      cup.rotation.set(0, facing, 0, "YXZ");
      cup.rotation.x = sip * 0.51;
    } else {
      arm.shoulder.rotation.z = 0.18;
      cup.position.copy(visit.cup === "counter" ? counter : tables[visit.cup]);
      cup.rotation.set(0, 0, 0);
    }
    if (transfer > 0) {
      transfer = Math.max(0, transfer - dt);
      const progress = T.MathUtils.smoothstep(transfer, 0, 0.33);
      cup.position.lerp(origin, progress);
      cup.position.y += 0.12 * Math.sin(progress * Math.PI);
    }
    const eye = new T.Vector3(base.x, y + (bed ? 1.36 : 1.55), base.z);
    if (bed)
      eye.add(
        new T.Vector3(0, 0, 0.36).applyAxisAngle(
          T.Object3D.DEFAULT_UP,
          bed.yaw,
        ),
      );
    camera.position.copy(eye);
    camera.rotation.set(p.pitch, p.yaw, 0, "YXZ");
    v.head.visible = third;
    if (!third) return;
    const angle = T.MathUtils.clamp(p.pitch + (bed ? 0.04 : -0.18), -1.2, 0.12);
    // From the open side of the chair, the umbrella frames the villa.
    const yaw = p.yaw + (bed ? (bed.x < 0 ? 2.36 : -2.36) : 0);
    target.set(base.x, y + (bed ? 0.78 : 1.06), base.z);
    camera.rotation.set(angle, yaw, 0, "YXZ");
    back.set(0, 0, 1).applyQuaternion(camera.quaternion);
    ray.set(target, back);
    ray.far = zoom + 0.18;
    const hits = ray.intersectObject(house, true);
    const distance = Math.max(
      0.25,
      Math.min(zoom, (hits[0]?.distance ?? Infinity) - 0.18),
    );
    if (distance < 0.83) {
      v.head.visible = false;
      camera.rotation.set(p.pitch, p.yaw, 0, "YXZ");
    } else camera.position.copy(target).addScaledVector(back, distance);
  }
  return {
    dress,
    render,
    hide() {
      root.visible = false;
    },
    reset() {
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
