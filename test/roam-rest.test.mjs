import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { coast } from "../public/coast.js";
import { stops, teamScreenSide, teamScreen } from "../public/walk.js";
import { beachVisit, eastSlope } from "../public/bay.js";
import {
  dartFlight,
  dartCenter,
  dartLine,
  scoreImpact,
  dartScore,
} from "../public/darts.js";
import { cues } from "../public/voice.js";
import { reactionPlayer } from "../public/reaction-audio.js";

test("咖啡厅室内靶位可达，淋浴和沙滩之间可直走，水池外仍有边界", () => {
  const scene = new T.Scene();
  const { plan } = coast(scene);
  assert.ok(scene.getObjectByName("cafe-darts"));
  assert.ok(plan.route(stops.cafe, stops.darts).length);
  assert.ok(dartLine.z > -4 && dartCenter.z < 0 && dartCenter.z > -0.5);
  assert.ok(plan.clear(dartLine, { x: dartLine.x, z: -0.85 }));
  const x = eastSlope.x;
  const corner = { x, z: stops.shower.z };
  assert.ok(plan.clear(stops.shower, corner));
  assert.ok(plan.clear(corner, { x, z: -16.6 }));
  assert.ok(!plan.free({ x: x + eastSlope.half, z: -14 }));
  assert.ok(!plan.free({ x: 0, z: -14 }));
});
test("双面屏朝向工位和露台，入口两张沙发独立就座和横躺", () => {
  const { plan, furnish } = coast(new T.Scene());
  furnish(20);
  assert.ok(!plan.free(teamScreen));
  for (const id of ["whiteboard", "activity"]) {
    const target = stops[id];
    assert.equal(teamScreenSide(target), id);
    assert.equal(
      teamScreenSide({ ...target, yaw: target.yaw + Math.PI }),
      undefined,
    );
    assert.ok(plan.free(target));
    assert.equal(beachVisit(() => {}, plan).actions(target).chair, -1);
  }
  const benches = plan.furniture.filter((q) => q.kind === "bench");
  assert.equal(benches.length, 6);
  for (const side of [-1, 1]) {
    const p = { x: side * 4.59, z: 7.8, yaw: 0, pitch: -0.38 };
    assert.equal(teamScreenSide(p), undefined);
    const people = [{ motion: { at: benches.find((q) => q.x * side < 0) } }];
    const visit = beachVisit(
      () => {},
      plan,
      () => people,
    );
    assert.ok(visit.use("e", p));
    assert.equal(visit.seat.x, p.x);
    assert.ok(visit.use("f", p));
    assert.ok(visit.reclined);
    assert.equal(visit.seat.x, p.x);
    people[0].motion.at = benches.find((q) => q.x * side > 0 && q.x !== p.x);
    visit.checkSeat(p);
    assert.ok(!visit.reclined);
    assert.equal(visit.seat.x, p.x);
  }
});
test("抱猫时只就座，不横躺、不拿饮品，让座和起身均保留动物", () => {
  const q = { x: 1, z: 0, yaw: Math.PI, kind: "bench" };
  const p = { x: 1, z: 1, yaw: 0, pitch: -0.3 };
  const actors = [];
  const visit = beachVisit(() => {}, { furniture: [q] }, () => actors);
  visit.pet = { held: true };
  assert.equal(visit.commands(p).e, "抱着坐下");
  assert.ok(visit.use("e", p));
  assert.equal(visit.seat, q);
  assert.equal(visit.commands(p).f, "抚摸");
  assert.ok(!visit.use("space", p));
  assert.ok(!visit.use("f", p));
  assert.ok(!visit.reclined);
  assert.ok(visit.use("e", p));
  assert.equal(p.yaw, 0);
  assert.ok(visit.pet.held);
  assert.ok(visit.use("e", p));
  actors.push({ motion: { at: q } });
  visit.checkSeat(p);
  assert.equal(visit.bed, -1);
  assert.ok(visit.pet.held);
  assert.ok(!visit.use("e", p));
  assert.equal(visit.cup, "counter");
});

test("飞镖内外红心、三倍、双倍、方位、脱靶和蓄力", () => {
  assert.equal(dartScore(0, 0).points, 50);
  assert.equal(dartScore(0, -0.08).points, 25);
  assert.equal(dartScore(0, -0.61).points, 60);
  assert.equal(dartScore(0, -0.61).sector, 20);
  assert.equal(dartScore(0.98, 0).points, 12);
  assert.equal(dartScore(-0.54, 0).points, 11);
  assert.equal(dartScore(0, 0.3).points, 3);
  assert.equal(dartScore(0, 1.001).points, 0);
  const hand = new T.Vector3(dartLine.x, 1.59, dartLine.z + 0.62);
  const ideal = dartFlight(hand, dartCenter, 0.68);
  assert.deepEqual(ideal.sample(0), hand);
  assert.ok(ideal.sample(ideal.duration / 2).y > dartCenter.y);
  assert.ok(ideal.tangent(0).y > 0 && ideal.tangent(ideal.duration).y < 0);
  assert.equal(scoreImpact(ideal.sample(ideal.duration)).points, 50);
  for (const power of [0.35, 1]) {
    const f = dartFlight(hand, dartCenter, power);
    const hit = f.sample(f.duration);
    assert.ok(Math.abs(hit.z - dartCenter.z) < 1e-6);
    assert.equal(hit.y < dartCenter.y, power < 0.68);
  }
});
test("每个可见座位都能从可行走点就座、切换姿势并复位，切换工位布局移除旧座位", () => {
  const { furnish, plan } = coast(new T.Scene());
  const people = [];
  const visit = beachVisit(
    () => {},
    plan,
    () => people,
  );
  for (const size of [6, 20]) {
    furnish(size);
    assert.equal(plan.furniture.filter((s) => s.kind === "desk").length, size);
    for (const [i, q] of plan.furniture.entries()) {
      let pos;
      for (let yaw = 0; yaw < Math.PI * 2 && !pos; yaw += 0.22) {
        for (let d = 0.65; d < 1.68; d += 0.16) {
          const p = {
            x: q.x + d * Math.sin(yaw),
            z: q.z + d * Math.cos(yaw),
            yaw,
            pitch: -0.52,
          };
          if (
            plan.free(p) &&
            visit.actions(p).chair === i + 2 &&
            ["坐下", "躺下"].includes(visit.commands(p).e)
          ) {
            pos = p;
            break;
          }
        }
      }
      assert.ok(pos, JSON.stringify(q));
      const before = { ...pos };
      assert.ok(visit.use("e", pos));
      assert.equal(visit.seat, q);
      const initial = visit.reclined;
      assert.ok(visit.use("f", pos));
      assert.equal(visit.reclined, !initial);
      assert.ok(visit.use("space", pos));
      assert.equal(visit.reclined, initial);
      assert.ok(visit.use("e", pos));
      assert.deepEqual(pos, before);
      people.push({ motion: { goal: q } });
      assert.notEqual(visit.actions(pos).chair, i + 2);
      people.length = 0;
      assert.ok(visit.use("e", pos));
      people.push({ motion: { at: q } });
      visit.checkSeat(pos);
      assert.equal(visit.bed, -1);
      people.length = 0;
    }
  }
  const p = { ...stops.cafe };
  assert.equal(visit.commands(p).e, "拿起咖啡");
  p.pitch = -0.7;
  assert.ok(visit.use("e", p));
  assert.equal(visit.seat.kind, "stool");
  furnish(8);
  visit.checkSeat(p);
  assert.equal(visit.bed, -1);
});
test("失焦和隐藏标签页保留语音与回应，离开页面时再停止", async (t) => {
  const win = new EventTarget(),
    doc = new EventTarget();
  const nodes = {
    voice: { setAttribute() {} },
    recipient: { value: "agent" },
    reactionVolume: { value: 80 },
    reactions: { checked: true },
    reactionSource: { value: "local" },
  };
  const $ = (id) => nodes[id];
  doc.getElementById = $;
  let said = 0,
    played = 0,
    canceled = 0,
    paused = 0;
  win.speechSynthesis = {
    getVoices: () => [{ lang: "zh-CN", localService: true }],
    speak() {
      said++;
    },
    cancel() {
      canceled++;
    },
  };
  for (const [key, value] of Object.entries({
    window: win,
    document: doc,
    SpeechSynthesisUtterance: class {},
    Audio: class {
      play() {
        played++;
      }
      pause() {
        paused++;
      }
    },
  })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    });
    globalThis[key] = value;
  }
  const voice = cues(() => {}),
    player = reactionPlayer($);
  doc.hasFocus = () => true;
  nodes.voice.onclick();
  win.dispatchEvent(new Event("blur"));
  doc.hidden = true;
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(canceled, 0);
  // A new reaction takes over the shared voice channel.
  await player("surprise", { id: "a", characterId: "lan" }, "hug");
  doc.hasFocus = () => false;
  doc.hidden = true;
  win.dispatchEvent(new Event("blur"));
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.deepEqual([said, played, canceled, paused], [1, 1, 1, 0]);
  voice.say("a", "blocked");
  await player("happy", { id: "a", characterId: "lan" }, "cheer");
  assert.deepEqual([said, played, canceled, paused], [2, 2, 2, 1]);
  win.dispatchEvent(new Event("pagehide"));
  assert.deepEqual([canceled, paused], [2, 2]);
});
