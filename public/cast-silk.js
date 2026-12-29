import * as T from "three";

// The two skirt panels share an atlas. The lower edge of each panel is
// embroidered in flat pattern space, so the thread follows the folded hem.
function embroidery() {
  const canvas = document.createElement("canvas");
  canvas.width = 1536;
  canvas.height = 1024;
  const c = canvas.getContext("2d");
  for (const outer of [false, true]) {
    const wash = c.createLinearGradient(0, 0, 0, 512);
    for (const [t, color] of outer
      ? [
          [0, "#c8ecea"],
          [0.29, "#fffafa"],
          [0.7, "#f2fffe"],
          [1, "#a0dbdd"],
        ]
      : [
          [0, "#faf6ff"],
          [0.48, "#e2f6fa"],
          [0.84, "#73c6d2"],
          [1, "#308197"],
        ])
      wash.addColorStop(t, color);
    c.fillStyle = wash;
    c.fillRect(0, 0, 1536, 512);
    // Fine arched vines, bells and golden stamens.
    c.strokeStyle = outer ? "#64b0b5" : "#fff5df";
    c.lineWidth = 1.8;
    for (let i = 0; i < 16; i++) {
      const x = 48 + i * 96;
      c.beginPath();
      c.moveTo(x - 48, 480);
      c.bezierCurveTo(x - 48, 425, x - 21, 421, x, 370 + (i % 2) * 43);
      c.bezierCurveTo(x + 21, 421, x + 48, 425, x + 48, 480);
      c.stroke();
      for (let j = 0; j < 3; j++) {
        c.beginPath();
        c.arc(x, 358 + (i % 2) * 43 - 12 * j, 3.5 - j, 0, Math.PI * 2);
        c.stroke();
      }
    }
    c.fillStyle = "#ffe1a1";
    for (const y of [490, 501]) c.fillRect(0, y, 1536, 3);
    if (outer)
      for (const x of [0, 1536]) {
        c.fillStyle = "#317c8a";
        c.fillRect(x - 26, 0, 52, 512);
        c.fillStyle = "#ffd193";
        c.fillRect(x - 8, 0, 16, 512);
      }
    for (let i = 0; i < 16; i++) {
      c.save();
      c.translate(i * 96 + 48, 483);
      c.scale(1, i % 2 ? 0.55 : 1);
      for (let j = -2; j <= 2; j++) {
        c.save();
        c.rotate(j * 0.49);
        const h = j === 0 ? 78 : 46;
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(-14, -h * 0.48, -5, -h * 0.71, 0, -h);
        c.bezierCurveTo(5, -h * 0.71, 14, -h * 0.48, 0, 0);
        c.fillStyle = outer ? "#71b7bc" : "#cff6ef";
        c.fill();
        c.restore();
      }
      c.fillStyle = "#ffdb91";
      c.beginPath();
      c.arc(0, -94, 5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    c.translate(0, 512);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// Build both layers in hip space. Blend into a seated shape over the
// knees rather than dragging the train forward under the desk.
export function silkSkirt(anchor) {
  const positions = [],
    seated = [],
    stride = [],
    clearance = [],
    breeze = [],
    colors = [],
    uv = [],
    indices = [];
  const columns = 112,
    rows = 32;
  for (const outer of [false, true]) {
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      for (let j = 0; j <= columns; j++) {
        const u = j / columns;
        const gap = outer ? 0.16 + 1.05 * Math.sin(t * 1.38) : 0;
        const angle = gap + u * (Math.PI * 2 - 2 * gap);
        const front = Math.cos(angle),
          side = Math.sin(angle);
        const pleat = Math.cos(14 * angle + 0.58 * t);
        const length = outer ? 0.879 - 0.102 * front : 0.69 - 0.088 * front;
        const fall = t * length;
        const waist = T.MathUtils.smoothstep(fall, 0, 0.068);
        const depth =
          (outer ? 0.017 * waist + 0.049 * fall : 0) +
          fall * (0.019 * pleat + 0.007 * Math.sin(7 * angle));
        const w = 0.076 + 0.018 * waist + 0.213 * fall ** 0.86 + depth;
        const d = 0.069 + 0.019 * waist + 0.19 * fall + depth;
        const x = w * side + 0.023 * fall ** 2 * Math.cos(angle * 3);
        const y =
          1.132 - t * (length + 0.012 * pleat + 0.034 * Math.sin(angle * 3));
        const z = -0.036 + 0.097 * fall * fall - d * front;
        const k = positions.length / 3;
        positions.push(x, y, z);
        const lap = T.MathUtils.smoothstep(fall, 0, 0.44);
        const drop = Math.max(0, fall - 0.44);
        const bend = T.MathUtils.smoothstep(front, -1, 0.82);
        const sy =
          1.132 - 0.13 * T.MathUtils.smoothstep(fall, 0, 0.23) - 1.01 * drop;
        seated.push(
          (1 - 0.22 * lap) * x,
          Math.max(0.46, sy - 0.2 * (1 - bend) * lap),
          z * (1 - lap) +
            lap * (0.077 - 0.5 * bend - 0.035 * front - depth * front),
        );
        // The leading knee pushes the centre seam forward as well as
        // its own side. Keep the other half loose during a long step.
        stride.push(0, 0, side * fall * 0.38);
        clearance.push(0, 0, -front * Math.max(0, fall - 0.09) * 0.75);
        breeze.push(
          0.034 * fall ** 2,
          0.008 * side * fall ** 2,
          0.012 * fall ** 2,
        );
        const shade =
          0.91 + 0.088 * pleat - 0.048 * (1 - front) - 0.1 * Math.exp(-t * 9);
        colors.push(shade, shade, shade);
        uv.push(u, 1 - (Number(outer) + 0.004 + 0.992 * t) * 0.5);
        if (i && j)
          indices.push(
            k - columns - 2,
            k - 1,
            k,
            k,
            k - columns - 1,
            k - columns - 2,
          );
      }
    }
  }
  // The two ends of the sash curl away from the waist at different
  // heights. Their tips trail the same breeze as the train.
  for (const s of [-1, 1]) {
    const path = new T.CatmullRomCurve3([
      new T.Vector3(0.063 * s, 1.119, 0.024),
      new T.Vector3(0.205 * s, 0.998, 0.169),
      new T.Vector3(0.39 * s, 0.866 + 0.055 * s, 0.178),
      new T.Vector3(0.368 * s, 0.654 + 0.057 * s, 0.143),
      new T.Vector3(0.345 * s, 0.494 + 0.038 * s, 0.183),
      new T.Vector3(0.46 * s, 0.374 + 0.035 * s, 0.238),
    ]);
    const edge = [-1, -0.86, -0.69, 0, 0.69, 0.86, 1];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48,
        p = path.getPointAt(t),
        tangent = path.getTangentAt(t);
      const twist = 0.33 + 0.86 * Math.sin(9 * t + s * 0.7);
      for (const [j, q] of edge.entries()) {
        const k = positions.length / 3;
        const w = q * (0.017 + 0.011 * t) * (1 - 0.83 * t ** 8);
        const x = p.x - tangent.y * w * Math.cos(twist);
        const y = p.y + tangent.x * w * Math.cos(twist);
        const z = p.z + w * Math.sin(twist);
        positions.push(x, y, z);
        seated.push(x * (1 - 0.45 * t), y + 0.215 * t, z - 0.39 * t);
        stride.push(0, 0, s * t * 0.08);
        clearance.push(0, 0, t * 0.16);
        breeze.push(0.057 * t * t, 0.051 * s * t * t, 0.026 * t);
        const shade = 0.88 + 0.12 * Math.cos(twist * 2) + 0.07 * q;
        const trim = Math.abs(q) > 0.7;
        colors.push(
          shade,
          shade * (trim ? 0.64 : 0.8 - 0.32 * t),
          shade * (trim ? 0.31 : 0.79 - 0.235 * t),
        );
        uv.push(0.49, 0.995);
        if (i && j)
          indices.push(
            k - edge.length - 1,
            k - 1,
            k,
            k,
            k - edge.length,
            k - edge.length - 1,
          );
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.morphTargetsRelative = true;
  g.morphAttributes.position = [
    new T.Float32BufferAttribute(
      seated.map((v, i) => v - positions[i]),
      3,
    ),
    new T.Float32BufferAttribute(stride, 3),
    new T.Float32BufferAttribute(breeze, 3),
    new T.Float32BufferAttribute(clearance, 3),
  ];
  const skirt = new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      map: embroidery(),
      vertexColors: true,
      side: T.DoubleSide,
    }),
  );
  skirt.name = "SnowSilk";
  anchor.add(skirt);
  return (sit, step, time) => {
    skirt.morphTargetInfluences[0] = sit;
    skirt.morphTargetInfluences[1] = step;
    skirt.morphTargetInfluences[3] = Math.abs(step);
    skirt.morphTargetInfluences[2] = (1 - sit) * Math.sin(time * 1.83 - 0.3);
  };
}
