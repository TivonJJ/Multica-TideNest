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
  scene.add(new T.HemisphereLight(0xfff6ef, 0xffdabe, 1.91));
  const sun = new T.DirectionalLight(0xfff0d2, 2.08);
  sun.position.set(-7, 13, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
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
  const sea = box(scene, 0x24baca, 0, -0.81, -30, 200, 0.3, 160);
  sea.receiveShadow = false;
  for (let i = 0; i < 135; i++) {
    const x = Math.sin(i * 127.1) * 27,
      z = -9 - ((i * 3.81) % 26);
    oval(
      scene,
      i % 3 === 0 ? 0xaffaf6 : 0x69d9df,
      x,
      -0.655,
      z,
      0.39 + (i % 4),
      0.015,
      0.092,
    );
  }
  for (let i = 0; i < 8; i++) {
    const cloud = group(
      scene,
      (i - 4) * 10,
      3.6 + ((i * 7) % 4),
      -29 - ((i * 3) % 7),
    );
    for (let j = -2; j <= 2; j++)
      oval(cloud, 0xfffdf7, j * 1.07, 0, 0, 2.95, 2.1 - 0.71 * Math.abs(j), 2);
  }
  for (const [x, z] of [
    [-7, -15],
    [6, -21],
    [1, -31],
  ]) {
    const boat = group(scene, x, -0.52, z);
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
  oval(land, 0xffdea0, 0, -0.82, 0, 34, 1.4, 22);
  for (const s of [-1, 1]) {
    palm(land, s * 11, -3, 1.42);
    palm(land, s * 10, 3, 1.12);
    palm(land, s * 4, -7, 0.94);
  }
  const deck = group(scene, 0, 0, 0);
  for (let i = -9; i < 10; i++)
    box(deck, i % 3 ? oak : 0xe9bd85, 0, -0.12, i * 0.59, 18.2, 0.238, 0.582);
  const house = group(scene, 0, 0, 0);
  for (const s of [-1, 1]) {
    for (const z of [-4, 4])
      for (const x of [3.38, 8.88])
        soft(house, cream, s * x, 1.87, z, 0.24, 3.74, 0.24);
    soft(house, cream, s * 8.9, 1.73, 0, 0.18, 3.46, 8.12);
    soft(house, cream, s * 6.18, 1.7, -4, 5.49, 3.4, 0.22);
    for (let i = -6; i <= 6; i++)
      box(house, oak, s * 6.18 + i * 0.4, 1.67, -3.84, 0.21, 3.34, 0.09);
    soft(house, cream, s * 6.16, 3.49, -4, 5.74, 0.32, 0.49);
    soft(house, cream, s * 8.88, 3.49, 0, 0.41, 0.35, 8.4);
    for (let i = 0; i < 4; i++)
      box(house, oak, s * (8.6 - i * 1.53), 3.46, -2.77, 0.104, 0.137, 2.37);
    plant(house, s * 3.43, 3.29);
    plant(house, s * 8.14, -3.23);
  }
  // Curved beams mark the glazing above the sea-facing opening.
  for (const z of [-4, -3.08, -2.16]) {
    const arch = new T.TorusGeometry(1, 0.054, 10, 48, Math.PI);
    mesh(house, arch, z === -4 ? cream : oak, 0, 3.43, z, 3.44, 0.87, 2);
  }
  for (let i = -3; i <= 3; i++)
    box(
      house,
      oak,
      i * 0.93,
      3.43 + 0.87 * Math.sqrt(1 - ((i * 0.93) / 3.44) ** 2),
      -3.08,
      0.093,
      0.081,
      1.94,
    );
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
  for (const z of [-2.49, 2.49]) {
    const pane = box(house, cream, 3.4, 1.71, z, 0.045, 3.42, 3);
    pane.material = glass;
    pane.castShadow = false;
    box(house, oak, 3.4, 1.71, z - Math.sign(z) * 1.5, 0.082, 3.42, 0.083);
  }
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
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) plant(house, sign * (6.15 + i * 1.12), 4.91);
    soft(house, cream, sign * 6.98, 0.28, 4.91, 3.94, 0.53, 0.71);
    for (let i = 0; i < 5; i++) {
      oval(
        house,
        i % 2 ? gold : 0xef8254,
        sign * (5.56 + i * 0.62),
        1,
        5.13,
        0.31,
        0.318,
        0.31,
      );
    }
    plant(house, sign * 4.14, -3.43);
  }
  for (const z of [5.84, 6.36, 6.88])
    soft(house, oak, 0, -0.14 - (z - 5.84) * 0.18, z, 7.41, 0.21, 0.62);
  const stage = group(scene, 0, 0, 0);
  cylinder(stage, cream, 0, -0.1, -0.03, 2.12, 0.202);
  cylinder(stage, green, 0, -0.136, -0.03, 2.17, 0.061);
  for (const s of [-1, 1]) plant(stage, s * 1.93, -1.2);
  return { house, stage, land };
}
export function seated(p, a, index, style) {
  const s = index < 3 ? -1 : 1;
  const station = group(p, 2.88 * s, 0, (index % 3) * 1.72 - 1.72);
  station.rotation.y = (s * Math.PI) / 2;
  return workstation(station, { id: a.id, x: 0, z: 0, side: 1 }, style);
}
