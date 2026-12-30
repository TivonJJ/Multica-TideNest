import * as T from "three";

const { smoothstep, lerp } = T.MathUtils;
const tau = Math.PI * 2;
const slit = 0.775;
const frontColumns = 24;
const columns = 120;
const join = 16;
const rows = 50;

// The opaque waist and both veils use the same seam in every pose.
// Only the lower panels separate, either side of the leading leg.
function panel(anchor, name, start, end, first, last, frontPanel = false) {
  const position = [],
    color = [],
    indices = [],
    lap = [],
    step = [],
    lift = [],
    crouch = [],
    sway = [],
    flutter = [];
  const sheer = first === join;
  const width = end - start + 1;
  for (let i = first; i <= last; i++) {
    const t = Math.max(0, (i - join) / (rows - join));
    const open = Math.sin(Math.PI * 0.5 * t ** 0.66);
    for (let j = start; j <= end; j++) {
      const u = (j - start) / (end - start);
      const a =
        j <= frontColumns
          ? ((2 * j) / frontColumns - 1) * slit
          : slit +
            ((tau - 2 * slit) * (j - frontColumns)) / (columns - frontColumns);
      const angle = frontPanel
        ? a * (1 - 0.76 * open)
        : a + 0.64 * (1 - 2 * u) * open;
      const c = Math.cos(angle),
        s = Math.sin(angle);
      const waist = Math.min(1, i / join);
      const seam = 0.745 + 0.042 * Math.cos(a) - 0.032 * Math.cos(3 * a);
      const hem = frontPanel
        ? 0.13 + 0.068 * (2 * u - 1) ** 2
        : 0.091 + 0.02 * c * c + 0.085 * (1 + c);
      const y =
        lerp(1.132, seam, waist) +
        (hem - seam) * t +
        0.014 * t * Math.sin(5 * a + 0.6);
      const fall = 1.132 - y;
      const hips = smoothstep(waist, 0, 0.56);
      const loose = smoothstep(waist, 0.45, 1);
      const pleat = Math.cos(
        14 * angle + 0.54 * waist + 1.66 * t + 0.7 * Math.sin(t * 5),
      );
      const ripple = (0.005 * loose + 0.014 * t) * pleat;
      const w =
        0.087 +
        0.059 * hips +
        0.019 * loose +
        ripple +
        (frontPanel ? 0.006 : 0.076) * t;
      const d = 0.084 + 0.035 * hips + 0.012 * loose + ripple + 0.035 * t;
      const x = w * s + 0.007 * t * t * Math.sin(4 * a + 3 * t);
      const z =
        -0.039 + 0.037 * hips - d * c + (frontPanel ? 0.062 : 0.106) * t * t;
      const k = position.length / 3;
      position.push(x, y, z);

      // Lay the front over the knees and gather the train behind the seat.
      const bend = smoothstep(c, -0.92, 0.74);
      const knee = smoothstep(fall, 0, 0.46);
      const drop = Math.max(0, fall - 0.45);
      const seatedY =
        1.132 -
        0.119 * smoothstep(fall, 0, 0.234) -
        0.196 * (1 - bend) * knee -
        drop;
      const seatEdge = smoothstep(drop, 0, 0.19);
      const seatedZ =
        lerp(z, 0.076 - 0.501 * bend - 0.033 * c - ripple * c, knee) -
        0.082 * seatEdge * (1 - bend);
      const tuck = 0.23 * seatEdge * (1 - bend);
      lap.push(
        x * ((frontPanel ? 0.28 * t : 0) - 0.09 * knee),
        Math.max(0.429, seatedY + tuck) - y,
        seatedZ - z,
      );
      // Separate leg motion from the two wind phases so the waist stays fixed.
      const swing = Math.max(0, fall - 0.088);
      step.push(0.035 * t, 0, s * swing * 0.3);
      lift.push(0, 0.115 * t, -c * swing * 0.82);
      // Follow the knees, then turn back toward the shins below the knee.
      // All panels share the same displacement at the horizontal seam.
      const kneeBend = smoothstep(fall, 0.17, 0.58);
      const shin = smoothstep(fall, 0.65, 1);
      crouch.push(
        x * 0.09 * kneeBend,
        0.128 * kneeBend,
        -smoothstep(c, -0.56, 0.74) * (0.153 * kneeBend - 0.111 * shin),
      );
      sway.push(
        t * t * (frontPanel ? 0.038 : 0.059),
        s * t * 0.014,
        0.022 * t * t,
      );
      flutter.push(
        0.017 * t * Math.sin(4 * angle),
        0.025 * t * t * pleat,
        0.013 * t * Math.cos(3 * angle),
      );

      // Vertex alpha keeps the gauze translucent without a texture atlas.
      const gathers =
        0.084 *
        Math.cos(29 * waist + 4 * Math.cos(a * 2)) *
        Math.sin(Math.PI * waist);
      const shade =
        0.87 -
        0.073 * (1 - c) +
        0.078 * loose * pleat -
        0.048 * Math.cos(3 * a + waist) +
        gathers;
      const edge = sheer && (j === start || j === end || i === rows);
      const alpha = frontPanel ? 0.995 - 0.22 * t : 0.97 - 0.55 * Math.sqrt(t);
      if (edge) color.push(0.86, 0.779, 0.61, 0.94);
      else
        color.push(
          shade * 0.889,
          shade * 0.958,
          shade * 1.062,
          sheer ? Math.min(1, alpha + 0.09 * pleat) : 1,
        );
      if (i > first && j > start)
        indices.push(k - width - 1, k - 1, k, k, k - width, k - width - 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(color, 4));
  g.setIndex(indices);
  g.morphTargetsRelative = true;
  g.morphAttributes.position = [lap, step, lift, sway, flutter, crouch].map(
    (values) => new T.Float32BufferAttribute(values, 3),
  );
  const mesh = new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      transparent: sheer,
      depthWrite: !sheer,
    }),
  );
  mesh.name = name;
  anchor.add(mesh);
  return mesh.morphTargetInfluences;
}

export function silkSkirt(anchor) {
  const panels = [
    panel(anchor, "SnowSilk", 0, columns, 0, join),
    panel(anchor, "SnowTrain", frontColumns, columns, join, rows),
    panel(anchor, "SnowVeil", 0, frontColumns, join, rows, true),
  ];
  return (sit, step, time, bend = 0) => {
    for (const weights of panels) {
      weights[0] = sit;
      weights[1] = step;
      weights[2] = Math.abs(step);
      weights[3] = (1 - sit) * Math.sin(time * 1.83 - 0.3);
      weights[4] = (1 - sit) * Math.sin(time * 2.56 + 0.25);
      weights[5] = (1 - sit) * bend;
    }
  };
}

// An open sheet behind the cuff, in the bind coordinates of each arm.
// Shorten the fall at a desk so it stays behind the hands and keyboard.
export function sleeveVeil(anchor, side) {
  const points = [],
    colors = [],
    faces = [],
    gather = [],
    wind = [],
    fold = [];
  const rows = 27,
    cols = 20;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    for (let j = 0; j <= cols; j++) {
      const u = j / cols;
      const length = t * (0.746 + 0.124 * Math.sin(u * Math.PI) + 0.084 * u);
      const wave = Math.cos(5 * Math.PI * u + t * 2.3);
      const spread = 0.039 + 0.088 * t;
      const x = side * (0.307 + length);
      const y =
        1.289 -
        0.295 * length +
        spread * (u - 0.5) +
        0.011 * wave * t +
        0.042 * Math.sin(t * 3.14);
      const z =
        0.037 +
        0.102 * length +
        0.032 * t * wave +
        0.018 * Math.sin(Math.PI * u);
      points.push(x, y, z);
      gather.push(-side * 0.61 * length, 0.196 * length, 0.056 * length);
      fold.push(-side * 0.76 * length, 0.217 * length, -0.069 * length);
      wind.push(side * 0.016 * t * t, 0.023 * t * t, 0.052 * t * t);
      const value = 0.867 + 0.124 * wave;
      if (!j || j === cols || i === rows) colors.push(0.98, 0.859, 0.695, 0.85);
      else
        colors.push(
          value * 0.87,
          value * 0.94,
          value * 1.07,
          0.82 - 0.54 * t + 0.07 * wave,
        );
      const k = i * (cols + 1) + j;
      if (i && j)
        faces.push(k - cols - 2, k - 1, k, k, k - cols - 1, k - cols - 2);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  geometry.setIndex(faces);
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [gather, wind, fold].map(
    (values) => new T.Float32BufferAttribute(values, 3),
  );
  const veil = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  veil.name = side > 0 ? "SnowSleeveRight" : "SnowSleeveLeft";
  anchor.add(veil);
  return (sit, t, raised = 0) => {
    veil.morphTargetInfluences[0] = sit;
    veil.morphTargetInfluences[1] =
      (1 - sit) * (1 - raised) * Math.sin(t * 1.79 + side * 0.59);
    veil.morphTargetInfluences[2] = raised * (1 - sit);
  };
}
