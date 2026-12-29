import * as T from "three";

// The source is VRoid's generic HairSample_Female. Work in its bind space so
// the material boundaries stay on the garment when the character sits down.
function fabric(mat, fragment) {
  const entry = "void main() {";
  mat.vertexShader =
    "varying vec3 fit;\n" +
    mat.vertexShader.replace(entry, entry + "\n fit=position;");
  const end = "gl_FragColor = vec4( col, diffuseColor.a );";
  const at = mat.fragmentShader.lastIndexOf(end);
  mat.fragmentShader =
    "varying vec3 fit;\n" +
    mat.fragmentShader.slice(0, at) +
    fragment +
    "\n" +
    mat.fragmentShader.slice(at);
}

const tights = `
  if(fit.y<.9){
    float facing=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
    float sheen=pow(max(0.,dot(normal,normalize(vec3(-.31,.22,1.)))),14.);
    float weave=pow(facing,1.8);
    vec3 silk=vec3(.009,.006,.013)+vec3(.080,.047,.043)*weave;
    silk+=vec3(.041,.038,.051)*sheen;
    col=silk*(.6+.46*clamp(col.r,0.,1.));
  }
`;
const outfit = `
  float y=fit.y, x=abs(fit.x);
  float light=clamp(col.g,.12,1.);
  vec3 gold=vec3(.95,.56,.19)*(.56+light*.64);
  if(y<1.087){
    col=vec3(.027,.019,.038)*(.46+light*.63+abs(normal.x)*.15);
    if (y>1.05){
      col*=.43;
      if(fit.z<-.075&&x<.031&&abs(y-1.067)<.012 && (x>.026||abs(y-1.067)>.008))col=gold;
    }
    if(y<1.04 && fit.z<-.055){
      vec2 button=vec2(x-.061,mod(y+.01,.052)-.026);
      if(y>.896&&length(button)<.005)col=gold;
    }
  }else{
    col=mix(col,vec3(light,light*.89,light*.74),.83);
    float collar=1.337+.012*smoothstep(.0,.069,x);
    if(y>collar)col=vec3(.122,.012,.031)*(.34+light);
    if(y>collar && y<collar+.002)col=gold;
    if(fit.z<-.04 && y<1.315){
      if(x<.001)col*=.87;
      float stitch=length(vec2(x,mod(y-.017,.049)-.0245));
      if(stitch<.0045)col=mix(gold,vec3(.98,.88,.72),1.-smoothstep(.002,.0045,stitch));
    }
    if(x>.483&&x<.505) col*=.74;
    if(x>.492&&x<.495) col=gold;
  }
`;

// Elliptical sections taper along each lock. Their outer arc catches the
// key light while the inner locks form a continuous curtain at the back.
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
  parent.add(new T.Mesh(geo, material));
}
function hairstyle(vrm) {
  const head = vrm.humanoid.getRawBoneNode("head"),
    group = new T.Group();
  vrm.scene.updateMatrixWorld(true);
  group.applyMatrix4(
    head.matrixWorld.clone().invert().multiply(vrm.scene.matrixWorld),
  );
  head.add(group);
  head.scale.multiplyScalar(0.935);
  const palette = [0x361b2b, 0x401e30, 0x301524, 0x462538].map(
    (color) =>
      new T.MeshStandardMaterial({
        color,
        roughness: 0.68,
        vertexColors: true,
        side: T.DoubleSide,
      }),
  );
  for (let i = -6; i <= 6; i++) {
    const x = i / 6;
    lock(
      group,
      palette[(i + 6) % 4],
      [
        [0.041 * x, 1.601, 0.022],
        [0.082 * x, 1.512, 0.086 - 0.037 * x * x],
        [0.104 * x, 1.378, 0.119 - 0.049 * x * x],
        [0.121 * x + 0.012, 1.232, 0.143 - 0.048 * x * x],
        [0.15 * x - 0.012, 1.114, 0.135 - 0.023 * x * x],
        [
          0.16 * x + 0.013,
          0.992 + 0.105 * x * x + 0.02 * Math.cos(i * 3),
          0.166,
        ],
      ],
      0.032,
      x * 1.5,
    );
  }
  const metal = new T.MeshStandardMaterial({
    color: 0xe5ac54,
    metalness: 0.31,
    roughness: 0.28,
  });
  function bead(x, y, z, w, h, material) {
    const sphere = new T.Mesh(new T.SphereGeometry(1, 16, 12), material);
    sphere.position.set(x, y, z);
    sphere.scale.set(w, h, w);
    group.add(sphere);
  }
  const pearl = new T.MeshStandardMaterial({
    color: 0xffedcf,
    roughness: 0.18,
  });
  for (const s of [-1, 1]) {
    bead(s * 0.102, 1.447, -0.036, 0.005, 0.005, metal);
    bead(s * 0.102, 1.433, -0.036, 0.0016, 0.013, metal);
    bead(s * 0.102, 1.417, -0.036, 0.005, 0.008, pearl);
    lock(
      group,
      palette[1],
      [
        [s * 0.071, 1.591, -0.034],
        [s * 0.092, 1.532, -0.052],
        [s * 0.084, 1.449, -0.063],
        [s * 0.103, 1.383, -0.049],
        [s * 0.091, 1.317, -0.081],
      ],
      0.012,
      1.3 * s,
    );
  }
  // Sweep a thicker wave over the left shoulder.
  for (let i = 0; i < 4; i++) {
    const d = 0.012 * i;
    lock(
      group,
      palette[i],
      [
        [0.06, 1.59, 0.022],
        [0.094 + d * 0.32, 1.49, -0.02 + d * 0.3],
        [0.08 + d, 1.371, -0.047],
        [0.1 + d, 1.288, -0.098],
        [0.084 + d, 1.222, -0.132 + d * 0.14],
        [
          0.111 + d + 0.01 * Math.sin(i * 5),
          1.115 + d * 1.8 + 0.018 * Math.sin(i * 2),
          -0.139,
        ],
      ],
      0.021,
      1.3,
    );
  }
}
export function director(vrm) {
  const seen = new Set();
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const geo = o.geometry;
    if (seen.has(geo)) return;
    seen.add(geo);
    const pos = geo.attributes.position;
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
            y + 0.035 * t,
            pos.getZ(i) + 0.015 * t,
          );
        else pos.setX(i, x + 0.012 * (1 - t));
      }
    }
    if (m.name.includes("Body_00_SKIN")) {
      for (const i of new Set(geo.index.array)) {
        const x = pos.getX(i),
          y = pos.getY(i),
          z = pos.getZ(i);
        if (y < 1.18 || Math.abs(x) < 0.21) continue;
        const tuck =
          0.36 * (1 - T.MathUtils.smoothstep(Math.abs(x), 0.48, 0.549));
        pos.setXYZ(i, x, y + (1.291 - y) * tuck, z * (1 - tuck));
      }
    }
    if (!m.name.includes("Tops")) return;
    // The fitted cut follows the thighs, without the two extra rotations
    // that open out the source model's bell skirt.
    // The source ribbon is a separate island and would stick out of the belt.
    const idx = geo.index.array;
    for (let j = 0; j < idx.length; j += 3)
      if (idx[j] >= 5775 && idx[j] < 5852) idx[j + 1] = idx[j + 2] = idx[j];
    const leg = (side) =>
      o.skeleton.bones.findIndex(
        (b) => b.name === "J_Bip_" + side + "_UpperLeg",
      );
    const left = leg("L"),
      right = leg("R");
    const { skinIndex, skinWeight } = geo.attributes;
    for (const i of new Set(geo.index.array)) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      if (y < 1.084) {
        const t = T.MathUtils.clamp((1.084 - y) / 0.416, 0, 1);
        const skirt = 1 - 0.539 * t ** 0.9;
        pos.setXYZ(
          i,
          x * skirt,
          y - 0.077 * t - z * 0.14 * t,
          z * (1 - 0.45 * t),
        );
        if (y < 0.938) {
          const rightWeight = T.MathUtils.smoothstep(x, -0.09, 0.09);
          skinIndex.setXYZW(i, left, right, 0, 0);
          skinWeight.setXYZW(i, 1 - rightWeight, rightWeight, 0, 0);
        }
      } else if (Math.abs(x) > 0.183) {
        const t = T.MathUtils.smoothstep(Math.abs(x), 0.18, 0.54);
        pos.setXYZ(
          i,
          x * (1 - 0.042 * t),
          1.29 + (y - 1.29) * (1 - 0.32 * t),
          z * (1 - 0.32 * t),
        );
      }
    }
  });
  for (const m of vrm.materials) {
    if (!m.isMToonMaterial || m.isOutline) continue;
    if (m.name.includes("Body_00_SKIN")) fabric(m, tights);
    if (m.name.includes("Tops")) fabric(m, outfit);
    if (m.name.includes("Shoes"))
      fabric(
        m,
        "col=vec3(.014,.008,.016)*(.45+col.g)+.035*pow(abs(normal.z),12.);",
      );
    if (m.name.includes("_HAIR_01")) {
      m.color.setRGB(1.72, 0.87, 0.88);
      m.shadeColorFactor.setRGB(1.02, 0.49, 0.69);
    }
  }
  hairstyle(vrm);
  const chest = vrm.humanoid.getRawBoneNode("chest"),
    pin = new T.Group();
  pin.applyMatrix4(
    chest.matrixWorld.clone().invert().multiply(vrm.scene.matrixWorld),
  );
  chest.add(pin);
  const gold = new T.MeshStandardMaterial({
    color: 0xecbe70,
    metalness: 0.37,
    roughness: 0.29,
  });
  const stone = new T.MeshStandardMaterial({
    color: 0x971238,
    metalness: 0.12,
    roughness: 0.18,
  });
  for (const [r, z, finish] of [
    [0.013, -0.038, gold],
    [0.01, -0.042, stone],
  ]) {
    const brooch = new T.Mesh(new T.SphereGeometry(1, 24, 16), finish);
    brooch.scale.set(r, r * 1.36, 0.006);
    brooch.position.set(0, 1.35, z);
    pin.add(brooch);
  }
}
