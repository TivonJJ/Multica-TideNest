import { tr } from "./i18n.js";
import * as T from "three";
import { animate, figure, shapes } from "./island.js";
import { reach, resetHands } from "./arm-contact.js";
import {
  dartCenter,
  dartLine,
  dartFlight,
  scoreImpact,
  scoringRadius,
  sectors,
} from "./darts.js";

const { clamp, smoothstep: step } = T.MathUtils;
const { mesh, round, group, box } = shapes;
const tip = new T.ConeGeometry(0.012, 0.1, 10);
const up = new T.Vector3(0, 1, 0);
const colors = [0xff6837, 0x28dfc0, 0xffca42];

// The origin is the steel point. The entire shaft follows the velocity vector.
function makeDart(parent, color) {
  const d = group(parent, 0, 0, 0);
  mesh(d, tip, 0xc5e2e5, 0, -0.05, 0, 1, 1, 1);
  mesh(d, round, 0xe4a039, 0, -0.155, 0, 0.048, 0.13, 0.048);
  for (let i = 0; i < 4; i++)
    mesh(d, round, 0x273846, 0, -0.112 - i * 0.026, 0, 0.05, 0.008, 0.05);
  mesh(d, round, 0x274657, 0, -0.265, 0, 0.02, 0.136, 0.02);
  for (let i = 0; i < 2; i++) {
    box(d, color, 0, -0.325, 0, 0.111, 0.088, 0.006).rotation.y =
      (i * Math.PI) / 2;
    box(d, 0xffeed0, 0, -0.345, 0, 0.114, 0.01, 0.007).rotation.y =
      (i * Math.PI) / 2;
  }
  return d;
}

function thrower(v, castPool, time, charge, extension, aim) {
  resetHands(v);
  animate(v, time, 0);
  v.spine.rotation.x = 0.08 * charge - 0.15 * extension;
  v.spine.rotation.y = 0.23 * charge - 0.3 * extension;
  v.head.rotation.y = -v.spine.rotation.y;
  v.head.rotation.x = 0.075 * (aim.y - dartCenter.y);
  v.limbs[0].elbow.rotation.x = 0.45;
  v.limbs[0].shoulder.rotation.z = -0.22;
  v.limbs[1].shoulder.rotation.z = 0.36;
  castPool?.()?.present(v, time);
  const goal = new T.Vector3(
    dartLine.x + 0.04 + 0.16 * (aim.x - dartCenter.x),
    (v.cast ? 1.43 : 1.17) +
      0.21 * charge +
      0.12 * extension +
      0.14 * (aim.y - dartCenter.y),
    dartLine.z + 0.36 - 0.29 * charge + 0.43 * extension,
  );
  reach(v, 1, goal);
  return (v.cast?.hands[1] ?? v.limbs[1].wrist).getWorldPosition(
    new T.Vector3(),
  );
}

export function dartGame({
  scene,
  canvas,
  castPool,
  visitorStyle,
  play,
  reduce,
}) {
  const lens = new T.PerspectiveCamera(43, 1, 0.035, 90);
  const ray = new T.Raycaster();
  const plane = new T.Plane(new T.Vector3(0, 0, -1), dartCenter.z);
  const aim = dartCenter.clone();
  const stage = new T.Group();
  const darts = colors.map((color) => makeDart(stage, color));
  // A gold arc highlights the called number without covering the scoring rings.
  const highlight = new T.Mesh(
    new T.RingGeometry(0.8, 0.833, 24, 1, Math.PI * 0.45, Math.PI * 0.1),
    new T.MeshBasicMaterial({ color: 0xffc443, side: T.DoubleSide }),
  );
  highlight.position.copy(dartCenter);
  highlight.position.z -= 0.004;
  stage.add(highlight);
  const trail = Array.from({ length: 14 }, (_, i) => {
    const ball = new T.Mesh(
      new T.SphereGeometry(0.019, 8, 6),
      new T.MeshBasicMaterial({ color: 0xffcf6e }),
    );
    ball.scale.setScalar(1 - i / 15);
    stage.add(ball);
    return ball;
  });
  const dialog = document.createElement("dialog");
  dialog.id = "darts";
  dialog.setAttribute("aria-label", tr("咖啡厅飞镖"));
  dialog.innerHTML = `
 <div class="dartField" tabindex="0" aria-label="${tr("瞄准飞镖靶，按住左键或空格蓄力，松开投掷")}"><i></i></div>
 <section class="dartScore">
 <div><small>${tr("CAFÉ　/　飞镖")}</small><strong>0</strong></div>
 <div class="dartRound"></div><div class="dartChips"><b></b><b></b><b></b></div>
 </section>
 <div class="dartBonus"></div>
 <button class="dartClose" aria-label="${tr("退出飞镖")}">×</button>
 <section class="dartGuide"><output aria-live="polite"></output>
 <div class="dartMeter"><b></b></div>
 <small>${tr("移动瞄准 · 按住左键或空格，金区松手")}</small>
 <button class="dartReplay" hidden>${tr("再来一局")}</button></section>`;
  const $ = (s) => dialog.querySelector(s);
  const field = $(".dartField"),
    mark = $("i"),
    bar = $(".dartMeter b"),
    replay = $(".dartReplay"),
    message = $("output");
  const chips = [...dialog.querySelectorAll(".dartChips b")];
  let v,
    total,
    count,
    record = 0,
    startAt,
    input,
    shot,
    goals,
    called;
  try {
    record = Number(localStorage.getItem("atm.darts.indoorBest")) || 0;
  } catch {}
  function clearRound() {
    for (const chip of chips) chip.textContent = "·";
    for (const d of darts) d.visible = false;
    called = goals[Math.floor(count / 3)];
    highlight.rotation.z = (Math.PI * sectors.indexOf(called)) / 10;
    $(".dartBonus").textContent = tr("命中 ") + called + tr(" 区　+25");
    $(".dartRound").textContent =
      tr("第 ") + (1 + Math.floor(count / 3)) + tr(" / 3 轮");
  }
  function phase(name) {
    dialog.dataset.phase = name;
  }
  function cancel() {
    startAt = input = null;
    bar.style.left = "0%";
    if (!shot && count < 9) phase("aim");
  }
  function reset() {
    shot = null;
    count = total = 0;
    // Cover different parts of the disk in each round.
    goals = [
      [20, 18, 14],
      [15, 17, 16],
      [19, 13, 12],
    ].map((pair) => pair[Math.floor(Math.random() * pair.length)]);
    aim.copy(dartCenter);
    cancel();
    clearRound();
    for (const b of trail) b.visible = false;
    $("strong").textContent = 0;
    replay.hidden = true;
    mark.hidden = false;
    message.textContent = tr("九镖挑战　·　最佳 ") + record;
    field.focus({ preventScroll: true });
  }
  function power(now) {
    if (startAt == null) return 0;
    const u = Math.max(0, now - startAt) / 1020;
    return 1 - Math.abs(1 - (u % 2));
  }
  function begin(key) {
    if (shot || input != null || count >= 9) return;

    input = key;
    startAt = performance.now();
    phase("charging");
  }
  function release(key) {
    if (key !== input || !dialog.open) return;
    const now = performance.now();
    shot = { at: now, power: power(now), aim: aim.clone() };
    input = startAt = null;
    bar.style.left = shot.power * 100 + "%";
    phase("throw");
    mark.hidden = true;
  }
  function land(d) {
    const { points, label, sector } = scoreImpact(d.position);
    const bonus = sector === called ? 25 : 0;
    const last = chips[count % 3];
    last.textContent = points + bonus;
    count++;
    total += points + bonus;
    $("strong").textContent = total;
    message.textContent = points
      ? label + "  +" + points + (bonus ? tr(" · 目标奖励 +25") : "")
      : shot.power < 0.6
        ? tr("偏低 · 稍晚松手")
        : tr("脱靶 · 调整准星");
    play("dart");
    if (count === 9) {
      if (total > record) {
        record = total;
        try {
          localStorage.setItem("atm.darts.indoorBest", String(total));
        } catch {}
      }
      message.textContent += tr("　 /　本局 ") + total + tr(" · 最佳 ") + record;
      replay.hidden = false;
    }
  }
  function point(e) {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      {
        x: (2 * (e.clientX - rect.left)) / rect.width - 1,
        y: 1 - (2 * (e.clientY - rect.top)) / rect.height,
      },
      lens,
    );
    ray.ray.intersectPlane(plane, aim);
    aim.x = clamp(aim.x, dartCenter.x - 0.975, dartCenter.x + 0.975);
    aim.y = clamp(aim.y, dartCenter.y - 0.985, dartCenter.y + 0.985);
  }
  field.onpointermove = (e) => {
    if (!shot && count < 9 && (input == null || input === e.pointerId))
      point(e);
  };
  field.onpointerdown = (e) => {
    if (e.button !== 0 || input != null || shot || count >= 9) return;
    field.focus();
    field.setPointerCapture(e.pointerId);
    point(e);
    begin(e.pointerId);
  };
  field.onpointerup = (e) => {
    if (input === e.pointerId) {
      point(e);
      release(e.pointerId);
    }
  };
  field.onpointercancel = field.onlostpointercapture = (e) => {
    if (input === e.pointerId) cancel();
  };
  field.onkeydown = (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) begin("space");
      return;
    }
    if (!e.code.startsWith("Arrow") || shot || count >= 9) return;
    e.preventDefault();
    const amount = (e.shiftKey ? 0.009 : 0.04) * scoringRadius;
    const delta = (a, b) =>
      amount * (Number(e.code === a) - Number(e.code === b));
    aim.x =
      dartCenter.x +
      clamp(
        aim.x - dartCenter.x + delta("ArrowLeft", "ArrowRight"),
        -0.96,
        0.96,
      );
    aim.y =
      dartCenter.y +
      clamp(aim.y - dartCenter.y + delta("ArrowUp", "ArrowDown"), -0.96, 0.96);
  };
  field.onkeyup = (e) => {
    if (e.code === "Space") release("space");
  };
  dialog.onkeydown = (e) => {
    if (e.code === "KeyR") dialog.close();
  };
  field.onblur = cancel;
  window.addEventListener("blur", cancel);
  $(".dartClose").onclick = () => dialog.close();
  replay.onclick = reset;
  dialog.onclose = () => {
    if (dialog.open) return;
    cancel();
    shot = null;
    stage.removeFromParent();
    v.cast?.dispose();
    v.body.removeFromParent();
    v = null;
    dialog.remove();
  };
  function camera(push) {
    lens.aspect = canvas.clientWidth / canvas.clientHeight;
    const narrow = lens.aspect < 1;
    lens.fov = narrow ? Math.min(92, 45 / lens.aspect) : 43;
    lens.position.set(
      dartLine.x - (narrow ? 0.82 : 1.05) * (1 - push),
      2.01 - 0.24 * push,
      dartLine.z - 1.33 + 2.15 * push,
    );
    lens.lookAt(
      dartCenter.x + (narrow ? 0.05 : 0.39) * (1 - push),
      dartCenter.y - 0.16 * (1 - push),
      dartCenter.z,
    );
    lens.updateProjectionMatrix();
    lens.updateMatrixWorld();
  }
  function start() {
    if (dialog.open || v) return;
    scene.add(stage);
    v = figure(stage, "visitor", visitorStyle());
    v.agent = { work: [], blocked: [], characterId: "lan" };
    v.performer = true;
    v.motion = {
      ...dartLine,
      x: dartLine.x + 0.31,
      phase: "stand",
      stand: 1,
      stride: 0,
    };
    camera(0);
    document.body.append(dialog);
    dialog.showModal();
    reset();
  }
  function draw(ms, renderer, body, actors) {
    const age = shot ? Math.max(0, (ms - shot.at) / 1000) : 0;
    const releaseAt = 0.18;
    const extension = step(age, 0, releaseAt) * (1 - step(age, 0.32, 0.86));
    const charge = shot ? 1 - extension : step(power(ms), 0, 0.38);
    const hand = thrower(
      v,
      castPool,
      ms / 1000,
      charge * (1 - step(age, 0.23, 0.8)),
      extension,
      aim,
    );
    let push = 0;
    if (count < 9 && !shot?.landed) {
      const d = darts[count % 3];
      d.visible = true;
      if (!shot?.flight) {
        const dir = aim.clone().sub(hand);
        dir.y += 0.75 + 1.8 * (1 - extension);
        dir.normalize();
        d.quaternion.setFromUnitVectors(up, dir);
        d.position.copy(hand).addScaledVector(dir, 0.19);
        d.position.y += 0.058;
      }
      if (shot && age >= releaseAt) {
        if (!shot.flight)
          shot.flight = dartFlight(d.position.clone(), shot.aim, shot.power);
        const f = shot.flight;
        const t = Math.min(f.duration, (age - releaseAt) / 1.65);
        f.sample(t, d.position);
        d.quaternion.setFromUnitVectors(up, f.tangent(t));
        trail.forEach((dot, i) => {
          const time = t - 0.012 * (i + 1);
          dot.visible = time > 0 && t < f.duration;
          if (dot.visible) f.sample(time, dot.position);
        });
        if (t === f.duration) {
          shot.landed = true;
          phase("hit");
          land(d);
        }
      }
    }
    if (shot?.flight) {
      const end = releaseAt + shot.flight.duration * 1.65;
      if (!reduce.matches)
        push =
          step(age, 0.25, end + 0.05) * (1 - step(age, end + 0.34, end + 0.69));
      if (shot.landed && age >= end + 0.7) {
        shot = null;
        if (count < 9 && count % 3 === 0) clearRound();
        phase(count === 9 ? "over" : "aim");
        mark.hidden = count === 9;
        bar.style.left = "0%";
      }
    } else if (!shot) {
      bar.style.left = power(ms) * 100 + "%";
    }
    camera(push);
    const pos = aim.clone().project(lens);
    const rect = canvas.getBoundingClientRect();
    mark.style.left = rect.left + ((1 + pos.x) * rect.width) / 2 + "px";
    mark.style.top = rect.top + ((1 - pos.y) * rect.height) / 2 + "px";
    // Do not let a passer-by or the walking avatar obscure the throwing lane.
    const hide = [
      body,
      ...actors
        .map((a) => a.body)
        .filter(
          (b) =>
            Math.abs(b.position.x - dartLine.x) < 1.65 &&
            b.position.z < 0 &&
            b.position.z > -5,
        ),
    ].filter((b) => b.visible);
    for (const b of hide) b.visible = false;
    try {
      renderer.render(scene, lens);
    } finally {
      for (const b of hide) b.visible = true;
    }
  }
  return {
    start,
    draw,
    get active() {
      return dialog.open;
    },
  };
}
