import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { shapes } from "../public/island.js";
import { packScenery } from "../public/scenery.js";
import { adaptiveQuality, renderQuality } from "../public/render-quality.js";

test("packing preserves parent motion, colour, shadow flags and special meshes", () => {
  const root = new T.Group();
  const branch = shapes.group(root, -2, 1, 3);
  branch.rotation.z = 0.5;
  const leaf = (x) => shapes.oval(branch, x + 1, x, 1, 0, 1, 2, 1);
  const first = leaf(0),
    second = leaf(1);
  const hidden = leaf(2),
    special = leaf(3),
    tagged = leaf(4),
    clear = leaf(5);
  hidden.visible = false;
  special.name = "handle";
  tagged.userData.seat = true;
  clear.castShadow = false;
  packScenery(root);
  const batch = root.children.find((c) => c.isInstancedMesh);
  assert.equal(batch.count, 2);
  assert.equal(batch.castShadow, true);
  assert.deepEqual(branch.children, [hidden, special, tagged, clear]);
  root.rotation.y = 0.7;
  root.updateMatrixWorld(true);
  for (const [i, part] of [first, second].entries()) {
    const matrix = new T.Matrix4(),
      color = new T.Color();
    batch.getMatrixAt(i, matrix);
    batch.getColorAt(i, color);
    const expected = branch.matrixWorld.clone().multiply(part.matrix);
    matrix.premultiply(batch.matrixWorld);
    assert.ok(
      matrix.elements.every(
        (x, j) => Math.abs(x - expected.elements[j]) < 1e-6,
      ),
    );
    assert.equal(color.getHex(), part.material.color.getHex());
  }
});

test("foliage uses fewer triangles in the distance and holds its level near the boundary", () => {
  const root = new T.Group(),
    camera = new T.PerspectiveCamera();
  for (const x of [-1, 1]) shapes.oval(root, 0x123456, x, 0, 0, 1, 1, 1);
  packScenery(root, { distance: 10 });
  const lod = root.children[0];
  root.updateMatrixWorld(true);
  function triangles(z) {
    camera.position.z = z;
    camera.updateMatrixWorld();
    lod.update(camera);
    return lod.children.find((c) => c.visible).geometry.index.count / 3;
  }
  const near = triangles(5),
    far = triangles(12);
  assert.ok(far < near);
  assert.equal(triangles(9.5), far);
  assert.equal(triangles(8), near);
});

test("Auto only reacts to sustained foreground load and recovers gradually", () => {
  const auto = adaptiveQuality();
  let ms = 0;
  auto.sample(ms, true);
  function frames(n, dt, active = true) {
    const changes = [];
    for (let i = 0; i < n; i++) {
      const next = auto.sample((ms += dt), active);
      if (next) changes.push(next.pixelRatio);
    }
    return changes;
  }
  assert.deepEqual(frames(120, 100, false), []);
  assert.deepEqual(frames(59, 75), []);
  assert.deepEqual(frames(1, 900), []);
  assert.deepEqual(frames(60, 75), [renderQuality("balanced").pixelRatio]);
  assert.deepEqual(frames(61, 75), [renderQuality("eco").pixelRatio]);
  assert.deepEqual(frames(360, 33), []);
  assert.deepEqual(frames(1, 33), [renderQuality("balanced").pixelRatio]);
  assert.deepEqual(frames(361, 33), [renderQuality("high").pixelRatio]);
  assert.equal(auto.restart(), renderQuality("high"));
});
