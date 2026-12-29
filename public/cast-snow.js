import * as T from "three";
import { fabric, mount } from "./cast-fabric.js";

// A continuous coat of fur, with short overlapping tips along the silhouette.
// Build each sweep once. Its bone can move without updating the vertex buffers.
function fur(points, radius, closed = false) {
  const curve = new T.CatmullRomCurve3(
    points.map((p) => new T.Vector3(...p)),
    closed,
  );
  const n = closed ? 60 : 72,
    sides = 28;
  const frames = curve.computeFrenetFrames(n, closed);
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
          (closed ? 0.84 : 0.2 + 0.77 * T.MathUtils.smoothstep(t, 0.38, 0.8)) +
            0.09 * wave,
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
        const drift = closed
          ? k === 1
            ? -0.38
            : 0
          : frames.tangents[i].getComponent(k) * 0.51;
        xyz.push(
          (xyz[a * 3 + k] + xyz[b * 3 + k]) * 0.5 +
            r * ((closed ? 0.21 : 0.115) * normal + drift) * (0.3 + noise),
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

function loop(x, y, z, a, b, c) {
  return Array.from({ length: 18 }, (_, i) => {
    const angle = (i * Math.PI) / 9;
    return [
      x + a * Math.cos(angle),
      y + b * Math.cos(angle),
      z + c * Math.sin(angle),
    ];
  });
}

const coat = `
  vec3 wool=mix(vec3(.196,.36,.69),vec3(.55,.79,.99),smoothstep(.68,1.35,fit.y));
  float nap=fract(sin(dot(floor(uv*820.),vec2(23.13,17.65)))*4173.41);
  float f=.46+.68*col.g+.08*nap;
  float h=fit.y, x=abs(fit.x);
  if(h>1.08 && h<1.12)wool=vec3(.092,.162,.4);
  if(h<1.09 && uv.y>.92)wool=vec3(.99,.94,.99);
  if(h<1.09 && abs(uv.y-.904)<.004)wool=vec3(.96,.69,.34);
  if(h>1.118&&h<1.34&&fit.z<-.04){
    if(x<.01)wool*=.75;
    if(length(vec2(x,mod(h-.015,.062)-.031))<.007)wool=vec3(1.,.78,.41);
  }
  if(x>.48&&x<.528)wool=vec3(.99,.95,1.);
  col=wool*f;
`;

export function snow(vrm) {
  const seen = new Set();
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const name = (o.material[0] ?? o.material).name;
    if (!name.includes("_HAIR_") || seen.has(o.geometry)) return;
    seen.add(o.geometry);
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
      if (m.name.includes("_HAIR_")) m.visible = false;
      continue;
    }
    if (m.name.includes("_HAIR_01"))
      fabric(
        m,
        `
      float l=clamp(sqrt(max(col.b,0.))*2.15,.0,1.);
      col=mix(vec3(.44,.54,.78),vec3(1.15,1.14,1.11),l);
      col*=.77+.23*smoothstep(1.19,1.52,fit.y);
    `,
      );
    if (m.name.includes("_HAIR_02"))
      fabric(m, "col=mix(vec3(.74,.29,.41),vec3(1.,.77,.74),col.r);");
    if (m.name.includes("Tops")) fabric(m, coat);
    if (m.name.includes("Shoes"))
      fabric(m, "col=vec3(.084,.133,.249)*(.35+col.g);");
  }
  const collar = mount(vrm, "chest", new T.Group());
  const path = loop(0, 1.341, -0.004, 0.069, 0, 0.067);
  for (const p of path) p[1] += 0.24 * p[2] + 0.007 * Math.sin(p[0] * 98);
  collar.add(fur(path, (t) => 0.049 + 0.004 * Math.sin(t * 42), true));
  const gold = new T.MeshStandardMaterial({
    color: 0xffca66,
    metalness: 0.22,
    roughness: 0.31,
  });
  const gem = new T.MeshStandardMaterial({ color: 0x338fbf, roughness: 0.14 });
  for (const [r, z, mat] of [
    [0.02, -0.128, gold],
    [0.016, -0.135, gem],
  ]) {
    const charm = new T.Mesh(new T.OctahedronGeometry(r), mat);
    charm.position.set(0, 1.3, z);
    charm.scale.set(0.86, 1.32, 0.46);
    collar.add(charm);
  }
  for (const [s, side] of [
    [-1, "left"],
    [1, "right"],
  ]) {
    const cuff = mount(vrm, side + "LowerArm", new T.Group());
    cuff.add(
      fur(loop(s * 0.506, 1.282, -0.008, 0, 0.053, 0.054), () => 0.024, true),
    );
  }
  const anchor = mount(vrm, "hips", new T.Group());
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
  return (t, sit, mode) => {
    // Keep the tip within the group portrait and below the dialogue crop.
    const turn = mode === "team" ? 0.68 : 0.02;
    const lower = mode === "talk" ? 0.30 * (1 - sit) : 0;
    tail.rotation.set(
      0.08 * Math.cos(t * 1.8),
      turn + 0.08 * Math.sin(t * 1.53) - 0.89 * sit,
      lower - 0.07 + 0.38 * sit + 0.067 * Math.cos(t * 1.53),
    );
  };
}
