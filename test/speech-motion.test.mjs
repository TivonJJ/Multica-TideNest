import { test } from "node:test";
import assert from "node:assert/strict";
import { mouthLevel, replyMood, waitingPose } from "../public/speech-motion.js";
import { applyExpression } from "../public/cast-motion.js";

test("对话和会议口型有起落、换气，结束后归零", () => {
  for (const duration of [1.6, 2.6, 3.8]) {
    assert.equal(mouthLevel(-1, duration), 0);
    assert.equal(mouthLevel(0, duration), 0);
    assert.equal(mouthLevel(duration, duration), 0);
    assert.equal(mouthLevel(duration + 1, duration), 0);
    const levels = Array.from({ length: 150 }, (_, i) =>
      mouthLevel(i / 100, duration),
    );
    assert.ok(levels.every((v) => v >= 0 && v <= 1));
    assert.ok(Math.max(...levels) > 0.8);
    assert.ok(levels.slice(100).filter((v) => v === 0).length >= 9);
  }
});

test("不同回复触发表情，VRM 旧版惊讶和五种口型不串到下一位成员", () => {
  assert.equal(replyMood("blocked"), "worried");
  assert.equal(replyMood("done"), "joy");
  assert.equal(replyMood("reply"), "smile");
  assert.equal(replyMood(undefined), null);
  const values = new Map(),
    manager = {
      getExpression: (name) => name === "Surprised",
      setValue: (key, value) => values.set(key, value),
    };
  applyExpression(manager, "shock", 1, 0, false);
  assert.ok(values.get("Surprised") > 0.7);
  assert.equal(values.get("blink"), 0);
  const vowels = ["aa", "ee", "ih", "oh", "ou"];
  const active = new Set();
  for (let t = 0; t < 2; t += 0.04) {
    applyExpression(manager, null, 0, 1, false, t);
    const sum = vowels.reduce((n, key) => n + values.get(key), 0);
    assert.ok(Math.abs(sum - 0.46) < 1e-6);
    for (const key of vowels) if (values.get(key) > 0.06) active.add(key);
  }
  assert.equal(active.size, 5);
  applyExpression(manager, null, 0, 0, false);
  for (const key of ["Surprised", ...vowels])
    assert.equal(values.get(key), 0, key);
});

test("等待回复时先思考再扫视，每轮回到中立姿态", () => {
  const rest = { raise: 0, x: 0, y: 0, tilt: 0, nod: 0 };
  for (const working of [true, false]) {
    for (const t of [0, 9, 18])
      for (const [k, v] of Object.entries(waitingPose(t, working)))
        assert.ok(Math.abs(v - rest[k]) < 1e-7);
    assert.ok(waitingPose(1.7, working).x > 0);
    assert.ok(waitingPose(10.7, working).x < 0);
    assert.ok(waitingPose(5.5, working).y < 0);
  }
  assert.notEqual(waitingPose(5, true).x, waitingPose(5, false).x);
});
