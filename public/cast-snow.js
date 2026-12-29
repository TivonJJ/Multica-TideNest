import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { silkSkirt } from "./cast-silk.js";
import * as T from "three";
import { fabric, mount } from "./cast-fabric.js";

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

// The edge of the upper lapel continues diagonally over the underlap.
const robe = `
  float x=fit.x, a=abs(x), h=fit.y;
  vec3 silk=vec3(.926,.955,1.);
  vec3 jade=vec3(.018,.221,.28);
  vec3 gilt=vec3(1.,.677,.256);
  float facing=abs(dot(normal, normalize(vViewPosition)));
  float light=.755+.2*facing+.08*normal.y;
  light+=.043*cos(74.*x+13.*h)*smoothstep(.16,.28,a);
  if(a>.159){
    float bell=smoothstep(.31,.578,a);
    silk=mix(silk,vec3(.28,.76,.79),bell*bell);
    float rim=.552-a;
    if(rim<.03)silk=jade;
    if(abs(rim-.031)<.003 || abs(rim-.007)<.002)silk=gilt;
    float leaf=.5+.5*cos(14.*atan(h-1.289,fit.z));
    if(abs(rim-.058-.019*leaf)<.004)silk=vec3(.99,.92,.74);
    if(abs(rim-.086)<.006*pow(leaf,5.))silk=gilt;
    if(abs(a-.267)<.012)silk=jade;
    if(abs(abs(a-.267)-.011)<.002)silk=gilt;
  }else{
    float lapel=h-1.235+x*1.79;
    if(fit.z<-.008){
      if(x>0. && lapel>0.)lapel=h-1.235-x*1.79;
      if(lapel>0.)silk=vec3(.84,.922,.96);
      if(lapel>.022 && lapel<.029)silk=gilt;
      if(lapel>.037 && lapel<.057)silk=vec3(.47,.80,.82);
      if(abs(lapel+.027)<.027)silk=jade;
      if(abs(lapel+.027)<.014)silk=vec3(.175,.582,.63);
      if(abs(lapel)<.004 || abs(lapel+.054)<.004)silk=gilt;
      vec2 thread=vec2(lapel+.027,mod(h,.044)-.022);
      if(abs(thread.x)+.75*abs(thread.y)<.008)silk=vec3(1.,.919,.67);
    }
    if(h-.52*a>1.312){
      silk=vec3(.936,.958,1.);
      if(h-.04*a>1.355)silk=jade;
      if(abs(h-1.356)<.0018 || abs(h-1.365)<.0015)silk=gilt;
    }
    float belt=h-.11*a;
    if(belt<1.143)silk=jade;
    if(abs(belt-1.141)<.003 || abs(belt-1.102)<.003)silk=gilt;
    if(abs(belt-1.121)<.009)silk=vec3(.08,.364,.427);
  }
  col=silk*light;
`;

// Vertex islands in the pinned HairSample_Female base. Keep the fitted
// bodice and re-cut its puff sleeves, replacing the old bow and skirt.
function tailor(o, name) {
  const g = o.geometry,
    p = g.attributes.position;
  if (name.includes("Body_00_SKIN")) {
    for (const i of new Set(g.index.array)) {
      const y = p.getY(i);
      if (y > 1.29 && y < 1.369 && Math.abs(p.getX(i)) < 0.104) {
        const tuck =
          T.MathUtils.smoothstep(y, 1.29, 1.33) *
          (1 - T.MathUtils.smoothstep(y, 1.342, 1.369));
        p.setXYZ(
          i,
          p.getX(i) * (1 - 0.21 * tuck),
          y - 0.011 * tuck,
          p.getZ(i) * (1 - 0.19 * tuck),
        );
      }
      if (
        y > 1.18 &&
        Math.abs(p.getX(i)) > 0.187 &&
        Math.abs(p.getX(i)) < 0.53
      ) {
        p.setY(i, 1.289 + (y - 1.289) * 0.64);
        p.setZ(i, p.getZ(i) * 0.65);
      }
      if (y < 0.5 || y > 1.08) continue;
      const tuck = 1 - 0.38 * T.MathUtils.smoothstep(y, 0.5, 0.62);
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
    if (y > 1.319 && a < 0.074) {
      // Lower the stock high collar and make its top edge level.
      const widen = 1 + 0.16 * T.MathUtils.smoothstep(y, 1.319, 1.36);
      p.setXYZ(
        i,
        x * widen,
        Math.min(1.367, y + 0.005),
        0.01 + (z - 0.01) * widen,
      );
    }
    if (a > 0.18 && i < 6308) {
      const bell = T.MathUtils.smoothstep(a, 0.345, 0.59);
      const k = T.MathUtils.smoothstep(a, 0.18, 0.32);
      const dy = y - 1.289;
      const scale =
        1 -
        k +
        (k * (0.045 + 0.06 * bell)) / Math.max(0.025, Math.hypot(dy, z));
      p.setXYZ(
        i,
        x * (1 - 0.055 * k),
        1.289 + dy * scale - 0.029 * bell,
        z * scale,
      );
    }
  }
}
// Bake each ornament into one mesh. The smaller hairpin is worn slightly
// higher and only the large blossom carries chains of pearls.
function jewels(vrm) {
  const gold = 0xffc562,
    white = 0xfff9ea,
    jade = 0x21929e;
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
        pink ? 0xff95ac : white,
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
        emissive: 0x37251c,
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
  const brooch = mount(vrm, "upperChest", new T.Group());
  for (const s of [-1, 1]) {
    for (let j = 0; j < 8; j++) {
      const t = j / 7;
      bead(
        s * (0.045 - 0.043 * t),
        1.33 - 0.046 * t,
        -0.054 - 0.036 * t,
        0.0024,
        0.0026,
        0.0024,
        gold,
      );
    }
  }
  flower(0, 1.284, -0.095, 0.012, true);
  bead(0, 1.265, -0.108, 0.005, 0.011, 0.005, jade);
  brooch.add(assemble());
  const belt = mount(vrm, "spine", new T.Group());
  for (const s of [-1, 1]) {
    bead(s * 0.024, 1.122, -0.132, 0.009, 0.027, 0.006, gold, -s * 1.13);
    bead(s * 0.024, 1.122, -0.135, 0.006, 0.023, 0.006, white, -s * 1.13);
    bead(s * 0.014, 1.078, -0.149, 0.002, 0.036, 0.002, gold, s * 0.19);
    bead(s * 0.02, 1.039, -0.15, 0.006, 0.011, 0.006, jade);
  }
  bead(0, 1.119, -0.135, 0.023, 0.023, 0.008, gold);
  bead(0, 1.119, -0.14, 0.018, 0.018, 0.008, jade);
  flower(0, 1.12, -0.15, 0.012, false);
  belt.add(assemble());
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
    if (m.name.includes("Body_00_SKIN"))
      fabric(
        m,
        `if(fit.y<.723){
        float light=abs(dot(normal,normalize(vViewPosition)));
        col=vec3(.017,.016,.025)*(.51+.87*light);
        if(fit.y>.683)col*=.63;
      }`,
      );
    if (m.name.includes("Shoes"))
      fabric(
        m,
        `float heel=fit.y-.09*fit.z;
    float edge=fit.y+.65*abs(abs(fit.x)-.055);
    vec3 shoe=vec3(.923,.976,1.);
    if(heel<.033||edge>.142)shoe=vec3(.031,.256,.30);
    if(abs(edge-.142)<.004||abs(heel-.033)<.003||fit.y>.164)shoe=vec3(.97,.62,.18);
    col=shoe*(.69+.33*abs(normal.z));`,
      );
  }
  jewels(vrm);
  const anchor = mount(vrm, "hips", new T.Group());
  const drape = silkSkirt(anchor);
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
