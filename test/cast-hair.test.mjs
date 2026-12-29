import test from "node:test";
import assert from "node:assert/strict";
import { Bone } from "three";
import { hairMotion } from "../public/cast-hair.js";

function rig() {
  const head = new Bone(),
    lock = new Bone(),
    tip = new Bone();
  lock.name = "HairJointLock";
  tip.name = "HairJointTip";
  lock.matrixAutoUpdate = false;
  lock.rotation.z = 0.15;
  lock.updateMatrix();
  tip.position.y = -0.12;
  head.add(lock);
  lock.add(tip);
  return { lock, tip, hair: hairMotion(head) };
}

test("VRM hair updates manual matrices and restores the spring pose without drift", () => {
  const { hair, lock, tip } = rig();
  const initial = lock.matrix.clone();
  const end = tip.getWorldPosition(tip.position.clone());
  hair.move(1, 0);
  const animated = lock.matrix.clone();
  assert.ok(tip.getWorldPosition(tip.position.clone()).distanceTo(end) > 0.002);
  for (let i = 0; i < 100; i++) {
    hair.restore();
    assert.deepEqual(lock.matrix, initial);
    hair.move(1, 0);
    assert.deepEqual(lock.matrix, animated);
  }
});

test("turns and steps affect only one actor and a clock jump clears inertia", () => {
  const a = rig(),
    b = rig();
  function frame(t, yaw, step = 0) {
    for (const v of [a, b]) v.hair.restore();
    a.hair.move(t, yaw, step);
    b.hair.move(t, 0);
  }
  frame(0, 0);
  frame(0.03, 0.2);
  assert.ok(a.lock.rotation.y < b.lock.rotation.y);
  frame(3, 0);
  assert.deepEqual(a.lock.matrix, b.lock.matrix);
  frame(3.03, 0, 0.6);
  assert.notDeepEqual(a.lock.matrix, b.lock.matrix);
  frame(3.06, 0);
  assert.deepEqual(a.lock.matrix, b.lock.matrix);
});
