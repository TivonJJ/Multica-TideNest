import { packScenery } from "./scenery.js";
import { climate } from "./climate.js";
import { wildlife } from "./wildlife.js";
import { avenue } from "./avenue.js";
import { resort } from "./resort.js";
import { beachscape } from "./beach.js";
import { resident, conference } from "./villa-life.js";
import { mountDarts } from "./darts.js";
import { floorPlan, seatPosition, villaCapacity } from "./walk.js";
import { interiors, workIslands } from "./interior.js";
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
export function palm(parent, x, z, k) {
  const p = group(parent, x, 0, z);
  p.scale.setScalar(k);
  p.userData.palm = true;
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
  packScenery(p, { distance: 17 });
}
export function coast(scene, house = new T.Group(), plan = {}) {
  scene.background = new T.Color(0x9fe3ff);
  scene.fog = new T.Fog(0xd5f7ff, 20, 74);
  const sky = new T.SphereGeometry(105, 32, 32);
  const skyColors = [];
  for (let i = 0; i < sky.attributes.position.count; i++) {
    const tint = new T.Color(0xfff3d7).lerp(
      new T.Color(0x6acbff),
      T.MathUtils.smoothstep(sky.attributes.position.getY(i), -6, 37),
    );
    skyColors.push(tint.r, tint.g, tint.b);
  }
  sky.setAttribute("color", new T.Float32BufferAttribute(skyColors, 3));
  scene.add(
    new T.Mesh(
      sky,
      new T.MeshBasicMaterial({
        vertexColors: true,
        fog: false,
        side: T.BackSide,
        depthWrite: false,
      }),
    ),
  );
  const hemi = new T.HemisphereLight(0xfdf7ef, 0xfbd4b3, 1.57);
  scene.add(hemi);
  const sun = new T.DirectionalLight(0xfff0d2, 1.83);
  sun.position.set(-13, 23, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4;
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.00022;
  Object.assign(sun.shadow.camera, {
    left: -32,
    right: 29,
    top: 27,
    bottom: -22,
    near: 0.5,
    far: 60,
  });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  const fill = new T.DirectionalLight(0xc8efff, 1.2);
  fill.position.set(3, 4, -7);
  scene.add(fill);
  const ocean = new T.PlaneGeometry(220, 190, 80, 160);
  ocean.rotateX(-Math.PI / 2);
  const pos = ocean.attributes.position;
  const tints = [];
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const c = new T.Color(0x72dfca).lerp(
      new T.Color(0x087ca9),
      T.MathUtils.smoothstep(
        Math.max(Math.abs(z), Math.abs(pos.getX(i)) - 2),
        22,
        42,
      ),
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
  const ripples = group(scene, 0, 0, 0),
    boats = [];
  for (let i = 0; i < 255; i++) {
    const x = Math.sin(i * 127.1) * 24,
      z = -26.5 - ((i * 3.81) % 17);
    oval(
      ripples,
      i % 3 === 0 ? 0xaffaf6 : 0x69d9df,
      x,
      -0.64,
      z,
      0.11 + (i % 13) * 0.101,
      0.012,
      0.053,
    );
  }
  packScenery(ripples, { small: true });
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
    [-10.9, -32],
    [9.9, -33],
    [1.92, -37.94],
    [-34, -35],
  ]) {
    const boat = group(scene, x, -0.52, z);
    boats.push(boat);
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
  for (const s of [-1, 1]) {
    if (s > 0) palm(land, s * 17.94, -5.9, 2.18);
    palm(land, s * 17.91, 4.62, 1.72);
    palm(land, s < 0 ? -10.36 : 12, s < 0 ? -13.5 : -12.28, 1.43);
  }
  const deck = group(scene, 0, 0, 0);
  soft(deck, cream, 0, -0.319, -0.15, 30.73, 0.54, 18.44);
  for (let i = -21; i <= 21; i++)
    box(
      deck,
      i % 3 ? 0xdca974 : 0xe2b386,
      0,
      -0.093,
      i * 0.418,
      30.66,
      0.184,
      0.417,
    );
  packScenery(deck);
  scene.add(house);
  const traffic = avenue(house, land);
  const water = resort(house, land);
  const creatures = wildlife(land, Math.random, plan);
  creatures(0);
  const waves = beachscape(house, land, palm);
  pavilion(house);
  mountDarts(house);
  const lounge = group(house, -5.04, 0, 2.25);
  // Sofa and coffee counter
  soft(lounge, 0xe9ce99, -6.15, 0.01, 1.45, 4.83, 0.018, 4.12);
  // Match the seated rig's contact plane. Keep the shins clear of the base.
  soft(lounge, green, -7.68, 0.18, 1.43, 1.39, 0.27, 3.8);
  soft(lounge, green, -8.24, 0.67, 1.43, 0.36, 1.08, 3.81);
  for (let i = -1; i <= 1; i++) {
    const cushion = soft(
      lounge,
      0xffe8be,
      -7.51,
      0.37,
      1.43 + i * 1.21,
      1.22,
      0.16,
      1.17,
    );
    cushion.name = "sofa-seat";
    cushion.userData.restSeat = {
      kind: "sofa",
      height: 0.45,
      yaw: -Math.PI / 2,
    };
    soft(
      lounge,
      i ? gold : green,
      -7.82,
      0.786,
      1.43 + i * 1.21,
      0.42,
      0.68,
      0.78,
    ).rotation.z = 0.25;
  }
  for (const z of [-0.46, 3.35])
    soft(lounge, green, -7.6, 0.47, z, 1.49, 0.62, 0.29);
  cylinder(lounge, oak, -5.42, 0.34, 1.4, 0.72, 0.67);
  cylinder(lounge, cream, -5.42, 0.69, 1.4, 1.66, 0.09);
  cylinder(lounge, cream, -5.48, 0.84, 1.4, 0.23, 0.25);
  oval(lounge, green, -5.48, 1.04, 1.4, 0.51, 0.38, 0.5);
  const cafe = group(house, -4.62, 0, -3.65);
  soft(cafe, oak, -6.14, 0.59, -1.98, 4, 1.18, 1.1);
  soft(cafe, cream, -6.14, 1.23, -1.98, 4.15, 0.13, 1.16);
  soft(cafe, 0x335453, -7.43, 1.65, -1.95, 0.73, 0.76, 0.68);
  for (let i = -1; i <= 1; i++) {
    cylinder(cafe, cream, -6.17 + i * 0.95, 0.44, -0.97, 0.09, 0.88);
    cylinder(
      cafe,
      gold,
      -6.17 + i * 0.95,
      0.87,
      -0.97,
      0.61,
      0.16,
    ).userData.restSeat = { kind: "stool", height: 0.95, yaw: 0 };
  }
  const meeting = group(house, 4.94, 0, -4.55);
  soft(meeting, 0xa3c8b2, 6.1, 0.01, 0.43, 5.1, 0.02, 5.1);
  cylinder(meeting, oak, 6.1, 0.47, 0.43, 0.67, 0.94);
  cylinder(meeting, cream, 6.1, 0.95, 0.43, 3.38, 0.155, 2.08);
  const chairs = new Map();
  for (const place of conference) {
    const chair = group(house, place.x, 0, place.z);
    chair.userData.solid = true;
    chair.userData.restSeat = {
      kind: "conference",
      height: 0.485,
      yaw: place.yaw,
    };
    chair.rotation.y = place.yaw;
    soft(chair, green, 0, 0.39, 0, 0.83, 0.19, 0.82);
    soft(chair, green, 0, 0.72, 0.34, 0.84, 0.8, 0.17);
    cylinder(chair, oak, 0, 0.17, 0, 0.23, 0.34);
    chairs.set(place, chair);
  }
  function swivelChairs(actors) {
    for (const [place, chair] of chairs) chair.rotation.y = place.yaw;
    for (const v of actors) {
      const m = v.motion;
      const chair = chairs.get(m.at);
      if (chair) chair.rotation.y = m.at.yaw + (v.turn ?? 0);
    }
  }
  const rooms = interiors(house);
  const islands = workIslands(house);
  let seats = -1;
  function furnish(count) {
    const n = Math.min(count, villaCapacity);
    if (n === seats) return false;
    seats = n;
    islands(n);
    swivelChairs([]);
    house.updateWorldMatrix(true, true);
    const footprints = [];
    function collect(obj) {
      if (!obj.visible || obj.userData.decor) return;
      if (obj.isMesh || obj.userData.solid) {
        const bounds = new T.Box3().setFromObject(obj);
        if (bounds.max.y > 0.12 && bounds.min.y < 2.05) footprints.push(bounds);
      } else obj.children.forEach(collect);
    }
    collect(house);
    const furniture = [];
    house.traverseVisible((obj) => {
      if (!obj.userData.restSeat) return;
      const { x, z } = obj.getWorldPosition(new T.Vector3());
      furniture.push({ x, z, ...obj.userData.restSeat });
    });
    for (let i = 0; i < n; i++) {
      const { x, z } = seatPosition(i);
      furniture.push({
        x,
        z,
        yaw: (Math.sign(x) * Math.PI) / 2,
        kind: "desk",
        height: 0.485,
      });
    }
    Object.assign(plan, floorPlan(footprints, n), { furniture });
    return true;
  }
  furnish(6);
  const palms = [];
  land.traverse((o) => {
    if (o.userData.palm) palms.push(o);
  });
  const climateModel = climate({ scene, sky, sun, hemi, fill, sea, palms });
  climateModel.set("day", "clear");
  function update(t, position, walkers) {
    climateModel.tick(t);
    const swell = climateModel.storm ? 2 : 1;
    waves(t * swell);
    sea.position.y = -0.64 + (swell - 1) * Math.sin(t * 1.8) * 0.044;
    creatures(t || 6, position);
    water(t);
    traffic(t);
    rooms.update(t, position, walkers);
    ripples.position.x = Math.sin(t * 0.43) * 0.31;
    boats.forEach((boat, i) => {
      boat.position.y = -0.52 + Math.sin(t * 1.45 + i) * 0.043 * swell;
      boat.rotation.z = Math.sin(t * 0.83 + i) * 0.048;
    });
  }
  return {
    climateModel,
    house,
    plan,
    furnish,
    swivelChairs,
    update,
    report: rooms.report,
    play: rooms.play,
  };
}
export function seated(p, a, index, style) {
  const { x, z } = seatPosition(index);
  const station = group(p, x, 0, z);
  station.rotation.y = (Math.sign(x) * Math.PI) / 2;
  const v = workstation(station, { id: a.id, x: 0, z: 0, side: 1 }, style);
  // Chairs and monitors stay in the station. The body moves in villa space.
  p.add(v.body);
  v.motion = resident(index);
  const cup = group(v.limbs[0].wrist, 0.09, -0.043, -0.038);
  cylinder(cup, cream, 0, 0, 0, 0.14, 0.164);
  cylinder(cup, 0x714537, 0, 0.082, 0, 0.118, 0.007);
  v.cup = cup;
  cup.visible = false;
  return v;
}
