import { hairMotion } from "./cast-hair.js";
// Only loaded for the alternative character style. Each member keeps their
// own skeleton, while the geometry, shader programs and texture maps are shared.
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { models, loadCast } from "./cast-rig.js";

const names = Object.keys(models);
const neutral = { x: 0, y: 0 };
function attach(v, template) {
  const root = clone(template.root);
  const bones = [],
    morphs = [],
    skeletons = new Set();
  let head;
  function pair(source, target) {
    if (source === template.head) head = target;
    if (source.isBone && !source.name.startsWith("Normalized"))
      bones.push([source, target]);
    if (source.isSkinnedMesh || source.morphTargetInfluences) {
      if (source.isSkinnedMesh) skeletons.add(target.skeleton);
      if (source.morphTargetInfluences)
        morphs.push([
          source.morphTargetInfluences,
          target.morphTargetInfluences,
        ]);
      target.castShadow = true;
      target.frustumCulled = false;
    }
    for (let i = 0; i < source.children.length; i++)
      pair(source.children[i], target.children[i]);
  }
  pair(template.root, root);
  const hair = hairMotion(head);
  const original = v.body.children.filter((child) => child.visible);
  for (const node of original) node.visible = false;
  v.body.add(root);
  // Keep the desk and monitor in place, slide only the keyboard and mouse.
  const inputs = (v.root?.children ?? []).filter(
    (o) => o.isMesh && Math.abs(o.position.z + 0.515) < 0.06,
  );
  for (const o of inputs) o.position.z += 0.069;
  function pose(t, look = neutral, speech = 0, chat = false) {
    const time = t + (v.seed % 17);
    const mood =
      v.reaction?.kind === "success" ? 2 : v.agent.blocked?.length ? 1 : 0;
    template.pose(chat ? "talk" : "office", time, 0, look, mood, speech, v);
    for (const [a, b] of bones) {
      b.position.copy(a.position);
      b.quaternion.copy(a.quaternion);
    }
    const step = v.motion.phase === "walk" ? v.limbs[0].hip.rotation.x : 0;
    hair.move(time, v.body.rotation.y + head.rotation.y, step);
    for (const [a, b] of morphs) for (let i = 0; i < a.length; i++) b[i] = a[i];
    const up = v.motion.stand;
    root.position.y =
      v.motion.phase === "walk" ? -0.19 : -0.24 * up * up * (3 - 2 * up);
  }
  function dispose() {
    root.removeFromParent();
    for (const node of original) node.visible = true;
    for (const o of inputs) o.position.z -= 0.069;
    for (const skeleton of skeletons) skeleton.dispose();
    delete v.cast;
  }
  v.cast = { pose, head, dispose, model: template.spec.name };
}

export async function createCast() {
  const results = await Promise.allSettled(names.map(loadCast));
  const templates = new Map(results.map((r, i) => [names[i], r.value]));
  const members = new Set();
  function dispose() {
    for (const v of members) v.cast.dispose();
    members.clear();
    for (const template of templates.values()) template?.dispose();
  }
  const failed = results.find((r) => r.status === "rejected");
  if (failed) {
    dispose();
    throw failed.reason;
  }
  function sync(actors) {
    for (const v of members)
      if (!actors.includes(v)) {
        v.cast.dispose();
        members.delete(v);
      }
    for (const v of actors)
      if (!members.has(v)) {
        attach(v, templates.get(v.agent.characterId));
        members.add(v);
      }
  }
  return { sync, dispose };
}
