import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { coast } from "../public/coast.js";
import { seatPosition } from "../public/walk.js";
import { workstationPlace, conference, breaks } from "../public/villa-life.js";
import { throwSpace } from "../public/throw-space.js";
import { defaultStyle, visitorProfile } from "../public/cast.js";
import { stuntStage } from "../public/stunt.js";
import { duel } from "../public/duel.js";

test("前八席分布于四组，横穿中庭无需绕过工位", () => {
  const { plan, furnish } = coast(new T.Scene());
  furnish(8);
  const seats = Array.from({ length: 8 }, (_, i) => seatPosition(i));
  assert.equal(new Set(seats.map((p) => p.x)).size, 4);
  assert.ok(plan.clear({ x: -7.4, z: 0 }, { x: 7.4, z: 0 }));
  for (const p of seats)
    for (const q of seats)
      if (p !== q) assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > 3);
});

test("每种人数的所有座位、会议和短休位都能在附近找到完整落地区域", () => {
  const { plan, furnish } = coast(new T.Scene());
  for (let n = 1; n <= 20; n++) {
    furnish(n);
    for (const place of [
      ...Array.from({ length: n }, (_, i) => workstationPlace(i)),
      ...breaks,
      ...conference,
    ]) {
      const spot = throwSpace(plan, place);
      assert.ok(spot, place.key);
      const { x, z, yaw, width } = spot;
      assert.ok(width > 0);
      assert.ok(plan.clear(place.aisle, spot));
      assert.ok(Math.hypot(x - place.x, z - place.z) < 3);
      const point = (a, b) => ({
        x: x + a * Math.cos(yaw) + b * Math.sin(yaw),
        z: z - a * Math.sin(yaw) + b * Math.cos(yaw),
      });
      for (const side of [-width, 0, width])
        assert.ok(plan.clear(point(-1.96, side), point(1.29, side)));
    }
  }
  assert.equal(throwSpace({ clear: () => false }, conference[0]), null);
});

test("现场抱摔只在绘制时替换角色，即使渲染异常也恢复原场景", () => {
  const world = new T.Scene(),
    { house, plan } = coast(world);
  const source = { body: new T.Group() },
    visitor = new T.Group(),
    stage = stuntStage();
  world.add(source.body, visitor);
  const roof = house.getObjectByName("canopy");
  roof.visible = true;
  const size = world.children.length,
    place = workstationPlace(0);
  const style = defaultStyle(visitorProfile);
  stage.start(style, style, {
    world,
    house,
    source,
    place,
    spot: throwSpace(plan, place),
    visitor: place.visit,
  });
  for (const t of [0, 1, 2.8, 4.3]) {
    stage.frame(t, 1.6);
    assert.throws(
      () =>
        stage.render(
          {
            render(scene) {
              assert.equal(scene, world);
              assert.equal(world.children.length, size + 1);
              assert.ok(
                !visitor.visible && !source.body.visible && !roof.visible,
              );
              throw new Error("interrupted");
            },
          },
          visitor,
        ),
      /interrupted/,
    );
    assert.ok(visitor.visible && source.body.visible && roof.visible);
    assert.equal(world.children.length, size);
  }
  stage.clear();
  stage.start(style, style);
  stage.render(
    {
      render(scene) {
        assert.equal(scene, stage.scene);
      },
    },
    visitor,
  );
});

test("擂台三种克制、平局、重复出招和先取三分", () => {
  for (let move = 0; move < 3; move++) {
    const match = duel(() => move / 3);
    match.start();
    match.play(move);
    match.play((move + 2) % 3);
    assert.deepEqual(match.state.score, [0, 0]);
    match.tick(2);
    match.play((move + 1) % 3);
    assert.deepEqual(match.state.score, [0, 1]);
    for (let i = 0; i < 3; i++) {
      match.tick(2);
      match.play((move + 2) % 3);
    }
    match.tick(2);
    assert.equal(match.state.phase, "over");
    assert.deepEqual(match.state.score, [3, 1]);
    match.start();
    assert.deepEqual(match.state.score, [0, 0]);
  }
});

test("擂台超时判负，减少动态时等待玩家选择", () => {
  const match = duel(),
    relaxed = duel(() => 0, true);
  match.start();
  relaxed.start();
  for (let i = 0; i < 3; i++) {
    match.tick(2.4);
    match.tick(2);
  }
  relaxed.tick(99);
  assert.deepEqual(match.state.score, [0, 3]);
  assert.equal(match.state.phase, "over");
  assert.equal(relaxed.state.phase, "choose");
});

test("正反两侧抱摔和格挡后都能重开，临时骨架与星星位置有效", () => {
  const stage = stuntStage();
  const hero = defaultStyle(visitorProfile);
  const other = defaultStyle({ id: "demo", portrait: 2 });
  for (const reduced of [false, true]) {
    stage.start(hero, other);
    let opponent;
    const match = duel(() => opponent / 3, reduced);
    for (const [theirMove, move] of [
      [2, 1],
      [1, 2],
      [0, 2],
    ]) {
      opponent = theirMove;
      match.start();
      for (let round = 0; round < 3; round++) {
        match.play(move);
        for (const dt of [0.2, 0.65, 0.4, 0.62]) {
          match.tick(dt);
          stage.duelFrame(match.state, reduced ? 0.55 : 1.5, reduced);
          stage.scene.updateMatrixWorld(true);
          stage.scene.traverseVisible((o) =>
            assert.ok(o.matrixWorld.elements.every(Number.isFinite)),
          );
        }
      }
      assert.equal(match.state.phase, "over");
    }
    stage.clear();
  }
});
