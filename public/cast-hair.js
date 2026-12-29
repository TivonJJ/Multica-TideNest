import * as T from "three";

// One controller per visible skeleton. Never store momentum on a shared VRM.
export function hairMotion(head) {
  const joints = [];
  let strand = 0;
  function add(bone, depth, phase, gain) {
    joints.push({ bone, depth, phase, gain, base: bone.quaternion.clone() });
    for (const child of bone.children) {
      if (child.isBone && child.name.startsWith("HairJoint"))
        add(child, depth + 1, phase, gain);
    }
  }
  head.traverse((bone) => {
    if (
      !bone.isBone ||
      !bone.name.startsWith("HairJoint") ||
      bone.parent.name.startsWith("HairJoint")
    )
      return;
    // Short fringe and ear tufts stay close to the head.
    const length = bone.children[0]?.position.length() ?? 0;
    add(
      bone,
      0,
      strand++ * 1.82,
      bone.userData.sway ?? T.MathUtils.clamp(length * 12, 0.31, 1),
    );
  });
  const rotation = new T.Quaternion(),
    angles = new T.Euler();
  let previous,
    heading = 0,
    lag = 0;
  function restore() {
    for (const { bone, base } of joints) {
      bone.quaternion.copy(base);
      if (!bone.matrixAutoUpdate) bone.updateMatrix();
    }
  }
  function move(t, yaw, step = 0) {
    const dt = t - previous;
    // A camera cut, a pause or a clock change must not apply an impulse.
    if (dt > 0 && dt < 0.2) {
      const delta = Math.atan2(
        Math.sin(yaw - heading),
        Math.cos(yaw - heading),
      );
      lag = T.MathUtils.clamp(
        lag * Math.exp(-7 * dt) - delta * 0.55,
        -0.16,
        0.16,
      );
    } else if (dt !== 0) lag = 0;
    heading = yaw;
    previous = t;
    for (const { bone, depth, phase, gain, base } of joints) {
      // The studio has already applied VRM springs; retain their pose.
      base.copy(bone.quaternion);
      const u = t - 0.078 * depth;
      const k = gain / (1 + 0.53 * depth);
      const breeze =
        0.043 * Math.sin(u * 1.83) + 0.023 * Math.sin(u * 2.68 + phase);
      const bounce =
        0.021 * Math.sin(u * 2.34 + phase) + 0.062 * Math.abs(step);
      angles.set(-k * bounce, k * lag, k * (breeze + 0.05 * step + 0.47 * lag));
      bone.quaternion.multiply(rotation.setFromEuler(angles));
      // VRM disables automatic local matrix updates on its spring bones.
      if (!bone.matrixAutoUpdate) bone.updateMatrix();
    }
  }
  return { restore, move };
}
