import * as T from "three";

// Only opt in a rigid prop made with the villa's solid colour palette.
// Preserve its root for movement, collision, seats and visibility changes.
// Geometry and material stay shared, transforms and tints vary per instance.
export const solidPaint = new WeakSet();
const white = new T.MeshStandardMaterial({ roughness: 0.77 });
const distant = new T.SphereGeometry(0.5, 12, 8);
const tiny = new T.SphereGeometry(0.5, 8, 6);

export function packScenery(root, { distance = 0, small = false } = {}) {
  const batches = new Map();
  function collect(parent, transform) {
    for (const item of parent.children) {
      if (!item.visible || item.name || Object.keys(item.userData).length)
        continue;
      item.updateMatrix();
      const matrix = new T.Matrix4().multiplyMatrices(transform, item.matrix);
      if (item.isGroup) collect(item, matrix);
      if (
        !item.isMesh ||
        item.children.length ||
        !solidPaint.has(item.material) ||
        matrix.determinant() <= 0
      )
        continue;
      const key = [item.geometry.id, item.castShadow, item.receiveShadow].join(
        "/",
      );
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push({ item, matrix });
    }
  }
  collect(root, new T.Matrix4());
  for (const parts of batches.values()) {
    if (parts.length < 2) continue;
    const { geometry, castShadow, receiveShadow } = parts[0].item;
    function instances(shape) {
      const mesh = new T.InstancedMesh(shape, white, parts.length);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      parts.forEach(({ item, matrix }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, item.material.color);
      });
      return mesh;
    }
    const sphere =
      geometry.type === "SphereGeometry" && geometry.parameters.radius === 0.5;
    if (sphere && distance) {
      // Hysteresis stops the foliage switching back and forth at the boundary.
      const lod = new T.LOD();
      lod.addLevel(instances(geometry), 0);
      lod.addLevel(instances(distant), distance, 0.12);
      lod.levels[1].object.visible = false;
      root.add(lod);
    } else root.add(instances(sphere && small ? tiny : geometry));
    for (const { item } of parts) {
      let parent = item.parent;
      item.removeFromParent();
      while (parent !== root && !parent.children.length) {
        const next = parent.parent;
        parent.removeFromParent();
        parent = next;
      }
    }
  }
}
