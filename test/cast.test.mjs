import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appearance, founders, labels } from "../public/cast.js";
import { sandboxCast } from "../sandbox-cast.mjs";
test("增员、重排、换组、改名和状态改变不会改变已有外观", () => {
  const agents = Array.from({ length: 100 }, (_, i) => ({
    id: "member-" + i,
    name: "同名",
  }));
  const looks = agents.map(appearance);
  const changed = [...agents.reverse(), { id: "extra" }].map((a) =>
    appearance({ ...a, name: "新名字", squad: "新组", state: "offline" }),
  );
  assert.deepEqual(changed.slice(0, 100).reverse(), looks);
  assert.equal(
    new Set(looks.map(({ seed, ...style }) => JSON.stringify(style))).size,
    100,
  );
  for (const l of looks) {
    assert.ok(labels[l.cut] && labels[l.outfit] && labels[l.accessory]);
    if (["bun", "twins"].includes(l.cut))
      assert.ok(!["beret", "headset", "phones"].includes(l.accessory));
  }
});
test("六位预设首次按唯一名登记，重启后按 ID 绑定，同名新成员不继承", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "atm-cast-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const team = founders.map(([name], i) => ({ id: "test-id-" + i, name }));
  const pins = await sandboxCast(dir, "workspace1", team);
  const next = await sandboxCast(dir, "workspace1", [
    { id: "new", name: team[0].name },
  ]);
  for (const [i, a] of team.entries()) {
    assert.equal(pins(a.id), i);
    assert.equal(next(a.id), i);
    assert.equal(appearance({ ...a, portrait: i }).cut, founders[i][1]);
  }
  assert.equal(next("new"), undefined);
  const [file] = await readdir(dir);
  assert.doesNotMatch(
    await readFile(join(dir, file), "utf8"),
    /workspace1|test-id|产品/,
  );
  const other = await sandboxCast(dir, "workspace2", [
    ...team,
    { ...team[0], id: "new" },
  ]);
  assert.equal(other(team[0].id), undefined);
});

import { wardrobeStore, savePortrait } from "../sandbox-cast.mjs";
import { validStyle, defaultStyle } from "../public/cast.js";
test("形象白名单拒绝混搭冲突、未知数值及额外字段", () => {
  for (let i = 0; i < 6; i++)
    assert.ok(validStyle(defaultStyle({ id: "a", portrait: i })));
  const style = defaultStyle({ id: "a", portrait: 2 });
  assert.equal(validStyle({ ...style, cut: "twins" }), false);
  assert.equal(validStyle({ ...style, skin: -1 }), false);
  assert.equal(validStyle({ ...style, extra: "text" }), false);
  assert.equal(validStyle(undefined), false);
});
test("沙盒衣橱拒绝跨源和陌生成员，逐人保存、跨重启恢复并可还原", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "atm-looks-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = wardrobeStore(dir, "workspace");
  const style = defaultStyle({ id: "a", portrait: 3 });
  async function send(data, origin = "http://127.0.0.1:3030") {
    const req = Object.assign([Buffer.from(JSON.stringify(data))], {
      headers: { origin, "content-type": "application/json" },
      socket: { localPort: 3030 },
    });
    let status;
    await savePortrait(
      req,
      {
        writeHead(code) {
          status = code;
          return { end() {} };
        },
      },
      store,
      [{ id: "a" }, { id: "b" }],
    );
    return status;
  }
  assert.equal(await send({ id: "a", style }, "http://example.org"), 403);
  assert.equal(await send({ id: "z", style }), 404);
  assert.equal(await send({ id: "a", style: {} }), 400);
  assert.equal(await send({ id: "a", style: "x".repeat(2100) }), 413);
  assert.equal(await send({ id: "a", style }), 204);
  assert.equal(store.get("b"), null);
  const second = wardrobeStore(dir, "workspace");
  await second.load("a");
  assert.deepEqual(second.get("a"), style);
  const other = wardrobeStore(dir, "elsewhere");
  await other.load("a");
  assert.equal(other.get("a"), null);
  assert.equal(await send({ id: "a", style: null }), 204);
  assert.equal(store.get("a"), null);
  assert.deepEqual(await readdir(dir), []);
});

test("旧版衣橱保留原搭配并补齐脸型和表情，未知值或只传一项时拒绝写入", async () => {
  const { currentStyle } = await import("../public/cast.js");
  const agent = { id: "a", portrait: 2, localWardrobe: true };
  const { face, expression, ...legacy } = defaultStyle(agent);
  legacy.hair = founders[3][5];
  assert.equal(validStyle(legacy), true);
  assert.deepEqual(currentStyle({ ...agent, style: legacy }), {
    face,
    expression,
    ...legacy,
  });
  assert.equal(validStyle({ ...legacy, face }), false);
  assert.equal(validStyle({ ...legacy, expression }), false);
  assert.equal(validStyle({ ...legacy, expression, face: "invalid" }), false);
  assert.equal(validStyle({ ...legacy, expression: "invalid", face }), false);
});

test("巡海机器人沿用眨眼骨架，眼睛尺寸不受动画缩放重置影响", async () => {
  const { Group, Box3, Vector3 } = await import("three");
  const { figure } = await import("../public/island.js");
  const { defaultStyle, validStyle } = await import("../public/cast.js");
  const style = { ...defaultStyle({ id: "qa" }), outfit: "robot" };
  assert.ok(validStyle(style));
  for (const portrait of [false, true]) {
    const v = figure(new Group(), "qa", style, portrait);
    assert.equal(v.eyes.length, 2);
    for (const eye of v.eyes) {
      eye.scale.y = 1;
      const size = new Box3().setFromObject(eye).getSize(new Vector3());
      assert.ok(size.y > 0.12 && size.y < 0.2);
    }
  }
});
