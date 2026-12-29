import * as T from "three";
import { shapes } from "./island.js";
import { beachY, lounges, tables, slope, ground } from "./bay.js";

const { box, soft, oval, mesh, group, round } = shapes;
const cream = 0xfff1d2,
  honey = 0xffad34,
  oak = 0xb56c39,
  teal = 0x31aaa5;
const post = (p, c, x, y, z, w, h) => mesh(p, round, c, x, y, z, w, h, w);

function parasol(parent, x, z, color) {
  post(parent, oak, x, 1.38, z, 0.074, 2.76);
  const roof = group(parent, x, 2.43, z);
  roof.userData.decor = true;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      tint = i % 2 ? cream : color;
    const panel = mesh(
      roof,
      new T.ConeGeometry(1.68, 0.65, 4, 1, true, a, Math.PI / 6),
      tint,
      0,
      0,
      0,
      1,
      1,
      1,
    );
    panel.material = panel.material.clone();
    panel.material.side = T.DoubleSide;
    const edge = group(roof, 0, 0, 0);
    edge.rotation.y = a + Math.PI / 12;
    oval(edge, tint, 0, -0.33, 1.63, 0.89, 0.22, 0.09);
    box(edge, oak, 0, -0.032, 0.8, 0.029, 0.029, 1.75).rotation.x = 0.38;
  }
  post(roof, oak, 0, 0.36, 0, 0.14, 0.14);
}
function chair(parent, bed, i) {
  const p = group(parent, bed.x, beachY, bed.z);
  p.rotation.y = bed.yaw;
  const tint = i ? teal : honey;
  const seat = group(p, 0, 0, 0);
  seat.userData.solid = true;
  for (const s of [-1, 1]) {
    for (const end of [-1, 1])
      box(
        seat,
        oak,
        s * 0.43,
        0.16,
        end * 0.83,
        0.083,
        0.39,
        0.085,
      ).rotation.x = end * 0.3;
    soft(seat, oak, 0.44 * s, 0.29, 0, 0.11, 0.13, 2.26);
  }
  function cushion(z, y, d, angle) {
    const g = group(seat, 0, y, z);
    g.rotation.x = angle;
    soft(g, cream, 0, 0, 0, 0.87, 0.158, d);
    for (let j = -2; j <= 2; j++)
      soft(g, tint, j * 0.172, 0.077, 0, 0.089, 0.012, d - 0.04);
    return g;
  }
  cushion(-0.47, 0.37, 1.43, 0);
  const back = cushion(0.65, 0.71, 1.08, -0.73);
  soft(back, cream, 0, 0.14, 0.354, 0.76, 0.17, 0.29);
  const side = i ? 1 : -1;
  parasol(p, side * 0.97, 0.62, tint);
  const spot = tables[i],
    table = group(parent, spot.x, beachY, spot.z);
  table.userData.solid = true;
  post(table, oak, 0, 0.31, 0, 0.094, 0.59);
  post(table, oak, 0, 0.05, 0, 0.49, 0.083);
  post(table, 0xe3a363, 0, 0.597, 0, 0.87, 0.086);
  post(table, cream, 0, 0.642, 0, 0.27, 0.009);
  const coconut = group(table, -side * 0.127, 0.64, -0.265);
  oval(coconut, 0x86b136, 0, 0.161, 0, 0.33, 0.364, 0.332);
  post(coconut, cream, 0, 0.31, 0, 0.245, 0.031);
  post(coconut, 0x8c5b30, 0, 0.33, 0, 0.09, 0.014);
  post(coconut, 0xf26b4f, -0.032, 0.417, 0, 0.021, 0.235).rotation.z = 0.37;
  post(coconut, honey, 0.081, 0.36, 0, 0.121, 0.026).rotation.x = 1.2;
}

function sand(parent) {
  const geo = new T.PlaneGeometry(44, 20, 100, 56);
  geo.rotateX(-Math.PI / 2);
  const v = geo.attributes.position,
    colors = [];
  for (let k = 0; k < v.count; k++) {
    const x = v.getX(k),
      z = v.getZ(k) - 18;
    const edge = Math.max(0, Math.abs(x) - 11.7);
    const dist = Math.max(-z - 24.5 + 0.29 * Math.sin(x * 0.72), edge * 0.43);
    const y = beachY - Math.max(0, dist - 0.93) * 0.34;
    v.setXYZ(k, x, y, z);
    const c = new T.Color(0xf7ce8b).lerp(
      new T.Color(0xd5a064),
      T.MathUtils.smoothstep(dist, 0.1, 1.6),
    );
    c.multiplyScalar(0.99 + 0.026 * Math.sin(k * 192.3));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const beach = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ vertexColors: true }),
  );
  beach.receiveShadow = true;
  parent.add(beach);
}
export function beachscape(house, land, palm) {
  sand(land);
  const step = (slope.top - slope.end) / 14;
  for (let j = 0; j < 14; j++) {
    const z = slope.top - (j + 0.5) * step;
    box(
      land,
      j % 3 ? 0xd9a169 : 0xe1b780,
      slope.x,
      ground(z) - 0.057,
      z,
      2 * slope.half,
      0.114,
      step - 0.006,
    ).rotation.x = -Math.atan(-beachY / (slope.top - slope.end));
  }
  for (const s of [-1, 1]) {
    for (const z of [-12.81, -14.4, -15.94]) {
      const x = slope.x + s * 1.61;
      post(land, oak, x, ground(z) + 0.16, z, 0.113, 0.73);
      post(land, cream, x, ground(z) + 0.51, z, 0.136, 0.086);
    }
    for (const [x, z, k] of [
      [9.63, -18.74, 1.48],
      [10.62, -20.12, 0.94],
      [12.91, -23.9, 1.17],
    ]) {
      const root = group(house, x * s, beachY, z);
      root.userData.solid = true;
      post(root, oak, 0, 0.64, 0, 0.38 * k, 1.32).visible = false;
      const tree = group(land, x * s, beachY, z);
      palm(tree, 0, 0, k);
      for (let j = 0; j < 5; j++)
        oval(
          tree,
          [0x89a832, 0x638634, 0xed9437][j % 3],
          Math.sin(j * 2.4) * 0.31,
          3.12 * k,
          Math.cos(j * 2.4) * 0.31,
          0.32,
          0.41,
          0.32,
        );
    }
    for (let j = 0; j < 4; j++) {
      const x = s * (17 + j * 2.8),
        z = -44 - j * 4;
      oval(land, 0x528a7a, x, -0.88, z, 7.2, 3.3 + 2.6 * Math.sin(j + 0.4), 6);
      oval(land, 0x839b83, x, -0.76, z + 1.4, 6.1, 2.17, 4.2);
    }
  }
  for (let i = 0; i < 130; i++) {
    const x = 11.76 * Math.sin(i * 2.72),
      z = -23.75 - (i % 17) * 0.047;
    const a = oval(
      land,
      [0xfff1d5, 0xe88e5b, 0xad7759][i % 3],
      x,
      beachY,
      z,
      0.046 + (i % 4) * 0.014,
      0.048,
      0.057,
    );
    a.rotation.y = i;
    a.castShadow = false;
  }
  // Crests roll toward the sand. The foam follows the same curved shoreline.
  const surf = new T.PlaneGeometry(25, 7.5, 96, 48);
  surf.rotateX(-Math.PI / 2);
  const waves = new T.Mesh(
    surf,
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float time;
      varying float foam;
      varying vec2 st;
      void main(){
        st=uv;
        vec3 v=position;
        float bend=.29*sin(v.x*.72);
        float phase=v.z*2.35-time*1.52+.5*sin(v.x*1.53+time*.61)+.35*cos(v.x*3.2);
        foam=pow(.5+.5*cos(phase),5.);
        v.z+=bend;
        v.y=.018+.142*foam+.034*sin(phase-.6);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
      fragmentShader: `varying float foam;
      varying vec2 st;
      void main(){
        float band=smoothstep(.0,.11,min(st.x,1.-st.x))*smoothstep(.0,.13,1.-st.y);
        float fleck=.12*sin(432.*st.x+31.*st.y)*cos(112.*st.y);
        gl_FragColor=vec4(mix(vec3(.24,.81,.87),vec3(.98,1.,.98),smoothstep(.52,.84,foam+fleck)),band*(.19+.75*foam));
      }`,
    }),
  );
  waves.position.set(0, -0.64, -29.22);
  land.add(waves);
  lounges.forEach((bed, i) => chair(house, bed, i));
  return (t) => {
    waves.material.uniforms.time.value = t;
  };
}
