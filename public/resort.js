import * as T from "three";
import { shapes } from "./island.js";
import { ground, beachY } from "./bay.js";
import { court, pier, pools, shower } from "./recreation.js";
const { box, soft, mesh, round, oval, group, plant } = shapes;
const ivory = 0xfff4d9,
  wood = 0xae7045,
  brass = 0xf6b451,
  navy = 0x13445b;
const post = (p, c, x, y, z, d, h) => mesh(p, round, c, x, y, z, d, h, d);

function basin(parent, { x, z, w, d }) {
  const p = group(parent, x, 0, z);
  p.userData.solid = true;
  soft(p, 0xeadabe, 0, -0.214, 0, w + 0.26, 0.72, d + 0.26);
  const water = new T.Mesh(
    new T.PlaneGeometry(w, d),
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 }, size: { value: new T.Vector2(w, d) } },
      vertexShader: `varying vec2 st;
    void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float time;
      uniform vec2 size;
      varying vec2 st;
      void main(){
        vec2 q=(st-.5)*size;
        float edge=min(size.x*.5-abs(q.x),size.y*.5-abs(q.y));
        float t=time*.72;
        vec2 p=q*4.5;
        p+=.64*sin(p.yx*1.3+t)+.32*cos(p.yx*1.73-t);
        float w=sin(p.x+t)+cos(p.y-t)+.38*sin(p.x+p.y-t);
        float sun=1.-smoothstep(.0,.23,abs(w));
        vec2 tile=abs(fract((q+vec2(sin(p.y),cos(p.x))*.018)*3.8)-.5);
        float seam=smoothstep(.46,.5,max(tile.x,tile.y));
        vec3 color=mix(vec3(.035,.38,.83),vec3(.055,.74,.99),.38+.26*sin(q.x*1.3+q.y)+.3*smoothstep(.22,2.,edge));
        color+=vec3(.11,.13,.095)*sun+.055*seam;
        color+=.18*(1.-smoothstep(.0,.18,edge));
        gl_FragColor=vec4(color,1.);
      }`,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.153;
  p.add(water);
  for (const s of [-1, 1]) {
    soft(p, ivory, 0, 0.144, (s * d) / 2, w + 0.32, 0.167, 0.3);
    soft(p, ivory, (s * w) / 2, 0.144, 0, 0.3, 0.167, d + 0.18);
    box(p, 0x216b9c, 0, 0.178, s * (d / 2 - 0.15), w - 0.28, 0.05, 0.046);

    const rail = group(p, -w * 0.31 + s * 0.31, 0, 0);

    for (const dz of [-0.18, 0.18])
      post(rail, 0xadc9cf, 0, 0.396, -d / 2 + dz, 0.059, 0.56);
    const bend = new T.TorusGeometry(0.18, 0.03, 8, 18, Math.PI);
    mesh(rail, bend, 0xadc9cf, 0, 0.67, -d / 2, 1, 1, 1).rotation.y =
      Math.PI / 2;
  }
  return (t) => {
    water.material.uniforms.time.value = t;
  };
}

// The fixed frame owns the collision bounds even when the guest takes
// the clothes back. The rail faces the entrance pool.
function clothesRack(parent) {
  const frame = group(parent, shower.x + 0.24, 0, shower.z - 2.52);
  frame.rotation.y = -Math.PI / 2;
  const stand = group(frame, 0, 0, 0);
  stand.userData.solid = true;
  soft(stand, wood, 0, 0.14, 0, 1.52, 0.15, 0.59);
  for (const s of [-1, 1]) {
    post(stand, wood, s * 0.698, 0.965, 0, 0.065, 1.93);
    post(stand, brass, s * 0.698, 1.83, 0, 0.077, 0.12);
    oval(stand, brass, s * 0.698, 1.962, 0, 0.09, 0.09, 0.09);
    soft(stand, wood, s * 0.698, 0.062, 0, 0.13, 0.12, 0.65);
  }
  post(stand, brass, 0, 1.85, 0, 0.047, 1.45).rotation.z = Math.PI / 2;
  // A striped towel stays on the short end of the rail.
  soft(stand, 0x58b9b0, 0.455, 1.41, 0, 0.315, 0.97, 0.118);
  for (const y of [1.02, 1.09])
    soft(stand, ivory, 0.455, y, 0, 0.318, 0.033, 0.124);
  const hanger = group(stand, -0.192, 1.85, 0);
  mesh(
    hanger,
    new T.TorusGeometry(0.076, 0.012, 9, 28, Math.PI * 1.48),
    brass,
    0,
    -0.036,
    0,
    1,
    1,
    1,
  ).rotation.y = Math.PI / 2;
  post(hanger, brass, 0, -0.15, 0, 0.025, 0.12);
  for (const s of [-1, 1])
    soft(hanger, wood, s * 0.133, -0.25, 0, 0.33, 0.054, 0.051).rotation.z =
      -s * 0.37;
  soft(hanger, wood, 0, -0.305, 0, 0.58, 0.036, 0.034);
  const stored = group(frame, 0, 0, 0);
  stored.name = "pool-outfit";
  stored.userData.decor = true;
  stored.visible = false;
}
function rinse(parent) {
  const p = group(parent, shower.x, 0, shower.z);
  const back = group(p, -0.81, 0, 0);
  back.userData.solid = true;
  for (let i = -7; i <= 7; i++)
    soft(back, i % 2 ? wood : 0xc68c55, 0, 1.27, i * 0.152, 0.105, 2.54, 0.135);
  for (const s of [-1, 1]) {
    const side = group(p, 0, 0, s * 1.16);
    side.userData.solid = true;
    for (let j = 0; j < 7; j++)
      soft(side, wood, -0.78 + 0.16 * j, 1.1, 0, 0.14, 2.2, 0.093);
    plant(p, -0.49, 1.8 * s);
  }
  for (let i = -5; i <= 5; i++)
    box(p, 0xd19c60, i * 0.144, 0.031, 0, 0.127, 0.06, 1.83);
  post(p, navy, -0.645, 1.32, 0, 0.068, 2.35);
  box(p, navy, -0.32, 2.48, 0, 0.72, 0.063, 0.063);
  post(p, brass, 0, 2.395, 0, 0.495, 0.108);
  post(p, navy, 0, 2.337, 0, 0.46, 0.021);
  post(p, brass, -0.56, 1.16, 0, 0.153, 0.085).rotation.z = Math.PI / 2;
  soft(p, wood, -0.59, 1.04, 0.65, 0.35, 0.071, 0.56);
  for (const s of [-1, 1]) {
    post(
      p,
      s > 0 ? 0x59b8b4 : ivory,
      -0.51,
      1.22,
      0.65 + s * 0.12,
      0.126,
      0.29,
    );
    post(p, navy, -0.51, 1.39, 0.65 + s * 0.12, 0.073, 0.073);
  }
}

function west(parent, land) {
  // A narrower, darker intertidal shelf curves around the west side.
  const shore = new T.PlaneGeometry(16, 20, 48, 72);
  shore.rotateX(-Math.PI / 2);
  const pos = shore.attributes.position,
    colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) - 16.9,
      z = pos.getZ(i) - 10;
    const edge = Math.max(
      -x - 22.55 + Math.sin(z * 1.9) * 0.21,
      z + 1.67,
      -z - 18.62,
    );
    pos.setXYZ(i, x, beachY - 0.01 - Math.max(0, edge) * 0.42, z);
    const c = new T.Color(0xbaa690).lerp(
      new T.Color(0x638385),
      T.MathUtils.smoothstep(edge, -1, 0.9),
    );
    c.multiplyScalar(0.956 + 0.053 * Math.sin(i * 2.7));
    colors.push(c.r, c.g, c.b);
  }
  shore.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  shore.computeVertexNormals();
  const shelf = new T.Mesh(
    shore,
    new T.MeshStandardMaterial({ vertexColors: true }),
  );
  shelf.receiveShadow = true;
  land.add(shelf);
  for (let i = 0; i < 31; i++) {
    const x = -7.84 - i * 0.269;
    box(
      land,
      i % 2 ? 0xd49f67 : 0xeab47e,
      x,
      ground(-11.4, x) - 0.06,
      -11.41,
      0.267,
      0.124,
      2.22,
    ).rotation.z = 0.042;
    if (i % 6 === 0)
      for (const s of [-1, 1])
        post(
          land,
          wood,
          x,
          ground(-11.4, x) + 0.1,
          -11.41 + s * 1.07,
          0.12,
          0.77,
        );
  }
  const stone = new T.DodecahedronGeometry(0.5, 0);
  const rock = (p, x, z, k, i) => {
    const o = mesh(
      p,
      stone,
      [0x405867, 0x899792, 0x657e81, 0x86909b][i % 4],
      x,
      -0.45,
      z,
      k * 1.36,
      k * 0.92,
      k,
    );
    o.rotation.set(0.2 * Math.sin(i), i * 2.3, 0.21 * Math.cos(i));
    return o;
  };
  for (let j = 0; j < 47; j++) {
    const z = -1.6 - j * 0.386;
    if (z < -5.6 && z > -8.6) continue;
    rock(
      land,
      -23.38 - 0.57 * Math.cos(j),
      z,
      0.62 + 0.65 * Math.sin(j * 1.8) ** 2,
      j,
    );
  }
  for (const [x, z, k] of [
    [-18.3, -8.1, 1.93],
    [-18.54, -13.4, 1.42],
    [-20.1, -2.3, 1.31],
    [-16.31, -5.2, 2.33],
    [-19.25, -18.24, 1.84],
  ]) {
    const cluster = group(parent, 0, 0, 0);
    cluster.userData.solid = true;
    rock(cluster, x, z, k, 0);
    rock(cluster, x - 0.43 * k, z + 0.36 * k, k * 0.59, 1);
    rock(cluster, x + 0.28 * k, z - 0.36 * k, k * 0.65, 2);
    for (let j = 0; j < 6; j++)
      oval(
        cluster,
        j % 2 ? 0x61934e : 0x3b916b,
        x + 0.41 * k,
        0.03,
        z + 0.31 * j * 0.24,
        0.22,
        0.93,
        0.19,
      ).rotation.z = 0.32 * j - 0.6;
  }
  for (let i = 0; i < 86; i++) {
    const z = -2.1 - ((i * 2.4) % 16);
    oval(
      land,
      i % 3 ? 0x56838c : 0xffe2a1,
      -21.45 + Math.sin(i) * 0.84,
      beachY,
      z,
      0.11,
      0.035,
      0.085,
    );
  }
  for (let j = 0; j < 5; j++)
    rock(land, -32 - 2 * Math.sin(j), -2 - j * 3.3, 1.35 + (j % 3), j);
  const kit = group(parent, pier.x - 0.2, beachY, pier.z - 0.95);
  kit.userData.solid = true;
  soft(kit, 0x27797e, 0, 0.242, 0, 0.61, 0.46, 0.76);
  soft(kit, ivory, 0, 0.495, 0, 0.659, 0.108, 0.81);
  soft(kit, brass, 0, 0.397, 0.391, 0.14, 0.18, 0.025);
}

function net(parent) {
  const field = group(parent, court.x, beachY, court.z);
  field.rotation.y = court.yaw;
  const rig = group(field, 0, 0, 0);
  rig.userData.solid = true;
  const w = court.half;
  for (const s of [-1, 1]) {
    post(rig, ivory, s * w, 1.05, 0, 0.082, 2.1);
    post(rig, 0xff6746, s * w, 0.54, 0, 0.148, 1.09);
    oval(rig, brass, s * w, 2.13, 0, 0.141, 0.14, 0.14);
    box(field, ivory, s * w, 0.009, 0, 0.053, 0.015, court.depth * 2);
    box(field, ivory, 0, 0.009, s * court.depth, w * 2, 0.015, 0.053);
  }
  for (let j = 0; j < 6; j++)
    box(rig, navy, 0, 1.15 + j * 0.14, 0, w * 2, 0.014, 0.015);
  for (let i = -16; i <= 16; i++)
    box(rig, navy, i * 0.155, 1.5, 0, 0.012, 0.73, 0.014);
  box(rig, 0xff7149, 0, 1.88, 0, w * 2, 0.081, 0.059);
  box(rig, ivory, 0, 1.133, 0, w * 2, 0.047, 0.03);
}

export function resort(house, land) {
  soft(land, ivory, 0, -0.34, 12.86, 19.94, 0.59, 8.86);
  for (let i = 0; i < 28; i++)
    box(
      land,
      i % 2 ? 0xe0a978 : 0xe3b380,
      0,
      -0.05,
      8.96 + i * 0.296,
      19.88,
      0.105,
      0.293,
    );
  for (let i = 0; i < 3; i++) {
    soft(house, wood, 7.45, 0.226, 11.42 + i * 1.8, 2.46, 0.43, 1.21);
    soft(
      house,
      i % 2 ? 0x91d5cb : ivory,
      7.45,
      0.48,
      11.42 + i * 1.8,
      2.4,
      0.16,
      1.18,
    );
    soft(house, 0xfcac51, 8.26, 0.64, 11.42 + i * 1.8, 0.54, 0.22, 1.07);
  }
  rinse(house);
  clothesRack(house);
  west(house, land);
  net(house);
  const water = pools.map((pool) => basin(house, pool));
  return (t) => water.forEach((update) => update(t));
}
