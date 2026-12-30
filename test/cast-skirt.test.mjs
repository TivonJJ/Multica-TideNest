import test from "node:test";
import assert from "node:assert/strict";
import { Bone, Group, Vector3 } from "three";
import { silkSkirt } from "../public/cast-silk.js";
import { tailoredSkirt } from "../public/cast-skirt.js";

for (const pleated of [true, false]) {
  test(
    (pleated ? "Rui" : "Jin") + " skirt folds over the lap and returns to rest",
    () => {
      const scene = new Group(),
        hips = new Bone();
      scene.add(hips);
      const pose = tailoredSkirt(
        { scene, humanoid: { getRawBoneNode: () => hips } },
        pleated,
      );
      const mesh = hips.children[0].children[0];
      const last = mesh.geometry.attributes.position.count - 1;
      const point = (i) => mesh.getVertexPosition(i, new Vector3());
      const waist = point(0),
        hem = point(last);
      pose(1, 0);
      assert.ok(point(last).y > hem.y && point(last).z < hem.z);
      assert.deepEqual(point(0), waist);
      pose(0, -0.42);
      const step = point(last);
      assert.ok(step.z < hem.z);
      pose(0, 0.42);
      assert.deepEqual(point(last), step);
      pose(0, 0, 1);
      assert.ok(point(last).y > hem.y && point(last).z < hem.z);
      assert.deepEqual(point(0), waist);
      pose(0, 0);
      assert.deepEqual(point(last), hem);
    },
  );
}

test("Snow's two translucent panels share the lining seam even in motion", () => {
  const anchor = new Group();
  const pose = silkSkirt(anchor);
  const lining = anchor.getObjectByName("SnowSilk");
  const front = anchor.getObjectByName("SnowVeil");
  const train = anchor.getObjectByName("SnowTrain");
  // The first grid triangle connects vertex 0 to the next row.
  const width = (mesh) => mesh.geometry.index.getX(1);
  const lastRow = lining.geometry.attributes.position.count - width(lining);
  const panels = [
    [front, 0],
    [train, width(front) - 1],
  ];
  assert.equal(width(front) + width(train) - 1, width(lining));
  assert.equal(lining.material.transparent, false);
  for (const [panel] of panels) {
    assert.ok(panel.material.transparent && !panel.material.depthWrite);
    const color = panel.geometry.attributes.color;
    assert.equal(color.itemSize, 4);
    let minAlpha = 1;
    for (let i = 0; i < color.count; i++)
      minAlpha = Math.min(minAlpha, color.getW(i));
    assert.ok(minAlpha < 0.8);
  }
  for (const args of [
    [0, 0, 0],
    [0, 0.46, 1],
    [0, -0.54, 2],
    [0, 0, 2, 1],
    [0, 0.51, 2, 0.5],
    [0.5, 0, 3],
    [1, 0, 4],
  ]) {
    pose(...args);
    for (const [panel, offset] of panels) {
      for (let i = 0; i < width(panel); i++) {
        const a = panel.getVertexPosition(i, new Vector3());
        const b = lining.getVertexPosition(lastRow + offset + i, new Vector3());
        assert.ok(a.distanceTo(b) < 1e-6);
      }
    }
  }
});
