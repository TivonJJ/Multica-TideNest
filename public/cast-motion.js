// Local rotations from the shared actor rig. VRM arms start in a T pose,
// so their neutral shoulder angle and elbow flexion axis differ.
export function applyMotion(bone, actor, speaking) {
  const phase = actor.motion.phase;
  const acting = actor.gesturing || actor.performer;
  const seated = phase === "desk" || phase === "sit" || phase === "rise";
  const head = bone("head").rotation;
  head.x += actor.head.rotation.x;
  if (actor.attentive && actor.motion.stand < 0.5) head.x += 0.38;
  head.z += actor.head.rotation.z;
  const torso = bone("spine").rotation;
  torso.x += actor.spine.rotation.x;
  torso.y = actor.spine.rotation.y;
  torso.z += actor.spine.rotation.z;
  for (const [i, limb] of actor.limbs.entries()) {
    const side = i ? "right" : "left",
      sign = i ? -1 : 1;
    const joint = (part) => bone(side + part);
    if (actor.performer) {
      joint("UpperLeg").rotation.set(limb.hip.rotation.x, 0, -sign * 0.045);
      joint("LowerLeg").rotation.x = limb.knee.rotation.x;
      joint("Foot").rotation.set(limb.ankle.rotation.x, sign * 0.08, 0);
    }
    // Retain the calibrated keyboard reach and hand orientation at work.
    if (!acting && seated && !(i === 1 && actor.thinking)) continue;
    if (!acting && phase === "meeting" && !speaking) continue;
    const { shoulder, elbow } = limb;
    const reach =
      actor.performer ||
      actor.gesturing ||
      phase === "coffee" ||
      phase === "report" ||
      actor.thinking ||
      speaking;
    if (!reach && phase !== "walk") continue;
    joint("UpperArm").rotation.set(
      shoulder.rotation.x,
      0,
      (sign * Math.PI) / 2 + shoulder.rotation.z,
      "XZY",
    );
    joint("LowerArm").rotation.set(
      0,
      -sign * elbow.rotation.x,
      elbow.rotation.z,
    );
    joint("Hand").rotation.set(-sign * 0.14, 0, 0);
  }
}

// Cross-fade vowel shapes instead of driving the jaw like a hinge.
// All five weights are written even when silent, since templates are shared.
export function articulate(manager, speech, time, rest = 0) {
  const round = 0.5 + 0.5 * Math.sin(time * 9.1);
  const wide = 0.5 + 0.5 * Math.cos(time * 6.7);
  const open = 0.5 + 0.5 * Math.sin(time * 13.7);
  const weight = 0.46 * speech;
  manager.setValue("aa", Math.max(rest, weight * (0.36 + 0.34 * open)));
  const remainder = weight * (0.64 - 0.34 * open);
  manager.setValue("oh", remainder * round * open);
  manager.setValue("ou", remainder * round * (1 - open));
  manager.setValue("ee", remainder * (1 - round) * wide);
  manager.setValue("ih", remainder * (1 - round) * (1 - wide));
}

export function applyExpression(manager, mood, blink, speech, tall, time = 0) {
  const smile = mood === "smile",
    joy = mood === "joy",
    hurt = mood === "hurt",
    shock = mood === "shock",
    wink = mood === "wink";
  // A template is sampled once per actor, reset every channel between samples.
  manager.setValue("blink", hurt ? 0.82 : wink || joy || shock ? 0 : blink);
  manager.setValue("blinkLeft", wink ? 1 : 0);
  manager.setValue(
    "happy",
    joy ? 0.84 : smile || wink ? (tall ? 0.22 : 0.34) : 0,
  );
  manager.setValue("sad", hurt ? 0.83 : mood === "worried" ? 0.46 : 0);
  // VRM 0.x exports this as a case-sensitive custom expression.
  const surprise = manager.getExpression?.("Surprised")
    ? "Surprised"
    : "surprised";
  manager.setValue(surprise, shock ? 0.78 : 0);
  manager.setValue("relaxed", smile ? 0.47 : !mood ? 0.29 : 0);
  articulate(
    manager,
    speech,
    time,
    shock ? 0.08 : hurt ? 0.21 : joy ? 0.17 : 0,
  );
}
