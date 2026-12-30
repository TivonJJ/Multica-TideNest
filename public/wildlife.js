import * as T from "three";
import { shapes } from "./island.js";
import { beachY, ground } from "./bay.js";
import { strand } from "./sculpt.js";
const { oval, mesh, group } = shapes;
const cream = 0xfff4db,
  ink = 0x302432;

function animal(parent, kind) {
  const cat = kind === "cat",
    lizard = kind === "lizard";
  const coat = cat ? 0xf39a44 : lizard ? 0x7fb953 : 0xc87a45;
  const dark = cat ? 0xa4532f : lizard ? 0x37776f : 0x773e30;
  const p = group(parent, 0, 0, 0),
    body = group(p, 0, lizard ? 0.098 : 0.284, 0);
  p.name = kind;
  p.userData.animal = kind;
  p.scale.setScalar(lizard ? 0.79 : cat ? 0.89 : 1.06);
  const h = lizard ? 0.14 : 0.34;
  oval(body, coat, 0, 0, 0, 0.31, h, 0.625);
  oval(body, cream, 0, -0.026, -0.055, 0.27, h * 0.91, 0.536);
  const head = group(body, 0, lizard ? 0.052 : 0.18, -0.29);
  head.name = "pet-head";
  oval(head, coat, 0, 0, 0, 0.448, lizard ? 0.201 : 0.392, 0.388);
  if (lizard) {
    for (let i = 0; i < 5; i++)
      oval(body, dark, 0, 0.064, 0.24 - i * 0.076, 0.088, 0.032, 0.039);
  } else {
    oval(body, cat ? 0x2ca29b : 0xff6945, 0, 0.08, -0.228, 0.366, 0.129, 0.269);
    oval(body, 0xffbb32, 0, 0.017, -0.362, 0.066, 0.082, 0.043);
    oval(head, cream, 0, -0.064, -0.151, 0.281, 0.16, 0.169);
    oval(head, ink, 0, -0.035, -0.238, 0.069, 0.049, 0.041);
    if (!cat) oval(head, 0xff9588, 0, -0.125, -0.21, 0.075, 0.104, 0.029);
  }
  const legs = [],
    eyes = [];
  for (const s of [-1, 1]) {
    if (cat) {
      mesh(
        head,
        new T.ConeGeometry(0.1, 0.2, 12),
        coat,
        s * 0.132,
        0.166,
        0,
        1,
        1,
        0.86,
      ).rotation.z = -s * 0.31;
      oval(head, 0xfeac99, s * 0.139, 0.181, -0.051, 0.082, 0.103, 0.052);
      for (let i = 0; i < 2; i++)
        oval(
          head,
          dark,
          s * 0.182,
          0.033 + i * 0.046,
          0.028,
          0.085,
          0.025,
          0.184,
        );
    } else if (!lizard)
      oval(head, dark, s * 0.211, 0.018, 0, 0.151, 0.32, 0.19).rotation.z =
        s * 0.31;
    const eye = group(
      head,
      s * (lizard ? 0.161 : 0.105),
      lizard ? 0.059 : 0.007,
      lizard ? -0.095 : -0.163,
    );
    eyes.push(eye);
    oval(eye, ink, 0, 0, 0, 0.061, 0.079, 0.052);
    oval(eye, cream, -0.009, 0.016, -0.023, 0.021, 0.021, 0.013);
    for (const end of [-1, 1]) {
      const length = lizard ? 0.064 : 0.21;
      const leg = group(
        body,
        s * (lizard ? 0.158 : 0.102),
        lizard ? -0.004 : -0.046,
        end * 0.176,
      );
      oval(leg, coat, 0, -length / 2, 0, 0.101, length + 0.039, 0.105);
      oval(leg, cream, 0, -length, -0.019, 0.108, 0.065, 0.141);
      legs.push(leg);
    }
  }
  const tail = group(body, 0, 0.025, 0.24);
  strand(
    tail,
    coat,
    lizard
      ? [
          [0, 0, 0],
          [0, -0.016, 0.18],
          [0.1, -0.052, 0.4],
          [0.05, -0.054, 0.67],
        ]
      : [
          [0, 0, 0],
          [0, 0.09, 0.17],
          [0.012, 0.31, 0.24],
          [0.072, 0.38, 0.19],
        ],
    lizard ? 0.045 : 0.052,
  );
  return {
    p,
    pose(t, resting) {
      const phase = t * (lizard ? 16 : 11);
      const fed = p.userData.fedUntil > performance.now();
      const lap = p.userData.lap && !lizard;
      for (const eye of eyes) eye.scale.y = lap && fed ? 0.16 : 1;
      if (lap) {
        body.position.y = 0.18 + 0.008 * Math.sin(t * 2.4);
        head.rotation.x = fed ? 0.12 + 0.08 * Math.cos(t * 10) : 0.05;
        head.rotation.y = 0.41 + 0.12 * Math.sin(t * 1.7);
        tail.rotation.x = -1.09;
        tail.rotation.y = 0.25 * Math.sin(t * 2.3);
        tail.rotation.z = 0.18;
        for (const leg of legs) leg.rotation.x = 1.23;
        return;
      }
      tail.rotation.x = 0;
      head.rotation.x = fed ? -0.25 + 0.24 * Math.cos(t * 13) : 0;
      tail.rotation.z = fed ? 0.57 * Math.sin(t * 17) : 0;
      head.rotation.y = 0.24 * Math.sin(t * 1.7);
      tail.rotation.y = (cat ? 0.31 : 0.62) * Math.sin(t * 5);
      body.rotation.y = lizard ? 0.16 * Math.sin(phase) : 0;
      body.position.y =
        (lizard ? 0.098 : 0.284) + 0.013 * Math.abs(Math.sin(phase));
      legs.forEach(
        (leg, i) =>
          (leg.rotation.x =
            (i === 0 || i === 3 ? 1 : -1) *
            (resting ? 0.045 : 0.55) *
            Math.cos(phase)),
      );
    },
  };
}

// Stay in unobstructed cross aisles, outside the court and chair footprints.
export const trails = [
  { z: [5, -4.89], y: 0, half: 6.9 },
  { z: [-24.54, -17.19], y: beachY, half: 8 },
];
// Each animal owns its route. Nothing despawns at the end of a lane or
// borrows a held pet for a new visit. A drop starts a local patrol.
export function wildlife(scene, random = Math.random, plan) {
  const routes = trails.flatMap((lane) => lane.z.map((z) => ({ ...lane, z })));
  const walkers = ["cat", "dog", "lizard"].map((kind, i) => {
    const choices = routes.filter((r) => i === 2 || (r.y === 0) === (i === 0));
    const route = choices[Math.floor(random() * choices.length)];
    routes.splice(routes.indexOf(route), 1);
    const a = animal(scene, kind);
    const sign = random() < 0.5 ? -1 : 1;
    const x = (random() - 0.5) * route.half * 1.75;
    a.p.position.set(x, route.y, route.z);
    a.p.rotation.y = (sign * Math.PI) / 2;
    return {
      a,
      sign,
      speed: 0.63 + random() * 0.38,
      goal: { x: -sign * route.half, z: route.z },
      route,
      wait: 0,
    };
  });
  let last;
  return (t, visitor) => {
    const dt = Math.min(0.2, Math.max(0, t - (last ?? t)));
    last = t;
    const now = performance.now();
    for (const w of walkers) {
      const pet = w.a.p,
        data = pet.userData,
        p = pet.position;
      const close =
        visitor && Math.hypot(p.x - visitor.x, p.z - visitor.z) < 1.65;
      const busy =
        data.handled ||
        data.restUntil > now ||
        data.fedUntil > now ||
        data.attentionUntil > now ||
        close;
      if (!busy && data.restUntil) {
        delete data.restUntil;
        w.home = { x: p.x, z: p.z };
        w.goal = null;
        w.wait = 0;
      }
      if (!busy) w.wait = Math.max(0, w.wait - dt);
      if (!busy && !w.goal && !w.wait) {
        w.sign *= -1;
        if (w.home) {
          const theta = random() * 2 * Math.PI;
          const q = {
            x: w.home.x + 1.8 * Math.cos(theta),
            z: w.home.z + 1.8 * Math.sin(theta),
          };
          if (plan?.clear(p, q)) w.goal = q;
          else if (plan?.clear(p, w.home)) w.goal = w.home;
          else w.wait = 1;
        } else w.goal = { x: -w.sign * w.route.half, z: w.route.z };
      }
      let yaw = pet.rotation.y;
      const moving = !busy && !!w.goal && dt > 0;
      if (moving) {
        const dx = w.goal.x - p.x,
          dz = w.goal.z - p.z,
          d = Math.hypot(dx, dz);
        const step = Math.min(1, (w.speed * dt) / Math.max(d, 0.001));
        if (d > 0.001) {
          const turn = Math.atan2(-dx, -dz) - yaw;
          yaw +=
            Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 8);
          p.x += step * dx;
          p.z += step * dz;
          p.y = ground(p.z, p.x);
        }
        if (step === 1) {
          w.wait = 0.85 + random() * 2.3;
          w.goal = null;
        }
      }
      if (moving) pet.rotation.y = yaw;
      w.a.pose(t, !moving);
    }
  };
}
