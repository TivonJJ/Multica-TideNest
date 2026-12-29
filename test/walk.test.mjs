import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { coast } from "../public/coast.js";
import { room, visitor, doors, stops, seatPosition } from "../public/walk.js";

import { workstationPlace } from "../public/villa-life.js";
const deskVisit = (i) => workstationPlace(i).visit;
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
  const outside = { x: 7.56, z: -4 },
    inside = { x: 8.42, z: -4 };
  assert.ok(plan.free(outside) && plan.free(inside));
  assert.ok(!plan.clear(outside, inside));
  assert.ok(!plan.clear(inside, outside));
  assert.ok(plan.clear({ x: 7.56, z: -1.5 }, { x: 8.42, z: -1.5 }));
  const detour = plan.route(outside, inside);
  assert.ok(detour.some((p) => p.z > -2.72 && p.z < -0.66));
  assert.deepEqual(plan.route(outside, { x: 8, z: -4 }), []);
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
  v.advance(0.1, new Set(["KeyD", "KeyS", "ShiftLeft"]));
  assert.ok(!v.navigating);
  assert.ok(
    Math.abs(Math.hypot(v.position.x - x, v.position.z - z) - 0.265) < 1e-6,
  );
});
test("跳跃不允许连跳、穿桌或掉出露台，俯仰有界", () => {
  const v = visitor(plan);
  Object.assign(v.position, { x: 0.99, z: seatPosition(2).z });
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
  assert.ok(plan.free(v.position) && v.position.z > -10.43);
  v.look(0, 5000);
  assert.ok(Math.abs(v.position.pitch) < Math.PI / 2);
});

test("1 到 20 人逐席扩容，所有工位和房间始终可从入口到达", () => {
  const { plan, furnish } = coast(new T.Scene());
  for (let n = 1; n <= 20; n++) {
    furnish(n);
    const positions = new Set();
    for (let i = 0; i < n; i++) {
      const seat = seatPosition(i);
      positions.add(JSON.stringify(seat));
      assert.ok(!plan.free(seat));
      const visit = deskVisit(i);
      assert.equal(room(visit), "办公区");
      assert.equal(plan.route(stops.entry, visit).at(-1), visit);
    }
    assert.equal(positions.size, n);
    for (const target of Object.values(stops)) {
      const route = plan.route(stops.entry, target);
      assert.equal(route.at(-1), target);
      let p = stops.entry;
      for (const point of route) {
        assert.ok(plan.clear(p, point));
        p = point;
      }
    }
  }
  // Shrinking the team must release the extra desks and restore the conversation area.
  assert.equal(furnish(20), false);
  assert.ok(!plan.free(seatPosition(19)));
  assert.ok(furnish(6));
  assert.ok(plan.free(seatPosition(19)));
  assert.ok(!plan.free({ x: 5.69, z: 0 }));
});

test("满员时每个工位都能去各房间，两道玻璃门随靠近打开并在离开后复位", () => {
  const { house, plan, furnish, update } = coast(new T.Scene());
  furnish(20);
  for (let i = 0; i < 20; i++) {
    for (const target of Object.values(stops)) {
      const start = deskVisit(i);
      const path = plan.route(start, target);
      assert.equal(path.at(-1), target);
      let p = start;
      for (const point of path) {
        assert.ok(plan.clear(p, point));
        p = point;
      }
    }
  }
  for (const door of doors) {
    const middle = (door.start + door.end) / 2;
    const pane = house.children.find(
      (o) => o.position.x === 8.09 && o.position.z === middle,
    );
    assert.ok(pane);
    update(2, { x: 8, z: middle });
    assert.ok(Math.abs(pane.position.z - middle) > door.end - door.start);
    update(3, stops.entry);
    assert.equal(pane.position.z, middle);
  }
});

test("步行与 Shift 跑动共享方向，跑动使用独立步幅", () => {
  const v = visitor(plan);
  const z = v.position.z;
  v.advance(0.1, new Set(["KeyW"]));
  assert.ok(Math.abs(z - v.position.z - 0.168) < 1e-6);
  v.advance(0.1, new Set(["KeyW", "ShiftRight"]));
  assert.ok(Math.abs(z - v.position.z - 0.168 - 0.265) < 1e-6);
});
