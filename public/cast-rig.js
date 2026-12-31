import { applyMotion, applyExpression, articulate } from "./cast-motion.js";
import { sportswear } from "./cast-sport.js";
import { styleHeng } from "./cast-heng.js";
import { models } from "./cast-profiles.js";
export { models };
import { tailoredSkirt } from "./cast-skirt.js";
import { hairMotion } from "./cast-hair.js";
import { autumn } from "./cast-autumn.js";
import { snow } from "./cast-snow.js";
import { academy, academyAccessories } from "./cast-academy.js";
import { director } from "./cast-director.js";
import { refineFace } from "./cast-face.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";

const loader = new GLTFLoader();
loader.register((parser) => new VRMLoaderPlugin(parser));
// Some exporters emit identical skins for the face, hair and body.
// A different joint order or bind pose must keep its own skin.
function shareSkins(root) {
  const skins = new Map();
  root.traverse((part) => {
    if (!part.isSkinnedMesh) return;
    const skin = part.skeleton;
    if (!skins.has(skin)) {
      const match = [...skins.values()].find(
        (other) =>
          other.bones.length === skin.bones.length &&
          skin.bones.every(
            (bone, i) =>
              bone === other.bones[i] &&
              skin.boneInverses[i].equals(other.boneInverses[i]),
          ),
      );
      skins.set(skin, match ?? skin);
    }
    part.skeleton = skins.get(skin);
  });
}

// These VRM 0.x assets face -Z in their original bind pose.
export async function loadCast(id, sport = false, sources = new Map()) {
  if (!Object.hasOwn(models, id)) throw Error("Unknown cast");
  const file = "/models/cast/" + (models[id].source ?? id) + ".vrm";
  // Variants sculpt their own meshes and materials. Share only immutable GLB
  // bytes while a group loads, never a mutable VRM or its expression manager.
  let data = sources.get(file);
  if (!data) {
    data = fetch(file).then((response) => {
      if (!response.ok) throw Error("Avatar unavailable");
      return response.arrayBuffer();
    });
    sources.set(file, data);
  }
  const { userData } = await loader.parseAsync(await data, "/models/cast/");
  const vrm = userData.vrm;
  refineFace(vrm, id);
  if (sport) sportswear(vrm);
  const root = vrm.scene;
  shareSkins(root);
  const spec = models[id];
  root.scale.setScalar(spec.scale);
  const bone = (name) => vrm.humanoid.getNormalizedBoneNode(name);
  const cloth = [];
  root.traverse((o) => {
    if (o.isBone && o.name.includes("Skirt") && !o.name.endsWith("end"))
      cloth.push(o);
    if (!o.isMesh) return;
    o.frustumCulled = false;
  });
  vrm.materials.forEach((mat) => {
    if (!mat.isMToonMaterial || mat.isOutline) return;
    const tint = (color) => {
      mat.color.multiply(new T.Color(color));
      mat.shadeColorFactor.multiply(new T.Color(color));
    };
    if (id === "lan" && mat.name.includes("Tops")) tint(0x24506a);
    if (id === "rui") academy(mat);
    if (id === "mei" && mat.name.includes("Hair")) {
      if (mat.name.includes("03")) {
        mat.map = null;
        mat.shadeMultiplyTexture = null;
        mat.color.setHex(0xc4526b);
        mat.shadeColorFactor.setHex(0x872b44);
      } else tint(0x854d5e);
    }
  });
  if (id === "heng") styleHeng(vrm);
  if (id === "rui") academyAccessories(vrm);
  if (id === "mei") pairRibbons(vrm);
  if (id === "aki") autumn(vrm);
  if (id === "jin") director(vrm);
  const fox = id === "yuki" ? snow(vrm) : null;
  const skirt = ["rui", "jin"].includes(id)
    ? tailoredSkirt(vrm, id === "rui")
    : null;
  if (["rui", "cha", "jin"].includes(id)) {
    // Tailor the drape on the actual skinned garment. Only touch indices
    // belonging to this primitive, as the source shares position buffers.
    root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const attr = o.geometry.attributes.position;
      const indices = new Set(o.geometry.index.array);
      if (m.name.includes("Body_00_SKIN")) {
        // Keep the hips under the fitted skirt through hip flexion.
        for (const i of indices) {
          const y = attr.getY(i) * (id === "cha" ? 1.16 : 1);
          const k =
            (id === "jin"
              ? T.MathUtils.smoothstep(y, 0.789, 0.846)
              : id === "rui"
                ? T.MathUtils.smoothstep(y, 0.694, 0.763)
                : T.MathUtils.smoothstep(y, 0.59, 0.68)) *
            (1 - T.MathUtils.smoothstep(y, 0.97, 1.03));
          attr.setXYZ(
            i,
            attr.getX(i) * (1 - 0.38 * k),
            attr.getY(i),
            attr.getZ(i) * (1 - 0.38 * k),
          );
        }
      } else if (id === "rui" && m.name.includes("_HAIR_01")) {
        for (const i of indices) {
          const y = attr.getY(i),
            z = attr.getZ(i);
          const t =
            T.MathUtils.smoothstep(1.44 - y, 0, 0.21) *
            T.MathUtils.smoothstep(z, -0.06, 0.045);
          attr.setXYZ(
            i,
            attr.getX(i) * (1 + 0.18 * t),
            y - 0.23 * t,
            z + 0.035 * t,
          );
        }
      } else if (id === "rui" && /Accessory|Bottoms/.test(m.name)) {
        o.visible = false;
      }
    });
  }
  // Tame the skirt springs separately when folding over the lap.
  const springs = vrm.springBoneManager;
  for (const joint of [...(springs?.joints ?? [])])
    if (joint.bone.name.includes("Skirt")) springs.deleteJoint(joint);
  const shortSeated = id === "mei" || id === "aki" || id === "cha";
  const levelGaze = ["jin", "rui", "aki", "yuki"].includes(id);
  const wideSleeves = shortSeated || id === "yuki";
  const base = bone("hips").position.clone();
  const legLength =
    bone("leftLowerLeg").position.length() + bone("leftFoot").position.length();
  const face = new T.Vector3();
  const hair = hairMotion(vrm.humanoid.getRawBoneNode("head"));
  let lastMode;
  function pose(mode, t, dt, look, cue, speech, actor) {
    const motion = actor?.motion;
    const sit = motion
      ? 1 - T.MathUtils.smoothstep(actor.rise ?? motion.stand, 0, 1)
      : Number(mode === "desk");
    // During a stunt both knees can bend together, independently of stride.
    let step = motion?.phase === "walk" ? actor.limbs[0].hip.rotation.x : 0;
    let bend = 0;
    if (actor?.performer && (fox || skirt)) {
      const [left, right] = actor.limbs;
      const a = left.hip.rotation.x,
        b = right.hip.rotation.x;
      step = T.MathUtils.clamp((a - b) / 2, -0.58, 0.58);
      bend = T.MathUtils.clamp((a + b) / 1.3, 0, 1.18);
    }
    fox?.(t, sit, mode, step, actor, bend);
    const desk = sit > 0,
      talk = mode === "talk";
    const change = mode !== lastMode;
    lastMode = mode;
    const wave = Math.sin(1.72 * t);
    const height = spec.seat;
    const hip = bone("hips");
    hip.position.copy(base);
    if (desk)
      hip.position.y = T.MathUtils.lerp(base.y, height / spec.scale, sit);
    const poised =
      id === "jin" &&
      !desk &&
      (!actor || (!talk && actor.studioMode === "one"));
    hip.rotation.set(0, 0, desk ? 0 : poised ? 0.048 : 0.025);
    bone("spine").rotation.set(
      desk ? -0.031 : 0.012 + 0.008 * wave,
      0,
      desk ? 0 : poised ? -0.067 : -0.035,
    );
    bone("chest").rotation.set(0.006 * wave, desk ? 0 : spec.turn * 0.16, 0);
    bone("neck").rotation.x = desk ? 0.036 : 0;
    let yaw = talk
      ? actor
        ? 0.23
        : 0.153
      : actor
        ? actor.head.rotation.y
        : desk
          ? 0
          : -spec.turn * 0.52;
    let roll =
      desk && !talk
        ? 0
        : (id === "mei" ? 0.105 : -0.034) + 0.015 * Math.cos(1.22 * t);
    if (levelGaze) {
      // Counteract the body tilt in close-ups. Retain the
      // existing shoulder turn and let the gaze track the viewer.
      roll = -(hip.rotation.z + bone("spine").rotation.z);
      if (!desk && !actor) {
        const chestYaw = bone("chest").rotation.y;
        if (mode === "face") yaw = -spec.turn - chestYaw;
        if (mode === "team") yaw = -chestYaw;
        // Match the off-axis dialogue lens.
        if (talk) yaw = Math.atan2(0.175, 1.44) - chestYaw;
      }
    }
    // The eyes turn a little farther than the head. Clear the tracking
    // rotation outside dialogue so another member never inherits a glance.
    const gazeX = talk ? T.MathUtils.clamp(look.x, -1, 1) : 0;
    const gazeY = talk ? T.MathUtils.clamp(look.y, -1, 1) : 0;
    for (const eye of ["leftEye", "rightEye"])
      bone(eye)?.rotation.set(-gazeY * 0.071, gazeX * 0.112, 0);
    if (actor && talk) yaw = (look.angle ?? 0.23) - bone("chest").rotation.y;
    bone("head").rotation.set(
      (desk && !talk ? -0.12 : -0.018) +
        -gazeY * 0.081 +
        0.009 * wave +
        (talk ? (look.nod ?? 0) : 0),
      yaw + gazeX * 0.14,
      roll + (talk ? (look.tilt ?? 0) : 0),
    );
    for (const [side, s] of [
      ["left", 1],
      ["right", -1],
    ]) {
      const joint = (part) => bone(side + part);
      const tap = 0.024 * Math.sin(t * 10 * s + 1);
      joint("UpperLeg").rotation.set(
        desk ? (shortSeated ? 1.435 : 1.565) : 0,
        0,
        desk
          ? 0
          : poised
            ? -s * 0.024 - 0.036
            : -s * (spec.tall ? 0.076 : 0.029) - 0.025,
      );
      const resting = poised && s === 1;
      if (resting) joint("UpperLeg").rotation.x = 0.119;
      joint("LowerLeg").rotation.set(
        desk ? (shortSeated ? -1.515 : -1.645) : resting ? -0.136 : 0,
        0,
        0,
      );
      joint("Foot").rotation.set(
        desk ? 0.08 : resting ? 0.017 : 0,
        s * (poised ? 0.086 : 0.14),
        0,
      );
      const upper = joint("UpperArm"),
        lower = joint("LowerArm");
      upper.rotation.set(
        desk ? 0.552 : -0.088,
        0,
        s * (desk ? 1.41 : wideSleeves ? 1.235 : 1.345),
        "XZY",
      );
      lower.rotation.set(
        0,
        -s * (desk ? spec.reach + tap : 0.278 + 0.034 * wave),
        desk ? s * 0.12 : s * 0.124,
      );
      const hand = joint("Hand");
      if (desk) {
        // Cancel elbow rotation so both palms stay parallel to the keyboard.
        const inv = hand.parent.getWorldQuaternion(new T.Quaternion()).invert();
        const flat = new T.Quaternion().setFromEuler(
          new T.Euler(-0.045, -s * 1.44, 0),
        );
        hand.quaternion
          .copy(inv)
          .multiply(root.getWorldQuaternion(new T.Quaternion()))
          .multiply(flat);
      } else hand.rotation.set(-s * 0.21, 0, 0);
      if (poised && s === -1 && mode !== "team") {
        upper.rotation.set(-0.31, 0, s * 0.733, "XZY");
        lower.rotation.set(0, -s * 0.724, s * 1.923, "ZXY");
        hand.rotation.set(-s * 1.16, 0, -s * 0.206, "ZYX");
      }
      if (actor) {
        if (desk) {
          joint("UpperLeg").rotation.x *= sit;
          joint("LowerLeg").rotation.x *= sit;
          joint("Foot").rotation.x *= sit;
          if (motion.phase !== "desk" || talk) {
            upper.rotation.x = 0.29 * sit;
            lower.rotation.y = -s * (0.3 + 0.78 * sit);
          }
        }
      }
      const lift = talk && side === "right" ? look.raise ?? 0 : 0;
      if (lift) hand.rotation.x += 1.38 * lift;
      for (const finger of ["Index", "Middle", "Ring", "Little"]) {
        for (const phalanx of ["Proximal", "Intermediate", "Distal"]) {
          const part = joint(finger + phalanx);
          if (part)
            part.rotation.z =
              s *
              (lift ? 0.15 + lift * (finger === "Index" ? 0.52 : 0.95) : desk
                ? 0.09
                : motion?.phase === "walk" && !actor.busyArms
                  ? 0.31
                  : 0.157);
        }
      }
    }
    // A speaker keeps gesturing through the gaps between syllables.
    if (actor && !talk)
      applyMotion(
        bone,
        actor,
        mode === "present",
        legLength,
        spec.scale,
        id === "jin",
      );
    if (skirt) {
      // The VRM gait has different timing from the compact avatar. Fit the
      // front and back to both final hip angles after the gait is applied.
      if (id === "rui" && motion?.phase === "walk" && !talk) {
        const a = bone("leftUpperLeg").rotation.x;
        const b = bone("rightUpperLeg").rotation.x;
        skirt(sit, Math.max(0, -a, -b), bend, Math.max(0, a, b));
      } else skirt(sit, step, bend);
    }
    for (const c of cloth)
      c.rotation.x =
        desk && !skirt && !fox
          ? c.name.endsWith("2")
            ? -0.14
            : c.name.includes("Front")
              ? 1.4
              : c.name.includes("Side")
                ? 0.94
                : 0.22
          : 0;
    if (actor) for (const c of cloth) c.rotation.x *= sit;
    const expressions = vrm.expressionManager;
    const blink = Math.max(0, 1 - Math.abs((t % 4.6) - 3.2) * 9);
    if (actor) {
      applyExpression(
        expressions,
        actor.head.userData.mood ??
          (cue === 1 ? "worried" : cue === 2 ? "smile" : null),
        blink,
        speech,
        spec.tall,
        t,
      );
      // The villa applies motion on each clone after copying this pose.
      vrm.humanoid.update();
      expressions.update();
      return;
    }
    expressions.setValue("blink", blink);
    expressions.setValue("happy", cue === 2 ? (spec.tall ? 0.14 : 0.22) : 0);
    expressions.setValue("sad", cue === 1 ? 0.32 : 0);
    expressions.setValue(
      "relaxed",
      cue === 2 ? (spec.tall ? 0.45 : 0.61) : cue === 0 ? 0.29 : 0,
    );
    articulate(expressions, speech, t);
    hair.restore();
    if (change) {
      vrm.humanoid.update();
      root.updateMatrixWorld(true);
      springs?.reset();
    }
    vrm.update(dt);
    hair.move(t, root.rotation.y + bone("head").rotation.y);
    root.updateMatrixWorld(true);
    bone("head").getWorldPosition(face);
  }
  return {
    root,
    spec,
    pose,
    face,
    hands: ["left", "right"].map((s) =>
      vrm.humanoid.getRawBoneNode(s + "Hand"),
    ),
    head: vrm.humanoid.getRawBoneNode("head"),
    dispose: () => VRMUtils.deepDispose(root),
  };
}

// The pinned Mei mesh stores the tied hair and fabric after the loose
// hair in the shared position buffer. Mirror only the tied strands and
// follow the head in bind space, leaving the fringe and face untouched.
function pairRibbons(vrm) {
  const head = vrm.humanoid.getRawBoneNode("head");
  const mirror = new T.Group();
  const tie = new T.Bone();
  tie.name = "HairJointMirror";
  tie.userData.sway = 0.66;
  tie.position.set(0.096, 1.69, 0);
  mirror.add(tie);
  vrm.scene.updateMatrixWorld(true);
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!mat.name.includes("_HAIR_01") && !mat.name.includes("_HAIR_03"))
      return;
    const source = o.geometry;
    const indices = Array.from(source.index.array).filter((i) => i >= 9492);
    if (!indices.length) return;
    const pos = source.attributes.position;
    for (const i of new Set(indices)) {
      const k = Math.max(0, 1.69 - pos.getY(i));
      pos.setXYZ(
        i,
        pos.getX(i) - 0.108 * k,
        pos.getY(i) - 0.39 * k,
        pos.getZ(i) + 0.16 * k,
      );
    }
    const twin = new T.BufferGeometry();
    for (const name of ["position", "normal", "uv"])
      twin.setAttribute(name, source.attributes[name]);
    twin.setIndex(indices);
    const copy = new T.Mesh(twin, mat);
    copy.scale.x = -1;
    copy.position.copy(tie.position).negate();
    tie.add(copy);
  });
  mirror.applyMatrix4(
    head.matrixWorld.clone().invert().multiply(vrm.scene.matrixWorld),
  );
  head.add(mirror);
}
