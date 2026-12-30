import { test } from "node:test";
import assert from "node:assert/strict";
import { mouthLevel, replyMood } from "../public/speech-motion.js";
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
