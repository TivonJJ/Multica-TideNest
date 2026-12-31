import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { coast, seated } from "../public/coast.js";
import { animate } from "../public/island.js";
import {
  routines,
  resident,
  walkBack,
  conference,
  breaks,
  workstationPlace,
  aimedAt,
} from "../public/villa-life.js";

const villa = coast(new T.Scene());
villa.furnish(20);
const { plan } = villa;
const worker = (id) => ({
  id: "a" + id,
  state: "working",
  work: [{ status: "running" }],
  blocked: [],
});
function simulation(n = 20) {
  const actors = Array.from({ length: n }, (_, i) => ({
    agent: worker(i),
    motion: resident(i),
  }));
  const life = routines(plan);
  function run(seconds, ids = [], options = {}) {
    const meetings = ids.length
      ? [{ status: "in_progress", agents: ids.map((i) => "a" + i) }]
      : [];
    for (let i = 0; i < Math.round(seconds * 30); i++)
      life.update(actors, meetings, 1 / 30, options);
  }
  return { actors, run };
}
test("满员 20 席都能走到会议桌六席与全部休息点", () => {
  for (let i = 0; i < 20; i++) {
    const { aisle } = workstationPlace(i);
    for (const { aisle: target } of [...conference, ...breaks]) {
      const route = plan.route(aisle, target);
      assert.equal(route.at(-1), target);
      let p = aisle;
      for (const q of route) {
        assert.ok(plan.clear(p, q));
        p = q;
      }
    }
  }
});
test("只移动人物，工位固定，重复会议快照不会重启路线", () => {
  const group = new T.Group(),
    agent = worker(2);
  const v = seated(group, agent, 2);
  v.agent = agent;
  const life = routines(plan);
  const desk = v.root.getWorldPosition(new T.Vector3());
  const phases = new Set();
  for (let i = 0; i < 800; i++) {
    life.update([v], [{ status: "in_progress", agents: [agent.id] }], 1 / 30);
    phases.add(v.motion.phase);
    animate(v, i / 30, 1 / 30);
  }
  assert.deepEqual([...phases], ["rise", "walk", "sit", "meeting"]);
  assert.equal(v.motion.at, conference[0]);
  assert.equal(v.body.position.x, conference[0].x);
  assert.ok(desk.equals(v.root.getWorldPosition(new T.Vector3())));
});
test("会议去重与限座，离线跳过，六人会后返岗", () => {
  const { run, actors } = simulation();
  actors[0].agent.state = "offline";
  run(40, [0, 1, 1, 2, 3, 4, 5, 6, 7]);
  const seated = actors.filter((v) => v.motion.phase === "meeting");
  assert.equal(seated.length, 6);
  assert.equal(new Set(seated.map((v) => v.motion.at)).size, 6);
  assert.equal(actors[7].motion.phase, "desk");
  assert.equal(actors[0].motion.phase, "desk");
  run(40);
  assert.ok(actors.every((v) => v.motion.at === v.motion.desk));
});
test("休息只选空闲成员，工作插入时原地折返，无快照时不发起新休息", () => {
  const { actors, run } = simulation(5);
  for (const v of actors) Object.assign(v.agent, { state: "idle", work: [] });
  actors[0].agent.blocked.push({ id: "issue" });
  actors[1].agent.work.push({ queued: true });
  run(11, [], { focus: "a2" });
  assert.equal(actors[3].motion.goal.phase, "coffee");
  const m = actors[3].motion;
  const before = { ...m };
  actors[3].agent = worker(3);
  run(1 / 30);
  assert.equal(m.goal, m.desk);
  assert.ok(Math.hypot(m.x - before.x, m.z - before.z) < 0.1);
  run(32, [], { stale: true });
  assert.ok(actors.every((v) => v.motion.phase === "desk"));
});
test("走到一半散会可返岗，减少动态时直接落座和复位", () => {
  const { actors, run } = simulation();
  const m = actors[0].motion;
  run(5, [0]);
  assert.equal(m.phase, "walk");
  run(15);
  assert.equal(m.phase, "desk");
  run(1 / 30, [0], { reduced: true });
  assert.equal(m.phase, "meeting");
  run(1 / 30, [], { reduced: true });
  assert.equal(m.phase, "desk");
});
test("只有视线内、在场且未被遮挡的成员可互动", () => {
  const { actors, run } = simulation(1);
  const v = actors[0],
    view = { ...v.motion.desk.visit, y: 1.55 };
  assert.equal(
    aimedAt(actors, view, () => true),
    v,
  );
  assert.equal(
    aimedAt(actors, view, () => false),
    null,
  );
  assert.equal(
    aimedAt(actors, { ...view, yaw: view.yaw + Math.PI }, () => true),
    null,
  );
  assert.equal(
    aimedAt(actors, { ...view, z: 7 }, () => true),
    null,
  );
  run(0.1, [0]);
  assert.equal(
    aimedAt(actors, view, () => true),
    null,
  );
  v.agent.state = "offline";
  run(0.1);
  assert.equal(
    aimedAt(actors, view, () => true),
    null,
  );
});

test("会议中有人离开时其他人保留座位，新人补位", () => {
  const { actors, run } = simulation();
  run(0.1, [2, 5, 10], { reduced: true });
  const seats = actors.map((v) => v.motion.at);
  run(0.1, [10, 3, 5], { reduced: true });
  assert.equal(actors[5].motion.at, seats[5]);
  assert.equal(actors[10].motion.at, seats[10]);
  assert.equal(actors[3].motion.at, seats[2]);
  assert.equal(actors[2].motion.phase, "desk");
});

test("真实玻璃挡住互动视线，门滑开后可以对话", async () => {
  const { hasLineOfSight } = await import("../public/social.js");
  const { house, update } = villa;
  const ray = new T.Raycaster();
  const view = (z) => {
    const eye = new T.Vector3(7.54, 1.55, z);
    house.updateMatrixWorld(true);
    return hasLineOfSight(ray, house, [], eye, {
      motion: { x: 8.48, z, stand: 1 },
    });
  };
  update(0, null);
  assert.equal(view(-4), false);
  assert.equal(view(-1.69), false);
  update(0, null, [{ x: 8.48, z: -1.69 }]);
  assert.equal(view(-1.69), true);
  assert.equal(view(-4), false);
});

test("空闲轮换到咖啡吧、沙发和露台，工作中不离席", () => {
  const { actors, run } = simulation(4);
  for (const v of actors.slice(0, 3))
    Object.assign(v.agent, { state: "idle", work: [] });
  const seen = new Set();
  for (let i = 0; i < 75; i++) {
    run(1);
    for (const v of actors) seen.add(v.motion.phase);
    assert.equal(actors[3].motion.phase, "desk");
  }
  for (const phase of ["coffee", "sofa", "sea"])
    assert.ok(seen.has(phase), phase);
});

test("等待决策可以去沙发，坐在垫上、膝盖在前沿外，恢复工作时离座", () => {
  const { actors, run } = simulation(2);
  for (const { agent } of actors)
    Object.assign(agent, {
      state: "blocked",
      work: [],
      blocked: [{ id: "decision" }],
    });
  const { motion, agent } = actors[0];
  run(28);
  assert.equal(motion.at, breaks[1]);
  assert.equal(actors[1].motion.at, actors[1].motion.desk);
  assert.equal(agent.state, "blocked");
  const person = seated(new T.Group(), agent, 0);
  Object.assign(person, { motion, agent });
  animate(person, 0, 0);
  const seat = villa.house
    .getObjectsByProperty("name", "sofa-seat")
    .map((c) => new T.Box3().setFromObject(c))
    .find((b) => b.min.z < motion.z && b.max.z > motion.z);
  assert.ok(Math.abs(seat.max.y - 0.45) < 0.001);
  for (const { knee, hip } of person.limbs) {
    const joint = hip.getWorldPosition(new T.Vector3());
    assert.ok(joint.x < seat.max.x && joint.x > seat.min.x);
    assert.ok(joint.y > seat.max.y && joint.y - seat.max.y < 0.13);
    assert.ok(knee.getWorldPosition(new T.Vector3()).x > seat.max.x + 0.08);
  }
  const before = person.limbs.map((l) => l.elbow.rotation.x);
  const gaze = person.head.rotation.y;
  animate(person, 2.8, 0.1);
  assert.notDeepEqual(
    person.limbs.map((l) => l.elbow.rotation.x),
    before,
  );
  assert.notEqual(person.head.rotation.y, gaze);
  run(40, [], { focus: agent.id });
  assert.equal(motion.at, breaks[1]);
  assert.ok(walkBack(motion, { x: 0, z: 7.85, yaw: 0 }, plan));
  run(13);
  assert.equal(motion.at, breaks[1]);
  agent.work = [{ queued: true }];
  run(0.1);
  assert.equal(motion.goal, motion.desk);
});

test("点选命中最近的可见角色，隐藏的动物或父级不能抢点击", async () => {
  const { pickObject } = await import("../public/picking.js");
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.1, 100);
  const cat = new T.Group(),
    agent = new T.Group();
  scene.add(cat, agent);
  for (const obj of [cat, agent])
    obj.add(new T.Mesh(new T.SphereGeometry(0.3), new T.MeshBasicMaterial()));
  cat.position.z = -2;
  agent.position.z = -4;
  scene.updateMatrixWorld();
  const target = () => pickObject(camera, { x: 0, y: 0 }, [agent, cat]);
  assert.equal(target(), cat);
  cat.visible = false;
  assert.equal(target(), agent);
  scene.visible = false;
  assert.equal(target(), null);
});

import { approachPlayer } from "../public/briefings.js";
import { period } from "../public/climate.js";
import { stops } from "../public/walk.js";

test("本地时段与手动天气，夜景开灯，雷雨增强海浪且晴天恢复", () => {
  assert.deepEqual([0, 5, 8, 16, 17, 20, 23].map(period), [
    "night",
    "dawn",
    "day",
    "day",
    "dusk",
    "night",
    "night",
  ]);
  const scene = new T.Scene();
  const bay = coast(scene);
  const lamps = [];
  scene.traverse((o) => {
    if (o.isPointLight) lamps.push(o);
  });
  for (const [day, weather] of [
    ["night", "clear"],
    ["dawn", "rain"],
    ["dusk", "storm"],
    ["day", "clear"],
  ]) {
    bay.climateModel.set(day, weather);
    bay.update(0, null, []);
    assert.equal(bay.climateModel.storm, weather === "storm");
    assert.equal(
      lamps.some((o) => o.intensity > 0),
      day !== "day",
    );
  }
});

test("可以当面走到入口、沙滩、钓点，新的工作和会议可打断汇报", () => {
  for (const target of [stops.entry, stops.beach, stops.fishing]) {
    const place = approachPlayer(plan, target);
    assert.ok(place && plan.clear(target, place));
    assert.equal(approachPlayer(plan, target, place), place);
    const sim = simulation(1),
      v = sim.actors[0];
    Object.assign(v.agent, {
      state: "blocked",
      blocked: [{ id: "i" }],
      work: [],
    });
    const opts = { report: { id: "a0", place } };
    sim.run(1, [], opts);
    assert.equal(v.motion.phase, "walk");
    sim.run(36, [], opts);
    assert.equal(v.motion.phase, "report");
    assert.equal(v.motion.stand, 1);
    sim.run(30, [0], opts);
    assert.equal(v.motion.phase, "meeting");
    v.agent = worker(0);
    sim.run(30, [], opts);
    assert.equal(v.motion.phase, "desk");
  }
});

test("下雨时取消露台短休，室内工位和会议仍可用", () => {
  const sim = simulation(5);
  for (const v of sim.actors)
    Object.assign(v.agent, { state: "idle", work: [] });
  sim.run(38);
  assert.ok(sim.actors.some((v) => v.motion.goal.phase === "sea"));
  sim.run(1, [], { wet: true });
  assert.ok(!sim.actors.some((v) => v.motion.goal.phase === "sea"));
});

test("放下的成员从玩家身边寻路返岗，途中会议变更会转向新座位", () => {
  const { actors, run } = simulation(1);
  const m = actors[0].motion;
  assert.ok(walkBack(m, { x: 0, z: 7.85, yaw: 0 }, plan));
  run(0.5, [], { reduced: true });
  assert.ok(m.returning && m.phase === "walk");
  assert.ok(Math.hypot(m.x, m.z - 7.85) < 1);
  run(0.1, [0], { reduced: true });
  assert.equal(m.goal.phase, "meeting");
  assert.ok(m.returning && m.phase === "walk");
  run(23, [0], { reduced: true });
  assert.equal(m.phase, "meeting");
  assert.equal(m.returning, false);
  assert.equal(m.at, m.goal);
});

test("从沙发抱走超过一次休息时长，放在沙滩后仍会逐步走回原座坐下", () => {
  const { actors, run } = simulation(1);
  const { motion, agent } = actors[0];
  Object.assign(agent, { state: "blocked", work: [], blocked: [{ id: "i" }] });
  run(23);
  const seat = motion.at;
  assert.equal(seat.phase, "sofa");
  run(45, [], { focus: agent.id });
  assert.ok(walkBack(motion, stops.beach, plan));
  const phases = new Set();
  for (let i = 0; i < 900 && motion.returning; i++) {
    const { x, z } = motion;
    run(1 / 30);
    assert.ok(Math.hypot(motion.x - x, motion.z - z) < 0.06);
    phases.add(motion.phase);
  }
  assert.deepEqual([...phases], ["walk", "sit", "sofa"]);
  assert.equal(motion.at, seat);
  assert.equal(motion.stand, 0);
});

test("第三人称取玩家身边的可见成员，优先面前，隔墙、离线和远处不触发", () => {
  const { actors } = simulation(2);
  const [side, front] = actors;
  const view = { third: true, x: 0, y: 1.54, z: 0, yaw: 0, pitch: -1.3 };
  Object.assign(side.motion, { x: 1.2, z: 0 });
  Object.assign(front.motion, { x: 0, z: -1.64 });
  assert.equal(
    aimedAt(actors, view, () => true),
    front,
  );
  assert.equal(
    aimedAt(actors, view, (v) => v !== front),
    side,
  );
  assert.equal(
    aimedAt(actors, view, () => false),
    null,
  );
  assert.equal(
    aimedAt(actors, { ...view, yaw: Math.PI }, () => true),
    side,
  );
  side.agent.state = "offline";
  front.motion.z = -2.35;
  assert.equal(
    aimedAt(actors, view, () => true),
    null,
  );
});

test("八人全员空闲时各有休息位，连续快照不重置，雨天转入室内", () => {
  for (const reduced of [false, true]) {
    const { actors, run } = simulation(8);
    const idle = () => {
      for (const v of actors) v.agent = { ...v.agent, state: "idle", work: [] };
    };
    idle();
    run(1 / 30, [], { layout: true, reduced });
    const seats = actors.map((v) => v.motion.at);
    assert.equal(new Set(seats).size, 8);
    assert.ok(seats.every((p) => breaks.includes(p)));
    idle();
    run(95, [], { reduced });
    assert.deepEqual(
      actors.map((v) => v.motion.at),
      seats,
    );
    run(35, [], { wet: true, reduced });
    assert.equal(new Set(actors.map((v) => v.motion.at)).size, 8);
    assert.ok(
      actors.every(
        (v) => breaks.includes(v.motion.at) && v.motion.phase !== "sea",
      ),
    );
    actors[0].agent = worker(0);
    actors[1].agent.work = [{ status: "pending" }];
    run(1 / 30, [2], { wet: true, reduced });
    assert.equal(actors[0].motion.goal.phase, "desk");
    assert.equal(actors[1].motion.goal.phase, "desk");
    assert.equal(actors[2].motion.goal.phase, "meeting");
    run(30, [2], { wet: true, reduced });
    assert.equal(actors[0].motion.phase, "desk");
    idle();
    run(35, [], { wet: true, reduced });
    assert.ok(actors.every((v) => breaks.includes(v.motion.at)));
  }
});
