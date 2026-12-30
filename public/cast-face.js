// Landmarks measured in millimetres on the VRM bind poses.
// The face, lids, brows, irises and mouth share the same deformation field.
const faces = {
  jin: {
    eye: 1479,
    lip: 1421,
    chin: 1389,
    cheek: 0.116,
    jawLength: 8.5,
    tilt: 5.2,
    opening: 0.685,
    smile: 0.25,
    width: 1.15,
    blush: 0.105,
    rouge: 0.56,
    iris: ["36122b", "ae4930", "ffcf56"],
  },
  cha: {
    eye: 1244,
    lip: 1194,
    chin: 1165,
    cheek: 0.035,
    tilt: 0.7,
    opening: 0.985,
    smile: 1.25,
    width: 0.91,
    blush: 0.12,
    rouge: 0.28,
    iris: ["20283c", "478376", "c1ec80"],
  },
  yuki: {
    eye: 1479,
    lip: 1421,
    chin: 1389,
    cheek: 0.131,
    tilt: 8.3,
    opening: 0.665,
    smile: 2.25,
    width: 1.14,
    blush: 0.115,
    rouge: 0.59,
    iris: ["290f24", "d94226", "ffdf6a"],
  },
  aki: {
    eye: 1556,
    lip: 1498,
    chin: 1465,
    cheek: 0.079,
    tilt: 0.55,
    opening: 0.838,
    smile: 2.15,
    width: 0.96,
    blush: 0.13,
    rouge: 0.38,
    iris: ["24333b", "35877a", "f0d987"],
  },
  // Original Yuki contours, on the landmarks of Rui’s own mesh.
  rui: {
    eye: 1476,
    lip: 1416,
    chin: 1383,
    cheek: 0.032,
    tilt: 1.5,
    opening: 1.04,
    smile: 1.2,
    width: 1.03,
    blush: 0.159,
    rouge: 0.355,
    iris: ["292036", "9d5541", "ffd77d"],
  },
  mei: {
    eye: 1556,
    lip: 1498,
    chin: 1465,
    cheek: 0.045,
    tilt: 1.3,
    opening: 0.96,
    smile: 1.45,
    width: 0.9,
    blush: 0.105,
    rouge: 0.34,
    iris: ["24203c", "38708d", "76f9e4"],
  },
  heng: {
    eye: 1601,
    lip: 1536,
    chin: 1496,
    cheek: 0.082,
    tilt: 2.64,
    opening: 0.89,
    smile: 1.32,
    width: 1.09,
    blush: 0.064,
    rouge: 0.14,
    iris: ["152b32", "327674", "b1eec7"],
  },
  lan: {
    eye: 1601,
    lip: 1536,
    chin: 1496,
    cheek: 0.057,
    tilt: 1.7,
    opening: 1.105,
    smile: 1.5,
    width: 0.95,
    blush: 0.075,
    rouge: 0.17,
    iris: ["18182e", "394f96", "81ccff"],
  },
};
const bell = (x) => Math.exp(-x * x);
function sculpt(x, y, z, p) {
  x *= 1000;
  y *= 1000;
  z *= 1000;
  const a = Math.abs(x),
    front = Math.min(1, Math.max(0, (-z - 12) / 34));
  const eye = bell((y - p.eye) / 34) * bell((a - 41) / 34) * front;
  const cheek = bell((y - p.lip - 9) / 37) * Math.min(a / 58, 1);
  const mouth = bell((y - p.lip) / 16) * bell(a / 30) * front;
  const nose = bell((y - p.lip - 26) / 14) * bell(x / 14) * front;
  const chin = bell((y - p.chin) / 16);
  const dx =
    x * ((p.width - 1) * mouth - p.cheek * cheek) +
    Math.sign(x) * (a - 41) * eye * 0.075;
  const dy =
    eye * ((p.opening - 1) * (y - p.eye) + (p.tilt * (a - 37)) / 24) +
    mouth * (1 + p.smile * Math.min(a / 16, 1) ** 2) +
    chin * (2.55 * bell(x / 16) - 1.2 * bell((a - 21) / 17));
  if (p === faces.yuki) {
    // Taper towards the chin without drawing the corners of the mouth in.
    const jaw = Math.min(1, Math.max(0, (p.eye - 12 - y) / 78)) * front;
    const taper = bell((y - p.chin - 14) / 22) * Math.min(1, a / 34) * front;
    return [
      (x + dx - 4.3 * Math.sign(x) * taper) * 0.001,
      (y + dy + mouth * x * 0.075 - 6.2 * jaw - 3.6 * chin * bell(x / 18)) *
        0.001,
      (z + 4.5 * nose - 2.8 * jaw) * 0.001,
    ];
  }
  if (p === faces.jin) {
    // Lengthen the lower face gradually, leaving the ear roots in place.
    const jaw = Math.min(1, Math.max(0, (p.eye - 12 - y) / 76)) * front;
    const brow = bell((y - p.eye - 36) / 14) * bell((a - 42) / 29) * front;
    const lift = brow * (-1.2 + (4.8 * (a - 38)) / 24);
    const taper = bell((y - p.chin - 19) / 19) * Math.min(1, a / 36) * front;
    const straighten = eye * bell((a - 40) / 15) * (a - 40) * 0.18;
    return [
      (x + dx - Math.sign(x) * (1.45 * eye + 3.3 * taper)) * 0.001,
      (y +
        dy -
        p.jawLength * jaw +
        lift -
        straighten -
        1.2 * chin * bell(x / 15)) *
        0.001,
      (z + 4.1 * nose - 3.6 * jaw) * 0.001,
    ];
  }
  return [(x + dx) * 0.001, (y + dy) * 0.001, (z + 4.8 * nose) * 0.001];
}

// Keep the expression deltas relative to the new rest shape. GLTFLoader
// shares attribute buffers across primitives, so process each only once.
function reshape(geometry, p) {
  const pos = geometry.attributes.position;
  const targets = [...new Set(geometry.morphAttributes.position)];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const [u, v, w] = sculpt(x, y, z, p);
    for (const t of targets) {
      const dx = t.getX(i),
        dy = t.getY(i),
        dz = t.getZ(i);
      if (!dx && !dy && !dz) continue;
      const [a, b, c] = sculpt(x + dx, y + dy, z + dz, p);
      t.setXYZ(i, a - u, b - v, c - w);
    }
    pos.setXYZ(i, u, v, w);
  }
}

// Use the two existing iris UV islands and their animated alpha masks.
// Shade in linear light, before MToon's output color conversion.
function eyes(p) {
  const [deep, mid, light] = p.iris.map(
    (hex) =>
      "vec3(" +
      hex
        .match(/../g)
        .map((c) => (parseInt(c, 16) / 255).toFixed(4))
        .join(",") +
      ")",
  );
  return `
 vec2 q=(vec2(fract(uv.x*2.),uv.y)-.5)*vec2(4.3,3.82);
 float r=length(q);
 float angle=atan(q.y,q.x);
 vec3 dye=mix(${deep},${mid},smoothstep(-.42,.46,q.y));
 float arc=exp(-64.*pow(abs(r-.67),2.))*smoothstep(-.05,.62,q.y);
 float ray=.5+.24*sin(37.*angle+1.5*r)+.23*sin(53.*angle-3.*r);
 dye=mix(dye,${light},arc*(.58+.39*ray));
 dye=mix(dye,${deep}*.63,smoothstep(.76,.96,r)*.89);
 dye=mix(dye,${deep}*.53,1.-smoothstep(.36,.44,length((q+vec2(0.,.04))*vec2(${p === faces.yuki ? "2.15,.71" : "1.14,.94"}))));
 dye+=vec3(.14,.13,.19)*exp(-19.*dot(q+vec2(.17,.39),q+vec2(.17,.39)));
 vec2 glint=q+vec2(.43,.27);
 float bright=1.-smoothstep(.136,.17,length(glint));
 bright+=1.-smoothstep(.05,.073,length(q+vec2(.17,.14)));
 bright+=.9*(1.-smoothstep(.048,.083,length(q-vec2(.46,.38))));
 dye=mix(dye,vec3(1.),bright);
 col=dye*dye*(.91+.12*clamp(col.g,0.,1.));
 `;
}
function skin(p) {
  return `
 vec2 faceUV=vec2(abs(uv.x-.5),uv.y);
 vec2 cheek=(faceUV-vec2(.19,.637))/vec2(.093,.044);
 vec2 tip=(faceUV-vec2(.0,.669))/vec2(.015,.027);
 vec2 lip=(faceUV-vec2(.0,.758))/vec2(.044,.010);
 col=mix(col,vec3(1.,.194,.21),${p.blush}*exp(-dot(cheek,cheek)));
 col=mix(col,vec3(.98,.58,.48),.55*exp(-dot(tip,tip)));
 col=mix(col,vec3(.79,.068,.117),${p.rouge}*exp(-dot(lip,lip)));
 ${
   p === faces.jin
     ? `
 vec2 lipstick=(faceUV-vec2(.0,.759))/vec2(.051,.012);
 float bow=.155*exp(-pow(abs(lipstick.x-.265)*6.,2.));
 float contour=length(vec2(lipstick.x, lipstick.y + bow));
 col=mix(col,vec3(.52,.025,.082),.47*(1.-smoothstep(.48,1.08,contour)));
 vec2 lidShadow=(faceUV-vec2(.134,.545))/vec2(.1,.023);
 col=mix(col,vec3(.295,.046,.085),.33*exp(-dot(lidShadow,lidShadow)));
 float mark=length((uv-vec2(.672,.667))*vec2(.85,1.));
 col=mix(col,vec3(.082,.022,.041),.9*(1.-smoothstep(.0028,.0044,mark)));
 `
     : ""
 }
 ${
   p === faces.yuki
     ? `
 vec2 foxShadow=(faceUV-vec2(.19,.563))/vec2(.078,.021);
 col=mix(col,vec3(.632,.026,.083),.46*exp(-dot(foxShadow,foxShadow)));
 vec2 mark=(faceUV-vec2(.207,.605))/vec2(.027,.009);
 mark.y+=mark.x*.63;
 col=mix(col,vec3(.731,.022,.042),.84*(1.-smoothstep(.6,1.,length(mark))));
 `
     : ""
 }
 col+=vec3(.12,.072,.055)*exp(-dot(lip-vec2(.15,.75),lip-vec2(.15,.75))*6.);
 `;
}

// The two bob fringes are capped strips, with separate front, back and end
// faces. Narrow the last centimetres together to avoid a blunt cut.
const fringe = {
  rui: [
    [0, 104, 15, 1500, 5],
    [104, 208, 3, 1502, 5],
    [208, 312, -19, 1502, 9],
    [312, 416, -33, 1500, 3],
    [416, 520, -46, 1498, 5],
    [520, 612, -54, 1512, 4],
    [612, 716, -63, 1501, 10],
    [716, 838, -77, 1467, 6],
    [972, 1076, 38, 1500, 5],
  ],
  mei: [
    [5256, 5360, 6, 1589, 3],
    [5360, 5464, 29, 1586, 5],
    [5464, 5574, 48, 1583, 2],
    [5812, 5916, -19, 1590, 7],
    [5916, 6026, -46, 1583, 2],
  ],
};
function softenFringe(pos, id) {
  for (const [first, end, center, base, drop] of fringe[
    id === "aki" ? "mei" : id
  ]) {
    for (let i = first; i < end; i++) {
      const x = pos.getX(i) * 1000,
        y = pos.getY(i) * 1000;
      if (id === "rui" || id === "aki") {
        // Pull the end caps of each lock to a curved point above the eyes.
        const tip = bell(Math.max(0, y - base - 6) / 19);
        const sweep = bell((y - base - 22) / 25);
        const target = center + Math.sign(center) * 4;
        pos.setXYZ(
          i,
          (x + (target - x) * 0.92 * tip + 5 * sweep) * 0.001,
          (y + tip * (base - y - drop) + 0.9 * sweep) * 0.001,
          pos.getZ(i) - 0.004 * sweep,
        );
        continue;
      }
      const w = bell((y - base) / 13);
      pos.setXYZ(
        i,
        (x + (center - x) * w * 0.36 + w * 1.3) * 0.001,
        (y - w * drop * 0.68) * 0.001,
        pos.getZ(i),
      );
    }
  }
}

export function refineFace(vrm, id) {
  const p = faces[id];
  const processed = new Set();
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (
      (fringe[id] && m.name.includes("_Hair_00_HAIR_01")) ||
      (id === "aki" && m.name.includes("_HAIR_02"))
    )
      softenFringe(o.geometry.attributes.position, id);
    if (m.name.includes("EyeHighlight")) o.visible = false;
    if (!/_(FACE|EYE)$|Face_00_SKIN/.test(m.name)) return;
    const pos = o.geometry.attributes.position;
    if (processed.has(pos)) return;
    processed.add(pos);
    reshape(o.geometry, p);
  });
  for (const m of vrm.materials) {
    if (!m.isMToonMaterial || m.isOutline) continue;
    const porcelain =
      p === faces.yuki && m.name.endsWith("_SKIN")
        ? "col=mix(col,vec3(1.,.89,.902),.29*smoothstep(.18,.64,col.r));"
        : "";
    const detail = m.name.includes("EyeIris")
      ? eyes(p)
      : m.name.includes("Face_00_SKIN")
        ? skin(p)
        : null;
    if (!detail && !porcelain) continue;
    const end = "gl_FragColor = vec4( col, diffuseColor.a );";
    const at = m.fragmentShader.lastIndexOf(end);
    if (at >= 0)
      m.fragmentShader =
        m.fragmentShader.slice(0, at) +
        porcelain +
        (detail ?? "") +
        m.fragmentShader.slice(at);
  }
}
