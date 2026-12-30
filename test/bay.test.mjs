import { bayMonitor } from "../public/bay-notices.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { coast } from "../public/coast.js";
import { stops, room } from "../public/walk.js";
import {
  approach,
  beachY,
  beachVisit,
  ground,
  lounges,
  slope,
  tables,
} from "../public/bay.js";
import {
  defaultStyle,
  validVisitorStyle,
  validStyle,
  visitorProfile,
  styleKey,
} from "../public/cast.js";

test("玩家有独立、有效的本地形象，不占用同名成员的存储", () => {
  const player = defaultStyle(visitorProfile);
  assert.ok(validVisitorStyle(player));
  assert.ok(!validStyle(player));
  assert.ok(!validVisitorStyle({ ...player, cut: "bun" }));
  assert.ok(validVisitorStyle({ ...player, accessory: "none" }));
  assert.notEqual(styleKey(visitorProfile), styleKey({ ...visitorProfile }));
});
test("两侧躺椅都能沿坡道往返，不穿过泳池、边桌或海面", () => {
  const { plan, furnish } = coast(new T.Scene());
  furnish(20);
  assert.equal(ground(slope.top), 0);
  assert.equal(ground(slope.end), beachY);
  assert.ok(Math.abs(ground((slope.top + slope.end) / 2) - beachY / 2) < 1e-9);
  assert.equal(room({ z: -14 }), "海滨步道");
  assert.equal(room(stops.beach), "潮汐湾沙滩");
  assert.ok(!plan.clear(stops.terrace, { x: 0, z: -17 }));
  assert.ok(!plan.free({ x: 0, z: -27 }));
  for (const [i, bed] of lounges.entries()) {
    assert.ok(!plan.free(bed) && !plan.free(tables[i]));
    const target = approach(bed);
    assert.equal(plan.route(stops.cafe, target).at(-1), target);
    assert.equal(plan.route(target, stops.cafe).at(-1), stops.cafe);
  }
});
test("拿杯、喝咖啡、躺下、在边桌取放和起身共享同一只杯子", () => {
  const sounds = [],
    visit = beachVisit((s) => sounds.push(s)),
    p = { ...stops.cafe };
  assert.equal(visit.cup, "counter");
  assert.ok(!visit.use("e", { ...p, yaw: Math.PI }));
  assert.ok(!visit.use("e", stops.entry));
  assert.ok(visit.use("e", p));
  assert.equal(visit.cup, "hand");
  assert.ok(visit.use("f", p));
  assert.ok(!visit.use("f", p));
  assert.ok(!visit.use("e", p));
  assert.ok(visit.advance(0.675) > 0.99);
  visit.advance(0.7);
  for (const [i, bed] of lounges.entries()) {
    const landing = approach(bed);
    Object.assign(p, landing);
    assert.ok(visit.use("e", p));
    assert.equal(visit.bed, i);
    assert.ok(visit.use("r", p));
    assert.equal(visit.cup, i);
    assert.equal(visit.actions(p).drink, false);
    assert.equal(visit.commands(p).f, "坐起");
    assert.ok(visit.use("f", p));
    assert.equal(visit.reclined, false);
    assert.equal(visit.cup, i);
    assert.ok(visit.use("e", p));
    assert.deepEqual(p, landing);
    assert.equal(visit.actions(stops.cafe).primary, null);
    assert.ok(visit.use("e", p));
    assert.ok(visit.use("r", p));
    assert.ok(visit.use("e", p));
    assert.equal(visit.cup, "hand");
  }
  assert.ok(visit.use("e", stops.cafe));
  assert.equal(visit.cup, "counter");
  assert.deepEqual(sounds, [
    "cup",
    "sip",
    "fabric",
    "cup",
    "fabric",
    "fabric",
    "cup",
    "fabric",
    "cup",
    "fabric",
    "fabric",
    "cup",
    "cup",
  ]);
});
test("海湾消息区分运行成功和任务完成，首次出现、缺页与重连不补报", () => {
  const read = bayMonitor();
  let time = 0;
  const snapshot = (status, work = [], recent = []) => ({
    updatedAt: new Date((time += 1000)).toISOString(),
    agents: [{ id: "a", work }],
    recent,
    issues: status ? [{ id: "i", agentId: "a", status }] : [],
  });
  assert.deepEqual(read(snapshot("done")), []);
  assert.deepEqual(
    read(snapshot("in_review", [{ id: "r", status: "running" }])),
    [],
  );
  const run = read(
    snapshot(
      "in_review",
      [],
      [
        {
          id: "r",
          status: "completed",
          completedAt: new Date(time).toISOString(),
        },
      ],
    ),
  );
  assert.equal(run[0].kind, "success");
  assert.ok(!run[0].done);
  assert.equal(read(snapshot("done"))[0].done, true);
  assert.deepEqual(read(snapshot("done")), []);
  assert.equal(read(snapshot("blocked"))[0].kind, "blocked");
  read(snapshot(null));
  assert.deepEqual(read(snapshot("done")), []);
  read(snapshot("in_review"));
  assert.deepEqual(read(snapshot("done"), true), []);
});
