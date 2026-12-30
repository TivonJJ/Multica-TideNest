import { hairMotion } from "./cast-hair.js";
import { Matrix4, Sphere, Vector3 } from "three";
// Only loaded for the alternative character style. Each member keeps their
// own skeleton, while the geometry, shader programs and texture maps are shared.
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { models, loadCast } from "./cast-rig.js";

const names = [...Object.keys(models), "sport"];
const neutral = { x: 0, y: 0 };
function attach(v, template, key, onDispose) {
  const hands = [],
    mask = [];
  const root = clone(template.root);
  const bones = [],
    morphs = [],
    skeletons = new Map();
  // A computed SkinnedMesh sphere only covers one pose. Enclose a full
  // stride and raised arms, in model space, independent of chair or yaw.
  const reach = new Sphere(new Vector3(0, 0.9, 0), 1.48);
  const toMesh = new Matrix4();
  root.updateMatrixWorld(true);
  let head;
  function pair(source, target) {
    if (source === template.head) head = target;
    const side = template.hands.indexOf(source);
    if (side !== -1) hands[side] = target;
    if (source.isSkinnedMesh && source.visible) {
      const material = source.material[0] ?? source.material;
      if (
        /Face|Eye|Hair|_HAIR/.test(material.name) ||
        (material.name.includes("Body_00_SKIN") &&
          source.geometry.index.array.every(
            (i) => source.geometry.attributes.position.getY(i) > 1.53,
          ))
      )
        mask.push(target);
    }
    if (source.isBone && !source.name.startsWith("Normalized"))
      bones.push([source, target]);
    if (source.isSkinnedMesh || source.morphTargetInfluences) {
      if (source.isSkinnedMesh) {
        // SkeletonUtils creates one bone texture per primitive. Reunite
        // only primitives that used the very same skin on this template.
        const skin = skeletons.get(source.skeleton);
        if (skin) target.bind(skin, target.bindMatrix);
        else skeletons.set(source.skeleton, target.skeleton);
        toMesh.copy(target.matrixWorld).invert().multiply(root.matrixWorld);
        target.boundingSphere = reach.clone().applyMatrix4(toMesh);
        target.frustumCulled = true;
      } else {
        // Multiple simultaneous cloth morphs can exceed any one target.
        target.frustumCulled = false;
      }
      if (source.morphTargetInfluences)
        morphs.push([
          source.morphTargetInfluences,
          target.morphTargetInfluences,
        ]);
      target.castShadow = true;
    }
    for (let i = 0; i < source.children.length; i++)
      pair(source.children[i], target.children[i]);
  }
  pair(template.root, root);
  const hair = hairMotion(head);
  const cupOrigin = v.cup?.position.clone();

  function firstPerson(active) {
    for (const part of mask) part.visible = !active;
    head.visible = !active;
    head.scale.setScalar(active ? 0.001 : 1);
    head.updateMatrix();
  }
  const original = v.body.children.filter((child) => child.visible);
  for (const node of original) node.visible = false;
  v.body.add(root);
  if (v.cup) v.body.add(v.cup);
  // Keep the desk and monitor in place, slide only the keyboard and mouse.
  const inputs = (v.root?.children ?? []).filter(
    (o) => o.isMesh && Math.abs(o.position.z + 0.515) < 0.06,
  );
  for (const o of inputs) o.position.z += 0.069;
  function pose(t, { look = neutral, speech = 0, mode } = {}) {
    const time = t + (v.seed % 17);
    const mood =
      v.reaction?.kind === "success" ? 2 : v.agent.blocked?.length ? 1 : 0;
    template.pose(
      mode ?? v.studioMode ?? "office",
      time,
      0,
      look,
      mood,
      speech,
      v,
    );
    for (const [a, b] of bones) {
      b.position.copy(a.position);
      b.quaternion.copy(a.quaternion);
      if (b !== head) b.scale.copy(a.scale);
    }
    const step = v.motion.phase === "walk" ? v.limbs[0].hip.rotation.x : 0;
    hair.move(time, v.body.rotation.y + head.rotation.y, step);
    for (const [a, b] of morphs) for (let i = 0; i < a.length; i++) b[i] = a[i];
    const up = v.rise ?? v.motion.stand;
    root.position.y =
      v.offset ??
      (v.motion.phase === "walk"
        ? (v.gaitDrop ?? -0.04) - (v.walkLift ?? 0)
        : -0.24 * up * up * (3 - 2 * up));
    if (v.cup?.visible) {
      hands[0].getWorldPosition(v.cup.position);
      v.body.worldToLocal(v.cup.position);
      v.cup.position.x += 0.075;
      v.cup.position.z -= 0.044;
    }
  }
  function dispose() {
    if (v.cup) {
      v.limbs[0].wrist.add(v.cup);
      v.cup.position.copy(cupOrigin);
    }
    root.removeFromParent();
    for (const node of original) node.visible = true;
    for (const o of inputs) o.position.z -= 0.069;
    for (const skeleton of skeletons.values()) skeleton.dispose();
    delete v.cast;
    onDispose(v);
  }
  v.cast = {
    pose,
    head,
    hands,
    firstPerson,
    key,
    dispose,
    model: template.spec.name,
  };
}

export function createCast(compile) {
  const templates = new Map(),
    pending = new Map();
  const members = new Set(),
    temporary = new Set();
  let disposed = false;
  function dispose() {
    disposed = true;
    for (const list of [members, temporary])
      for (const v of list) v.cast.dispose();
    for (const template of templates.values()) template.dispose();
    templates.clear();
  }
  // Reuse an in-flight parse when the user changes lenses or returns to a
  // model. A late completion may populate the cache, never the live scene.
  function load(id, sources) {
    if (pending.has(id)) return pending.get(id);
    const work = loadCast(id === "sport" ? "lan" : id, id === "sport", sources)
      .then(async (template) => {
        // Keep materials alive until Three finishes checking the programs,
        // even if the user switches back to Q while compilation is pending.
        try {
          if (!disposed) await compile(template.root);
          if (!disposed) templates.set(id, template);
        } finally {
          if (!templates.has(id)) template.dispose();
        }
      })
      .finally(() => pending.delete(id));
    pending.set(id, work);
    return work;
  }
  // The villa can summon any member or the swimmer synchronously. The
  // studio needs just the visible cast. Drop queued work for old selections.
  function prepare(ids = names, current = () => true) {
    const queue = [...new Set(ids)].filter((id) => !templates.has(id));
    if (!queue.length) return null;
    const sources = new Map();
    async function next() {
      while (queue.length && current() && !disposed) {
        await load(queue.shift(), sources);
        if (queue.length)
          await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    return Promise.all([next(), next()]);
  }
  function bind(v, key, list) {
    if (v.cast?.key === key) return;
    v.cast?.dispose();
    if (!templates.has(key)) return;
    attach(v, templates.get(key), key, (actor) => list.delete(actor));
    list.add(v);
  }
  function sync(actors) {
    for (const v of members) if (!actors.includes(v)) v.cast.dispose();
    for (const v of actors) bind(v, v.agent.characterId, members);
  }
  // Temporary actors share templates and animation, never member lifetimes.
  function present(v, t, key = v.agent.characterId) {
    bind(v, key, temporary);
    v.cast?.pose(t);
  }
  return { prepare, sync, present, dispose };
}
