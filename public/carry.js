import * as T from "three";
import { shapes, figure, animate } from "./island.js";
import { ground } from "./bay.js";
import { nearestPool } from "./recreation.js";
import { reactFace } from "./face.js";
const { group, oval } = shapes;
const { smoothstep: step, lerp } = T.MathUtils;

// The live actor is never reparented. Both rigs below belong only to this walk.
export function carryRig(parent, play) {
  const root = group(parent, 0, 0, 0);
  root.visible = false;
  const spray = group(root, 0, 0, 0);
  const drops = Array.from({ length: 30 }, (_, i) =>
    oval(spray, i % 2 ? 0xeaffff : 0x85ebff, 0, 0, 0, 0.091, 0.21, 0.092),
  );
  let held;
  function grab(v) {
    if (held) return;
    const cast = group(root, 0, 0, 0);
    const { style, agent } = v;
    const guest = figure(cast, agent.id, style);
    const swimmer = figure(cast, agent.id, {
      ...style,
      accessory: "none",
      outfit: "swim",
      cloth: 0x159caa,
      pants: 0x22486b,
    });
    for (const body of [guest, swimmer]) {
      body.motion = { x: 0, z: 0, yaw: 0, phase: "stand", stand: 1, stride: 0 };
      body.agent = { work: [], blocked: [] };
    }
    held = { id: agent.id, name: agent.name, guest, swimmer, cast, age: 0 };
  }
  function release() {
    if (!held) return;
    root.remove(held.cast);
    root.visible = false;
    held = null;
  }
  function toss(p) {
    const pool = nearestPool(p);
    if (!held || held.flight || !pool) return false;
    const yaw = Math.atan2(p.x - pool.x, p.z - pool.z);
    held.flight = { pool, time: 0, yaw };
    return true;
  }
  function advance(p, dt) {
    if (!held) return;
    held.age += dt;
    const flight = held.flight;
    if (!flight) return;
    flight.time += dt;
    p.yaw = flight.yaw;
    p.pitch = -0.29;
    if (flight.time >= 1.21 && !flight.splashed) {
      flight.splashed = true;
      play("swim");
    }
    if (flight.time >= 2.94) release();
  }
  function render(v, p, reduce) {
    if (!held) return;
    root.visible = true;
    const { guest, swimmer, age, flight } = held;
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
    const actor = wet ? swimmer : guest;
    swimmer.body.visible = wet;
    guest.body.visible = !wet;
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
    get active() {
      return held;
    },
    status(p) {
      if (!held) return "";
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
