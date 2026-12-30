import { activityModels } from "../public/activity-models.js";
import { figure } from "../public/island.js";
import { wildlife, trails } from "../public/wildlife.js";
import { surfLevel } from "../public/radio.js";
import { visitorBody } from "../public/visitor-body.js";
import { visitorProfile, defaultStyle } from "../public/cast.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { coast } from "../public/coast.js";
import { beachVisit } from "../public/bay.js";
import { shoreline } from "../public/beach.js";
import { stops, room, streetView } from "../public/walk.js";
import {
  recreation,
  volleyball,
  pools,
  curb,
  nearestPool,
  shells,
  shower,
  court,
} from "../public/recreation.js";
const idle = new Set();
const { plan, furnish } = coast(new T.Scene());

test("入口通往椰林大道，行人止于路沿，原泳池不再触发游泳", () => {
  assert.equal(pools.length, 1);
  assert.equal(room(stops.avenue), "椰林大道");
  assert.equal(room(stops.shower), "露天淋浴");
  assert.ok(!plan.clear(stops.entry, stops.avenue));
  assert.equal(plan.route(stops.entry, stops.avenue).at(-1), stops.avenue);
  assert.equal(room({ x: 2, z: 15 }), "花园长廊");
  assert.equal(plan.free({ x: 0, z: curb }), false);
  assert.equal(plan.free({ x: 7.9, z: 11.15 }), false);
  assert.equal(nearestPool({ x: 0, z: 13.12 }), undefined);
  assert.equal(recreation(() => {}).use("e", stops.avenue), false);
});
test("沙滩可横穿至两端，远处海岸连续，西侧甩竿和收线都在水面", () => {
  furnish(20);
  for (const x of [-21.9, 21.9]) {
    const point = { x, z: -22 };
    assert.equal(room(point), "潮汐湾沙滩");
    assert.equal(plan.route(stops.entry, point).at(-1), point);
    assert.ok(shoreline(x) < -24);
  }
  for (const x of [-60, 60]) assert.ok(shoreline(x) < -20);
  for (const x of [-27.68, -23.56]) assert.ok(shoreline(x) > -7.24 + 1.6);
});
test("街边低机位或漫游至长廊外段时遮挡工作信息，俯瞰和回到入口后恢复", () => {
  const high = { y: 25, z: 34 },
    low = { y: 2, z: 23 };
  assert.equal(streetView(high), false);
  assert.equal(streetView(low), true);
  assert.equal(streetView(high, stops.avenue), true);
  assert.equal(streetView(high, stops.entry), false);
});
test("两条车道方向相反，车流只在路面移动，时间归零恢复原位", () => {
  const scene = new T.Scene(),
    villa = coast(scene);
  const road = scene.getObjectByName("palm-avenue");
  const cars = road.children.filter((c) => c.name === "avenue-car");
  const start = cars.map((car) => car.position.clone());
  assert.equal(new Set(start.map((p) => p.z)).size, 2);
  villa.update(1);
  const delta = cars.map((car, i) => car.position.x - start[i].x);
  assert.ok(delta.some((d) => d > 0) && delta.some((d) => d < 0));
  cars.forEach((car, i) => {
    assert.equal(car.position.z, start[i].z);
    assert.ok(car.position.z > curb && Math.abs(delta[i]) < 6);
  });
  villa.update(0);
  cars.forEach((car, i) => assert.deepEqual(car.position, start[i]));
});
test("露台水池和球网阻挡步行，池边、花洒、球场和西岸拾取点有路可走", () => {
  for (const n of [1, 6, 20]) {
    furnish(n);
    for (const obstacle of [...pools, court])
      assert.equal(plan.free(obstacle), false);
    for (const point of [
      stops.terrace,
      stops.pool,
      stops.shower,
      stops.volley,
      stops.reef,
      stops.fishing,
      ...shells,
    ]) {
      assert.ok(plan.free(point));
      assert.equal(plan.route(stops.entry, point).at(-1), point);
    }
  }
});
test("E 拿咖啡、F 喝、R 收放，持杯冲洗自动收起，结束能取回", () => {
  const sounds = [],
    v = beachVisit((id) => sounds.push(id)),
    p = { ...stops.cafe };
  assert.ok(v.use("e", p));
  assert.ok(v.use("f", p));
  assert.equal(v.use("r", p), false);
  v.advance(2);
  assert.ok(v.use("r", p));
  assert.equal(v.cup, "counter");
  v.use("e", p);
  Object.assign(p, stops.shower);
  assert.match(v.commands(p).e, /花洒/);
  assert.ok(v.use("e", p));
  assert.equal(v.cup, "bag");
  assert.deepEqual(v.sports.activity.position, shower);
  assert.equal(v.use("f", p), false);
  assert.ok(v.use("e", p));
  assert.deepEqual(p, stops.shower);
  assert.equal(v.sports.activity, null);
  v.use("r", p);
  assert.equal(v.cup, "hand");
  assert.deepEqual(sounds, ["cup", "sip", "cup", "cup", "swim", "cup"]);
});
test("游泳和加速划水限制在池内，上岸恢复入水前的朝向和位置", () => {
  const s = recreation(() => {});
  for (const stop of [stops.pool, stops.terrace]) {
    const p = { ...stop };
    assert.ok(s.use("e", p));
    const { position, pool } = s.activity;
    assert.equal(pool, pools[0]);
    const start = position.z;
    s.use("f", p);
    s.advance(p, 0.25, idle);
    assert.ok(Math.abs(position.z - start) > 0.6);
    for (const dir of ["KeyW", "KeyA", "KeyS", "KeyD"]) {
      for (let j = 0; j < 60; j++) s.advance(p, 0.2, new Set([dir]));
      assert.ok(
        Math.abs(position.x) < pool.w / 2 &&
          Math.abs(position.z - pool.z) < pool.d / 2,
      );
    }
    assert.ok(s.use("r", p));
    assert.deepEqual(p, stop);
  }
});
test("西岸 5 枚贝壳每次漫游只可各拾取一次", () => {
  const s = recreation(() => {});
  assert.ok(!s.use("e", stops.beach));
  for (const q of shells) {
    assert.ok(s.use("e", q));
    assert.ok(!s.use("e", q));
  }
  assert.equal(s.collected.size, 5);
});
test("F 甩竿，提前收线和错过窗口均不得分，提竿后放流计数", () => {
  const s = recreation(
      () => {},
      () => 0,
    ),
    p = { ...stops.fishing };
  assert.ok(s.use("e", p));
  const rod = () => s.use("f", p);
  rod();
  rod();
  assert.match(s.status(p), /提前/);
  rod();
  s.advance(p, 4.4, idle);
  assert.match(s.status(p), /游走/);
  assert.equal(s.caught, 0);
  rod();
  s.advance(p, 1, idle);
  assert.equal(s.activity.phase, "wait");
  s.advance(p, 1.2, idle);
  assert.match(s.choices(p).f, /提竿/);
  rod();
  assert.equal(s.activity.phase, "fight");
  assert.equal(s.caught, 0);
  let held = true;
  for (let i = 0; i < 150 && s.activity.phase === "fight"; i++) {
    if (s.activity.tension > 0.7) held = false;
    if (s.activity.tension < 0.28) held = true;
    s.advance(p, 0.05, held ? new Set(["KeyF"]) : idle);
  }
  assert.equal(s.activity.phase, "land");
  assert.match(s.status(p), /银鲳/);
  assert.equal(s.caught, 1);
  rod();
  assert.match(s.status(p), /已放流/);
  assert.ok(s.use("r", p));
  assert.deepEqual(p, stops.fishing);
});
test("排球发球、移动、回击、胜负和重新开局", () => {
  for (const dt of [1 / 60, 0.2]) {
    const g = volleyball();
    const until = (done, keys = idle) => {
      for (let t = 0; t < 5 && !done(); t += dt) g.update(dt, keys);
      assert.ok(done(), g.phase);
    };
    for (let i = 0; i < 3; i++) {
      g.strike();
      until(() => g.phase === "return");
      until(() => g.phase === "serve" || g.phase === "over");
    }
    assert.equal(g.rival, 3);
    g.strike();
    assert.equal(g.rival, 0);
    for (let i = 0; i < 3; i++) {
      g.strike();
      for (let rally = 0; rally < 8; rally++) {
        until(() => g.phase !== "away");
        if (g.phase !== "return") break;
        until(() => g.ready(), new Set([g.landing < 0 ? "KeyA" : "KeyD"]));
        g.strike();
      }
      assert.equal(g.you, i + 1);
    }
    assert.equal(g.you, 3);
    assert.equal(g.phase, "over");
  }
});

test("海边的风浪声在室内静音，随距离增加并封顶", () => {
  assert.equal(surfLevel(), 0);
  assert.equal(surfLevel(stops.entry), 0);
  assert.equal(surfLevel(stops.office), 0);
  assert.equal(surfLevel(stops.avenue), 0);
  assert.ok(surfLevel(stops.terrace) < surfLevel(stops.beach));
  assert.ok(surfLevel(stops.fishing) > 0.6);
  assert.equal(surfLevel(stops.beach), 1);
});

test("球场沿海岸布置，W/S 朝海或别墅移动，落点在场内", () => {
  const p = { ...stops.volley };
  const s = recreation(() => {});
  s.use("e", p);
  s.advance(p, 0.1, idle);
  const { x, z } = s.activity.position;
  assert.ok(x > court.x);
  s.advance(p, 0.3, new Set(["KeyW"]));
  assert.ok(s.activity.position.z < z);
  assert.equal(s.activity.position.x, x);
  assert.ok(Math.abs(s.activity.position.z - court.z) < court.half);
  s.advance(p, 0.5, new Set(["KeyS"]));
  assert.ok(s.activity.position.z > z);
});

test("三只动物持续在沙滩与办公室的空闲通道活动，路线不穿工位和球场", () => {
  for (const n of [1, 6, 20]) {
    furnish(n);
    for (const path of trails)
      for (const z of path.z) {
        assert.ok(plan.clear({ x: -path.half, z }, { x: path.half, z }));
        if (z < -15) assert.ok(Math.abs(z - court.z) > court.half + 0.5);
      }
  }
  const group = new T.Group();
  const frame = wildlife(group, () => 0.4),
    seen = new Set();
  for (let i = 0; i < 150; i++) {
    frame(i);
    const visible = group.children.filter((o) => o.visible);
    assert.equal(visible.length, 3);
    for (const a of visible) {
      seen.add(a.name);
      assert.ok(plan.free(a.position));
    }
  }
  assert.deepEqual(seen, new Set(["cat", "dog", "lizard"]));
});
test("下水、冲洗、打球用泳装，躺椅保留自选造型", () => {
  const scene = new T.Scene();
  const { house } = coast(scene);
  const rack = house.getObjectByName("pool-outfit");
  const body = visitorBody(scene, house, new T.PerspectiveCamera());
  body.dress(defaultStyle(visitorProfile));
  const visit = beachVisit(() => {});
  const draw = (p) => body.render(p, visit, true, 1, 0.033, false);
  const casual = scene.getObjectByName("visitor-casual"),
    swim = scene.getObjectByName("visitor-swim");
  for (const dest of ["pool", "terrace", "shower", "volley", "beach"]) {
    const p = { ...stops[dest], height: 0 };
    draw(p);
    assert.ok(visit.use("e", p));
    draw(p);
    assert.equal(swim.visible, dest !== "beach");
    assert.equal(casual.visible, dest === "beach");
    assert.equal(!!scene.getObjectByName("volley-rival"), dest === "volley");
    assert.equal(rack.visible, dest === "pool" || dest === "terrace");
    assert.equal(
      rack.children[0].children[0].geometry,
      casual.children[0].children[0].geometry,
    );
    assert.ok(!rack.getObjectByName("visitor-swim"));
    visit.use(dest === "beach" ? "e" : "r", p);
    draw(p);
    assert.ok(casual.visible && !swim.visible);
    assert.equal(scene.getObjectByName("volley-rival"), undefined);
    assert.ok(!rack.visible);
  }
});
test("持续拉紧会断线，长时间不收线会脱钩，退出清除收线状态", () => {
  for (const held of [true, false]) {
    const s = recreation(
      () => {},
      () => 0.85,
    );
    const p = { ...stops.fishing };
    s.use("e", p);
    s.use("f", p);
    assert.ok(s.activity.wait > 6);
    s.advance(p, 7, idle);
    s.use("f", p);
    assert.equal(s.activity.fish.name, "蓝鳍鲹");
    for (let j = 0; j < 100 && s.activity.phase === "fight"; j++)
      s.advance(p, 0.1, held ? new Set(["KeyF"]) : idle);
    assert.match(s.status(p), held ? /断了/ : /脱钩/);
    assert.equal(s.caught, 0);
    s.use("r", p);
    assert.equal(s.activity, null);
  }
});

test("游泳时水下的手向后推水，另一只手同时向前回臂", () => {
  const scene = new T.Scene();
  const swimmer = figure(scene, "visitor", defaultStyle(visitorProfile));
  const draw = activityModels(scene);
  const sample = (stroke) => {
    swimmer.body.rotation.set(0, 0, 0, "YXZ");
    swimmer.body.position.set(0, 0, 0);
    draw(
      {
        collected: new Set(),
        activity: {
          type: "pool",
          position: { x: 0, z: 0 },
          stroke,
          moving: true,
        },
      },
      swimmer,
      0.02,
    );
    return swimmer.limbs.map((l) => l.wrist.getWorldPosition(new T.Vector3()));
  };
  const before = sample(1.8),
    after = sample(2.4);
  assert.ok(before[0].y < before[1].y);
  assert.ok(after[0].z > before[0].z);
  assert.ok(after[1].z < before[1].z);
});

test("球场两侧均可进入，提前扣球无效，抓准空档扣球得分，退出复原", () => {
  for (const side of [-1, 1]) {
    const start = {
      x: side * (court.depth + 0.2),
      z: court.z,
      yaw: 0.75,
      pitch: -0.4,
    };
    const p = { ...start };
    const s = recreation(() => {});
    assert.match(s.choices(p).e, /挑战 AI/);
    assert.ok(s.use("e", p));
    const g = s.activity.game;
    s.use("spike", p);
    assert.equal(g.phase, "serve");
    s.use("f", p);
    for (let n = 0; n < 180 && !g.canSpike(); n++) {
      const keys =
        g.phase === "return" && Math.abs(g.landing - g.player.x) > 0.1
          ? new Set([g.landing < g.player.x ? "KeyA" : "KeyD"])
          : idle;
      s.advance(p, 0.033, keys);
    }
    assert.equal(g.canSpike(), true);
    s.use("spike", p);
    assert.match(s.status(p), /精准扣球/);
    for (let n = 0; n < 40; n++) s.advance(p, 0.033, idle);
    assert.equal(g.you, 1);
    assert.equal(g.best, 3);
    assert.ok(s.use("r", p));
    assert.deepEqual(p, start);
  }
});

test("精准提竿与反向控竿加快收线并降低张力，鱼会掉头", () => {
  function hook(delay) {
    const s = recreation(
      () => {},
      () => 0,
    );
    const p = { ...stops.fishing };
    s.use("e", p);
    s.use("f", p);
    s.advance(p, 2.1 + delay, idle);
    s.use("f", p);
    return { s, p, a: s.activity };
  }
  const early = hook(0.3),
    late = hook(0.97),
    wrong = hook(0.3);
  assert.ok(early.a.progress > late.a.progress);
  const pull = (f, k) => f.s.advance(f.p, 0.1, new Set(["KeyF", k]));
  for (let i = 0; i < 7; i++) {
    pull(early, "KeyA");
    pull(wrong, "KeyD");
  }
  assert.ok(early.a.tension < wrong.a.tension);
  assert.ok(early.a.progress > wrong.a.progress);
  assert.equal(early.a.side, 1);
  for (let i = 0; i < 10; i++) pull(early, "KeyA");
  assert.equal(early.a.side, -1);
  pull(early, "KeyD");
  assert.equal(early.a.steer, 1);
});

test("动物在长时间互动、跨越原路线终点和放下后保持可见且不会被拉回旧路线", () => {
  const root = new T.Group();
  const update = wildlife(root, () => 0.31, plan);
  update(0);
  const pet = root.getObjectByName("dog");
  pet.userData.handled = true;
  pet.position.set(0, 1, 7.2);
  for (let i = 0; i < 360; i++) {
    update(i * 0.2);
    assert.equal(pet.visible, true);
    assert.deepEqual(pet.position.toArray(), [0, 1, 7.2]);
  }
  delete pet.userData.handled;
  pet.position.y = 0;
  pet.userData.restUntil = performance.now() - 1;
  for (let i = 360; i < 680; i++) {
    const before = pet.position.clone();
    update(i * 0.2);
    assert.ok(pet.visible && pet.scale.x > 0.7);
    assert.ok(plan.clear(before, pet.position));
    assert.ok(pet.position.distanceTo(before) < 0.22);
  }
});
