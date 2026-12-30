import { tr } from "./i18n.js";
import { responseText } from "./voice.js";
import { affection } from "./affection.js";
import { actionSound } from "./reaction-audio.js";
import { reach, resetHands } from "./arm-contact.js";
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
      sound: actionSound(kind, agent, play),
      tossSound: actionSound("toss", agent, play),
      tossLine: responseText(agent, "toss"),
      origin: v.body && {
        position: v.body.getWorldPosition(new T.Vector3()),
        rotation: v.body.getWorldQuaternion(new T.Quaternion()),
        stand: v.motion.stand,
      },
      response: affection(agent.characterId),
      line: responseText(agent,kind),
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
    if (!held || held.landing || held.flight || !pool) return false;
    const yaw = Math.atan2(p.x - pool.x, p.z - pool.z);
    held.flight = { pool, time: 0, yaw };
    return true;
  }
  function advance(p, dt) {
    if (!held) return;
    held.age += dt;
    if (!held.flight && !held.landing) held.sound(held.age);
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
    if (flight.time < 1.21) held.tossSound(flight.time);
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
  function render(v, p, reduce, y = ground(p.z, p.x) + (p.height ?? 0)) {
    if (!held) return;
    root.visible = true;
    const { guest: actor, age, flight } = held;
    const t = flight?.time ?? 0;
    const lift = reduce ? 1 : step(age, 0.09, 0.72);
    const u = reduce
      ? Number(t >= 1.21)
      : T.MathUtils.clamp((t - 0.36) / 0.97, 0, 1);
    const wet = t >= 1.21;
    const pool = flight?.pool ?? p;
    const spin = reduce ? 0 : Math.sin(age * 9);
    const arc = 4 * u * (1 - u);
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
    resetHands(actor);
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
    // Unfold from the cradle through the wind-up before releasing the guest.
    const transfer = flight ? step(t, 0, 0.36) : 0;
    if (held.kind === "hug" && transfer < 1) {
      const joints = flight
        ? [
            actor.body,
            ...[v, actor].flatMap((a) =>
              a.limbs.flatMap((l) => [
                l.hip,
                l.knee,
                l.ankle,
                l.shoulder,
                l.elbow,
              ]),
            ),
          ]
        : [];
      const raised = joints.map((j) => j.quaternion.clone());
      const launch = flight && actor.body.position.clone();
      const { response } = held;
      const adult = !!castPool?.();
      const bob = reduce
        ? 0
        : Math.sin(3 * age) * 0.014 +
          (v.motion.phase === "walk"
            ? Math.sin(v.motion.stride * 12) * 0.023
            : 0);
      const settle = reduce ? 0 : Math.sin(Math.PI * step(age, 0.55, 1.04));
      const dip =
        (reduce ? 0 : Math.sin(Math.PI * step(age, 0, 0.68))) +
        (held.landing
          ? Math.sin(Math.PI * step(held.landing.time, 0, 0.65))
          : 0);
      v.body.position.y -= 0.1 * dip;
      v.spine.rotation.x -= 0.17 * dip;
      for (const leg of v.limbs) {
        leg.hip.rotation.x += 0.46 * dip;
        leg.knee.rotation.x -= 0.92 * dip;
        leg.ankle.rotation.x += 0.46 * dip;
      }
      // Support the back with one forearm and the knees with the other.
      const angle = 0.72 + 0.055 * settle + 0.45 * bob;
      actor.body.rotation.set(0, -Math.PI / 2, angle, "ZXY");
      const pivot = adult ? 0.665 : 0.545;
      const level = (adult ? 0.993 : 0.94) + bob + 0.036 * settle;
      const depth = adult ? -0.343 : -0.423;
      actor.body.position.set(
        pivot * Math.sin(angle),
        y + level - pivot * Math.cos(angle),
        depth,
      );
      held.supportY = level - 0.09;
      held.depth = depth;
      actor.spine.rotation.x = 0.04;
      actor.head.rotation.z = response.tilt * lift;
      actor.head.rotation.y = -0.54 * lift;
      actor.head.rotation.x = response.nod ? bob * 4 : -0.11;
      reactFace(actor.head, flight || age < response.delay ? "shock" : response.mood);
      for (const [i, l] of actor.limbs.entries()) {
        l.hip.rotation.x = 1.04;
        l.knee.rotation.x =
          -1.12 +
          (i ? 1 : -1) * (0.11 + bob * 3) +
          (reduce ? 0 : Math.sin(3.6 * age + i) * 0.085);
        l.ankle.rotation.x = -0.19;
        l.shoulder.rotation.x = i ? 0.33 : 0.64;
        l.shoulder.rotation.z = i ? 0.2 : -0.68;
        l.elbow.rotation.x = i ? 0.95 : 0.83;
        const a = v.limbs[i];
        a.shoulder.rotation.x = 0.65 + 0.11 * lift;
        a.shoulder.rotation.z = (i ? 1 : -1) * 0.17;
        a.elbow.rotation.x = 1.22 + (i ? 0.1 : -0.16);
      }
      if (flight) {
        actor.body.position.lerp(launch, transfer);
        joints.forEach((j, i) => j.quaternion.slerp(raised[i], transfer));
      }
    }
    const down = held.landing
      ? step(held.landing.time, 0, 0.61)
      : step(t, 2.05, 2.91);
    held.supportWeight = lift * (1 - down) * (1 - transfer);
    const origin = held.origin;
    if (origin && lift < 1 && !flight) {
      const turn = root
        .getWorldQuaternion(new T.Quaternion())
        .invert()
        .multiply(origin.rotation);
      actor.body.quaternion.slerp(turn, 1 - lift);
      actor.body.position.lerp(
        root.worldToLocal(origin.position.clone()),
        1 - lift,
      );
      actor.body.position.y += 0.12 * Math.sin(Math.PI * lift);
      actor.motion.stand = lerp(origin.stand, 1, lift);
      for (const l of actor.limbs) {
        l.hip.rotation.x = lerp(
          1.46 * (1 - origin.stand),
          l.hip.rotation.x,
          lift,
        );
        l.knee.rotation.x = lerp(
          -1.43 * (1 - origin.stand),
          l.knee.rotation.x,
          lift,
        );
        l.shoulder.rotation.x *= lift;
        l.elbow.rotation.x *= lift;
      }
    } else actor.motion.stand = 1;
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
    support(v) {
      if (held?.kind !== "hug" || !held.supportWeight) return;
      for (const side of [0, 1]) {
        const contact = root.localToWorld(
          new T.Vector3(
            side ? 0.23 : -0.23,
            held.supportY + (side ? 0.028 : 0.135),
            held.depth - 0.04,
          ),
        );
        reach(v, side, contact, held.supportWeight);
      }
      // Hold on to the visitor's shoulder and rest the outside hand on
      // the lap instead of leaving both hands raised throughout the walk.
      const shoulder = v.cast?.hands[0].parent.parent ?? v.limbs[0].shoulder;
      const anchor = shoulder.getWorldPosition(new T.Vector3());
      anchor.y += 0.046;
      reach(held.guest, 1, anchor, held.supportWeight);
      const lap = root.localToWorld(
        new T.Vector3(0.115, held.supportY + 0.255, held.depth - 0.11),
      );
      reach(held.guest, 0, lap, held.supportWeight);
    },
    toss,
    lower,
    get active() {
      return held;
    },
    status(p) {
      if (!held) return "";
      if (held.landing) return tr("轻轻放下 ") + held.name;
      if (held.kind === "hug" && !held.flight)
        return (
          held.name +
          " · " +
          (held.age < 3 ? held.line : tr("抱着走 · R 放下")) +
          (nearestPool(p) ? tr(" · F 抛进泳池") : "")
        );
      if (held.flight)
        return held.flight.splashed
          ? held.name + tr(" · 哗啦！马上回来")
          : held.name + " · " + held.tossLine;
      return (
        tr("举着 ") +
        held.name +
        (nearestPool(p) ? tr(" · 已到池边") : tr(" · WASD 移动或点「泳池」"))
      );
    },
  };
}
