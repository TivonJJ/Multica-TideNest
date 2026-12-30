import { affection } from "./affection.js";
import * as T from "three";
import { shapes, figure, animate } from "./island.js";
import { ground, relative } from "./bay.js";
import { nearestPool } from "./recreation.js";
import { reactFace } from "./face.js";
const { group, oval } = shapes;
const { smoothstep: step, lerp } = T.MathUtils;

// The live actor is never reparented. One temporary rig keeps its outfit throughout the throw.
export function carryRig(parent, play, castPool) {
  const root = group(parent, 0, 0, 0);
  root.visible = false;
  const spray = group(root, 0, 0, 0);
  const drops = Array.from({ length: 30 }, (_, i) =>
    oval(spray, i % 2 ? 0xeaffff : 0x85ebff, 0, 0, 0, 0.091, 0.21, 0.092),
  );
  let held;
  function grab(v, kind = "carry") {
    if (held) return;
    const cast = group(root, 0, 0, 0);
    const { style, agent } = v;
    const guest = figure(cast, agent.id, style);
    guest.motion = { x: 0, z: 0, yaw: 0, phase: "stand", stand: 1, stride: 0 };
    guest.agent = { work: [], blocked: [], characterId: agent.characterId };
    guest.performer = true;
    held = {
      kind,
      response: affection(agent.characterId),
      id: agent.id,
      name: agent.name,
      guest,
      cast,
      age: 0,
    };
  }
  function release() {
    if (!held) return;
    held.guest.cast?.dispose();
    root.remove(held.cast);
    root.visible = false;
    held = null;
  }
  function lower(p, plan, actors = []) {
    if (!held || held.landing || held.flight) return;
    // Prefer the visible side of the visitor, even after walking backwards.
    const choices = [
      [0.81, -0.69],
      [-0.81, -0.69],
      [0.85, 0],
      [-0.85, 0],
      [0.52, -0.49],
      [-0.52, -0.49],
      [0, -0.86],
      [0.56, 0.31],
      [-0.56, 0.31],
      [0, 0.61],
    ];
    const free = choices
      .map(([x, z]) => relative(p, x, z))
      .filter((q) => plan.clear(p, q));
    const q =
      free.find((q) =>
        actors.every(
          (v) =>
            v.agent.id === held.id ||
            Math.hypot(v.motion.x - q.x, v.motion.z - q.z) > 0.66,
        ),
      ) ??
      free[0] ??
      p;
    const yaw = Math.atan2(q.x - p.x, q.z - p.z);
    held.landing = { time: 0, point: { x: q.x, z: q.z, yaw } };
  }
  function toss(p) {
    const pool = nearestPool(p);
    if (!held || held.kind === "hug" || held.landing || held.flight || !pool)
      return false;
    const yaw = Math.atan2(p.x - pool.x, p.z - pool.z);
    held.flight = { pool, time: 0, yaw };
    return true;
  }
  function advance(p, dt) {
    if (!held) return;
    held.age += dt;
    if (held.landing) {
      held.landing.time += dt;
      if (held.landing.time >= 0.65) {
        const result = { id: held.id, point: held.landing.point };
        release();
        return result;
      }
      return;
    }
    const flight = held.flight;
    if (!flight) return;
    flight.time += dt;
    p.yaw = flight.yaw;
    p.pitch = -0.29;
    if (flight.time >= 1.21 && !flight.splashed) {
      flight.splashed = true;
      play("swim");
    }
    if (flight.time >= 2.94) {
      const result = {
        id: held.id,
        point: { x: p.x, z: p.z, yaw: flight.yaw + Math.PI },
      };
      release();
      return result;
    }
  }
  function render(v, p, reduce) {
    if (!held) return;
    root.visible = true;
    const { guest: actor, age, flight } = held;
    const t = flight?.time ?? 0;
    const lift = reduce ? 1 : step(age, 0, 0.46);
    const u = reduce
      ? Number(t >= 1.21)
      : T.MathUtils.clamp((t - 0.36) / 0.97, 0, 1);
    const wet = t >= 1.21;
    const pool = flight?.pool ?? p;
    const spin = reduce ? 0 : Math.sin(age * 9);
    const arc = 4 * u * (1 - u);
    const y = ground(p.z, p.x);
    const height =
      lerp(y + 1.03 + 1.16 * lift, -0.24, u) + arc * 1.69 + 0.032 * spin;
    root.position.set(lerp(p.x, pool.x, u), 0, lerp(p.z, pool.z, u));
    root.rotation.y = flight?.yaw ?? v.motion.yaw;
    const arm = lift * (1 - step(t, 0.26, 0.77));
    v.limbs.forEach((l, i) => {
      l.shoulder.rotation.x = lerp(
        l.shoulder.rotation.x,
        2.76 - 0.89 * step(t, 0.17, 0.47),
        arm,
      );
      l.shoulder.rotation.z = (i ? 1 : -1) * (0.18 + 0.29 * arm);
      l.elbow.rotation.x = lerp(l.elbow.rotation.x, 0.36, arm);
    });
    animate(actor, age, 0);
    const angle = (-Math.PI / 2 + 0.075 * spin) * (1 - step(u, 0.26, 0.94));
    actor.body.rotation.set(0, Math.PI, angle, "ZXY");
    actor.body.position.set(
      -0.16 * (1 - u) + 0.545 * Math.sin(angle),
      height - 0.545 * Math.cos(angle),
      -0.66 * (1 - lift),
    );
    reactFace(
      actor.head,
      wet ? "wink" : t > 0 || age < 0.68 ? "shock" : "worried",
    );
    actor.limbs.forEach((l, i) => {
      const kick = reduce ? 0 : Math.sin(age * 11 + i * Math.PI);
      l.hip.rotation.x = 0.33 + 0.51 * kick;
      l.knee.rotation.x = -0.61 + 0.42 * kick;
      l.shoulder.rotation.z = (i ? 1 : -1) * (1.15 + 0.38 * kick);
      l.shoulder.rotation.x = 1.03 + 0.9 * kick;
      l.elbow.rotation.x = 0.65;
    });
    if (held.kind === "hug") {
      const { response } = held;
      const bob = reduce ? 0 : Math.sin(3 * age) * 0.018;
      // Support the back with one forearm and the knees with the other.
      actor.body.rotation.set(0, -1.57, 0.61 + 0.07 * lift, "ZXY");
      actor.body.position.set(
        0.05 + 0.49 * lift,
        y + 0.37 + 0.14 * lift + bob,
        -0.48,
      );
      actor.spine.rotation.x = 0.04;
      actor.head.rotation.z = response.tilt;
      actor.head.rotation.y = -0.83;
      actor.head.rotation.x = response.nod ? bob * 4 : -0.11;
      reactFace(actor.head, age < response.delay ? "shock" : response.mood);
      for (const [i, l] of actor.limbs.entries()) {
        l.hip.rotation.x = 1.04;
        l.knee.rotation.x = -1.12 + (i ? 1 : -1) * (0.11 + bob * 3);
        l.ankle.rotation.x = -0.19;
        l.shoulder.rotation.x = i ? 0.33 : 1.23;
        l.shoulder.rotation.z = i ? 0.2 : -0.68;
        l.elbow.rotation.x = i ? 0.95 : 1.12;
        const a = v.limbs[i];
        a.shoulder.rotation.x = 0.65 + 0.11 * lift;
        a.shoulder.rotation.z = (i ? 1 : -1) * 0.17;
        a.elbow.rotation.x = 1.22 + (i ? 0.1 : -0.16);
      }
    }
    const down = held.landing
      ? step(held.landing.time, 0, 0.61)
      : step(t, 2.05, 2.91);
    if (down > 0) {
      const q = held.landing?.point ?? p;
      root.position.lerp(new T.Vector3(q.x, 0, q.z), down);
      actor.body.quaternion.slerp(
        new T.Quaternion().setFromAxisAngle(
          T.Object3D.DEFAULT_UP,
          held.landing ? q.yaw - root.rotation.y : Math.PI,
        ),
        down,
      );
      actor.body.position.lerp(
        new T.Vector3(0, ground(q.z, q.x) + 0.24, 0),
        down,
      );
      for (const a of [actor, v])
        for (const [i, l] of a.limbs.entries()) {
          l.hip.rotation.x *= 1 - down;
          l.knee.rotation.x *= 1 - down;
          l.ankle.rotation.x *= 1 - down;
          l.shoulder.rotation.x *= 1 - down;
          l.shoulder.rotation.z = lerp(
            l.shoulder.rotation.z,
            i ? 0.18 : -0.18,
            down,
          );
          l.elbow.rotation.x = lerp(l.elbow.rotation.x, 0.16, down);
        }
    }
    castPool?.()?.present(actor, age);
    const splash = T.MathUtils.clamp((t - 1.21) / 0.93, 0, 1);
    spray.visible = !reduce && splash > 0 && splash < 1;
    if (spray.visible)
      drops.forEach((drop, i) => {
        const a = i * 2.4,
          r = 0.28 + splash * (0.88 + 0.42 * Math.cos(i));
        drop.position.set(
          r * Math.cos(a),
          0.16 + (1.17 + 0.51 * Math.sin(i * 4)) * 4 * splash * (1 - splash),
          r * Math.sin(a),
        );
        drop.rotation.z = -0.67 * Math.cos(a);
      });
  }
  return {
    grab,
    release,
    advance,
    render,
    toss,
    lower,
    get active() {
      return held;
    },
    status(p) {
      if (!held) return "";
      if (held.landing) return "轻轻放下 " + held.name;
      if (held.kind === "hug")
        return (
          held.name +
          " · " +
          (held.age < 3 ? held.response.hug : "抱着走 · R 放下")
        );
      if (held.flight)
        return held.flight.splashed
          ? held.name + " · 哗啦！马上回来"
          : "接住啦！";
      return (
        "举着 " +
        held.name +
        (nearestPool(p) ? " · 已到池边" : " · WASD 移动或点「泳池」")
      );
    },
  };
}
