import * as T from "three";
import { mount } from "./cast-fabric.js";

// A garment spanning both legs cannot follow either thigh rigidly. Keep
// the top ring under the shirt and fit the hem to the current pose.
export function tailoredSkirt(vrm, pleated) {
  const base = [],
    lap = [],
    stride = [],
    forward = [],
    crouch = [],
    colors = [],
    indices = [];
  const n = 144;
  for (let i = 0; i <= 18; i++) {
    const t = i / 18,
      fall = T.MathUtils.smoothstep(t, 0, 0.6);
    for (let j = 0; j <= n; j++) {
      const a = (2 * Math.PI * j) / n,
        s = Math.sin(a),
        c = Math.cos(a);
      const pleat = pleated ? Math.cos(24 * a + 0.35 * t) : 0;
      const fold = pleat * 0.008 * fall;
      const w = pleated
        ? 0.092 + 0.121 * t + fold
        : 0.096 + 0.073 * fall - 0.015 * t ** 4;
      const d = pleated
        ? 0.062 + 0.097 * t + fold
        : 0.071 + 0.056 * fall - 0.016 * t ** 4;
      const x = w * s;
      const y = 1.052 - t * (pleated ? 0.365 : 0.247) + 0.003 * t * pleat;
      const z = -0.032 + 0.037 * fall - c * d;
      const k = base.length / 3;
      base.push(x, y, z);
      const front = T.MathUtils.smoothstep(c, -0.65, 0.71);
      const sy =
        1.052 -
        t * (0.235 - 0.174 * front) -
        (pleated ? 0.101 : 0.114) * t ** 6 * front -
        0.024 * Math.sin(t * Math.PI) * front -
        (pleated ? 0.046 * s * s * t ** 3 : 0);
      const ease = pleated ? 0.12 : 0.015;
      const sz =
        (pleated ? -0.399 : -0.254) * front + 0.082 * (1 - front) - 0.026 * c;
      lap.push(-x * ease * t, sy - y, (sz - z) * t ** 1.64);
      const sweep = T.MathUtils.smoothstep(t, 0.38, 1);
      stride.push(
        0,
        0,
        pleated ? Math.max(0, -c) * 0.293 * sweep : -c * 0.099 * sweep,
      );
      if (pleated) forward.push(0, 0, -Math.max(0, c) * 0.293 * sweep);
      const flex = T.MathUtils.smoothstep(t, 0.31, 1) * front;
      crouch.push(
        x * 0.06 * flex,
        0.036 * flex,
        -(pleated ? 0.14 : 0.074) * flex,
      );
      const shade = 0.84 + 0.16 * c + 0.23 * pleat + 0.09 * Math.sin(3 * a);
      colors.push(0.015 * shade, 0.016 * shade, 0.026 * shade);
      if (i && j) indices.push(k - n - 2, k - 1, k, k, k - n - 1, k - n - 2);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(base, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [
    new T.Float32BufferAttribute(lap, 3),
    new T.Float32BufferAttribute(stride, 3),
    new T.Float32BufferAttribute(crouch, 3),
  ];
  if (pleated)
    geometry.morphAttributes.position.push(
      new T.Float32BufferAttribute(forward, 3),
    );
  const skirt = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  mount(vrm, "hips", new T.Group()).add(skirt);
  return (sit, step, bend = 0, lift = Math.abs(step)) => {
    if (pleated) skirt.morphTargetInfluences[3] = lift;
    skirt.morphTargetInfluences[0] = sit;
    skirt.morphTargetInfluences[1] = Math.abs(step);
    skirt.morphTargetInfluences[2] = (1 - sit) * bend;
  };
}
