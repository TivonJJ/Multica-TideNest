import test from "node:test";
import assert from "node:assert/strict";
import { sliceAt } from "../public/action-wheel.js";

test("轮盘从正上方顺时针选择，忽略中心死区", () => {
  for (let n = 3; n <= 8; n++) {
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n;
      assert.equal(sliceAt(0.72 * Math.sin(a), -0.72 * Math.cos(a), n), i);
    }
    assert.equal(sliceAt(0, 0.24, n), -1);
    assert.equal(sliceAt(0, 0, n), -1);
  }
});
