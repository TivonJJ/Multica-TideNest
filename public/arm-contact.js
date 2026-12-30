import { Quaternion, Vector3 } from "three";

const world = (node) => node.getWorldPosition(new Vector3());
const restore = new WeakMap();

// Corrections are local to one sampled pose. Don't feed them into the next
// animation blend, including when an interaction ends midway through a reach.
export function resetHands(actor) {
  const saved = restore.get(actor);
  if (!saved) return;
  for (const [joint, rotation] of saved) joint.quaternion.copy(rotation);
  restore.delete(actor);
}

// Two-bone solve using the real wrist of the visible rig. Preserve bone lengths
// at the reach limit, and keep the elbow below and outside the shoulder.
export function reach(actor, side, goal, weight = 1) {
  if (!(weight > 0)) return;
  const wrist = actor.cast?.hands[side] ?? actor.limbs[side].wrist;
  const elbow = wrist.parent,
    shoulder = elbow.parent;
  const a = world(shoulder),
    b = world(elbow),
    c = world(wrist);
  const upper = a.distanceTo(b),
    lower = b.distanceTo(c);
  const dir = goal.clone().sub(a);
  if (dir.lengthSq() < 1e-8 || Math.min(upper, lower) < 0.001) return;
  const length = Math.min(
    upper + lower - 0.001,
    Math.max(dir.length(), Math.abs(upper - lower) + 0.001),
  );
  dir.normalize();
  const pole = new Vector3(side ? 0.62 : -0.62, -1, 0.54).applyQuaternion(
    actor.body.getWorldQuaternion(new Quaternion()),
  );
  pole.addScaledVector(dir, -pole.dot(dir));
  if (pole.lengthSq() < 1e-8) pole.crossVectors(dir, new Vector3(0, 1, 0));
  const along =
    (upper * upper - lower * lower + length * length) / (2 * length);
  const target = a
    .clone()
    .addScaledVector(dir, along)
    .addScaledVector(
      pole.normalize(),
      Math.sqrt(Math.max(0, upper * upper - along * along)),
    );
  const saved = restore.get(actor) ?? [];
  restore.set(actor, saved);
  function aim(joint, child, point) {
    const local = (p) =>
      joint.parent.worldToLocal(p).sub(joint.position).normalize();
    const before = joint.quaternion.clone();
    saved.push([joint, before]);
    joint.quaternion.premultiply(
      new Quaternion().setFromUnitVectors(local(world(child)), local(point)),
    );
    return before;
  }
  const start = aim(shoulder, elbow, target);
  const bend = aim(elbow, wrist, a.addScaledVector(dir, length));
  shoulder.quaternion.slerp(start, 1 - weight);
  elbow.quaternion.slerp(bend, 1 - weight);
}
