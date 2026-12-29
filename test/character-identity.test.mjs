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
    pose(0, 0);
    assert.deepEqual(at(last), hem);
  }
});
