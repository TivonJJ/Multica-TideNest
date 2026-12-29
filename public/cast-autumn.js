import * as T from "three";
import { fabric, mount } from "./cast-fabric.js";

function hairband(vrm) {
  const group = mount(vrm, "head", new T.Group());
  const ivory = new T.MeshStandardMaterial({
    color: 0xfff9f0,
    emissive: 0x737179,
    roughness: 0.5,
    side: T.DoubleSide,
  });
  const gold = new T.MeshStandardMaterial({
    color: 0xf4bd66,
    roughness: 0.28,
    metalness: 0.23,
  });
  const arch = new T.CatmullRomCurve3(
    Array.from({ length: 25 }, (_, i) => {
      const a = (i / 24 - 0.5) * 3.27;
      return new T.Vector3(
        0.106 * Math.sin(a),
        1.565 + 0.149 * Math.cos(a),
        -0.011 - 0.013 * Math.cos(a),
      );
    }),
  );
  const band = new T.Mesh(new T.TubeGeometry(arch, 48, 0.0095, 12), ivory);
  band.scale.z = 1.55;
  group.add(band);
  const bow = new T.Group();
  bow.position.set(-0.076, 1.681, -0.058);
  bow.rotation.z = 0.57;
  group.add(bow);
  for (const s of [-1, 1]) {
    // A pleated loop gathered at the pearl centre.
    const v = [],
      idx = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      for (let j = 0; j <= 8; j++) {
        const t = j / 8 - 0.5;
        const w = Math.sin(a * 0.5);
        v.push(
          s * (0.005 + 0.048 * w),
          0.012 * w + t * (0.015 + 0.037 * w),
          0.014 * Math.sin(a) - 0.005 * Math.cos(t * 9) * w,
        );
        const k = i * 9 + j;
        if (i && j) idx.push(k - 10, k - 1, k, k, k - 9, k - 10);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    bow.add(new T.Mesh(g, ivory));
  }
  for (const [r, z, m] of [
    [0.012, -0.011, gold],
    [0.009, -0.016, ivory],
  ]) {
    const center = new T.Mesh(new T.SphereGeometry(r, 18, 12), m);
    center.position.z = z;
    bow.add(center);
  }
}

const lace = `
  if(fit.y<.94) {
    float h=fit.y;
    float facing=abs(dot(normal,normalize(vViewPosition)));
    float a=atan(abs(fit.x)-.063,fit.z);
    float edge=.654+.004*cos(20.*a);
    vec3 ivory=vec3(.99,.966,.957);
    vec3 base=vec3(.99,.694,.571)*(.67+.33*facing);
    vec3 voile=mix(base,ivory*(.68+.29*facing),.65+.17*(1.-facing));
    if(h>edge-.048 && h<edge){
      vec2 tile=fract(vec2(a*3.183,(h-.61)*33.))-.5;
      float petals=.265+.082*cos(5.*atan(tile.y,tile.x));
      float flower=1.-smoothstep(.04,.105,abs(length(tile)-petals));
      float border=1.-smoothstep(.001,.003,min(edge-h,h-edge+.048));
      voile=mix(voile,ivory,.19+.43*max(flower,border));
    }
    col=h>edge?base:voile;
  }
`;
const dress = `
  // Recolour the two original fabrics while preserving the ruffle shadows.
  float rose=max(0.,col.b-col.g);
  float honey=max(0.,col.g-col.b);
  float lightness=clamp(col.r,.0,1.);
  vec3 silk=vec3(.94,.968,1.)*col.g;
  silk=mix(silk,vec3(.044,.26,.32)*lightness,smoothstep(.018,.27,rose));
  silk=mix(silk,vec3(.12,.32,.46)*lightness,smoothstep(.045,.32,honey));
  if (honey>.075 && col.b<.26) silk=col;
  if(fit.y<1.16) silk*=vec3(.68,.93,1.08);
  col=silk;
`;

export function autumn(vrm) {
  const seen = new Set();
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh || seen.has(o.geometry)) return;
    seen.add(o.geometry);
    const name = (o.material[0] ?? o.material).name;
    const g = o.geometry,
      p = g.attributes.position;
    if (name.includes("_HAIR_")) {
      // Remove the old tied ponytail and ribbon islands from this instance.
      const arr = g.index.array;
      for (let j = 0; j < arr.length; j += 3) {
        if (arr[j] >= 9492) arr[j + 1] = arr[j + 2] = arr[j];
      }
      for (const i of new Set(arr)) {
        const y = p.getY(i),
          z = p.getZ(i);
        const t = T.MathUtils.smoothstep(1.54 - y, 0, 0.21);
        const front = i >= 3244 && i < 5256;
        if (front) {
          const a = i < 3774 || (i >= 4274 && i < 4756) ? -1 : 1;
          const offset = i < 4274 ? 0 : 0.017;
          const tip = T.MathUtils.smoothstep(1.457 - y, 0, 0.068);
          const end = 0.076 + offset + 0.011 * Math.sin(46 * y);
          const x = p.getX(i) * (1 + 0.09 * t);
          p.setXYZ(
            i,
            T.MathUtils.lerp(x, a * end, 0.97 * tip),
            y - (0.188 + offset * 2) * t,
            z - 0.138 * t,
          );
        } else if (i >= 8610 && i < 9492) {
          // Tuck the former ponytail's short side locks into the back layer.
          const tuck = T.MathUtils.smoothstep(1.56 - y, 0, 0.19);
          p.setXYZ(
            i,
            p.getX(i) * (1 - 0.37 * tuck),
            y - 0.066 * tuck,
            z + 0.037 * tuck,
          );
        } else if (i >= 6392 && i < 8610) {
          const behind = T.MathUtils.smoothstep(1.55 - y, 0, 0.13);
          p.setXYZ(
            i,
            p.getX(i) * (1 - 0.17 * behind),
            y + 0.022 * behind,
            z + 0.09 * behind,
          );
        } else
          p.setXYZ(i, p.getX(i) * (1 + t * 0.3), y - 0.14 * t, z + 0.056 * t);
      }
    }
    if (name.includes("Onepice")) {
      for (const i of new Set(g.index.array)) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        const t = T.MathUtils.smoothstep(1.13 - y, 0, 0.46);
        p.setXYZ(i, x * (1 - 0.18 * t), y - 0.055 * t, z * (1 - 0.14 * t));
      }
    }
  });
  for (const m of vrm.materials) {
    if (!m.isMToonMaterial || m.isOutline) continue;
    if (m.name.includes("Hair")) {
      m.color.setHex(0xba865c);
      m.shadeColorFactor.setHex(0x875736);
    }
    if (m.name.includes("Body_00_SKIN")) fabric(m, lace);
    if (m.name.includes("Onepice")) fabric(m, dress);
    if (m.name.includes("Shoes"))
      fabric(
        m,
        `
      col=mix(vec3(.021,.039,.074),vec3(.056,.139,.176),clamp(col.r,.0,1.));
      if(fit.y<.009||abs(fit.y-.043)<.0015)col=vec3(.89,.566,.239);
    `,
      );
  }
  vrm.humanoid.getRawBoneNode("head").scale.multiplyScalar(0.954);
  hairband(vrm);
}
