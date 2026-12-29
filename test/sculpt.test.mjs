import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { defaultStyle, founders } from "../public/cast.js";
import { figure, animate, workstation } from "../public/island.js";
import { pose, accessories } from "../public/portrait.js";
import { coast } from "../public/coast.js";

test("六套造型站姿和坐姿保留关节，站姿鞋底接地", () => {
  const seen = new Set();
  for (const portrait of founders.keys()) {
    const agent = {
      id: "demo-" + portrait,
      portrait,
      state: "idle",
      work: [],
      blocked: [],
    };
    const style = defaultStyle(agent);
    const group = new T.Group();
    const v = figure(group, agent.id, style, true);
    accessories(v, style);
    v.agent = agent;
    v.motion = { stand: 1, phase: "pose", yaw: Math.PI, x: 0, z: 0, stride: 0 };
    animate(v, 1, 0);
    pose(v);
    const seat = workstation(
      group,
      { id: agent.id, x: 0, z: 0, side: 1 },
      style,
    );
    seat.agent = agent;
    animate(seat, 1, 0);
    for (const actor of [seat, v]) {
      assert.equal(actor.eyes.length, 2);
      assert.equal(actor.limbs.length, 2);
      actor.body.updateWorldMatrix(true, true);
      actor.body.traverse((node) => {
        assert.ok(node.matrixWorld.elements.every(Number.isFinite));
        if (!node.isMesh || seen.has(node.geometry)) return;
        seen.add(node.geometry);
        for (const a of Object.values(node.geometry.attributes))
          assert.ok(a.array.every(Number.isFinite));
      });
    }
    for (const leg of v.limbs) {
      const feet = new T.Box3().setFromObject(leg.ankle, true);
      assert.ok(Math.abs(feet.min.y) < 0.01);
    }
  }
});
test("别墅入口挑高超过五米，露台和两翼都在全景模型内", () => {
  const { house } = coast(new T.Scene());
  const bounds = new T.Box3().setFromObject(house, true);
  assert.ok(bounds.max.y > 5);
  assert.ok(bounds.max.x > 10 && bounds.min.x < -10);
  assert.ok(bounds.max.z > 6 && bounds.min.z < -7);
});
