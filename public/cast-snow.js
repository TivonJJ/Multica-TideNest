import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { silkSkirt, sleeveVeil } from "./cast-silk.js";
import * as T from "three";
import { fabric, mount } from "./cast-fabric.js";
import { fitPumps } from "./cast-pumps.js";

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
  const base = new T.Color(0xb0a5d6),
    tip = new T.Color(0xfff8ff);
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
      emissive: 0x626481,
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
    if(trim<.017)silk=vec3(.39,.012,.052);
    if(abs(trim-.012)<.0015 || trim<.0025)silk=thread;
  }else{
    float neck=1.25+.055*smoothstep(.0,.111,a)-.041*smoothstep(.1,.156,a);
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
    float wrap=abs(h-1.237+.71*fit.x);
    if(trim<.011||wrap<.007)silk=vec3(.37,.009,.047);
    if(trim<.002||abs(wrap-.008)<.0018)silk=thread;
    if(h<waist) silk=mix(vec3(.125,.008,.058),vec3(.54,.015,.05),.5+.42*cos((h-waist)*360.));
    if(seam<.002)silk=thread;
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
// Layered locks along the nape and cheeks. The tapered sections keep the
// hair off the collar while the shared hair controller moves each layer.
function silverLocks(vrm) {
  const layers = [];
  const base = mount(vrm, "head", new T.Group());
  const crown = new T.Mesh(
    new T.SphereGeometry(1, 32, 22),
    new T.MeshBasicMaterial({ color: 0xc2bdd7 }),
  );
  crown.scale.set(0.094, 0.111, 0.095);
  crown.position.set(0, 1.539, 0.042);
  base.add(crown);
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const joint = new T.Bone();
    joint.name = "HairJointSilver" + side;
    joint.userData.sway = 0.52;
    joint.position.set(side * 0.072, 1.558, 0.072);
    base.add(joint);
    const gather = [];
    const xyz = [],
      rgb = [],
      idx = [];
    for (let j = 0; j < 10; j++) {
      const front = j >= 8;
      const u = j / 7,
        phase = j * 2.42 + side;
      const length = front
        ? 0.39 + 0.084 * (j - 8)
        : 0.816 - 0.129 * u + 0.1 * Math.cos(phase);
      for (let k = 0; k <= 32; k++) {
        const t = k / 32,
          drop = length * t;
        const grow = T.MathUtils.smoothstep(t, 0, 0.16);
        const wave = Math.sin(10 * t + phase) * 0.024 * t;
        const x = front
          ? 0.102 + 0.013 * Math.sin(9 * t) + 0.015 * (j - 8)
          : (0.008 + 0.09 * u) * (1 + 0.79 * Math.sin(3.5 * t)) + 0.046 * t;
        const z = front
          ? -0.033 - 0.116 * T.MathUtils.smoothstep(t, 0, 0.66)
          : 0.119 -
            0.093 * u * u +
            (0.143 + 0.056 * u) * T.MathUtils.smoothstep(t, 0, 0.54);
        const radius =
          (front ? 0.014 : 0.035) *
          Math.min(1, 0.48 + 6 * t) *
          Math.pow(1 - t * t, 0.71);
        for (let l = 0; l < 12; l++) {
          const angle = (l * Math.PI) / 6;
          const k0 = xyz.length / 3,
            k1 = l === 11 ? k0 - 11 : k0 + 1;
          xyz.push(
            side *
              (x * (0.66 + 0.34 * grow) +
                wave +
                radius * Math.cos(angle) -
                0.072) +
              0.05 * t * t,
            0.007 - drop + 0.037 * (1 - grow),
            z * (0.61 + 0.39 * grow) +
              wave +
              radius * 0.64 * Math.sin(angle) -
              0.072,
          );
          const pull = front ? 0 : T.MathUtils.smoothstep(t, 0, 0.44);
          gather.push(-0.022 * side * pull, 0.208 * pull * t, -0.114 * pull);
          const shade =
            0.58 +
            0.17 * grow +
            0.067 * Math.cos(angle * 3) +
            0.056 * Math.cos(phase + 6 * t) -
            0.1 * t +
            0.14 * Math.exp(-((t - 0.14) ** 2) * 190);
          rgb.push(shade * 0.92, shade * 0.91, shade * 1.13);
          if (k) idx.push(k0 - 12, k0, k1, k1, k1 - 12, k0 - 12);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.morphTargetsRelative = true;
    g.morphAttributes.position = [new T.Float32BufferAttribute(gather, 3)];
    const lock = new T.Mesh(g, mat);
    joint.add(lock);
    layers.push(lock.morphTargetInfluences);
  }
  return (sit) => {
    for (const weights of layers) weights[0] = sit;
  };
}

function jewels(vrm) {
  const gold = 0xe6bb79,
    white = 0xfff9ea,
    jade = 0xbe1a36;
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
        pink ? 0xb52a42 : white,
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
        emissive: 0x361c24,
      }),
    );
    pieces.length = 0;
    return mesh;
  }
  const hair = mount(vrm, "head", new T.Group());
  // A single vermilion hairpin, with two free-hanging tassels.
  bead(-0.114, 1.574, -0.047, 0.003, 0.073, 0.003, gold, 1.05);
  for (const [angle, size] of [
    [0.42, 0.026],
    [0.99, 0.033],
    [1.68, 0.026],
    [2.43, 0.018],
  ]) {
    bead(
      -0.104 - size * 0.61 * Math.sin(angle),
      1.559 + size * 0.61 * Math.cos(angle),
      -0.067,
      0.008,
      size,
      0.003,
      0xaf1434,
      angle,
    );
  }
  bead(-0.106, 1.559, -0.072, 0.006, 0.006, 0.005, gold);
  hair.add(assemble());
  const pivot = new T.Bone();
  pivot.name = "HairJointTassel";
  pivot.userData.sway = 1.15;
  pivot.position.set(-0.118, 1.56, -0.071);
  hair.add(pivot);
  for (const i of [0, 1]) {
    const x = -0.005 - i * 0.01,
      h = 0.081 + i * 0.043;
    bead(x, -h / 2 + 0.004, 0, 0.001, h / 2 + 0.006, 0.001, gold);
    bead(x, -h, 0, 0.0038, 0.005, 0.004, white);
    bead(x, -h - 0.018, 0, 0.004, 0.017, 0.004, 0xa31836);
  }
  pivot.add(assemble());
  const pendant = mount(vrm, "upperChest", new T.Group());
  for (let i = 0; i < 40; i++) {
    const a = (i * Math.PI) / 20;
    bead(
      0.037 * Math.sin(a),
      1.356,
      0.01 - 0.037 * Math.cos(a),
      0.0035,
      0.0026,
      0.0035,
      0x791630,
    );
  }
  bead(0, 1.342, -0.036, 0.004, 0.012, 0.004, gold);
  bead(0, 1.327, -0.052, 0.005, 0.01, 0.005, 0xbe1f36);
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

// The two ear surfaces share the first 273 vertices of the pinned hair mesh.
// Rotate around each root, tapering displacement into the hairline. The inner
// and outer material must always use the same weights on each actor.
function earShapes(mesh) {
  const geometry = mesh.geometry;
  const pos = geometry.attributes.position;
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [-1, 1].map((side) => {
    const delta = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
    for (let i = 0; i < 273; i++) {
      const x = pos.getX(i) * side,
        y = pos.getY(i);
      if (x <= 0) continue;
      const angle = 0.31 * T.MathUtils.smoothstep(y, 1.554, 1.653);
      const u = x - 0.073,
        v = y - 1.567;
      const c = Math.cos(angle) - 1,
        s = Math.sin(angle);
      delta.setXYZ(i, side * (u * c + v * s), v * c - u * s, 0.46 * v * s);
    }
    return delta;
  });
  mesh.updateMorphTargets();
  return mesh.morphTargetInfluences;
}

export function snow(vrm) {
  const ears = [];
  const seen = new Set();
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const name = (o.material[0] ?? o.material).name;
    if (seen.has(o.geometry)) return;
    seen.add(o.geometry);
    tailor(o, name);
    if (!name.includes("_HAIR_")) return;
    const pos = o.geometry.attributes.position;
    const index = o.geometry.index.array;
    for (let j = 0; j < index.length; j += 3) {
      if (index[j] >= 5623 && index[j] < 8039)
        index[j + 1] = index[j + 2] = index[j];
    }
    for (const i of new Set(index)) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      if (i < 273) {
        const top = T.MathUtils.smoothstep(y, 1.535, 1.67);
        pos.setXYZ(i, x * (1 + 0.13 * top), y + 0.039 * top, z);
      } else if (i < 675) {
        const fringe = 1 - T.MathUtils.smoothstep(y, 1.47, 1.625);
        pos.setXYZ(
          i,
          x - 0.045 * fringe,
          y + 0.031 * fringe,
          z + 0.011 * fringe,
        );
      } else if (i < 1387) {
        const t = 1 - T.MathUtils.smoothstep(y, 1.44, 1.552);
        pos.setXYZ(i, x * (1 + 0.066 * t), y - 0.09 * t, z - 0.019 * t);
      }
    }
    ears.push(earShapes(o));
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
      col=mix(vec3(.278,.245,.425),vec3(.979,.946,1.08),l);
      col*=.89+.11*smoothstep(1.19,1.52,fit.y);
    `,
      );
    if (m.name.includes("_HAIR_02"))
      fabric(m, "col=mix(vec3(.52,.068,.139),vec3(1.,.55,.63),col.r);");
    if (m.name.includes("Tops")) fabric(m, robe);
  }
  const gatherHair = silverLocks(vrm);
  fitPumps(vrm);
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
  const plumes = [
    [
      [0, 0, 0],
      [-0.084, -0.17, 0.215],
      [-0.301, -0.204, 0.282],
      [-0.421, 0.038, 0.219],
      [-0.392, 0.283, 0.221],
      [-0.477, 0.425, 0.213],
    ],
    [
      [0, 0, 0],
      [0.072, -0.163, 0.232],
      [0.313, -0.223, 0.239],
      [0.454, -0.025, 0.215],
      [0.387, 0.191, 0.251],
      [0.404, 0.328, 0.249],
    ],
    [
      [0, 0, 0],
      [-0.016, -0.22, 0.292],
      [-0.171, -0.389, 0.307],
      [-0.432, -0.356, 0.276],
      [-0.542, -0.166, 0.232],
    ],
  ].map((path, i) => {
    const plume = new T.Bone();
    plume.name = "FoxPlume" + i;
    plume.add(
      fur(
        path,
        (t) =>
          0.002 +
          (i === 2 ? 0.098 : 0.119) *
            Math.sin(Math.PI * (0.065 + 0.935 * t)) ** 0.81,
      ),
    );
    tail.add(plume);
    return plume;
  });
  return (t, sit, mode, step, actor, bend) => {
    const mood = actor?.head.userData.mood;
    const response =
      mood === "hurt" || mood === "worried"
        ? 0.6
        : mood === "joy" || mood === "shock"
          ? -0.32
          : 0;
    for (let i = 0; i < 2; i++) {
      const phase = (t + i * 0.16) % 5.4;
      const twitch =
        Math.exp(-(((phase - 2.14) / 0.093) ** 2)) -
        0.38 * Math.exp(-(((phase - 2.32) / 0.12) ** 2));
      const tilt =
        response +
        0.13 * Math.sin(t * 2.13 + i) +
        (mode === "talk" ? 0.84 : 0.65) * twitch;
      for (const weights of ears)
        weights[i] = T.MathUtils.clamp(tilt, -0.48, 1);
    }
    gatherHair(sit);
    drape(sit, step, t, bend);
    // Fold the plumes to either side before the hips reach the seat.
    tail.position.z = 0.078 - 0.071 * sit;
    for (const [i, p] of plumes.entries()) {
      p.rotation.set(
        -0.08 * Math.sin(t * 1.36 + i) - 0.21 * sit,
        0,
        0.088 * Math.cos(t * 1.43 + i * 2.14),
      );
      p.scale.set(0.838 - 0.23 * sit, 0.838 - 0.37 * sit, 0.838 - 0.566 * sit);
    }
    // Fold each train back toward its own cuff as the arm rises. Without
    // this, the whole length of the veil projects out past the fingertips.
    for (const [i, veil] of veils.entries()) {
      const arm = actor?.limbs[i].shoulder.rotation;
      const raised = arm ? Math.max(Math.abs(arm.x), Math.abs(arm.z)) : 0;
      const gather = T.MathUtils.smoothstep(raised, 0.51, 1.27);
      veil(sit, t, gather);
    }
    // Keep the tip within the group portrait and below the dialogue crop.
    const turn = mode === "team" ? 0.52 : 0.02;
    const lower = mode === "talk" ? 0.3 * (1 - sit) : 0;
    tail.rotation.set(
      (1 - sit) * 0.08 * Math.cos(t * 1.8),
      (1 - sit) * (turn + 0.08 * Math.sin(t * 1.53)),
      lower - 0.07 + 0.067 * Math.cos(t * 1.53),
    );
  };
}
