import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { silkSkirt, sleeveVeil } from "./cast-silk.js";
import * as T from "three";
import { fabric, mount } from "./cast-fabric.js";
import { hosiery } from "./cast-hosiery.js";

// A continuous coat of fur, with short overlapping tips along the silhouette.
// Build each sweep once. Its bone can move without updating the vertex buffers.
function fur(points, radius) {
  const curve = new T.CatmullRomCurve3(
    points.map((p) => new T.Vector3(...p)),
    false,
  );
  const n = 72,
    sides = 28;
  const frames = curve.computeFrenetFrames(n, false);
  const xyz = [],
    colors = [],
    indices = [];
  const base = new T.Color(0xb6c7f2),
    tip = new T.Color(0xfff9f2);
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      c = curve.getPointAt(t);
    for (let j = 0; j < sides; j++) {
      const a = (2 * Math.PI * j) / sides;
      const wave = Math.sin(a * 9 + 5 * t) + 0.4 * Math.sin(4 * a + 17 * t);
      const r =
        radius(t) * (1 + 0.041 * wave + 0.019 * Math.sin(89 * i + 17 * j));
      const ray = frames.normals[i]
        .clone()
        .multiplyScalar(Math.cos(a))
        .addScaledVector(frames.binormals[i], Math.sin(a));
      const v = c.clone().addScaledVector(ray, r);
      xyz.push(v.x, v.y, v.z);
      const dye = base
        .clone()
        .lerp(
          tip,
          0.2 + 0.77 * T.MathUtils.smoothstep(t, 0.38, 0.8) + 0.09 * wave,
        );
      colors.push(dye.r, dye.g, dye.b);
      if (!i) continue;
      const u = i * sides + j,
        w = i * sides + ((j + 1) % sides);
      indices.push(u - sides, w - sides, u, u, w - sides, w);
    }
  }
  // Each tuft shares the surface normal so it reads as soft down instead of
  // a set of hard, individually lit triangles.
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const normals = Array.from(g.attributes.normal.array);
  for (let i = 1; i < n; i++) {
    const t = i / n,
      r = radius(t);
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides);
      const noise =
        0.5 + 0.5 * Math.sin(123 * i + 74 * j + Math.sin(i + j) * 13);
      const h = xyz.length / 3;
      for (let k = 0; k < 3; k++) {
        const normal = (normals[a * 3 + k] + normals[b * 3 + k]) * 0.5;
        const drift = frames.tangents[i].getComponent(k) * 0.51;
        xyz.push(
          (xyz[a * 3 + k] + xyz[b * 3 + k]) * 0.5 +
            r * (0.115 * normal + drift) * (0.3 + noise),
        );
        colors.push(colors[a * 3 + k] * 1.12);
        normals.push(normal);
      }
      indices.push(a, b, h);
    }
  }
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  return new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      emissive: 0x8289a1,
      side: T.DoubleSide,
    }),
  );
}

// Pearl satin with a curved neckline and narrow, raised piping. The
// sleeves and collar sit on separate islands of the source garment.
const robe = `
  float a=abs(fit.x), h=fit.y;
  float facing=clamp(abs(dot(normal,viewDir)),0.,1.);
  float light=.66+.26*facing+.08*normal.y;
  vec3 silk=mix(vec3(.63,.734,.916),vec3(.946,.965,1.),facing);
  vec3 thread=vec3(.98,.777,.487);
  vec3 border=vec3(.443,.54,.71);
  if(a>.155){
    float edge=.258-.44*(h-1.29);
    if(a<edge)discard;
    float trim=min(a-edge,.427-a);
    float fold=.5+.5*cos(173.*a+15.*h+31.*fit.z);
    silk=mix(silk,vec3(.988,.775,.733),.29*(1.-smoothstep(.29,.38,a)));
    silk*=.9+.14*fold;
    if(trim<.017)silk=vec3(.985,.969,.97);
    if(abs(trim-.012)<.0015 || trim<.0025)silk=thread;
  }else{
    float neck=1.262+.016*sin(min(a*28.,3.14))-.032*smoothstep(.069,.12,a);
    float trim=neck-h;
    if(trim<0.)discard;
    float waist=1.16-.03*smoothstep(.0,.096,a);
    float seam=abs(h-waist);

    silk*=.93+.066*cos(83.*a-8.*h);
    silk=mix(vec3(.804,.862,.968)/light,silk,smoothstep(1.109,1.145,h));
    silk+=.095*exp(-490.*abs(trim-.008));
    if(trim<.006||seam<.006)silk=border;
    if(trim<.003||seam<.0025)silk=thread;
    if(trim>.011 && trim<.017) silk=vec3(.99,.982,.951);
    if(abs(trim-.014)<.001 && cos(a*530.)>.28)silk=thread;
  }
  col=silk*light+vec3(.095)*pow(facing,11.);
`;

// Vertex islands in the pinned HairSample_Female base. Keep the fitted
// bodice and re-cut its puff sleeves, replacing the old bow and skirt.
function tailor(o, name) {
  const g = o.geometry,
    p = g.attributes.position;
  if (name.includes("Body_00_SKIN")) {
    for (const i of new Set(g.index.array)) {
      const y = p.getY(i);
      const x = Math.abs(p.getX(i));
      if (x > 0.231 && x < 0.469 && y > 1.2) {
        const tuck =
          1 -
          0.36 *
            T.MathUtils.smoothstep(x, 0.231, 0.296) *
            (1 - T.MathUtils.smoothstep(x, 0.398, 0.458));
        p.setY(i, 1.289 + (y - 1.289) * tuck);
        p.setZ(i, p.getZ(i) * tuck);
      }
      if (y < 0.7 || y > 1.129) continue;
      const tuck = 1 - 0.38 * T.MathUtils.smoothstep(y, 0.737, 0.811);
      p.setXYZ(i, p.getX(i) * tuck, y, p.getZ(i) * tuck);
    }
  }
  if (!name.includes("Tops")) return;
  const arr = g.index.array;
  for (let j = 0; j < arr.length; j += 3) {
    const q = arr[j];
    if ((q >= 5775 && q < 5852) || q >= 6308) arr[j + 1] = arr[j + 2] = q;
  }
  for (const i of new Set(arr)) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      a = Math.abs(x);
    if (a > 0.17) {
      const t = T.MathUtils.smoothstep(a, 0.18, 0.593);
      const dy = y - 1.289;
      const r =
        (0.042 + 0.006 * Math.sin(t * 3.14)) /
        Math.max(0.021, Math.hypot(dy, z));
      p.setXYZ(
        i,
        Math.sign(x) * (0.17 + (a - 0.17) * 0.62),
        1.289 + dy * r,
        z * r,
      );
    }
  }
}
// Bake each ornament into one mesh. The smaller hairpin is worn slightly
// higher and only the large blossom carries chains of pearls.
function jewels(vrm) {
  const gold = 0xe6bb79,
    white = 0xfff9ea,
    jade = 0x89acdc;
  const pieces = [];
  function bead(x, y, z, w, h, d, color, angle = 0) {
    const g = new T.SphereGeometry(1, 10, 8);
    g.scale(w, h, d).rotateZ(angle).translate(x, y, z);
    const c = new T.Color(color);
    const count = g.attributes.position.count;
    const rgb = new T.BufferAttribute(new Float32Array(3 * count), 3);
    for (let i = 0; i < count; i++) rgb.setXYZ(i, c.r, c.g, c.b);
    g.setAttribute("color", rgb);
    pieces.push(g);
  }
  function flower(x, y, z, r, pink) {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4;
      bead(
        x - 0.54 * r * Math.sin(a),
        y + 0.54 * r * Math.cos(a),
        z,
        0.335 * r,
        0.55 * r,
        0.21 * r,
        pink ? 0xefd6ef : white,
        a,
      );
      bead(
        x - 0.32 * r * Math.sin(a),
        y + 0.32 * r * Math.cos(a),
        z - 0.19 * r,
        0.1 * r,
        0.24 * r,
        0.061 * r,
        pink ? 0xffefbf : 0xffb5b9,
        a,
      );
    }
    bead(x, y, z - 0.22 * r, 0.235 * r, 0.235 * r, 0.22 * r, gold);
  }
  function assemble() {
    const mesh = new T.Mesh(
      mergeGeometries(pieces),
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.35,
        metalness: 0.08,
        emissive: 0x706771,
      }),
    );
    pieces.length = 0;
    return mesh;
  }
  const hair = mount(vrm, "head", new T.Group());
  for (const s of [-1, 1]) {
    const y = s === 1 ? 1.588 : 1.557;
    bead(s * 0.106, y + 0.009, -0.045, 0.008, 0.048, 0.006, gold, -s * 0.94);
    bead(s * 0.129, y + 0.033, -0.047, 0.009, 0.022, 0.006, jade, -s * 0.83);
    bead(s * 0.141, y + 0.016, -0.043, 0.006, 0.025, 0.006, gold, -s * 1.39);
    flower(s * 0.101, y, -0.067, s === 1 ? 0.019 : 0.026, true);
    flower(s * 0.125, y + 0.005, -0.065, 0.014, false);
    flower(s * 0.115, y - 0.015, -0.064, 0.012, false);
    if (s === 1) continue;
    hair.add(assemble());
    const pivot = new T.Bone();
    pivot.name = "HairJointPearls";
    pivot.userData.sway = 1.26;
    pivot.position.set(-0.122, y - 0.014, -0.064);
    hair.add(pivot);
    for (let j = 0; j < 2; j++) {
      const x = s * (0.117 + j * 0.012),
        h = 0.081 - 0.029 * j;
      bead(x, y - 0.015 - h / 2, -0.064, 0.00096, h / 2, 0.00096, gold);
      for (let i = 0; i < 4; i++)
        bead(
          x,
          y - 0.022 - i * h * 0.23,
          -0.065,
          0.0036,
          0.0038,
          0.0036,
          i % 2 ? gold : white,
        );
      bead(x, y - 0.02 - h, -0.065, 0.0058, 0.011, 0.0056, jade);
      bead(x, y - 0.032 - h, -0.065, 0.0026, 0.003, 0.0026, gold);
    }
    const pearls = assemble();
    pearls.position.copy(pivot.position).negate();
    pivot.add(pearls);
  }
  hair.add(assemble());
  const pendant = mount(vrm, "upperChest", new T.Group());
  // Flared collar with a scalloped pearl edge.
  for (let j = 0; j < 42; j++) {
    const a = (j * Math.PI) / 21;
    const x = Math.sin(a),
      z = -Math.cos(a);
    bead(0.037 * x, 1.36, 0.01 + 0.037 * z, 0.004, 0.005, 0.004, white);
    bead(0.037 * x, 1.367, 0.01 + 0.037 * z, 0.003, 0.0016, 0.003, gold);
    bead(
      0.04 * x,
      1.353 - 0.003 * Math.cos(a * 14),
      0.01 + 0.039 * z,
      0.003,
      0.004,
      0.003,
      white,
    );
  }
  flower(0, 1.353, -0.034, 0.011, false);
  bead(0, 1.337, -0.043, 0.003, 0.008, 0.003, gold);
  bead(0, 1.324, -0.055, 0.004, 0.006, 0.004, jade);
  pendant.add(assemble());
  const clasp = mount(vrm, "chest", new T.Group());
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const a = 0.36 + j * 0.39;
      const x = 0.023 * s * Math.sin(a),
        y = 1.159 + 0.034 * Math.cos(a);
      bead(x, y, -0.144, 0.005, 0.021, 0.004, gold, -s * a);
      bead(x, y, -0.147, 0.0035, 0.018, 0.003, white, -s * a);
    }
    for (let j = 1; j <= 6; j++) {
      const t = j / 6;
      bead(
        s * 0.072 * t,
        1.16 - 0.028 * t,
        -0.141 + 0.035 * t * t,
        0.0025,
        0.0025,
        0.0025,
        gold,
      );
    }
  }
  for (let j = 0; j < 7; j++)
    bead(
      0,
      1.19 + 0.008 * j,
      -0.146 + 0.0003 * j,
      0.002,
      0.002,
      0.002,
      j % 2 ? gold : white,
    );
  bead(0, 1.242, -0.14, 0.005, 0.009, 0.004, gold);
  flower(0, 1.16, -0.15, 0.015, false);
  bead(0, 1.139, -0.148, 0.006, 0.011, 0.005, jade);
  clasp.add(assemble());
  const waist = mount(vrm, "spine", new T.Group());
  for (let j = 0; j < 8; j++) {
    bead(
      0,
      1.122 - j * 0.009,
      -0.132,
      0.002,
      0.002,
      0.002,
      j % 2 ? gold : white,
    );
  }
  bead(0, 1.049, -0.136, 0.005, 0.01, 0.004, gold);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const a = s * (0.64 + j * 0.53);
      const x = s * (0.088 - 0.015 * Math.sin(a * s));
      const y = 1.033 + 0.019 * Math.cos(a);
      bead(x, y, -0.107, 0.005, 0.023, 0.004, gold, a);
      bead(x, y, -0.109, 0.003, 0.019, 0.003, white, a);
    }
  }
  waist.add(assemble());
}

export function snow(vrm) {
  const seen = new Set();
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const name = (o.material[0] ?? o.material).name;
    if (seen.has(o.geometry)) return;
    seen.add(o.geometry);
    tailor(o, name);
    if (!name.includes("_HAIR_")) return;
    const pos = o.geometry.attributes.position;
    for (const i of new Set(o.geometry.index.array)) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      if (i < 273) {
        const top = T.MathUtils.smoothstep(y, 1.535, 1.67);
        pos.setXYZ(i, x * (1 - 0.1 * top), y + 0.032 * top, z);
      } else if (i >= 5623 && i < 8039) {
        const t = T.MathUtils.smoothstep(1.54 - y, 0, 0.23);
        pos.setXYZ(i, x * (1 + 0.06 * t), y - 0.155 * t, z + 0.069 * t);
      }
    }
  });
  for (const m of vrm.materials) {
    if (!m.isMToonMaterial) continue;
    if (m.isOutline) {
      if (m.name.includes("_HAIR_") || m.name.includes("Tops"))
        m.visible = false;
      continue;
    }
    if (m.name.includes("_HAIR_01"))
      fabric(
        m,
        `
      float l=clamp(sqrt(max(col.b,0.))*2.55,.0,1.);
      col=mix(vec3(.435,.384,.492),vec3(1.06,.981,.857),l);
      col*=.89+.11*smoothstep(1.19,1.52,fit.y);
    `,
      );
    if (m.name.includes("_HAIR_02"))
      fabric(m, "col=mix(vec3(.74,.29,.41),vec3(1.,.77,.74),col.r);");
    if (m.name.includes("Tops")) fabric(m, robe);
    if (m.name.includes("Body_00_SKIN")) hosiery(m, "pearl");
    if (m.name.includes("Shoes"))
      fabric(
        m,
        `float heel=fit.y-.09*fit.z;
    float edge=fit.y+.65*abs(abs(fit.x)-.055);
    vec3 shoe=vec3(.923,.976,1.);
    if(heel<.033||edge>.142)shoe=vec3(.548,.607,.817);
    if(abs(edge-.142)<.004||abs(heel-.033)<.003||fit.y>.164)shoe=vec3(.92,.743,.505);
    col=shoe*(.69+.33*abs(normal.z));`,
      );
  }
  jewels(vrm);
  const anchor = mount(vrm, "hips", new T.Group());
  const drape = silkSkirt(anchor);
  const veils = [-1, 1].map((side) =>
    sleeveVeil(
      mount(vrm, side < 0 ? "leftUpperArm" : "rightUpperArm", new T.Group()),
      side,
    ),
  );
  const tail = new T.Bone();
  tail.name = "SnowTail";
  tail.position.set(0, 0.987, 0.078);
  anchor.add(tail);
  tail.add(
    fur(
      [
        [0, 0, 0],
        [-0.074, -0.127, 0.162],
        [-0.257, -0.24, 0.267],
        [-0.426, -0.16, 0.26],
        [-0.474, 0.038, 0.205],
        [-0.435, 0.176, 0.19],
      ],
      (t) => 0.004 + 0.14 * Math.sin(Math.PI * (0.09 + 0.91 * t)) ** 0.73,
    ),
  );
  return (t, sit, mode, step) => {
    drape(sit, step, t);
    for (const veil of veils) veil(sit, t);
    // Keep the tip within the group portrait and below the dialogue crop.
    const turn = mode === "team" ? 0.68 : 0.02;
    const lower = mode === "talk" ? 0.3 * (1 - sit) : 0;
    tail.rotation.set(
      0.08 * Math.cos(t * 1.8),
      turn + 0.08 * Math.sin(t * 1.53) - 0.89 * sit,
      lower - 0.07 + 0.38 * sit + 0.067 * Math.cos(t * 1.53),
    );
  };
}
