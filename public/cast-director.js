import * as T from "three";
import { fitPumps } from "./cast-pumps.js";
import { fabric } from "./cast-fabric.js";
import { hosiery } from "./cast-hosiery.js";

// Cut the jacket against the rest pose. The lapels meet just above the
// waist, with a notch at each shoulder and a narrow satin edge.
const outfit = `
  float y=fit.y, x=abs(fit.x);
  float light=clamp(col.g,.12,1.);
  float suitRim=1.-abs(dot(normal,normalize(vViewPosition)));
  vec3 gold=vec3(.98,.61,.26)*(.58+light*.58);
  vec3 wool=vec3(.024,.024,.046)*(.36+.74*light+.33*suitRim);
  vec3 satin=vec3(.064,.064,.102)*(.35+.85*light+.65*suitRim);
  vec3 silk=vec3(.99,.93,.85)*(.24+.78*light);
  col=wool;
  if(y<1.18){
    float hem=.946+.039*smoothstep(.028,.14,x)+(fit.z<0. ? .042*(1.-smoothstep(.0,.024,x)):0.);
    if(y<hem) col=mix(wool*.29,wool*.62,smoothstep(0.,.018,hem-y));
    else if(fit.z<-.055){
      if (abs(y-1.015-.23*x)<.006 && x>.065 && x<.139) col=satin;
      if (abs(fit.x+.011)<.0014) col*=.28;
      if (length(vec2(fit.x-.008,y-1.084))<.0065 || length(vec2(fit.x-.008,y-1.019))<.0065) col=gold;
    }
  }
  if(y>1.09 && fit.z<0. && x<.145){
    float inside=(y-1.09)*.203;
    float peak=.089-.74*abs(y-1.295);
    float edge=min((y-1.09)*.50,peak);
    if(y>1.291 && y<1.305)edge-=.018*(1.-abs(y-1.298)/.007);
    if(x<edge && edge>inside){
      col=satin*(.62+.53*smoothstep(inside,edge,x));
      if(x>edge-.0017)col*=1.7;
      if(x<inside+.002)col*=.34;
    }
    if(x<inside){
      col=silk;
      if(x<.0012 && y<1.246)col*=.78;
      if(length(vec2(x,y-1.193))<.004)col=gold;
      if(y>1.262&&x>.024+(y-1.262)*.08&&x<.024+(y-1.262)*.47)col=silk*1.18;
    }
  }
  if(y>1.307 && x<.046 && y<1.349 && fit.z<-.008 && x<.044+(y-1.338)*.25) col=silk;
  if(y>1.246 && y<1.377 && fit.z<.009 && x<min(.036,(y-1.246)*.38)){
    col=mix(vec3(.94,.60,.48),vec3(.775,.362,.255),smoothstep(1.283,1.352,y));
    if(abs(y-1.283-1.33*x)<.001)col=gold;
    if(x+.48*abs(y-1.278)<.004)col=gold;
  }
  if(x>.472) {
    if(x>.515)col=silk;
    else if(abs(x-.501)<.0014)col=satin;
  }
`;

// Elliptical sections taper along each lock. Their outer arc catches the
// key light as the two loose strands fall past the jaw.
function lock(parent, material, points, width, twist = 0) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const vertices = [],
    faces = [],
    colors = [];
  const slices = 22,
    sides = 10;
  for (let i = 0; i <= slices; i++) {
    const t = i / slices,
      c = curve.getPoint(t);
    const r =
      width *
      (0.12 + 0.88 * Math.sin(Math.PI * (0.15 + t * 0.85)) ** 0.52) *
      (1 - 0.56 * t ** 4);
    const a = twist * (t - 0.5);
    for (let j = 0; j < sides; j++) {
      const angle = (j * Math.PI * 2) / sides,
        dx = r * Math.cos(angle),
        dz = r * 0.53 * Math.sin(angle);
      vertices.push(
        c.x + dx * Math.cos(a) - dz * Math.sin(a),
        c.y,
        c.z + dz * Math.cos(a) + dx * Math.sin(a),
      );
      const sheen =
        0.82 +
        0.18 * Math.sin(3 * angle + t) +
        0.71 *
          Math.pow(Math.max(0, Math.cos(angle + 1.96 - t * 0.65)), 12) *
          Math.pow(Math.sin(t * Math.PI), 0.8);
      colors.push(sheen, sheen, sheen);
      if (!i) continue;
      const n = i * sides + j,
        m = i * sides + ((j + 1) % sides);
      faces.push(n - sides, n, m, m, m - sides, n - sides);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const pivot = new T.Bone();
  pivot.name = "HairJointLock";
  pivot.userData.sway = 0.48;
  pivot.position.copy(curve.getPoint(0.32));
  const strand = new T.Mesh(geo, material);
  strand.position.copy(pivot.position).negate();
  pivot.add(strand);
  parent.add(pivot);
}
function glasses(group, gold) {
  const black = new T.MeshStandardMaterial({
    color: 0x100f18,
    roughness: 0.24,
  });
  function frame(path, radius, material, closed = false) {
    const curve = new T.CatmullRomCurve3(
      path.map((p) => new T.Vector3(...p)),
      closed,
    );
    group.add(
      new T.Mesh(
        new T.TubeGeometry(curve, closed ? 56 : 16, radius, 8, closed),
        material,
      ),
    );
  }
  frame(
    [
      [-0.011, 1.481, -0.114],
      [0, 1.485, -0.115],
      [0.011, 1.481, -0.114],
    ],
    0.0026,
    black,
  );
  for (const s of [-1, 1]) {
    // High outer corners leave the brows and the animated eyelids clear.
    const contour = [
      [0.009, 1.49],
      [0.018, 1.498],
      [0.047, 1.502],
      [0.082, 1.502],
      [0.081, 1.483],
      [0.072, 1.462],
      [0.043, 1.456],
      [0.021, 1.46],
      [0.012, 1.472],
    ];
    const path = contour.map(([x, y]) => [s * x, y, -0.115 + 1.63 * x * x]);
    frame(path, 0.0028, black, true);
    frame(path.slice(0, 4), 0.0037, black);
    frame(
      [
        [s * 0.081, 1.495, -0.104],
        [s * 0.09, 1.495, -0.086],
        [s * 0.098, 1.49, -0.034],
        [s * 0.097, 1.484, 0.005],
      ],
      0.00265,
      black,
    );
    frame(
      [
        [s * 0.076, 1.499, -0.109],
        [s * 0.082, 1.499, -0.108],
      ],
      0.0013,
      gold,
    );
  }
}

// A swept knot with overlapping bands of hair wrapped on tilted axes.
function updo(group, palette) {
  const center = new T.Vector3(0.012, 1.628, 0.089);
  const core = new T.Mesh(
    new T.SphereGeometry(0.062, 32, 24),
    new T.MeshStandardMaterial({ color: 0x251c32 }),
  );
  core.position.copy(center);
  group.add(core);
  for (let i = 0; i < 6; i++) {
    const geo = new T.TorusGeometry(
      0.048 + 0.002 * Math.sin(i * 5),
      0.018,
      18,
      52,
    );
    const mesh = new T.Mesh(geo, palette[i % palette.length]);
    const colors = [];
    const a = geo.attributes.position;
    for (let j = 0; j < a.count; j++) {
      const v =
        1 +
        0.17 * Math.sin(geo.attributes.uv.getY(j) * 25) +
        0.44 * Math.max(0, Math.sin(geo.attributes.uv.getX(j) * 12 + i)) ** 12;
      colors.push(v, v, v);
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    mesh.rotation.set(0.34 + i * 0.39, 0.33 + i * 0.21, i * 0.72);
    mesh.position.copy(center);
    mesh.scale.x = 1.03;
    group.add(mesh);
  }
}

function hairstyle(vrm, face) {
  const head = vrm.humanoid.getRawBoneNode("head"),
    group = new T.Group();
  vrm.scene.updateMatrixWorld(true);
  group.applyMatrix4(
    head.matrixWorld.clone().invert().multiply(vrm.scene.matrixWorld),
  );
  head.add(group);
  head.scale.multiplyScalar(0.935);
  const palette = [0x241e34, 0x322843, 0x1e192e, 0x393048].map(
    (color) =>
      new T.MeshStandardMaterial({
        color,
        roughness: 0.68,
        vertexColors: true,
        side: T.DoubleSide,
      }),
  );
  updo(group, palette);
  const metal = new T.MeshStandardMaterial({
    color: 0xe5ac54,
    metalness: 0.31,
    roughness: 0.28,
  });
  glasses(group, metal);
  function bead(parent, y, w, h, material) {
    const sphere = new T.Mesh(new T.SphereGeometry(1, 16, 12), material);
    sphere.position.y = y;
    sphere.scale.set(w, h, w);
    parent.add(sphere);
  }
  const pearl = new T.MeshStandardMaterial({
    color: 0xffedcf,
    roughness: 0.18,
  });
  for (const s of [-1, 1]) {
    // The two outer lobe vertices in HairSample_Female are weighted to
    // the head. Read them after sculpting, in the same bind space as the hair.
    const stud = new T.Group();
    stud.position.fromBufferAttribute(face, s < 0 ? 1824 : 1875);
    stud.position.x += s * 0.001;
    stud.position.z -= 0.001;
    group.add(stud);
    bead(stud, 0, 0.0042, 0.0042, metal);
    bead(stud, -0.012, 0.0011, 0.011, metal);
    bead(stud, -0.026, 0.0046, 0.0076, pearl);
    lock(
      group,
      palette[1],
      [
        [s * 0.071, 1.591, -0.034],
        [s * 0.092, 1.532, -0.052],
        [s * 0.091, 1.449, -0.063],
        [s * 0.103, 1.383, -0.049],
        [s * 0.091, 1.317, -0.081],
      ],
      0.012,
      1.3 * s,
    );
  }
}
export function director(vrm) {
  let face;
  const seen = new Set();
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const geo = o.geometry;
    if (seen.has(geo)) return;
    seen.add(geo);
    const pos = geo.attributes.position;
    if (m.name.includes("Face_00_SKIN")) face = pos;
    if (m.name.includes("_HAIR_02")) o.visible = false;
    if (m.name.includes("_HAIR_01")) {
      // Omit the accessory and tie sections of this pinned source mesh.
      const index = geo.index.array;
      for (let j = 0; j < index.length; j += 3) {
        const i = index[j];
        if (i < 273 || (i >= 5623 && i < 8039)) index[j + 1] = index[j + 2] = i;
      }
      for (let i = 273; i < 1387; i++) {
        const x = pos.getX(i),
          y = pos.getY(i);
        const t = 1 - T.MathUtils.smoothstep(y, 1.47, 1.628);
        if (i < 675)
          pos.setXYZ(
            i,
            x - 0.053 * t + 0.015 * (1 - t),
            y + 0.042 * t,
            pos.getZ(i) + 0.015 * t,
          );
        else pos.setX(i, x + 0.012 * (1 - t));
      }
      // Shorten the original temple wisps above the studs. Keep the two
      // longer face-framing locks separate from the lobes.
      for (let i = 1387; i < 2945; i++) {
        const y = pos.getY(i);
        if (y < 1.51) pos.setY(i, 1.51 + (y - 1.51) * 0.47);
      }
    }
    if (m.name.includes("Body_00_SKIN")) {
      for (const i of new Set(geo.index.array)) {
        const x = pos.getX(i),
          y = pos.getY(i),
          z = pos.getZ(i);
        // Ease the calf into the ankle without moving the seam or knee joint.
        if (y > 0.161 && y < 0.836) {
          const bump = (at, r) => Math.exp(-(((y - at) / r) ** 2));
          const strength =
            T.MathUtils.smoothstep(y, 0.161, 0.209) *
            (1 - T.MathUtils.smoothstep(y, 0.746, 0.836));
          const axis =
            Math.sign(x) *
            (0.048 + 0.036 * T.MathUtils.smoothstep(y, 0.18, 0.79));
          // Asymmetric calf, soft patella and a continuous taper into the pump.
          const inner = Math.abs(x) < Math.abs(axis);
          const slim =
            strength *
            (0.143 * bump(0.224, 0.083) +
              0.092 * bump(0.344, 0.104) +
              0.043 * bump(0.528, 0.095) +
              0.073 * bump(0.673, 0.127) -
              0.049 * bump(inner ? 0.378 : 0.415, 0.064));
          pos.setXYZ(
            i,
            x - (x - axis) * slim,
            y,
            z -
              (z - 0.022) * slim +
              strength *
                (0.009 * bump(0.369, 0.084) - 0.005 * bump(0.502, 0.052)),
          );
        }
        if (y > 1.28 && y < 1.36 && Math.abs(x) < 0.095) {
          const tuck = 0.24 * (1 - T.MathUtils.smoothstep(y, 1.32, 1.344));
          pos.setXYZ(i, x * (1 - tuck), y - 0.01 * tuck, z * (1 - tuck));
        }
        if (y < 1.18 || Math.abs(x) < 0.21) continue;
        const tuck =
          0.57 * (1 - T.MathUtils.smoothstep(Math.abs(x), 0.48, 0.549));
        pos.setXYZ(i, x, y + (1.291 - y) * tuck, z * (1 - tuck));
      }
    }
    if (!m.name.includes("Tops")) return;
    // The original bow and lower skirt are replaced by a single fitted
    // skirt. Retain the top of the skirt mesh as the blazer's lower hem.
    const idx = geo.index.array;
    for (let j = 0; j < idx.length; j += 3)
      if (idx[j] >= 5775 && idx[j] < 5852) idx[j + 1] = idx[j + 2] = idx[j];
    const hip = o.skeleton.bones.findIndex((b) => b.name === "J_Bip_C_Hips");
    for (const i of new Set(geo.index.array)) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      if (i >= 6308) {
        const t = T.MathUtils.clamp((1.09 - y) / 0.43, 0, 1);
        const ax = 1 - 0.465 * t;
        pos.setXYZ(
          i,
          x * ax,
          1.095 - 0.155 * t - 0.037 * z,
          z * (1 - (z > 0 ? 0.53 : 0.432) * t),
        );
        geo.attributes.skinIndex.setXYZW(i, hip, 0, 0, 0);
        geo.attributes.skinWeight.setXYZW(i, 1, 0, 0, 0);
      } else if (y > 1.318 && Math.abs(x) < 0.072) {
        // Tuck the high collar under the original neck.
        const tuck =
          T.MathUtils.smoothstep(y, 1.337, 1.363) *
          0.46 *
          (1 - T.MathUtils.smoothstep(Math.abs(x), 0.04, 0.068));
        pos.setXYZ(i, x * (1 - tuck), y, 0.009 + (z - 0.009) * (1 - tuck));
      } else if (Math.abs(x) > 0.183) {
        // Recut the puffed sleeve into a straight blazer cuff.
        const a = Math.abs(x),
          t = T.MathUtils.smoothstep(a, 0.18, 0.34);
        const radius = 0.043 - 0.014 * T.MathUtils.smoothstep(a, 0.31, 0.55);
        const dy = y - 1.289;
        const factor =
          1 - t + (t * radius) / Math.max(0.034, Math.hypot(dy, z));
        pos.setXYZ(i, x * (1 - 0.068 * t), 1.289 + dy * factor, z * factor);
      }
    }
  });
  for (const m of vrm.materials) {
    if (m.isOutline && m.name.includes("Tops")) m.visible = false;
    if (!m.isMToonMaterial || m.isOutline) continue;
    if (m.name.includes("Body_00_SKIN")) hosiery(m, "satin");
    if (m.name.includes("Tops")) fabric(m, outfit);
    if (m.name.includes("_HAIR_01")) {
      m.color.setRGB(1.07, 1.1, 1.66);
      m.shadeColorFactor.setRGB(0.63, 0.61, 1.02);
    }
  }
  fitPumps(vrm, true);
  hairstyle(vrm, face);
}
