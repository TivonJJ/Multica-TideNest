import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
import { fabric, mount } from "./cast-fabric.js";

const shirt = `
  float x=abs(fit.x), y=fit.y;
  float cotton=.75+.22*abs(normal.z)+.055*normal.y;
  if (uv.y>.366 && col.g<.205 && y<1.37) {
    float fold=clamp(sqrt(max(0.,col.g))*3.55,.46,1.);
    col=vec3(.95,.968,1.)*cotton*(.51+.49*fold);
    if(fit.z<-.07){
      if(abs(x-.011)<.001)col*=.78;
      float button=length(vec2(x,mod(y-.005,.055)-.0275));
      if(button<.004 && y<1.25) col=button<.003?vec3(.91,.93,.99):vec3(.42,.48,.63);
    }
  }else col=mix(col,vec3(.965,.98,1.)*cotton,.55);
  if(x>.13 && y>1.16)col=vec3(.948,.957,.991)*cotton;
  if(y<.967 && fit.z<-.08 && x<.24*(.967-y))col=vec3(.015,.015,.025);
  if(y<1.25 && fit.z<-.072 && x<.011)col*=.97;
`;

// Slim satin loops and tails shaped along the shirt in the bind pose.
function neckTie(vrm) {
  const chest = mount(vrm, "upperChest", new T.Group());
  const satin = new T.MeshStandardMaterial({
    color: 0x1b2144,
    roughness: 0.39,
    emissive: 0x090a18,
    side: T.DoubleSide,
  });
  const parts = [];
  for (const s of [-1, 1]) {
    function strip(points, width) {
      const path = new T.CatmullRomCurve3(
        points.map(([x, y, z]) => new T.Vector3(x * s, y, z)),
      );
      const xyz = [],
        tri = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24,
          p = path.getPoint(t),
          v = path.getTangent(t);
        for (const q of [-1, 0, 1]) {
          const w = width * q;
          xyz.push(p.x + w * v.y, p.y - w * v.x, p.z + 0.001 * q * q);
          const k = xyz.length / 3 - 1;
          if (i && q !== -1) tri.push(k - 4, k - 1, k, k, k - 3, k - 4);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
      g.setIndex(tri);
      parts.push(g);
    }
    strip(
      [
        [0.004, 1.305, -0.082],
        [0.025, 1.319, -0.067],
        [0.048, 1.327, -0.054],
      ],
      0.005,
    );
    strip(
      [
        [0, 1.305, -0.085],
        [0.026, 1.293, -0.097],
        [0.049, 1.26, -0.116],
        [0.026, 1.28, -0.115],
        [0, 1.304, -0.089],
      ],
      0.0046,
    );
    strip(
      [
        [0.004, 1.302, -0.085],
        [0.011, 1.26, -0.112],
        [0.016, 1.203, -0.141],
        [0.018, 1.166, -0.139],
        [0.017, 1.136 + 0.006 * s, -0.134],
      ],
      0.0054,
    );
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  chest.add(new T.Mesh(g, satin));
  const knot = new T.Mesh(new T.SphereGeometry(0.009, 14, 10), satin);
  knot.position.set(0, 1.304, -0.089);
  chest.add(knot);
}

export function academyAccessories(vrm) {
  neckTie(vrm);
  const pin = mount(vrm, "head", new T.Group());
  const bow = new T.Group();
  bow.position.set(-0.094, 1.538, -0.069);
  bow.rotation.set(-0.15, 0.55, -0.52);
  pin.add(bow);
  const velvet = new T.MeshStandardMaterial({
    color: 0x922142,
    roughness: 0.64,
    emissive: 0x36061a,
    side: T.DoubleSide,
  });
  for (const sign of [-1, 1]) {
    const xyz = [],
      tri = [];
    for (let i = 0; i <= 20; i++) {
      const a = (Math.PI * i) / 10;
      const radius = Math.sin(a * 0.5);
      for (let j = 0; j <= 6; j++) {
        const h = j / 6 - 0.5;
        xyz.push(
          sign * (0.003 + 0.032 * radius),
          h * (0.01 + 0.023 * radius) + 0.003 * radius,
          0.009 * Math.sin(a) + 0.002 * Math.cos(h * 10),
        );
        const k = i * 7 + j;
        if (i && j) tri.push(k - 8, k - 1, k, k, k - 7, k - 8);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setIndex(tri);
    g.computeVertexNormals();
    bow.add(new T.Mesh(g, velvet));
  }
  for (const [radius, z, color] of [
    [0.008, -0.005, 0xffce78],
    [0.0056, -0.009, 0xfffaf0],
  ]) {
    const pearl = new T.Mesh(
      new T.SphereGeometry(radius, 12, 8),
      new T.MeshStandardMaterial({ color, roughness: 0.21 }),
    );
    pearl.position.z = z;
    bow.add(pearl);
  }
}

export function academy(mat) {
  const name = mat.name;
  if (name.includes("Tops")) fabric(mat, shirt);
  if (name.includes("Body_00_SKIN"))
    fabric(
      mat,
      `
    if(fit.y<.615) {
      float light=.71+.27*abs(dot(normal,normalize(vViewPosition)));
      col=vec3(.97,.966,1.)*light;
      if(fit.y>.575)col*=.955;
    }
  `,
    );
  if (name.includes("Shoes"))
    fabric(
      mat,
      `
    col=vec3(.012,.011,.017)*(.75+col.r)+.19*pow(max(0.,dot(normal,normalize(vec3(.22,.72,.46)))),18.);
    float strap=abs(fit.z+.028);
    if(fit.y>.046 && fit.z<.01 && fit.z>-.079 && strap>.009)col=vec3(.948,.95,.998)*(.67+.26*abs(normal.y));
    if(strap<.009 && abs(fit.x)>.077 && abs(fit.y-.06)<.006)col=vec3(.82,.72,.55);
  `,
    );

  if (name.includes("_HAIR_02")) {
    mat.map = null;
    mat.shadeMultiplyTexture = null;
    mat.color.setHex(0xffc86f);
    mat.shadeColorFactor.setHex(0xbe6b35);
  }
  if (name.includes("_HAIR_01") || name.includes("HairBack"))
    fabric(
      mat,
      `
    float l=clamp(dot(col,vec3(.33,.38,.29)),.0,1.);
    col=vec3(.006,.005,.012)+vec3(.43,.46,.68)*l;
    col+=vec3(.007,.007,.012)*smoothstep(.0,.38,1.56-fit.y);
  `,
    );
}
