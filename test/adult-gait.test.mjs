import test from "node:test";
import assert from "node:assert/strict";
import { adultGait } from "../public/cast-motion.js";
import { walkStep, jogStep } from "../public/motion.js";

test("成人步态左右交替，支撑脚跟随地面，脚掌保持水平", () => {
  const length = 0.81;
  for (const heels of [true, false]) {
    for (let n = 0; n <= 50; n++) {
      const stride = (n * walkStep) / 50;
      const g = adultGait({ stride }, length, heels);
      const { hip, knee, foot } = g.legs[0];
      const reach = ((Math.sin(hip) + Math.sin(hip + knee)) * length) / 2;
      const h = ((Math.cos(hip) + Math.cos(hip + knee)) * length) / 2;
      assert.ok(Math.abs(reach - (walkStep / 2 - stride)) < 1e-6);
      assert.ok(Math.abs(h - length - g.drop) < 1e-6);
      assert.ok(Math.abs(hip + knee + foot) < 1e-6);
      const other = adultGait({ stride: stride + walkStep }, length, heels);
      assert.ok(Math.abs(other.legs[1].hip - hip) < 1e-6);
      assert.ok(Math.abs(g.weight + other.weight) < 1e-6);
    }
  }
});
test("走跑循环过渡连续，摆动脚屈膝，高跟鞋减少脚尖翻转", () => {
  for (const jog of [true, false]) {
    const step = jog ? jogStep : walkStep;
    let prev;
    for (let i = 0; i <= 240; i++) {
      const m = { stride: (i / 120) * step, jog };
      const g = adultGait(m, 0.84);
      for (const [n, leg] of g.legs.entries()) {
        assert.ok(leg.knee <= 0 && leg.knee > -1.65);
        if (prev) assert.ok(Math.abs(leg.hip - prev.legs[n].hip) < 0.07);
      }
      prev = g;
    }
    const m = { stride: step * 0.5, jog };
    const roll = ({ hip, knee, foot }) => Math.abs(hip + knee + foot);
    const g = adultGait(m, 0.84);
    assert.ok(g.legs[1].knee < g.legs[0].knee);
    assert.ok(roll(adultGait(m, 0.84, true).legs[1]) < roll(g.legs[1]));
  }
});
test("倒退时反向迈步，球场横移时两腿不会互相穿过", () => {
  const leg = (forward, sideways, stride = 0) =>
    adultGait({ stride, forward, sideways }, 0.82);
  assert.ok(leg(-1, 0).legs[0].hip < 0);
  for (let i = 0; i <= 40; i++) {
    for (const side of [-1, 1]) {
      const {
        legs: [left, right],
      } = leg(0, side, (i * walkStep) / 20);
      assert.ok(
        0.82 * (Math.sin(left.lateral) - Math.sin(right.lateral)) < 0.13,
      );
    }
  }
});
