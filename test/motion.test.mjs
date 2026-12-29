import test from "node:test";
import assert from "node:assert/strict";
import { arrange } from "../public/framing.js";
import {
  motion,
  activity,
  studioLayout,
  participants,
  destination,
  step,
  reserve,
  legPose,
  reaction,
} from "../public/motion.js";
import { createDemoCli, demoMeetings } from "../demo.mjs";

const agents = await createDemoCli()(["agent", "list"]);
agents.forEach((a, i) => (a.squad = String(i % 3)));
const layout = studioLayout(arrange(agents)),
  meetings = demoMeetings(),
  guests = participants(layout, meetings, agents);
const desk = layout.seats[0],
  guest = guests.get(desk.id);
test("只为进行中会议分配座位，重复成员和离线人员不占新座", () => {
  assert.equal(guests.size, 6);
  const empty = participants(
    layout,
    [{ ...meetings[0], status: "done" }],
    agents,
  );
  assert.equal(empty.size, 0);
  const seats = participants(
    layout,
    [...meetings, meetings[0]],
    agents.map((a) => (a.id === desk.id ? { ...a, state: "offline" } : a)),
  );
  assert.equal(seats.has(desk.id), false);
  assert.equal(
    new Set([...seats.values()].map((p) => [p.x, p.z].join())).size,
    seats.size,
  );
});
test("起身、转向、按路程步进，重复快照不重置动作，中断后原路入座", () => {
  const m = motion(desk);
  destination(m, layout, guest);
  for (let i = 0; i < 20; i++) step(m, 0.1);
  assert.equal(m.phase, "walk");
  const before = m.distance;
  destination(m, layout, { ...guest });
  step(m, 0.1);
  assert.ok(Math.abs(m.distance - before - 0.12) < 1e-6);
  destination(m, layout, null);
  for (let i = 0; i < 30; i++) step(m, 0.1);
  assert.equal(m.phase, "desk");
  assert.ok(Math.hypot(m.x - desk.x, m.z - desk.z) < 1e-6);
  destination(m, layout, guest, true);
  assert.equal(m.phase, "meeting");
  destination(m, layout, null, true);
  assert.equal(m.phase, "desk");
});
test("演示成员双向通行不碰撞，路线不穿越桌面", () => {
  const walkers = layout.seats.filter((s) => guests.has(s.id)).map(motion);
  for (const enter of [true, false]) {
    for (const m of walkers)
      destination(m, layout, enter ? guests.get(m.desk.id) : null);
    reserve(walkers);
    for (let i = 0; i < 2400; i++) {
      for (const m of walkers) step(m, 1 / 30);
      for (const [j, m] of walkers.entries()) {
        for (const p of [...layout.islands, ...layout.rooms])
          assert.ok(Math.abs(p.x - m.x) > 2.7 || Math.abs(p.z - m.z) > 0.94);
        for (const n of walkers.slice(j + 1))
          assert.ok(Math.hypot(m.x - n.x, m.z - n.z) > 0.52);
      }
    }
    for (const m of walkers) assert.equal(m.phase, enter ? "meeting" : "desk");
  }
});
test("支撑脚在直线段落地不滑动", () => {
  for (let i = 0; i < 62; i++) {
    const s = i / 100,
      { hip, knee } = legPose(s, 0);
    const reach = 0.36 * (Math.sin(hip) + Math.sin(hip + knee));
    assert.ok(Math.abs(s + reach - 0.31) < 1e-6);
  }
});
test("并发执行优先于阻塞，单独排队不打字", () => {
  const a = { work: [{ queued: true }], blocked: [] };
  assert.equal(activity(a), "waiting");
  a.blocked.push({});
  assert.equal(activity(a), "blocked");
  a.work.push({ status: "running" });
  assert.equal(activity(a), "work");
});
test("完成反馈不打断新工作", () => {
  const event = [{ kind: "success", agentId: "a" }];
  assert.deepEqual(reaction(event, { id: "a", work: [] }, 2), {
    kind: "success",
    start: 2,
  });
  assert.equal(
    reaction(event, { id: "a", work: [{ status: "running" }] }, 2),
    null,
  );
  assert.equal(reaction(event, { id: "b", work: [] }, 2), null);
});
test("走跑双腿在支撑期脚底贴地，摆动时足尖离地", () => {
  for (const jog of [false, true]) {
    const step = jog ? 0.8 : 0.62;
    for (const i of [0, 1]) {
      for (let j = 0; j < 200; j++) {
        const distance = (step * j) / 100;
        const { hip, knee, roll, elevation } = legPose(distance, i, jog);
        const h = 0.36 * (Math.cos(hip) + Math.cos(hip + knee));
        const ankleHeight = elevation - h;
        assert.ok(ankleHeight >= -1e-6);
        if (roll === 0) assert.ok(Math.abs(ankleHeight) < 1e-6);
        else assert.ok(ankleHeight + 0.28 * Math.sin(roll) >= -1e-6);
      }
    }
  }
});
