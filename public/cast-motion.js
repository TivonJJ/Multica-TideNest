// Local rotations from the shared actor rig. VRM arms start in a T pose,
// so their neutral shoulder angle and elbow flexion axis differ.
import { walkStep, jogStep } from "./motion.js";

// Distance drives a complete two-step cycle. Keep the planted foot travelling
// backwards at ground speed, then flex the knee and roll over the toe.
export function adultGait(motion, length, heels = false) {
  const run = motion.jog;
  const step = run ? jogStep : walkStep;
  const phase = (motion.stride / step) % 2;
  const beat = phase * Math.PI;
  const support = run ? 0.76 : 1;
  const forward = motion.forward ?? 1,
    sideways = motion.sideways ?? 0;
  const half = step * support * 0.5;
  const drop =
    -(length - Math.sqrt(Math.max(0.01, length * length - half * half))) *
      Math.cos(beat) ** 2 -
    0.009 +
    (run ? 0.024 * Math.cos(2 * beat) : 0);
  const legs = [0, 1].map((i) => {
    const u = (phase + i + 1.5 + support / 2) % 2;
    const swing = Math.max(0, (u - support) / (2 - support));
    const lift = Math.sin(Math.PI * swing) ** 2;
    const x =
      u <= support ? half - step * u : -half * Math.cos(Math.PI * swing);
    // Use shorter lateral steps and keep the feet on their own side.
    const side = x * sideways * 0.52 + (i ? 1 : -1) * Math.abs(sideways) * 0.12;
    const h = length + drop - lift * (run ? 0.182 : heels ? 0.075 : 0.097);
    const knee =
      -2 * Math.acos(Math.min(1, Math.hypot(x * forward, side, h) / length));
    const hip = Math.atan2(x * forward, Math.hypot(side, h)) - knee * 0.5;
    const lateral = Math.atan2(side, h);
    const roll =
      forward *
      lift *
      (-0.12 - 0.29 * Math.cos(swing * Math.PI)) *
      (heels ? 0.58 : 1);
    return { hip, knee, lateral, foot: roll - hip - knee };
  });
  return {
    legs,
    drop,
    beat,
    weight: Math.sin(beat),
    twist: forward * Math.cos(beat),
  };
}
export function applyMotion(
  bone,
  actor,
  speaking,
  legLength = 0.78,
  scale = 1,
  heels = false,
) {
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
  const gait =
    phase === "walk" ? adultGait(actor.motion, legLength * scale, heels) : null;
  if (gait) {
    const run = actor.motion.jog;
    const hips = bone("hips");
    hips.position.x -= (gait.weight * (run ? 0.018 : 0.027)) / scale;
    hips.rotation.set(0, 0.083 * gait.twist, -0.041 * gait.weight);
    torso.set(run ? -0.135 : -0.047, -0.128 * gait.twist, 0.067 * gait.weight);
    bone("chest").rotation.y = -0.076 * gait.twist;
    head.z = -0.023 * gait.weight;
    head.y += 0.081 * gait.twist;
    actor.gaitDrop = gait.drop;
  }
  for (const [i, limb] of actor.limbs.entries()) {
    const side = i ? "right" : "left",
      sign = i ? -1 : 1;
    const joint = (part) => bone(side + part);
    if (gait) {
      const leg = gait.legs[i],
        run = actor.motion.jog;
      joint("UpperLeg").rotation.set(
        leg.hip,
        -0.075 * gait.twist,
        sign * 0.012 + 0.025 * gait.weight + leg.lateral,
        "ZXY",
      );
      joint("LowerLeg").rotation.set(leg.knee, 0, 0);
      joint("Foot").rotation.set(leg.foot, sign * 0.06, -leg.lateral);
      if (!actor.gesturing && !actor.busyArms && !(actor.cupHeld && i === 1)) {
        const swing =
          sign * Math.cos(gait.beat - 0.14) * (actor.motion.forward ?? 1);
        joint("UpperArm").rotation.set(
          -(run ? 0.52 : 0.325) * swing - (run ? 0.38 : 0.14),
          0,
          sign * (1.42 - 0.036 * Math.abs(swing)),
          "XZY",
        );
        joint("LowerArm").rotation.set(
          0,
          -sign * ((run ? 1.05 : 0.39) - 0.155 * swing),
          sign * 0.056,
        );
        joint("Hand").rotation.set(
          -sign * 0.37,
          0,
          sign * 0.052 * Math.sin(gait.beat - 0.4),
        );
        continue;
      }
    } else if (actor.performer || phase === "sofa") {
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
      phase === "sofa" ||
      phase === "sea" ||
      phase === "window" ||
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
      actor.resting && !(i && actor.cupHeld) ? sign * 0.84 : 0,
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
