import test from "node:test";
import assert from "node:assert/strict";
import { Bone, Group, Vector3 } from "three";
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
      pose(0, 0);
      assert.deepEqual(point(last), hem);
    },
  );
}
