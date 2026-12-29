import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { coast } from "../public/coast.js";
import {
  room,
  visitor,
  deskVisit,
  stops,
  seatPosition,
} from "../public/walk.js";

const { plan } = coast(new T.Scene());
const idle = new Set();
test("入口、六席、休息室、会议室与露台之间均有可走路线", () => {
  const destinations = [
    ...Object.values(stops),
    ...Array.from({ length: 6 }, (_, i) => deskVisit(i)),
  ];
  for (const start of destinations) {
    for (const target of destinations) {
      const route = plan.route(start, target);
      assert.equal(route.at(-1), target);
      let prev = start;
      for (const point of route) {
        assert.ok(plan.clear(prev, point));
        prev = point;
      }
    }
  }
  for (let i = 0; i < 6; i++) assert.equal(plan.free(seatPosition(i)), false);
});
test("沿通道穿过门洞，不能横穿玻璃或穿过薄隔断", () => {
  const outside = { x: 3.56, z: 0 },
    inside = { x: 4.16, z: 0 };
  assert.ok(plan.free(outside) && plan.free(inside));
  assert.ok(!plan.clear(outside, inside));
  assert.ok(!plan.clear(inside, outside));
  assert.ok(plan.clear({ x: 3.56, z: 3.1 }, { x: 4.16, z: 3.1 }));
  const detour = plan.route(outside, inside);
  assert.ok(detour.some((p) => p.z > 2.4 && p.z < 4.1));
  assert.deepEqual(plan.route(outside, { x: 3.88, z: 0 }), []);
});
test("自动带路完整绕行，WASD 可中断，斜向速度不叠加", () => {
  const v = visitor(plan);
  for (const target of [
    stops.meeting,
    stops.lounge,
    deskVisit(5),
    stops.terrace,
  ]) {
    assert.ok(v.go(target));
    for (let i = 0; i < 600 && v.navigating; i++) {
      const from = { ...v.position };
      v.advance(1 / 30, idle);
      assert.ok(plan.clear(from, v.position));
    }
    assert.deepEqual(v.position, { ...target, height: 0 });
  }
  assert.equal(room(v.position), "海景露台");
  v.go(stops.entry);
  const { x, z } = v.position;
  v.advance(0.1, new Set(["KeyD", "KeyS"]));
  assert.ok(!v.navigating);
  assert.ok(
    Math.abs(Math.hypot(v.position.x - x, v.position.z - z) - 0.265) < 1e-6,
  );
});
test("跳跃不允许连跳、穿桌或掉出露台，俯仰有界", () => {
  const v = visitor(plan);
  Object.assign(v.position, { x: 0.99, z: 0 });
  v.jump();
  let peak = 0;
  for (let i = 0; i < 30; i++) {
    if (i === 8) v.jump();
    v.advance(1 / 30, new Set(["KeyD"]));
    peak = Math.max(peak, v.position.height);
  }
  assert.ok(peak > 0.46 && peak < 0.5);
  assert.ok(!v.airborne);
  assert.ok(v.position.x < 1.21);
  Object.assign(v.position, stops.terrace);
  v.jump();
  for (let i = 0; i < 20; i++) v.advance(0.1, new Set(["KeyW"]));
  assert.ok(plan.free(v.position) && v.position.z >= -7.42);
  v.look(0, 5000);
  assert.ok(Math.abs(v.position.pitch) < Math.PI / 2);
});
