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
// Only the beds and the central screen need footprints. Group their foliage
// into a few solid spans, keeping a walkable lane on each side of the screen.
function garden(add, house) {
  function solid(x, z, w, d) {
    const blocker = new T.Group();
    blocker.userData.solid = true;
    const bounds = new T.Mesh(unit);
    bounds.visible = false;
    bounds.position.set(x, 0.95, z);
    bounds.scale.set(w, 1.9, d);
    blocker.add(bounds);
    house.add(blocker);
  }
  const wood = 0xb87340,
    honey = 0xe6ac64;
  const start = 10.3,
    end = curb - 4.1;
  const mid = (start + end) / 2;
  // Sandstone paving with a double brass border, framed by flowering hedges.
  add(unit, 0xd6af78, 0, -0.046, 14.19, 7.42, 0.082, 10.4);
  for (let i = -2; i <= 2; i++)
    for (let j = 0; j < 10; j++)
      add(
        unit,
        (i + j) % 3 ? 0xffe1b1 : 0xf9d8a4,
        1.4 * i,
        0,
        9.52 + j * 1.04,
        1.38,
        0.024,
        1.02,
      );
  solid(0, mid, 2.68, 1.43);
  add(cushion, cream, 0, 0.24, mid, 2.67, 0.48, 1.41);
  add(cushion, 0x175d54, 0, 1.32, mid, 2.32, 2.1, 0.33);
  for (let i = -7; i <= 7; i++)
    add(unit, i % 2 ? wood : honey, i * 0.16, 1.33, mid, 0.113, 2.12, 0.42);
  add(cushion, cream, 0, 2.43, mid, 2.6, 0.16, 0.61);
  // A garden nameplate faces each approach without exposing a task screen.
  if (typeof document !== "undefined") {
    const texture = document.createElement("canvas");
    texture.width = 768;
    texture.height = 212;
    const c = texture.getContext("2d");
    c.fillStyle = "#13564f";
    c.fillRect(0, 0, 768, 212);
    c.strokeStyle = "#eabe78";
    c.lineWidth = 5;
    c.strokeRect(13, 13, 742, 186);
    c.font = "800 128px system-ui";
    c.fillStyle = "#fff0ca";
    c.textAlign = "center";
    c.fillText(
      document.querySelector(".wordmark")?.textContent.trim() || "TideNest",
      384,
      152,
      680,
    );
    const map = new T.CanvasTexture(texture);
    map.colorSpace = T.SRGBColorSpace;
    const plaque = new T.Mesh(
      new T.PlaneGeometry(2.21, 0.61),
      new T.MeshBasicMaterial({ map }),
    );
    for (const side of [-1, 1]) {
      const face = plaque.clone();
      face.position.set(0, 1.66, mid + side * 0.219);
      face.rotation.y = side === 1 ? 0 : Math.PI;
      face.userData.decor = true;
      house.add(face);
    }
  }
  for (const side of [-1, 1]) {
    for (let i = -4; i <= 4; i++) {
      add(
        globe,
        i % 2 ? 0x4d993e : 0x29836c,
        i * 0.256,
        0.58,
        mid + side * 0.44,
        0.54,
        0.51 + 0.2 * Math.cos(i),
        0.55,
      );
      add(
        globe,
        i % 2 ? 0xff9e3e : 0xffda72,
        i * 0.245,
        0.86,
        mid + side * 0.48,
        0.16,
        0.15,
        0.16,
      );
    }
    const x = side * 3.25;
    solid(side * 6.53, mid + 0.3, 6.82, 10);
    solid(side * 7.9, curb - 1.7, 1.59, 1.59);
    add(unit, wood, x, 3.17, mid, 0.24, 0.28, 9.32);
    add(unit, honey, x, 3.35, mid, 0.34, 0.11, 9.47);
    add(unit, 0xba7846, side * 2.86, 0.018, mid, 0.048, 0.015, 9.64);
    add(unit, 0xba7846, side * 2.98, 0.018, mid, 0.02, 0.015, 9.64);
    for (let i = 0; i <= 3; i++) {
      const z = start + (i * (end - start)) / 3;
      add(cushion, cream, x, 1.6, z, 0.32, 3.2, 0.32);
      add(cushion, wood, x, 0.34, z, 0.49, 0.69, 0.49);
      add(cushion, honey, x, 2.89, z, 0.46, 0.28, 0.48);
      add(pole, ink, x - side * 0.38, 2.88, z, 0.049, 0.65, 0.049);
      add(globe, 0xffecab, x - side * 0.38, 2.5, z, 0.34, 0.37, 0.34);
      add(unit, wood, x * 0.5, 3.17, z, 3.98, 0.21, 0.24);
    }
    // High, staggered screens shield desks, lower borders face the path.
    for (let i = 0; i < 2; i++) {
      const z = i ? 16.5 : 12.3,
        center = side * (i ? 9.5 : 7.1);
      add(cushion, 0x287759, center, 1.04, z, 7.2, 2.24, 0.48);
      for (let j = -12; j <= 12; j++)
        add(
          unit,
          j % 2 ? wood : honey,
          center + j * 0.29,
          1.14,
          z,
          0.135,
          2.32,
          0.58,
          0.27 * side,
        );
    }
    for (let i = 0; i < 14; i++) {
      const z = 10.48 + i * 0.628;
      add(
        globe,
        i % 3 ? 0x488f50 : 0x6faa49,
        side * 3.89,
        0.59,
        z,
        1.35,
        1.41 + 0.19 * Math.sin(i),
        1.29,
      );
      add(
        globe,
        i % 2 ? 0xff9c46 : 0xffdf83,
        side * 3.58,
        1.16 + 0.12 * Math.sin(i),
        z,
        0.23,
        0.26,
        0.21,
      );
    }
    for (let j = 0; j < 24; j++) {
      const x = side * (4.29 + j * 0.71);
      const h = 1.41 + 0.35 * Math.cos(j * 2.1);
      add(globe, j % 3 ? 0x368561 : 0x6fab53, x, h * 0.4, 11.46, 1.65, h, 1.9);
      add(
        globe,
        j % 2 ? 0x37885b : 0x519f52,
        x,
        h * 0.57,
        17.22,
        1.72,
        h + 1.08,
        2.22,
      );
    }
    // Continue the gardens beyond the playable strip so neither road shoulder
    // looks like a pier. Leave the west inlet open for fishing.
    for (let j = 0; j < 44; j++) {
      const x = side * (4 + j * 1.63);
      add(
        globe,
        j % 2 ? 0x8abb52 : 0x59a755,
        x,
        0.52,
        19.05 + 0.15 * Math.sin(j),
        2.68,
        1.46,
        1.27,
      );
      add(
        globe,
        j % 2 ? 0x489966 : 0x80bb50,
        x,
        0.46,
        farCurb + 2.84,
        2.55,
        1.43,
        1.31,
      );
      if (j % 4 === 0)
        coconut(
          add,
          x + side * 1.82,
          14.25 + Math.sin(j),
          1.14 + 0.18 * Math.sin(j * 5),
        );
      if (j < 9) continue;
      const west = side < 0 && Math.abs(x) < 44;
      const z = west ? 6.66 : -6.1 + 1.83 * Math.sin(j * 2.6);
      if (j % 3 === 1) coconut(add, x, z, 1.2 + 0.3 * Math.cos(j));
      add(
        globe,
        j % 3 ? 0x5c9f52 : 0x458c5e,
        x,
        0.76,
        z + 1.8,
        4.42,
        2.85 + Math.sin(j),
        4.1,
      );
      add(globe, 0x83b955, x + 0.36, 0.39, z - 0.4, 3.47, 1.62, 2.55);
    }
  }
  for (let i = 0; i <= 26; i++) {
    const z = start - 0.3 + (i * (end - start + 0.6)) / 26;
    add(unit, i % 3 ? 0xd99957 : 0xe6ac64, 0, 3.41, z, 7.42, 0.12, 0.135);
  }
}

function promenade(parent, house) {
  const { add, build } = batch(parent);
  // Finish the mainland behind the beach mesh. Keep both sidewalks aligned with the road.
  add(unit, 0x9bc969, 0, -0.49, 54, 190, 0.9, 88);
  add(unit, 0xf7d8ac, 0, -0.1, curb - 1.75, 190, 0.18, 3.45);
  add(unit, 0x566a73, 0, -0.08, curb + lane, 190, 0.14, lane * 2);
  add(unit, 0xf2ddba, 0, -0.11, farCurb + 1.54, 190, 0.22, 3.08);
  add(unit, 0xe9cb9c, 0, -0.06, farCurb + 20, 4.5, 0.09, 34);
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
      for (const z of [curb - 1.7, farCurb + 1.58]) {
        const near = z < curb;
        const k = near && !i ? 1.16 : 1.18 + 0.24 * Math.cos(x * 5 + z);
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
    for (let i = 0; i < 12; i++) {
      add(
        unit,
        0xffe8c5,
        s * (0.92 + i * 1.84),
        0,
        curb - 0.94,
        1.81,
        0.017,
        1.68,
      );
      add(
        unit,
        0xffe8c5,
        s * (0.92 + i * 1.84),
        0,
        curb - 2.67,
        1.81,
        0.016,
        1.73,
      );
    }
  }
  garden(add, house);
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
  const city = new T.Group();
  city.position.z = farCurb - 19.35;
  root.add(city);
  skyline(city);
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
