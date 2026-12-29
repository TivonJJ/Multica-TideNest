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

test("所有脸型搭配三种表情均保留左右眼，月牙笑和减少动态时不压缩眼形", async () => {
  const { choices } = await import("../public/cast.js");
  const agent = {
    id: "sample",
    portrait: 0,
    state: "idle",
    work: [],
    blocked: [],
  };
  for (const face of choices.face)
    for (const expression of choices.expression) {
      const v = workstation(
        new T.Group(),
        { id: agent.id, x: 0, z: 0, side: 1 },
        { ...defaultStyle(agent), face, expression },
      );
      v.agent = agent;
      assert.equal(v.eyes.length, 2);
      assert.ok(v.eyes[0].position.x < 0 && v.eyes[1].position.x > 0);
      const blink = 4.3 * 5 + 0.107 - (v.seed % 17);
      animate(v, blink, 0.016);
      if (expression === "crescent") assert.equal(v.eyes[0].scale.y, 1);
      else assert.ok(v.eyes[0].scale.y < 0.1);
      animate(v, blink, 0);
      assert.equal(v.eyes[0].scale.y, 1);
    }
});

test("三种面部轮廓纵向略长，颊侧平缓，下颌连续收窄", async () => {
  const { choices } = await import("../public/cast.js");
  for (const face of choices.face) {
    const { head } = figure(new T.Group(), "shape", {
      ...defaultStyle({ id: "shape" }),
      face,
    });
    const mesh = head.getObjectByName("face");
    const position = mesh.geometry.attributes.position;
    const rings = new Map();
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i) * head.scale.y;
      const x = Math.abs(position.getX(i) * head.scale.x);
      rings.set(y, Math.max(x, rings.get(y) ?? 0));
    }
    const heights = [...rings.keys()].sort((a, b) => a - b);
    const width = Math.max(...rings.values()) * 2;
    const ratio = (heights.at(-1) - heights[0]) / width;
    assert.ok(ratio > 1.1 && ratio < 1.3, face);
    const cheeks = heights.filter((y) => y >= -0.082 && y <= 0.045);
    assert.ok(cheeks.every((y) => rings.get(y) > (0.96 * width) / 2));
    const chin = heights.filter((y) => y < -0.09);
    assert.ok(
      chin.every((y, i) => !i || rings.get(y) > rings.get(chin[i - 1])),
    );
  }
});
