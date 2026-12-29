import * as T from "three";
import { shapes, figure, animate } from "./island.js";
import { defaultStyle } from "./cast.js";
import { court, pier, shower, shells } from "./recreation.js";
import { beachY } from "./bay.js";
const { group, mesh, round, oval } = shapes;
const amber = 0xffae2d,
  cream = 0xfff8dc,
  teal = 0x158f91,
  ink = 0x20374a;
function ring(p, color, radius, width) {
  const m = mesh(
    p,
    new T.TorusGeometry(radius, width, 6, 44),
    color,
    0,
    0,
    0,
    1,
    1,
    1,
  );
  m.rotation.x = Math.PI / 2;
  m.castShadow = false;
  return m;
}
function rain(parent) {
  const p = group(parent, shower.x, 0, shower.z);
  const streams = new T.InstancedMesh(
    new T.CylinderGeometry(0.008, 0.006, 0.26, 4),
    new T.MeshBasicMaterial({
      color: 0xb6f6ff,
      transparent: true,
      opacity: 0.72,
    }),
    100,
  );
  streams.frustumCulled = false;
  p.add(streams);
  const splash = ring(p, 0xc7faff, 0.44, 0.015);
  splash.position.y = 0.082;
  const matrix = new T.Matrix4();
  return (a) => {
    p.visible = a?.type === "shower";
    if (!p.visible) return;
    for (let i = 0; i < 100; i++) {
      const y = 2.19 - ((a.time * 3.5 + i * 1.293) % 2.04),
        r = 0.07 + 0.055 * (2.19 - y) + (0.14 * ((i * 41) % 19)) / 19;
      streams.setMatrixAt(
        i,
        matrix.makeTranslation(Math.sin(i * 2.4) * r, y, Math.cos(i * 2.4) * r),
      );
    }
    streams.instanceMatrix.needsUpdate = true;
    splash.scale.setScalar(1 + 0.15 * Math.sin(a.time * 12));
  };
}

function tackle(parent) {
  const rod = group(parent, 0, 0, 0);
  mesh(
    rod,
    new T.CylinderGeometry(0.009, 0.025, 2.05, 10),
    ink,
    0,
    0.87,
    0,
    1,
    1,
    1,
  );
  mesh(rod, round, 0xbf763a, 0, 0, 0, 0.071, 0.39, 0.071);
  for (let j = 0; j < 3; j++)
    mesh(rod, round, amber, 0, 0.26 + 0.72 * j, 0, 0.048, 0.073, 0.048);
  mesh(rod, round, teal, 0, 0.14, 0.07, 0.155, 0.08, 0.155).rotation.z =
    Math.PI / 2;
  const float = group(parent, 0, 0, 0);
  oval(float, cream, 0, 0, 0, 0.171, 0.224, 0.171);
  oval(float, 0xff4929, 0, 0.062, 0, 0.163, 0.154, 0.163);
  mesh(float, round, 0xff532a, 0, 0.18, 0, 0.033, 0.17, 0.033);
  const wake = ring(float, cream, 0.26, 0.017);
  const line = new T.Line(
    new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
    new T.LineBasicMaterial({ color: 0x375661 }),
  );
  line.frustumCulled = false;
  parent.add(line);
  const tip = new T.Vector3();
  return (a, v) => {
    const holding = a?.type === "fishing";
    line.visible = float.visible = holding && a.phase !== "idle";
    if (!holding) {
      rod.position.set(pier.x - 0.2, 0.285, pier.z - 0.95);
      rod.rotation.set(0.12, 0, 0.28);
      return;
    }
    const cast = a.phase === "cast" ? Math.sin((Math.PI * a.time) / 0.62) : 0;
    const hook = a.phase === "bite" ? Math.sin(21 * a.time) : 0;
    const arm = v.limbs[1];
    arm.shoulder.rotation.x = 1.11 + cast * 0.81;
    arm.elbow.rotation.x = 0.71;
    arm.wrist.localToWorld(rod.position.set(-0.04, 0, -0.012));
    rod.rotation.set(-1.13 + cast * 1.26 + hook * 0.043, pier.yaw, 0, "YXZ");
    if (!float.visible) return;
    rod.localToWorld(tip.set(0, 1.895, 0));
    const progress = Math.min(1, a.time / 0.62);
    float.position.set(pier.x - 6.34, -0.604 + hook * 0.089, pier.z + 0.08);
    float.position.lerp(tip, 1 - progress);
    float.position.y += Math.sin(progress * Math.PI) * 1.12;
    wake.visible = progress === 1;
    wake.position.y = -0.018 - hook * 0.089;
    wake.scale.setScalar(
      1 + 0.26 * Math.sin(6 * a.time) + (a.phase === "bite" ? 0.6 : 0),
    );
    const pos = line.geometry.attributes.position;
    pos.setXYZ(0, tip.x, tip.y, tip.z);
    pos.setXYZ(1, float.position.x, float.position.y, float.position.z);
    pos.needsUpdate = true;
  };
}

function matchModels(parent) {
  const rig = group(parent, court.x, beachY, court.z);
  rig.rotation.y = court.yaw;
  const ball = group(rig, 0, 0, 0);
  oval(ball, cream, 0, 0, 0, 0.352, 0.352, 0.352);
  for (let i = 0; i < 3; i++) {
    const stripe = mesh(
      ball,
      new T.SphereGeometry(0.18, 16, 18, (i * 2 * Math.PI) / 3, 1.03),
      i === 0 ? teal : amber,
      0,
      0,
      0,
      1,
      1,
      1,
    );
    stripe.rotation.z = 0.55;
  }
  const mark = ring(rig, 0xff7246, 0.58, 0.045);
  const rival = figure(rig, "coach", {
    ...defaultStyle({ portrait: 1, id: "coach" }),
    accessory: "none",
    outfit: "swim",
    cloth: 0xe67e5c,
    pants: 0x354875,
  });
  rival.agent = { work: [], blocked: [] };
  rival.motion = { stand: 1, yaw: Math.PI, stride: 0, x: 0, z: -2.56 };
  const strike = (body, time) => {
    const swing = Math.sin((Math.PI * time) / 0.4);
    for (const limb of body.limbs) {
      limb.shoulder.rotation.x = 1.21 + swing * 1.32;
      limb.shoulder.rotation.z = (limb === body.limbs[0] ? 1 : -1) * 0.12;
      limb.elbow.rotation.x = 0.43;
    }
    body.body.position.y += 0.22 * swing;
  };
  return (a, v, dt) => {
    const m = a?.game;
    rival.body.visible = !!m;
    mark.visible = m?.phase === "return";
    if (!m) {
      ball.position.set(0.16, 0.18, 2.43);
      return;
    }
    const d = Math.abs(m.bot.x - rival.motion.x);
    Object.assign(rival.motion, {
      x: m.bot.x,
      phase: d > 0.001 ? "walk" : "stand",
      stride: rival.motion.stride + d,
    });
    animate(rival, a.time, dt);
    strike(rival, m.botHit);
    strike(v, m.hit);
    ball.position.copy(m.ball);
    ball.rotation.y = a.time * 5;
    if (mark.visible) mark.position.set(m.landing, 0.029, 2.88);
  };
}

export function activityModels(parent) {
  const showerFx = rain(parent),
    rod = tackle(parent),
    match = matchModels(parent);
  const pickups = shells.map((s, i) => {
    const p = group(parent, s.x, beachY + 0.055, s.z);
    p.rotation.y = i * 1.8;
    for (let k = -4; k <= 4; k++) {
      const f = group(p, 0, 0, 0);
      f.rotation.y = k * 0.24;
      const ridge = oval(
        f,
        k % 2 ? s.color : cream,
        0,
        0,
        0.109,
        0.057,
        0.069,
        0.254,
      );
      ridge.rotation.x = -0.2;
    }
    oval(p, s.color, 0, 0, -0.02, 0.136, 0.081, 0.079);
    for (let j = 0; j < 3; j++) {
      const spike = oval(p, cream, 0, 0.31, 0, 0.035, 0.154, 0.035);
      if (j === 1) spike.rotation.z = Math.PI / 2;
      if (j === 2) spike.rotation.x = Math.PI / 2;
    }
    return p;
  });
  const wake = group(parent, 0, 0.171, 0);
  for (let j = 0; j < 2; j++) ring(wake, 0xc5fbff, 0.45 + j * 0.16, 0.011);
  return (sports, v, dt) => {
    const a = sports.activity;
    pickups.forEach(
      (mesh, i) => (mesh.visible = !sports.collected.has(shells[i])),
    );
    showerFx(a);
    if (a?.type === "shower") {
      const scrub = 0.13 * Math.sin(a.time * 4);
      v.limbs.forEach((arm, i) => {
        arm.shoulder.rotation.x = 0.82 + (i ? 1 : -1) * scrub;
        arm.shoulder.rotation.z = i ? -0.21 : 0.21;
        arm.elbow.rotation.x = 1.41;
      });
      v.head.rotation.x = 0.12;
    }
    rod(a, v);
    match(a, v, dt);
    wake.visible = a?.type === "pool";
    if (!wake.visible) return;
    const phase = a.time * (a.moving ? 7 : 3);
    wake.position.set(a.position.x, 0.17, a.position.z);
    v.body.translateZ(0.49);
    wake.scale.setScalar(0.94 + 0.14 * Math.sin(phase));
    v.body.rotation.x = -1.08;
    v.body.position.y = -0.24 + 0.034 * Math.sin(phase);
    v.head.rotation.x = 0.97;
    v.limbs.forEach((l, i) => {
      const t = phase + i * Math.PI;
      l.hip.rotation.x = 0.18 * Math.sin(t);
      l.knee.rotation.x = -0.24 + 0.21 * Math.sin(t + 0.42);
      l.shoulder.rotation.x = a.moving
        ? t % (2 * Math.PI)
        : 2.32 + 0.22 * Math.cos(t);
      l.shoulder.rotation.z = (i ? 1 : -1) * 0.58;
      l.elbow.rotation.x = 0.55 + 0.32 * Math.sin(t);
    });
  };
}
