import { floorPlan, seatPosition } from "./walk.js";
import { pavilion } from "./pavilion.js";
import * as T from "three";
import { shapes, workstation } from "./island.js";
const { box, soft, oval, group, plant, mesh, round } = shapes;
const oak = 0xe2ad72,
  cream = 0xfff3dd,
  green = 0x64b8a9,
  gold = 0xffaf43;
const cylinder = (p, c, x, y, z, w, h, d = w) =>
  mesh(p, round, c, x, y, z, w, h, d);
function palm(parent, x, z, k) {
  const p = group(parent, x, 0, z);
  p.scale.setScalar(k);
  for (let i = 0; i < 12; i++)
    cylinder(
      p,
      i % 2 ? 0xa16943 : 0xb78054,
      0,
      i * 0.28,
      0,
      0.38 - 0.009 * i,
      0.29,
    );
  for (let i = 0; i < 12; i++) {
    const g = group(p, 0, 3.31, 0);
    g.rotation.y = i * 2.4;
    g.rotation.z = i % 2 ? 0.15 : -0.27;
    for (let j = 0; j < 5; j++) {
      const leaf = oval(
        g,
        [0x2e9068, 0x62ac53, 0x96c94e][i % 3],
        0.27 + j * 0.39,
        0.26 - 0.06 * (j - 1.6) ** 2,
        0,
        0.84,
        0.115,
        0.71 - 0.095 * j,
      );
      leaf.rotation.z = 0.29 - 0.26 * j;
    }
  }
}
export function coast(scene) {
  scene.background = new T.Color(0x9fe3ff);
  scene.fog = new T.Fog(0xd5f7ff, 20, 74);
  scene.add(new T.HemisphereLight(0xfdf7ef, 0xfbd4b3, 1.57));
  const sun = new T.DirectionalLight(0xfff0d2, 1.83);
  sun.position.set(-8, 13, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4;
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.00022;
  Object.assign(sun.shadow.camera, {
    left: -14,
    right: 14,
    top: 12,
    bottom: -12,
    near: 0.5,
    far: 45,
  });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  const fill = new T.DirectionalLight(0xc8efff, 1.2);
  fill.position.set(3, 4, -7);
  scene.add(fill);
  const ocean = new T.PlaneGeometry(220, 190, 8, 160);
  ocean.rotateX(-Math.PI / 2);
  const pos = ocean.attributes.position;
  const tints = [];
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const c = new T.Color(0x72dfca).lerp(
      new T.Color(0x087ca9),
      T.MathUtils.smoothstep(-z, 9, 25),
    );
    tints.push(c.r, c.g, c.b);
  }
  ocean.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
  const sea = new T.Mesh(
    ocean,
    new T.MeshBasicMaterial({ vertexColors: true }),
  );
  sea.position.y = -0.64;
  scene.add(sea);
  for (let i = 0; i < 255; i++) {
    const x = Math.sin(i * 127.1) * 24,
      z = -9 - ((i * 3.81) % 20);
    oval(
      scene,
      i % 3 === 0 ? 0xaffaf6 : 0x69d9df,
      x,
      -0.64,
      z,
      0.11 + (i % 13) * 0.101,
      0.012,
      0.053,
    );
  }
  for (let i = 0; i < 8; i++) {
    const cloud = group(
      scene,
      (i - 4) * 10,
      3.6 + ((i * 7) % 4),
      -49 - ((i * 3) % 7),
    );
    for (let j = -2; j <= 2; j++)
      oval(cloud, 0xfffdf7, j * 1.07, 0, 0, 2.95, 2.1 - 0.71 * Math.abs(j), 2);
  }
  for (const [x, z] of [
    [-12.9, -23],
    [13.2, -24],
    [0.34, -12.48],
  ]) {
    const boat = group(scene, x, -0.52, z);
    if (Math.abs(x) < 1) boat.scale.setScalar(0.91);
    oval(boat, 0x39291d, 0, 0.104, 0, 1.942, 0.176, 0.68);
    oval(boat, 0x81edd9, 0, -0.104, 0, 2.67, 0.011, 0.96);
    oval(boat, cream, 0, 0, 0, 2.1, 0.43, 0.76);
    cylinder(boat, oak, 0, 1, 0, 0.06, 2.5);
    for (const s of [-1, 1]) {
      const geo = new T.BufferGeometry();
      geo.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [0, 0.28, 0, s * 0.93, 0.28, 0, 0, s > 0 ? 2.22 : 1.79, 0],
          3,
        ),
      );
      geo.computeVertexNormals();
      const sail = new T.Mesh(
        geo,
        new T.MeshStandardMaterial({
          color: s > 0 ? cream : gold,
          side: T.DoubleSide,
        }),
      );
      boat.add(sail);
    }
  }
  const land = group(scene, 0, 0, 0);
  for (let i = 0; i < 4; i++) {
    const edge = oval(
      land,
      i % 2 ? 0x82efd6 : 0xfaffef,
      0,
      -0.665 - i * 0.002,
      0,
      37 + i * 0.64,
      0.084,
      20.05 + i * 0.57,
    );
    edge.rotation.y = 0.032 * i;
  }
  oval(land, 0xf5cc90, 0, -1.067, 0, 44, 1.4, 25);
  for (const s of [-1, 1]) {
    palm(land, s * 12.14, -4.2, 1.89);
    palm(land, s * 11.71, 3.12, 1.55);
    palm(land, s * 4.67, -7.3, 1.16);
  }
  const deck = group(scene, 0, 0, 0);
  soft(deck, cream, 0, -0.319, -0.15, 21.43, 0.54, 11.51);
  for (let i = -18; i <= 13; i++)
    box(
      deck,
      i % 3 ? 0xdca974 : 0xe2b386,
      0,
      -0.093,
      i * 0.418,
      21.35,
      0.184,
      0.412,
    );
  const house = group(scene, 0, 0, 0);
  pavilion(house);
  soft(house, 0xf5dcaf, 0, 0.009, 0.27, 1.88, 0.017, 7.37);
  // Sofa and coffee counter
  soft(house, 0xe9ce99, -6.15, 0.01, 1.45, 4.83, 0.018, 4.12);
  soft(house, green, -7.61, 0.41, 1.43, 1.57, 0.68, 3.8);
  soft(house, green, -8.24, 0.89, 1.43, 0.36, 1.13, 3.81);
  for (let i = -1; i <= 1; i++) {
    soft(house, 0xffe8be, -7.51, 0.75, 1.43 + i * 1.21, 1.22, 0.26, 1.17);
    soft(
      house,
      i ? gold : green,
      -7.82,
      1.139,
      1.43 + i * 1.21,
      0.42,
      0.68,
      0.78,
    ).rotation.z = 0.25;
  }
  for (const z of [-0.46, 3.35])
    soft(house, green, -7.6, 0.68, z, 1.49, 0.76, 0.29);
  cylinder(house, oak, -5.42, 0.34, 1.4, 0.72, 0.67);
  cylinder(house, cream, -5.42, 0.69, 1.4, 1.66, 0.09);
  cylinder(house, cream, -5.48, 0.84, 1.4, 0.23, 0.25);
  oval(house, green, -5.48, 1.04, 1.4, 0.51, 0.38, 0.5);
  soft(house, oak, -6.14, 0.59, -1.98, 4, 1.18, 1.1);
  soft(house, cream, -6.14, 1.23, -1.98, 4.15, 0.13, 1.16);
  soft(house, 0x335453, -7.43, 1.65, -1.95, 0.73, 0.76, 0.68);
  for (let i = -1; i <= 1; i++) {
    cylinder(house, cream, -6.17 + i * 0.95, 0.44, -0.97, 0.09, 0.88);
    cylinder(house, gold, -6.17 + i * 0.95, 0.87, -0.97, 0.61, 0.16);
  }
  // Conference room with a clear doorway and screen, placeholder graphics only.
  const glass = new T.MeshPhysicalMaterial({
    color: 0x91e5f9,
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
  });
  // The entry-side opening is in line with the aisle behind both desk rows.
  function partition(x, z, width, depth) {
    const pane = box(house, cream, x, 1.71, z, width, 3.42, depth);
    pane.material = glass;
    pane.castShadow = false;
    for (const y of [0.055, 3.39])
      box(house, oak, x, y, z, width + 0.025, 0.09, depth + 0.025);
    for (const y of [1.06, 1.15])
      box(house, cream, x, y, z, width + 0.008, 0.024, depth + 0.008);
  }
  for (const [a, b] of [
    [-4.69, 2.4],
    [4.1, 4.7],
  ]) {
    partition(3.88, (a + b) / 2, 0.045, b - a);
    for (const z of [a, b]) box(house, oak, 3.88, 1.71, z, 0.085, 3.42, 0.085);
  }
  partition(6.63, 4.7, 5.5, 0.045);
  soft(house, 0x355262, 6.11, 2.04, -3.72, 3.88, 2, 0.14);
  soft(house, 0x96e5d5, 6.11, 2.04, -3.633, 3.66, 1.78, 0.04);
  for (let i = 0; i < 5; i++)
    soft(
      house,
      i === 4 ? gold : cream,
      5.1 + i * 0.51,
      1.56 + i * 0.09,
      -3.59,
      0.34,
      0.46 + i * 0.18,
      0.025,
    );
  soft(house, 0xa3c8b2, 6.1, 0.01, 0.43, 5.1, 0.02, 5.1);
  cylinder(house, oak, 6.1, 0.47, 0.43, 0.67, 0.94);
  cylinder(house, cream, 6.1, 0.95, 0.43, 3.38, 0.155, 2.08);
  for (const s of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      soft(
        house,
        green,
        6.1 + i * 1.22,
        0.54,
        0.43 + s * 1.34,
        0.83,
        0.22,
        0.82,
      );
      soft(
        house,
        green,
        6.1 + i * 1.22,
        0.85,
        0.43 + s * 1.68,
        0.84,
        0.89,
        0.2,
      );
      cylinder(house, oak, 6.1 + i * 1.22, 0.27, 0.43 + s * 1.34, 0.23, 0.54);
    }
    const desk = group(house, 2 * s, 0, 0);
    soft(desk, 0xf6d5a4, 0, 0.7, 0, 1.14, 0.08, 5.27);
    for (const z of [-2.4, 2.4]) soft(desk, cream, 0, 0.35, z, 0.76, 0.7, 0.12);
  }
  // Read the actual geometry once, including glass, posts, chairs and loungers.
  house.updateWorldMatrix(true, true);
  const footprints = [];
  house.traverse((obj) => {
    if (!obj.isMesh) return;
    const bounds = new T.Box3().setFromObject(obj);
    if (bounds.max.y > 0.12 && bounds.min.y < 2.05) footprints.push(bounds);
  });
  return { house, plan: floorPlan(footprints) };
}
export function seated(p, a, index, style) {
  const { x, z } = seatPosition(index);
  const station = group(p, x, 0, z);
  station.rotation.y = (Math.sign(x) * Math.PI) / 2;
  return workstation(station, { id: a.id, x: 0, z: 0, side: 1 }, style);
}
