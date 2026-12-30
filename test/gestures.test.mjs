import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { defaultStyle, visitorProfile } from "../public/cast.js";
import { animate, figure } from "../public/island.js";
import { reactFace, speakingMouth } from "../public/face.js";
import { expressionFor } from "../public/social.js";
import { stuntStage } from "../public/stunt.js";
import { carryRig } from "../public/carry.js";
import { stops } from "../public/walk.js";

const actor = Object.freeze({
  agent: Object.freeze({
    id: "demo",
    name: "林",
    portrait: 2,
    state: "working",
    work: [{ status: "running" }],
    blocked: [],
  }),
  style: Object.freeze(defaultStyle({ id: "demo", portrait: 2 })),
  motion: Object.freeze({ x: 1, z: 2, phase: "desk" }),
});
test("五种互动使用不同表情，恢复本人眼睛、眉毛与嘴型", () => {
  const stages = ["wave", "shake", "cheer", "slap", "scold"].map((kind) =>
    expressionFor({ kind, age: 1 }),
  );
  assert.deepEqual(stages, ["wink", "smile", "joy", "hurt", "worried"]);
  for (const face of ["oval", "heart", "peach"]) {
    const { head } = figure(new T.Group(), "sample", {
      ...actor.style,
      face,
      expression: "crescent",
    });
    const originals = head.children.slice();
    for (const kind of [...stages, "shock", ...stages]) {
      reactFace(head, kind);
      const masks = head.children.filter(
        (o) => o.name.startsWith("reaction-") && o.visible,
      );
      assert.equal(masks.length, 1);
      assert.equal(masks[0].name, "reaction-" + kind);
    }
    reactFace(head);
    assert.deepEqual(
      head.children.filter((o) => o.visible),
      originals,
    );
    assert.equal(head.children.length, originals.length + 6);
  }
});
test("临时模型可以从露台池边两处抛出，只响一次水声，结束不改 Agent 工位或任务", () => {
  const scene = new T.Scene(),
    sounds = [];
  const hero = figure(scene, "visitor", defaultStyle(visitorProfile));
  hero.agent = visitorProfile;
  hero.motion = { phase: "stand", stand: 1, x: 0, z: 0, yaw: 0, stride: 0 };
  const carry = carryRig(scene, (id) => sounds.push(id));
  const before = JSON.stringify(actor);
  for (const dest of [stops.terrace, stops.pool]) {
    const p = { ...dest };
    carry.grab(actor, dest === stops.pool ? "hug" : "carry");
    const outfit = carry.active.guest;
    assert.equal(carry.toss(stops.entry), false);
    assert.equal(carry.toss(stops.avenue), false);
    assert.equal(carry.toss(stops.beach), false);
    assert.equal(carry.toss(p), true);
    assert.equal(carry.toss(p), false);
    for (let i = 0; i < 32; i++) {
      carry.advance(p, 0.1);
      animate(hero, 1, 0.1);
      carry.render(hero, p, false);
      if (i === 16) {
        assert.equal(carry.active.guest, outfit);
        assert.ok(outfit.body.visible);
        assert.deepEqual(carry.active.cast.children, [outfit.body]);
        assert.equal(carry.active.flight.splashed, true);
      }
    }
    assert.equal(carry.active, null);
    assert.equal(p.x, dest.x);
    assert.equal(p.z, dest.z);
  }
  assert.deepEqual(sounds, ["swim", "swim"]);
  carry.grab(actor);
  const p = { ...stops.pool };
  carry.toss(p);
  carry.release();
  carry.advance(p, 3);
  assert.equal(carry.active, null);
  assert.equal(sounds.length, 2);
  assert.equal(JSON.stringify(actor), before);
});
test("抱摔小场景可重复播放，不持有办公模型", () => {
  const s = stuntStage();
  let count;
  for (let i = 0; i < 2; i++) {
    s.start(defaultStyle(visitorProfile), actor.style);
    for (const time of [0, 0.7, 1.45, 2.4, 3.69]) {
      s.frame(time, i ? 0.65 : 1.55);
      s.scene.updateMatrixWorld(true);
      s.scene.traverseVisible((o) =>
        assert.ok(o.matrixWorld.elements.every(Number.isFinite)),
      );
    }
    if (i) assert.equal(s.scene.children.length, count);
    count = s.scene.children.length;
  }
});

test("对话口型跟随脸部曲面，保留眨眼并恢复三种原始表情", () => {
  for (const expression of ["soft", "crescent", "grin"]) {
    const { head, eyes } = figure(new T.Group(), "talk", {
      ...actor.style,
      expression,
    });
    const old = head.children.slice();
    const meshes = new Set();
    for (let i = 0; i <= 60; i++) {
      speakingMouth(head, i / 60);
      assert.equal(old.filter((obj) => !obj.visible).length, 1);
      assert.ok(eyes.every((eye) => eye.visible));
      meshes.add(head.children.at(-1).geometry);
    }
    assert.equal(meshes.size, 7);
    speakingMouth(head);
    assert.deepEqual(
      head.children.filter((obj) => obj.visible),
      old,
    );
  }
});

test("各角色均可抱起和亲吻，反应随形象变化，抱起时远离水池不能误抛", async () => {
  const { characters } = await import("../public/characters.js");
  const { affection } = await import("../public/affection.js");
  const carry = carryRig(new T.Scene(), () => {});
  const lines = new Set();
  for (const [id, profile] of Object.entries(characters)) {
    const response = affection(id);
    lines.add(response.kiss);
    assert.equal(response.nod, profile.gender === "male");
    carry.grab({ ...actor, agent: { ...actor.agent, characterId: id } }, "hug");
    assert.equal(carry.toss(stops.entry), false);
    assert.ok(carry.status(stops.pool).includes(response.hug));
    carry.lower(stops.entry, { clear: () => true });
    assert.equal(carry.advance(stops.entry, 0.3), undefined);
    assert.ok(carry.active);
    const result = carry.advance(stops.entry, 0.4);
    assert.equal(result.id, actor.agent.id);
    assert.equal(carry.active, null);
  }
  assert.equal(lines.size, Object.keys(characters).length);
});

test("手掌可触及近处目标，远处不拉长手臂，交互结束后恢复姿势", async () => {
  const { reach, resetHands } = await import("../public/arm-contact.js");
  const hero = figure(new T.Scene(), "visitor", defaultStyle(visitorProfile));
  hero.body.rotation.y = 1.32;
  const { shoulder, elbow, wrist } = hero.limbs[1];
  const pos = (o) => o.getWorldPosition(new T.Vector3());
  const original = pos(wrist);
  const target = pos(shoulder).add(new T.Vector3(-0.34, -0.19, -0.11));
  reach(hero, 1, target);
  assert.ok(pos(wrist).distanceTo(target) < 0.045);
  resetHands(hero);
  assert.ok(pos(wrist).distanceTo(original) < 1e-6);
  reach(hero, 1, target.multiplyScalar(15));
  assert.ok(pos(wrist).distanceTo(pos(shoulder)) < 0.56);
  assert.ok(pos(wrist).distanceTo(pos(elbow)) < 0.28);
});
