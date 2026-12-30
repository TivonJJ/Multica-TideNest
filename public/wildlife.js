import * as T from "three";
import { shapes } from "./island.js";
import { beachY } from "./bay.js";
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
  p.visible = false;
  const size = lizard ? 0.79 : cat ? 0.89 : 1.06;
  const h = lizard ? 0.14 : 0.34;
  oval(body, coat, 0, 0, 0, 0.31, h, 0.625);
  oval(body, cream, 0, -0.026, -0.055, 0.27, h * 0.91, 0.536);
  const head = group(body, 0, lizard ? 0.052 : 0.18, -0.29);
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
  const legs = [];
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
    show(t, x, y, z, sign, scale) {
      p.visible = scale > 0;
      p.scale.setScalar(size * scale);
      p.position.set(x, y, z);
      p.rotation.y = (sign * Math.PI) / 2;
      const phase = t * (lizard ? 16 : 11);
      const fed = p.userData.fedUntil > performance.now();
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
            (p.userData.handled || p.userData.restUntil ? 0.045 : 0.55) *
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
export function wildlife(scene, random = Math.random) {
  const animals = ["cat", "dog", "lizard"].map((kind) => animal(scene, kind));
  let last = 0;
  const lanes = trails.map((route) => ({ ...route, start: 0, duration: 0 }));
  return (t) => {
    const dt = Math.max(0, t - last);
    last = t;
    for (const lane of lanes) {
      const pet = lane.animal?.p;
      if (
        pet &&
        (pet.userData.handled || pet.userData.restUntil > performance.now())
      ) {
        lane.start += dt;
        const { x, y, z } = pet.position,
          angle = pet.rotation.y;
        const remaining = (pet.userData.restUntil - performance.now()) / 450;
        lane.animal.show(
          t,
          x,
          y,
          z,
          lane.sign,
          pet.userData.handled ? 1 : Math.min(1, remaining),
        );
        pet.rotation.y = angle;
        continue;
      }
      if (pet?.userData.restUntil) {
        delete pet.userData.restUntil;
        lane.start = t - lane.duration;
      }
      if (t >= lane.start + lane.duration) {
        if (lane.animal) lane.animal.p.visible = false;
        const pool = animals.filter((a) => !lanes.some((l) => l.animal === a));
        lane.animal = pool[Math.floor(random() * pool.length)];
        lane.start = t + (lane.duration ? 4 + random() * 14 : random() * 2);
        lane.duration = 13 + random() * 6;
        lane.level = lane.z[Math.floor(random() * lane.z.length)];
        lane.sign = random() < 0.5 ? -1 : 1;
      }
      const u = (t - lane.start) / lane.duration;
      if (u < 0) {
        lane.animal.p.visible = false;
        continue;
      }
      lane.animal.show(
        t,
        lane.sign * (1 - 2 * u) * lane.half,
        lane.y,
        lane.level,
        lane.sign,
        Math.min(1, u * 25, (1 - u) * 25),
      );
    }
  };
}
