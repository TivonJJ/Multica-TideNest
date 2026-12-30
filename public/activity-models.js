import * as T from "three";
import { characters } from "./characters.js";
import { shapes, figure, animate } from "./island.js";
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
  const crank = group(rod, -0.055, 0.14, 0.07);
  for (const side of [-1, 1]) {
    mesh(
      rod,
      round,
      amber,
      side * 0.035,
      0.14,
      0.07,
      0.169,
      0.008,
      0.169,
    ).rotation.z = Math.PI / 2;
    mesh(
      rod,
      round,
      ink,
      side * 0.042,
      0.14,
      0.07,
      0.092,
      0.009,
      0.092,
    ).rotation.z = Math.PI / 2;
  }
  oval(crank, cream, 0, 0.045, 0, 0.026, 0.134, 0.027);
  mesh(crank, round, ink, -0.027, 0.106, 0, 0.036, 0.079, 0.036).rotation.z =
    Math.PI / 2;
  const catchRig = group(parent, 0, 0, 0);
  const flank = oval(catchRig, cream, 0, -0.25, 0, 0.22, 0.49, 0.29);
  // Give the catch its own tint without recolouring other shared materials.
  flank.material = flank.material.clone();
  oval(catchRig, cream, 0.053, -0.25, 0, 0.14, 0.42, 0.23);
  const tail = group(catchRig, 0, -0.46, 0);
  for (const s of [-1, 1]) {
    oval(tail, amber, 0, -0.065, 0.051 * s, 0.05, 0.19, 0.11).rotation.x =
      -s * 0.55;
    oval(
      catchRig,
      amber,
      0.045,
      -0.28,
      0.115 * s,
      0.071,
      0.18,
      0.067,
    ).rotation.x = -s * 0.43;
    oval(catchRig, cream, 0, -0.132, 0.119 * s, 0.076, 0.076, 0.035);
    oval(catchRig, ink, 0.006, -0.13, 0.134 * s, 0.055, 0.055, 0.023);
    oval(catchRig, 0xffffff, 0.014, -0.117, 0.145 * s, 0.016, 0.016, 0.01);
    oval(catchRig, amber, -0.085, -0.26, 0, 0.115, 0.13, 0.045).rotation.z =
      -0.45;
  }
  oval(catchRig, 0xf48456, 0.022, -0.018, 0, 0.07, 0.041, 0.049);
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
  return (a, v, sample) => {
    const holding = a?.type === "fishing";
    line.visible = holding && a.phase !== "idle";
    catchRig.visible = holding && a.phase === "land";
    float.visible = line.visible && !catchRig.visible;
    if (!holding) {
      rod.position.set(pier.x - 0.2, 0.285, pier.z - 0.95);
      rod.rotation.set(0.12, 0, 0.28);
      return;
    }
    crank.rotation.x = a.reel ?? 0;
    const cast = a.phase === "cast" ? Math.sin((Math.PI * a.time) / 0.62) : 0;
    const hook = a.phase === "bite" ? Math.sin(21 * a.time) : 0;
    const pull = a.phase === "fight" ? a.tension : catchRig.visible ? 1 : 0;
    if (a.phase === "fight") {
      const hand = v.limbs[0];
      hand.shoulder.rotation.x = 1.1 + Math.sin(a.reel) * 0.18;
      hand.shoulder.rotation.z = 0.33;
      hand.elbow.rotation.x = 0.84 + Math.cos(a.reel) * 0.39;
    }
    const arm = v.limbs[1];
    arm.shoulder.rotation.x = 1.11 + cast * 0.81 + pull * 0.45;
    arm.elbow.rotation.x = 0.71;
    sample?.();
    if (v.cast) v.cast.hands[1].getWorldPosition(rod.position);
    else arm.wrist.localToWorld(rod.position.set(-0.04, 0, -0.012));
    rod.rotation.set(
      -1.13 + cast * 1.26 + hook * 0.043 + pull * 0.58,
      pier.yaw,
      a.phase === "fight" ? a.side * a.steer * 0.24 : 0,
      "YXZ",
    );
    if (!line.visible) return;
    rod.localToWorld(tip.set(0, 1.895, 0));
    const progress = a.phase === "cast" ? Math.min(1, a.time / 0.62) : 1;
    const fight = a.phase === "fight";
    const ripple = fight ? a.lateral * 0.75 + Math.sin(a.time * 6) * 0.13 : 0;
    const depth = a.phase === "bite" ? -0.16 : 0;
    float.position.set(
      pier.x - 6.34 + 4.12 * a.progress,
      -0.604 + depth + hook * 0.089 + 0.026 * Math.sin(a.time * 5),
      pier.z + 0.08 - ripple,
    );
    if (catchRig.visible) {
      const lift = T.MathUtils.smoothstep(a.time, 0, 0.62);
      float.position.lerp(
        new T.Vector3(
          pier.x - 1.44,
          1.46,
          pier.z + 0.26 + 0.12 * Math.sin(a.time * 3),
        ),
        lift,
      );
      catchRig.position.copy(float.position);
      catchRig.rotation.y = 1.27 + 0.32 * Math.sin(a.time * 4);
      catchRig.rotation.x = 0.28 + 0.16 * Math.sin(a.time * 9);
      tail.rotation.x = 0.55 * Math.sin(a.time * 17);
      catchRig.scale.setScalar(0.72 + a.length / 85);
      flank.material.color.setHex(a.fish.color);
    }
    float.position.lerp(tip, 1 - progress);
    float.position.y += Math.sin(progress * Math.PI) * 1.12;
    wake.visible = progress === 1;
    wake.position.y = -0.622 - float.position.y;
    wake.scale.setScalar(
      1 + 0.26 * Math.sin(6 * a.time) + (a.phase === "bite" ? 0.6 : 0),
    );
    const pos = line.geometry.attributes.position;
    pos.setXYZ(0, tip.x, tip.y, tip.z);
    pos.setXYZ(1, float.position.x, float.position.y, float.position.z);
    pos.needsUpdate = true;
  };
}

// A local stand-in shares the selected agent's look, never its work state.
function volleyPartner(rig, castPool) {
  let rival, identity;
  const fallback = { characterId: "cha", style: characters.cha.style };
  return (m, t, dt) => {
    const look = m?.opponent ?? fallback;
    if (rival && (!m || identity !== look)) {
      rival.cast?.dispose();
      rival.body.removeFromParent();
      rival = null;
    }
    if (!m) return;
    if (!rival) {
      identity = look;
      rival = figure(rig, "volley-rival", look.style);
      rival.body.name = "volley-rival";
      rival.agent = { characterId: look.characterId, work: [], blocked: [] };
      rival.performer = rival.busyArms = true;
      rival.motion = {
        x: m.bot.x,
        z: m.bot.z,
        stand: 1,
        stride: 0,
        yaw: Math.PI,
      };
    }
    const r = rival.motion,
      dx = m.bot.x - r.x;
    r.x = m.bot.x;
    r.phase = Math.abs(dx) > 0.001 ? "walk" : "stand";
    r.stride += Math.abs(dx);
    r.forward = 0;
    r.sideways = -Math.sign(dx);
    r.yaw =
      Math.PI + Math.atan2(m.ball.x - r.x, Math.max(1, m.ball.z - r.z)) * 0.45;
    animate(rival, t, dt);
    const hit = Math.sin((Math.PI * m.botHit) / 0.4);
    rival.body.position.y += hit * 0.32;
    rival.spine.rotation.x = -0.13 + 0.12 * hit;
    rival.head.rotation.x = Math.min(0.27, (m.ball.y - 1.12) * 0.14);
    for (const [i, l] of rival.limbs.entries()) {
      l.shoulder.rotation.x = 0.88 + hit * (i ? 1.94 : 1.24);
      l.shoulder.rotation.z = (i ? 1 : -1) * 0.12;
      l.elbow.rotation.x = 0.76 - 0.46 * hit;
      if (r.phase === "stand") {
        l.hip.rotation.x = 0.24;
        l.knee.rotation.x = -0.42;
        l.ankle.rotation.x = 0.18;
      }
    }
    castPool?.()?.present(rival, t);
  };
}
function matchModels(parent, castPool) {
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
  const partner = volleyPartner(rig, castPool);
  const readyMark = ring(rig, 0x14d7a8, 0.59, 0.066);
  const strike = (body, time, smash) => {
    const swing = Math.sin((Math.PI * time) / 0.4);
    for (const limb of body.limbs) {
      limb.shoulder.rotation.x = 1.21 + swing * 1.32;
      limb.shoulder.rotation.z = (limb === body.limbs[0] ? 1 : -1) * 0.12;
      limb.elbow.rotation.x = 0.43;
    }
    if (smash) {
      body.limbs[1].shoulder.rotation.x += 0.46 * swing;
      body.limbs[0].shoulder.rotation.x -= 1.74 * swing;
      body.spine.rotation.z += 0.21 * swing;
    }
    body.body.position.y += (smash ? 0.45 : 0.22) * swing;
  };
  return (a, v, dt) => {
    const m = a?.game;
    partner(m, a?.time, dt);
    readyMark.visible = !!m?.ready();
    mark.visible = m?.phase === "return" && !readyMark.visible;
    if (!m) {
      ball.position.set(0.16, 0.18, 2.43);
      return;
    }
    strike(v, m.hit, m.smash);
    ball.position.copy(m.ball);
    ball.rotation.y = a.time * 5;
    if (mark.visible || readyMark.visible) {
      const marker = mark.visible ? mark : readyMark;
      marker.position.set(m.landing, 0.029, 2.88);
      marker.scale.setScalar(1 + 0.07 * Math.sin(a.time * 9));
    }
  };
}

export function activityModels(parent, castPool) {
  const showerFx = rain(parent),
    rod = tackle(parent),
    match = matchModels(parent, castPool);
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
  return (sports, v, dt, sample) => {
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
    rod(a, v, sample);
    match(a, v, dt);
    wake.visible = a?.type === "pool";
    if (!wake.visible) return;
    const phase = a.stroke;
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
        ? Math.PI - (t % (2 * Math.PI))
        : 2.32 + 0.22 * Math.cos(t);
      l.shoulder.rotation.z = (i ? 1 : -1) * 0.58;
      l.wrist.rotation.x = 0;
      l.elbow.rotation.x = a.moving
        ? 0.21 + 0.68 * Math.max(0, -Math.sin(t))
        : 0.55;
    });
  };
}
