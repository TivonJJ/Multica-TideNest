import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { curb } from "./recreation.js";

const unit = new T.BoxGeometry(),
  cushion = new RoundedBoxGeometry(1, 1, 1, 1, 0.18),
  globe = new T.SphereGeometry(0.5, 10, 7),
  pole = new T.CylinderGeometry(0.5, 0.5, 1, 10),
  wheel = pole.clone().rotateX(Math.PI / 2);
const cream = 0xffefcd,
  ink = 0x234251;
const lane = 3.25,
  farCurb = curb + 2 * lane;

// One draw per shape, with per-instance colours. The skyline casts no shadows.
function batch(root, shadows = true) {
  const shapes = new Map();
  const material = new T.MeshLambertMaterial();
  function add(geo, color, x, y, z, w, h, d, yaw = 0, tilt = 0) {
    if (!shapes.has(geo)) shapes.set(geo, []);
    const transform = new T.Object3D();
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.rotation.set(0, yaw, tilt, "YXZ");
    transform.updateMatrix();
    shapes.get(geo).push([transform.matrix, new T.Color(color)]);
  }
  function build() {
    for (const [geo, items] of shapes) {
      const mesh = new T.InstancedMesh(geo, material, items.length);
      if (geo === leaf) {
        mesh.material = material.clone();
        mesh.material.onBeforeCompile = material.onBeforeCompile;
        mesh.material.side = T.DoubleSide;
      }
      mesh.castShadow = mesh.receiveShadow = shadows;
      items.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color);
      });
      root.add(mesh);
    }
  }
  return { add, build, material };
}

// A folded, arching leaf with a raised central vein and tapered tip.
function frond() {
  const vertices = [],
    index = [];
  for (let j = 0; j <= 8; j++) {
    const u = j / 8,
      w = 0.025 + 0.37 * Math.sin(Math.PI * u) ** 0.75;
    const y = 2.8 * u * (1 - u) - 0.42 * u;
    vertices.push(
      2.28 * u,
      y - w * 0.51,
      -w,
      2.28 * u,
      y,
      0,
      2.28 * u,
      y - w * 0.51,
      w,
    );
    for (let i = 3 * j; i < 3 * j + 2 && j < 8; i++)
      index.push(i, i + 1, i + 3, i + 3, i + 1, i + 4);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
const leaf = frond();
function coconut(add, x, z, k) {
  for (let i = 0; i < 9; i++) {
    const radius = (0.42 - i * 0.016) * k;
    add(
      pole,
      i % 2 ? 0xb57848 : 0xcc9059,
      x,
      (0.22 + i * 0.44) * k,
      z,
      radius,
      0.45 * k,
      radius,
    );
  }
  for (let j = 0; j < 14; j++) {
    const a = j * 2.4 + x;
    add(
      leaf,
      [0x379061, 0x75b94e, 0x2b926d, 0x96c650][j % 4],
      x,
      3.93 * k,
      z,
      k,
      k,
      k,
      a,
      j % 2 ? 0.18 : -0.38,
    );
    if (j < 4)
      add(
        globe,
        0xd69936,
        x + 0.25 * k * Math.cos(a),
        3.7 * k,
        z + 0.25 * k * Math.sin(a),
        0.35 * k,
        0.44 * k,
        0.35 * k,
      );
  }
}
function promenade(parent, house) {
  const { add, build } = batch(parent);
  // The sandy verge follows the sides of the villa before opening out to land.
  add(unit, 0x9bc969, 0, -0.49, 54, 190, 0.9, 88);
  add(unit, 0xf2ce93, 0, -0.63, 9.5, 190, 0.9, 2.4);
  add(unit, 0xf7d8ac, 0, -0.1, 10.8, 190, 0.18, 3.94);
  add(unit, 0x566a73, 0, -0.08, curb + lane, 190, 0.14, lane * 2);
  add(unit, 0xf2ddba, 0, -0.11, farCurb + 1.54, 190, 0.22, 3.08);
  add(unit, 0xe9cb9c, 0, -0.06, 39, 4.5, 0.09, 34);
  for (const s of [-1, 1]) {
    const edge = curb + lane + s * lane;
    add(unit, cream, 0, 0.02, edge, 190, 0.1, 0.2);
    add(unit, cream, 0, 0.004, edge - 0.33 * s, 190, 0.012, 0.07);
    for (const end of [-1, 1])
      add(
        unit,
        0xf4c05b,
        end * 48.4,
        0.003,
        curb + lane + s * 0.078,
        93,
        0.012,
        0.068,
      );
    for (let i = 0; i < 6; i++) {
      const x = s * (7.9 + i * 8.1);
      for (const z of [11.15, farCurb + 1.58]) {
        const near = z < curb;
        const k = near && !i ? 0.87 : 1.18 + 0.24 * Math.cos(x * 5 + z);
        coconut(add, x, z, k);
        add(pole, cream, x, 0.092, z, 1.59, 0.24, 1.59);
        add(pole, 0x76ad54, x, 0.216, z, 1.35, 0.036, 1.35);
        for (let j = 0; j < 8; j++) {
          const a = j * 0.7854;
          add(
            globe,
            j % 2 ? 0x549949 : 0x77bc50,
            x + 0.44 * Math.sin(a),
            0.33,
            z + 0.44 * Math.cos(a),
            0.5,
            0.41,
            0.5,
          );
        }
      }
      if (i % 2 === 0) {
        const px = x - 3.04 * s,
          z = farCurb + 0.55;
        add(pole, ink, px, 1.63, z, 0.105, 3.32, 0.105);
        add(pole, ink, px, 0.3, z, 0.22, 0.62, 0.22);
        add(pole, 0xe2a447, px, 3.34, z, 0.37, 0.13, 0.37);
        add(globe, 0xfff2b9, px, 3.64, z, 0.56, 0.58, 0.56);
      }
    }
    // Keep foliage out of the pedestrian corridor; only these planters are solid.
    for (const [x, z, w, d] of [
      [7.9, 11.15, 1.59, 1.59],
      [5.16, 10.82, 3.46, 1.02],
    ]) {
      const obstacle = new T.Group();
      obstacle.userData.solid = true;
      const bounds = new T.Mesh(unit);
      bounds.visible = false;
      bounds.position.set(x * s, 0.35, z);
      bounds.scale.set(w, 0.7, d);
      obstacle.add(bounds);
      house.add(obstacle);
    }
    add(cushion, cream, s * 5.16, 0.14, 10.82, 3.52, 0.34, 1.03);
    for (let j = 0; j < 11; j++) {
      const x = s * (3.7 + j * 0.29);
      add(
        globe,
        j % 2 ? 0x3c985d : 0x6eb44f,
        x,
        0.38,
        10.82,
        0.66,
        0.52 + 0.14 * Math.sin(j),
        0.87,
      );
      add(
        globe,
        j % 3 ? 0xffad32 : 0xff7452,
        x,
        0.62,
        10.77 + 0.21 * Math.cos(j * 5),
        0.19,
        0.17,
        0.19,
      );
    }
    for (let i = 0; i < 12; i++) {
      add(unit, 0xffe8c5, s * (0.92 + i * 1.84), 0, 11.91, 1.81, 0.017, 1.68);
      add(unit, 0xffe8c5, s * (0.92 + i * 1.84), 0, 10.18, 1.81, 0.016, 1.73);
    }
  }
  for (let i = -5; i <= 5; i++)
    add(unit, 0xfff9db, 0, 0.017, curb + lane + i * 0.48, 3.08, 0.012, 0.26);
  build();
}

function skyline(parent) {
  const { add, build, material } = batch(parent, false);
  // Use the current weather's fog colour even when the orbit camera zooms out
  // and moves the scene's normal fog range beyond the first row of buildings.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying float haze;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      haze = .08 + .84 * smoothstep(22., 70., instanceMatrix[3].z);`,
      );
    shader.fragmentShader =
      "varying float haze;\n" +
      shader.fragmentShader.replace(
        "#include <fog_fragment>",
        `#include <fog_fragment>
      #ifdef USE_FOG
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze);
      #endif`,
      );
  };
  const noise = (i) => 0.5 + 0.5 * Math.sin(i * 137.713);
  for (let j = 0; j < 3; j++) {
    for (let i = -15; i <= 15; i++) {
      if (Math.abs(i) < 2) continue;
      const seed = i + j * 48,
        x = i * 5.7 + noise(seed),
        z = 43 + j * 13 + noise(seed + 5) * 6;
      const h = 4 + j * 4 + (4 + j * 3) * noise(seed * 2),
        w = 3.5 + noise(seed) * 2.4;
      const wall = [0xffdda9, 0xb2d6cf, 0xfaf0d1, 0xffb695, 0x97bdcd][
        Math.abs(seed) % 5
      ];
      add(unit, wall, x, h / 2, z, w, h, 5);
      add(unit, cream, x, h, z, w + 0.22, 0.35, 5.3);
      add(unit, wall, x + 0.24 * w, h + 0.55, z, w * 0.36, 1.1, 3.2);
      if (!j)
        for (let y = 1.8; y < h - 1; y += 1.86) {
          add(unit, 0x648e98, x, y, z - 2.51, w * 0.83, 0.86, 0.1);
          add(unit, cream, x, y - 0.54, z - 2.68, w * 0.92, 0.17, 0.54);
        }
    }
  }
  for (let i = -38; i <= 38; i++) {
    const x = 2.1 * i;
    if (Math.abs(i) < 2) continue;
    const z = 25 + noise(i) * 8,
      h = 2.7 + noise(4 * i) * 2.7;
    add(pole, 0x945b42, x, h * 0.32, z, 0.36, h * 0.68, 0.36);
    add(
      globe,
      [0x58995b, 0x78b95f, 0x398971][Math.abs(i) % 3],
      x,
      h * 0.8,
      z,
      3.52,
      h * 0.84,
      3.67,
    );
    add(globe, 0x71ae53, x + 0.6, h * 0.87, z - 0.5, 2.31, h * 0.62, 2.71);
    add(
      globe,
      i % 2 ? 0x76ac62 : 0x88b550,
      x,
      0.41,
      23.5 + noise(i),
      3.3,
      1.2 + noise(i),
      2.81,
    );
    if (Math.abs(i) > 3)
      add(
        globe,
        0x478873,
        x,
        2,
        36 + noise(i) * 4,
        5.48,
        4.4 + noise(i) * 4.7,
        5.1,
      );
  }
  // The pedestrian axis disappears between two rows of trees.
  for (let i = -4; i <= 4; i++) {
    add(globe, 0x589384, i * 6, 1, 54 + noise(i) * 3, 10, 5 + noise(i) * 8, 8);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = side * 3.1,
        z = 24 + i * 5.25;
      add(pole, ink, x, 0.64, z, 0.16, 1.28, 0.16);
      add(globe, cream, x, 1.33, z, 0.31, 0.32, 0.31);
      add(globe, 0x529f5f, x + 0.72 * side, 0.33, z + 1.24, 1.56, 1.22, 1.98);
    }
    for (let i = 0; i < 3; i++)
      coconut(add, side * 5.36, 29 + i * 6, 0.91 + 0.12 * i);
  }
  build();
}

function car(color, wagon) {
  const root = new T.Group();
  root.name = "avenue-car";
  const { add, build } = batch(root);
  add(globe, 0x42525b, 0, 0.001, 0, 3.71, 0.012, 1.86);
  add(cushion, ink, 0, 0.39, 0, 3.51, 0.31, 1.54);
  add(cushion, color, 0, 0.71, 0, 3.79, 0.74, 1.72);
  const top = wagon ? 2.95 : 2.42;
  add(cushion, 0x305665, -0.2, 1.24, 0, top, 0.87, 1.52);
  add(cushion, cream, -0.2, 1.64, 0, top - 0.17, 0.14, 1.47);
  for (const s of [-1, 1]) {
    add(cushion, ink, -0.25, 1.32, s * 0.756, 0.1, 0.61, 0.034);
    add(cushion, 0x568491, 0.32, 1.51, s * 0.748, 0.57, 0.055, 0.048);
    add(cushion, color, 0.84, 1.13, s * 0.86, 0.25, 0.15, 0.25);
    add(cushion, cream, -0.58, 0.95, s * 0.86, 0.25, 0.043, 0.025);
    add(cushion, 0xfff5be, 1.86, 0.75, s * 0.53, 0.12, 0.23, 0.37);
    add(cushion, 0xe64a39, -1.86, 0.74, s * 0.54, 0.1, 0.25, 0.36);
    for (const x of [-1.15, 1.15]) {
      add(wheel, 0x233542, x, 0.365, s * 0.78, 0.73, 0.73, 0.27);
      add(wheel, cream, x, 0.365, s * 0.924, 0.41, 0.41, 0.044);
      add(wheel, ink, x, 0.365, s * 0.953, 0.18, 0.18, 0.04);
    }
  }
  add(cushion, ink, 1.886, 0.58, 0, 0.044, 0.14, 0.61);
  add(cushion, cream, -1.89, 0.66, 0, 0.04, 0.16, 0.43);
  build();
  return root;
}

export function avenue(house, land) {
  const root = new T.Group();
  root.name = "palm-avenue";
  land.add(root);
  promenade(root, house);
  skyline(root);
  const spacing = 32;
  const cars = [
    0xff7656, 0x43bbab, 0xffbb3a, 0xf5ead2, 0x68adcf, 0xee9267, 0x91b672,
    0xffbc64, 0x298f93, 0xf9e5a9,
  ].map((color, i) => {
    const sign = i % 2 ? 1 : -1;
    const model = car(color, i % 3 === 1);
    model.rotation.y = sign > 0 ? 0 : Math.PI;
    model.position.z = curb + lane + sign * lane * 0.5;
    root.add(model);
    return {
      model,
      sign,
      start: Math.floor(i / 2) * spacing + (sign > 0 ? 8 : -5),
    };
  });
  // Equal speed within a lane preserves spacing. The wrap occurs beyond the palms.
  const length = (spacing * cars.length) / 2;
  function move(t) {
    for (const { model, sign, start } of cars)
      model.position.x =
        sign *
        (((start + t * (sign > 0 ? 4.65 : 5.24) + length / 2) % length) -
          length / 2);
  }
  move(0);
  return move;
}
