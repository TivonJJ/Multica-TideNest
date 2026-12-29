import { voiceProfile, setTone } from "../public/voice.js";
import { applyMotion, applyExpression } from "../public/cast-motion.js";
import { dressPump } from "../public/cast-pumps.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  characters,
  characterRegistry,
  characterProfile,
} from "../public/characters.js";
import { validStyle, defaultStyle, currentStyle } from "../public/cast.js";
import { sleeveVeil } from "../public/cast-silk.js";
import { Group, Vector3 } from "three";

test("八个角色各有 Q 版默认装扮，角色可复用，声音按成员独立", () => {
  const entries = new Map();
  const store = () => ({
    getItem: (key) => entries.get(key),
    setItem: (key, v) => entries.set(key, v),
  });
  const roster = Array.from({ length: 20 }, (_, i) => ({
    id: "a" + i,
    name: "同名",
  }));
  characterRegistry(store)(roster);
  const profiles = roster.map(characterProfile);
  assert.equal(new Set(profiles.slice(0, 8).map((p) => p.id)).size, 8);
  assert.equal(new Set(profiles.map((p) => p.voiceKey)).size, 20);
  assert.deepEqual(
    Object.keys(characters).filter((k) => characters[k].gender === "male"),
    ["lan", "heng"],
  );
  for (const a of roster) {
    assert.ok(validStyle(defaultStyle(a)));
    assert.deepEqual(defaultStyle(a), characters[a.characterId].style);
  }
  const next = [
    { id: "new" },
    ...roster
      .slice(2)
      .reverse()
      .map((a) => ({ id: a.id, name: "改名" })),
  ];
  characterRegistry(store)(next);
  assert.deepEqual(
    next.slice(1).map(characterProfile),
    profiles.slice(2).reverse(),
  );
  const saved = { ...defaultStyle(next[1]), cloth: 0xe67e5c };
  assert.deepEqual(
    currentStyle({ ...next[1], localWardrobe: true, style: saved }),
    saved,
  );
});
test("本地存储不可用时仍保持会话内的角色对应", () => {
  const bind = characterRegistry(() => {
    throw Error("denied");
  });
  const first = [{ id: "a" }, { id: "b" }];
  bind(first);
  const next = [{ id: "b" }, { id: "a" }];
  bind(next);
  assert.deepEqual(next, first.reverse());
});
test("垂纱随动作收起，袖口不移位", () => {
  for (const side of [-1, 1]) {
    const anchor = new Group(),
      pose = sleeveVeil(anchor, side),
      mesh = anchor.children[0];
    const at = (i) => mesh.getVertexPosition(i, new Vector3());
    const last = mesh.geometry.attributes.position.count - 1;
    pose(0, 0);
    const cuff = at(0),
      hem = at(last);
    pose(1, 2);
    assert.deepEqual(at(0), cuff);
    assert.ok(at(last).distanceTo(cuff) < hem.distanceTo(cuff) * 0.6);
    pose(0, 2, 1);
    assert.deepEqual(at(0), cuff);
    assert.ok(at(last).distanceTo(cuff) < hem.distanceTo(cuff) * 0.4);
    pose(1, 2, 1);
    assert.equal(mesh.morphTargetInfluences[2], 0);
    pose(0, 0);
    assert.deepEqual(at(last), hem);
  }
});

test("换角色只改变当前成员的造型，保留每位成员的本地语气", () => {
  const data = new Map();
  const store = () => ({
    getItem: (k) => data.get(k),
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  });
  const bind = characterRegistry(store);
  const a = { id: "one" },
    b = { id: "two" };
  bind.assign(a, "yuki");
  bind.assign(b, "yuki");
  setTone(a.id, "soft", store);
  setTone(b.id, "low", store);
  bind.assign(a, "jin");
  const restored = [{ id: b.id }, { id: a.id }];
  characterRegistry(store)(restored);
  assert.deepEqual(restored, [b, a]);
  assert.equal(voiceProfile(a.id, store).tone, "soft");
  assert.equal(voiceProfile(b.id, store).tone, "low");
  assert.throws(() => bind.assign(a, "__proto__"), RangeError);
  assert.equal(a.characterId, "jin");
  setTone(a.id, "auto", store);
  assert.equal(voiceProfile(a.id, store).tone, "auto");
  assert.equal(bind.assign({ id: "tmp", trial: true }, "lan"), false);
  assert.equal(data.has("atm.character.v1.tmp"), false);
});
test("两种鞋型的鞋跟和前掌均落地，脚踝与左右脚骨骼对齐", () => {
  for (const onyx of [true, false]) {
    for (const side of [-1, 1]) {
      const shoe = dressPump(side, onyx);
      shoe.updateMatrixWorld();
      const g = shoe.geometry;
      const minimum = [Infinity, Infinity];
      const p = new Vector3();
      for (let i = 0; i < g.attributes.position.count; i++) {
        p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(
          shoe.matrixWorld,
        );
        assert.ok(Number.isFinite(p.x + p.y + p.z));
        const end = Number(p.z > 0);
        minimum[end] = Math.min(minimum[end], p.y);
        assert.ok(p.x * side > 0);
      }
      assert.ok(minimum.every((v) => Math.abs(v) < 0.001));
    }
  }
});
test("同一模板按成员清空表情，挥手与游泳保留双臂和腿的动作", () => {
  const values = new Map(),
    manager = { setValue: (k, v) => values.set(k, v) };
  applyExpression(manager, "hurt", 0, 0, false);
  assert.ok(values.get("sad") > 0.7);
  applyExpression(manager, "joy", 0, 0, false);
  assert.equal(values.get("sad"), 0);
  assert.ok(values.get("happy") > 0.7);
  applyExpression(manager, "wink", 0, 0, false);
  assert.equal(values.get("blinkLeft"), 1);
  applyExpression(manager, null, 0, 0.6, false);
  assert.equal(values.get("blinkLeft"), 0);
  assert.ok(values.get("aa") > 0);
  const skeleton = {};
  const bone = (name) => (skeleton[name] ??= new Group());
  const limbs = [0, 1].map(() =>
    Object.fromEntries(
      ["shoulder", "elbow", "hip", "knee", "ankle"].map((n) => [
        n,
        new Group(),
      ]),
    ),
  );
  const v = {
    motion: { phase: "desk" },
    head: new Group(),
    spine: new Group(),
    limbs,
  };
  limbs[1].shoulder.rotation.x = 1.5;
  limbs[1].elbow.rotation.z = 1.36;
  limbs[0].knee.rotation.x = -0.52;
  applyMotion(bone, v, false);
  assert.equal(bone("rightUpperArm").rotation.x, 0);
  v.gesturing = true;
  applyMotion(bone, v, false);
  assert.equal(bone("rightLowerArm").rotation.z, 1.36);
  v.performer = true;
  applyMotion(bone, v, false);
  assert.equal(bone("rightUpperArm").rotation.x, 1.5);
  assert.equal(bone("leftLowerLeg").rotation.x, -0.52);
});
