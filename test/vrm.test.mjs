import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

for (const id of ["rui", "mei", "lan", "cha", "yuki", "aki"]) {
  test(`VRM studio / ${id} has local textures, usage metadata, a humanoid and dialogue expressions`, async () => {
    const file = new URL(`../public/models/cast/${id}.vrm`, import.meta.url);
    const bytes = await readFile(file);
    assert.equal(bytes.toString("ascii", 0, 4), "glTF");
    assert.equal(bytes.readUInt32LE(4), 2);
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    assert.equal(bytes.toString("ascii", 16, 20), "JSON");
    const gltf = JSON.parse(
      bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString(),
    );
    assert.ok(gltf.buffers.every((buffer) => !buffer.uri));
    assert.ok(
      gltf.images.every(
        (image) => !image.uri && gltf.bufferViews[image.bufferView],
      ),
    );
    const { meta, humanoid, blendShapeMaster } = gltf.extensions.VRM;
    assert.ok(meta.author && meta.title);
    const license = new URL(meta.otherLicenseUrl);
    assert.equal(license.origin, "https://hub.vroid.com");
    for (const permission of ["modification", "redistribution"])
      assert.equal(license.searchParams.get(permission), "allow");
    const bones = new Set(humanoid.humanBones.map((b) => b.bone));
    for (const bone of [
      "hips",
      "chest",
      "neck",
      "head",
      "leftHand",
      "rightHand",
      "leftFoot",
      "rightFoot",
    ])
      assert.ok(bones.has(bone), bone);
    const clips = blendShapeMaster.blendShapeGroups
      .filter((c) => c.binds.length)
      .map((c) => c.presetName);
    for (const expression of ["blink", "a", "joy", "sorrow"])
      assert.ok(clips.includes(expression), expression);
  });
}
