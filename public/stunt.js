// Paired actions share a temporary cast. Only the duel uses the separate ring.
import { reach, resetHands } from "./arm-contact.js";
import { affection } from "./affection.js";
import * as T from "three";
import { figure, animate, shapes } from "./island.js";
import { reactFace } from "./face.js";
import { palm } from "./coast.js";
import { sunHat } from "./visitor-body.js";
const { oval, group, mesh, round, box } = shapes;
const { smoothstep: step, lerp } = T.MathUtils;
export const stuntDuration = 4.35;

function actor(parent, style, id) {
  const rig = figure(parent, id, style);
  sunHat(rig, style);
  rig.motion = { phase: "stand", stand: 1, stride: 0, x: 0, z: 0, yaw: 0 };
  rig.performer = true;
  rig.agent = { work: [], blocked: [] };
  return rig;
}

function body(v, t, x, y, roll, turn, bend, arm) {
  animate(v, t, 0);
  v.body.rotation.set(0, turn, roll, "ZXY");
  // Rotate around the pelvis, allowing the back and feet to land separately.
  v.body.position.set(
    x + 0.545 * Math.sin(roll),
    y - 0.545 * Math.cos(roll),
    0,
  );
  for (const [i, l] of v.limbs.entries()) {
    l.hip.rotation.x = bend;
    l.knee.rotation.x = -bend * 2;
    l.ankle.rotation.x = bend;
    l.shoulder.rotation.x = arm;
    l.shoulder.rotation.z = (i ? 1 : -1) * 0.27;
    l.elbow.rotation.x = 0.54;
  }
}

export function stuntStage(castPool) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.05, 70);
  scene.background = new T.Color(0xb3eaff);
  const sun = new T.DirectionalLight(0xffeed5, 2.13);
  sun.position.set(4, 8, 5);
  scene.add(sun, new T.HemisphereLight(0xfffdfa, 0xffddbb, 1.69));
  const deck = group(scene, 0, 0, 0);
  for (let j = -10; j <= 10; j++)
    box(deck, j % 2 ? 0xedb478 : 0xe5a772, 0, -0.089, j * 0.4, 22, 0.17, 0.396);
  box(scene, 0x47c8cc, 0, -0.42, -17, 80, 0.24, 27);
  for (const s of [-1, 1]) {
    palm(scene, s * 4.16, -3.4, 1.05);
    oval(scene, 0x5c9980, s * 5.18, -0.44, -11, 6.74, 3.04, 4.1);
    for (let j = -2; j <= 2; j++)
      oval(
        scene,
        0xfffcf4,
        s * 4.5 + j * 0.68,
        2.81,
        -12,
        2,
        1.12 - 0.24 * Math.abs(j),
        1,
      );
  }
  const pad = group(scene, 0, 0, 0);
  for (const [r, y, c] of [
    [6.55, 0.059, 0x116e78],
    [6.32, 0.07, 0xffeabb],
    [6.17, 0.075, 0x37b8b9],
    [4.97, 0.079, 0xffdfa5],
    [4.86, 0.08, 0x33acb0],
  ])
    mesh(pad, round, c, 0, y - 0.07, 0, r, 0.14, r);
  for (const s of [-1, 1]) {
    for (const end of [-1, 1]) {
      const x = s * 2.68,
        z = end * 1.85;
      box(scene, s < 0 ? 0xf77951 : 0x136477, x, 0.71, z, 0.17, 1.42, 0.17);
      oval(scene, 0xffe7a5, x, 1.43, z, 0.23, 0.2, 0.23);
    }
    for (const y of [0.48, 0.88, 1.28]) {
      box(scene, 0xfff3d7, s * 2.68, y, 0, 0.05, 0.05, 3.7);
      if (s < 0) box(scene, 0xfff3d7, 0, y, -1.85, 5.36, 0.05, 0.05);
    }
  }
  const rig = group(scene, 0, 0, 0);
  const stars = group(rig, 0, 0, 0);
  const points = [];
  for (let j = 0; j < 10; j++) {
    const a = (j * Math.PI) / 5,
      r = j % 2 ? 0.051 : 0.113;
    points.push(new T.Vector2(r * Math.sin(a), r * Math.cos(a)));
  }
  const geo = new T.ExtrudeGeometry(new T.Shape(points), {
    depth: 0.037,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 2,
  });
  for (let i = 0; i < 4; i++) mesh(stars, geo, 0xffb423, 0, 0, 0, 1, 1, 1);
  const cast = group(rig, 0, 0, 0);
  let hero, guest, site;
  function start(visitor, agent, context = null, characterId) {
    clear();
    site = context;
    rig.scale.x = 1;
    rig.position.set(site?.spot.x ?? 0, 0, site?.spot.z ?? 0);
    rig.rotation.y = site?.spot.yaw ?? 0;
    rig.updateMatrixWorld(true);
    cast.clear();
    hero = actor(cast, visitor, "visitor");
    guest = actor(cast, agent, "guest");
    guest.agent.characterId = characterId;
    hero.agent.characterId = "lan";
    for (const v of [hero, guest]) {
      v.shadow = oval(
        cast,
        site ? 0xb48763 : 0x1e8c92,
        0,
        site ? 0.012 : 0.086,
        0,
        0.86,
        0.018,
        0.51,
      );
      if (site) {
        const p = v === hero ? site.visitor : site.place;
        v.origin = rig.worldToLocal(
          new T.Vector3(p.x, v === guest && !p.standing ? 0 : 0.24, p.z),
        );
      }
    }
  }
  function compose(aspect) {
    camera.aspect = aspect;
    camera.near = 0.05;
    camera.fov = site ? 54 : 40;
    camera.updateProjectionMatrix();
    if (site) {
      const side = Math.sin(rig.rotation.y) * rig.position.x > 6 ? -1 : 1;
      const d = Math.max(1, 1.12 / aspect);
      camera.position.copy(
        rig.localToWorld(
          new T.Vector3(-0.18, 1.12 + 2.86 * d, side * 2.92 * d),
        ),
      );
      camera.lookAt(rig.localToWorld(new T.Vector3(-0.18, 1.12, 0)));
      return;
    }
    const distance = Math.max(5.44, 6.4 / aspect);
    camera.position.set(0.36, 1.35 + distance * 0.22, distance);
    camera.lookAt(0, 1.35, 0);
  }
  function frame(time, aspect) {
    compose(aspect);
    const t = site ? Math.max(0, time - 0.61) : time;
    const transfer = 1 - step(time, 0, 0.61) + step(time, 3.85, stuntDuration);
    const grab = step(t, 0, 0.48),
      dip = grab - step(t, 0.67, 1.09),
      lift = step(t, 0.67, 1.22);
    const progress = T.MathUtils.clamp((t - 1.22) / 0.89, 0, 1);
    const arc = Math.sin(progress * Math.PI);
    const land = step(t, 1.75, 2.15);
    const up = step(t, 2.63, 3.49);
    const floor = site?.spot ? 0.01 : 0.085;
    const start = 0.38;
    const yaw = -Math.PI / 2;
    const reset = step(t, 1.34, 2.21);
    const hx = start - 0.47 + 0.4 * grab - (0.47 * lift - 0.2 * reset);
    const crouch = dip * 0.72 + 0.36 * land * (1 - up);
    body(
      hero,
      t,
      hx,
      floor + 0.065 + 0.72 * Math.cos(crouch),
      -0.082 * dip + 0.33 * (lift - reset),
      yaw - 2.36 * reset,
      crouch,
      1.26 * grab + 1.31 * lift - 2.5 * reset,
    );
    hero.shadow.position.x = hx;
    const gx = lerp(start + 0.69 - 0.34 * lift, -0.91, progress);
    const bounce =
      t > 2.11
        ? Math.abs(Math.sin((t - 2.11) * 10)) * Math.exp(-4.45 * (t - 2.11))
        : 0;
    const height = 0.38 + 0.4 * up + bounce * 0.31;
    const gy =
      floor +
      lerp(0.785 - 0.13 * dip + 0.83 * lift, height, progress) +
      arc * 0.67;
    const roll = 0.21 * lift + 1.36 * step(t, 1.18, 2.05) - 1.57 * up;
    body(
      guest,
      t,
      gx,
      gy,
      roll,
      yaw + Math.PI * (1 - grab) - 1.18 * step(t, 2.27, 3.44),
      0.66 * (lift - up) + 0.13 * arc,
      0.31 + 1.97 * lift - 1.76 * land,
    );
    guest.shadow.position.x = gx;
    guest.shadow.scale.x = 0.78 - 0.51 * arc;
    if (site)
      for (const v of [hero, guest]) {
        v.body.position.lerp(v.origin, transfer);
        v.shadow.position.x = lerp(v.shadow.position.x, v.origin.x, transfer);
        v.shadow.position.z = v.origin.z * transfer;
        if (transfer > 0) {
          const stride = Math.sin(transfer * Math.PI * 2) * 0.48;
          v.limbs[0].hip.rotation.x += stride;
          v.limbs[1].hip.rotation.x -= stride;
        }
      }
    guest.head.rotation.x = 0.32 * land * (1 - up);
    reactFace(guest.head, t < 0.52 ? null : t < 2.16 ? "shock" : "hurt");
    reactFace(hero.head, t < 2.15 ? "worried" : "smile");
    for (const v of [hero, guest]) castPool?.()?.present(v, t);
    stars.visible = t > 2.04;
    if (stars.visible) {
      (guest.cast?.head ?? guest.head).getWorldPosition(stars.position);
      rig.worldToLocal(stars.position);
      stars.position.y += guest.cast ? 0.36 : 0.59;
      stars.children.forEach((star, i) => {
        const a = t * 4 + (i * Math.PI) / 2;
        star.position.set(
          0.57 * Math.cos(a),
          0.08 * Math.sin(a),
          0.42 * Math.sin(a),
        );
        star.rotation.z = a;
      });
    }
  }
  function affectionFrame(t, aspect, pat = false) {
    const profile = affection(guest.agent.characterId);
    const adult = !!castPool?.();
    const approach = step(t, 0.14, 0.91) - step(t, 1.69, 2.56);
    const contact = step(t, 0.61, 1.1) - step(t, 1.26, 1.71);
    const response = step(t, 0.92, 1.49) - step(t, 2.25, 2.84);
    const stroke = Math.sin(10 * t) * response;
    // Approach with a small step. The last few centimetres come from the
    // upper body, with a separate response and recovery for the recipient.
    const initial = adult ? 0.49 : 0.59;
    const gap =
      initial -
      approach * (pat ? (adult ? 0.227 : 0.203) : adult ? 0.252 : 0.164);
    stars.visible = false;
    resetHands(hero);
    body(hero, t, -gap, 0.785, 0, -1.63, 0, 0.18);
    const bend = pat ? (adult ? 0.35 : 0.61) * approach : 0;
    body(
      guest,
      t,
      gap,
      0.785 - (adult ? 0.81 : 0.55) * (1 - Math.cos(bend)),
      0,
      2.45 + approach * 0.28,
      bend,
      0.14,
    );
    hero.spine.rotation.x = -approach * (pat ? 0.047 : 0.205);
    hero.head.rotation.z = -0.105 * contact;
    hero.head.rotation.x = (pat ? -0.085 : 0.15) * approach;
    guest.head.rotation.z = profile.tilt * response;
    guest.head.rotation.y = 0.12 * response;
    guest.head.rotation.x = pat
      ? -0.18 * approach + stroke * 0.03
      : (profile.nod ? 0.12 * Math.sin(7 * t) : 0.084) * response;
    guest.spine.rotation.x = pat ? -0.16 * approach : 0.045 * response;
    const arm = guest.limbs[0];
    arm.shoulder.rotation.x += 0.54 * response;
    arm.elbow.rotation.x += response * (profile.nod ? 0.95 : 1.38);
    hero.limbs[1].shoulder.rotation.x += (pat ? 1.29 : -0.24) * approach;
    hero.limbs[1].elbow.rotation.x += (pat ? 0.42 : -0.13) * approach;
    reactFace(
      guest.head,
      t < 0.58 ? "smile" : t < 0.58 + profile.delay ? "shock" : profile.mood,
    );
    reactFace(hero.head, !pat && contact > 0.51 ? "joy" : "smile");
    for (const v of [hero, guest]) castPool?.()?.present(v, t);
    const head = (v) =>
      rig.worldToLocal(
        (v.cast?.head ?? v.head).getWorldPosition(new T.Vector3()),
      );
    const a = head(hero),
      b = head(guest);
    if (pat) {
      // Stroke the hair at the temple. The shorter chibi arms stay below
      // the hat brim, with the recipient leaning into the palm.
      const palm = b
        .clone()
        .add(
          new T.Vector3(
            (adult ? -0.126 : -0.305) + 0.026 * stroke,
            (adult ? 0.155 : 0.009) + 0.048 * stroke,
            adult ? 0.055 : 0.138,
          ),
        );
      reach(
        hero,
        1,
        rig.localToWorld(palm),
        step(t, 0.19, 0.9) - step(t, 1.8, 2.42),
      );
    } else {
      const cheek = adult ? 0.154 : 0.567;
      hero.body.position.x += (b.x - a.x - cheek) * contact;
      hero.body.position.y += (b.y - a.y + (adult ? 0.026 : 0.012)) * contact;
      hero.body.position.z += (b.z - a.z + (adult ? 0.117 : 0.178)) * contact;
    }
    for (const v of [hero, guest]) v.shadow.position.x = v.body.position.x;
    const height = b.y;
    const d =
      Math.max(adult ? 1.99 : 2.58, (adult ? 2.4 : 2.95) / aspect) +
      0.37 * (1 - approach);
    camera.aspect = aspect;
    camera.fov = 37;
    camera.near = Math.max(0.05, d - 1.08);
    camera.updateProjectionMatrix();
    camera.position.copy(
      rig.localToWorld(new T.Vector3(0.3 - approach * 0.17, height + 0.17, d)),
    );
    camera.lookAt(
      rig.localToWorld(new T.Vector3(0, height - (pat ? 0.075 : 0.135), 0)),
    );
  }
  function render(renderer, visitorRoot) {
    if (!site) return renderer.render(scene, camera);
    const hidden = [
      visitorRoot,
      site.source.body,
      site.house.getObjectByName("canopy"),
    ].filter((o) => o?.visible);
    try {
      for (const obj of hidden) obj.visible = false;
      site.world.add(rig);
      renderer.render(site.world, camera);
    } finally {
      scene.add(rig);
      for (const obj of hidden) obj.visible = true;
    }
  }
  function duelFrame(match, aspect, reduce) {
    const { phase, age, mine, theirs, point } = match;
    const result = phase === "result";
    const winner = point === 1 ? mine : theirs;
    rig.scale.x = result && point === -1 && winner === 1 ? -1 : 1;
    if (result && point && winner === 1) {
      if (point < 0) [hero, guest] = [guest, hero];
      frame(reduce ? 2.45 : age * 2, aspect);
      if (point < 0) [hero, guest] = [guest, hero];
      return;
    }
    compose(aspect);
    stars.visible = false;
    const impact = result
      ? reduce
        ? 1
        : step(age, 0, 0.32) - step(age, 0.58, 1.22)
      : 0;
    for (const [v, sign, move] of [
      [hero, -1, mine],
      [guest, 1, theirs],
    ]) {
      const hurt = point === sign && result;
      const guard = move === 2 && result;
      const punch = move === 0 && result;
      // Telegraph the opponent's intent before the timed response.
      const ready =
        phase === "choose" && sign === 1
          ? reduce
            ? 1
            : step(age, 0, 0.28)
          : 0;
      const shift = impact * (hurt ? 0.18 : guard ? 0 : -0.23);
      const bounce = reduce ? 0 : 0.038 * Math.sin(age * 8 + sign);
      const x = sign * (0.82 + shift);
      body(
        v,
        age,
        x,
        0.85 + bounce - 0.08 * impact - (move === 1 ? 0.14 : 0) * ready,
        -sign * impact * (hurt ? 0.43 : guard ? 0.08 : -0.11),
        sign * 1.38,
        0.23 + impact * 0.15 + (move === 1 ? 0.42 : 0) * ready,
        0.66 + impact * (guard ? 1.26 : 0.87),
      );
      for (const [i, l] of v.limbs.entries()) {
        const extend = punch && i === (sign < 0 ? 0 : 1);
        l.elbow.rotation.x = lerp(
          1.23,
          extend ? 0.06 : guard ? 1.7 : 1.04,
          impact,
        );
        if (extend) l.shoulder.rotation.x += 0.32 * impact;
        l.shoulder.rotation.x +=
          ready * (move === 2 ? 0.98 : move === 1 ? 0.46 : i ? 0.7 : -0.4);
        l.elbow.rotation.x +=
          ready * (move === 2 ? 0.54 : move === 1 ? -0.9 : 0);
      }
      v.shadow.position.x = x;
      v.shadow.scale.x = 0.86;
      reactFace(v.head, hurt ? "shock" : result && point ? "smile" : null);
      castPool?.()?.present(v, age);
    }
  }
  function clear() {
    hero?.cast?.dispose();
    guest?.cast?.dispose();
    site = null;
    cast.clear();
    hero = guest = null;
  }
  return {
    scene,
    camera,
    start,
    frame,
    affectionFrame,
    render,
    duelFrame,
    clear,
  };
}
