import test from "node:test";
import assert from "node:assert/strict";
import { arrange, frame, shots } from "../public/framing.js";
import { PerspectiveCamera, Vector3 } from "three";

const agents = Array.from({ length: 28 }, (_, i) => ({
  id: String(i),
  squad: String(i % 3),
}));
test("每岛六席，状态和输入顺序不影响工位", () => {
  const layout = arrange(agents);
  assert.equal(layout.islands.length, 5);
  assert.equal(new Set(layout.seats.map((s) => [s.x, s.z].join())).size, 28);
  assert.deepEqual(
    arrange([...agents].reverse().map((a) => ({ ...a, state: "working" }))),
    layout,
  );
  assert.equal(arrange(agents.slice(0, 6)).islands.length, 1);
});
test("全景和小组构图覆盖全部成员，四种镜头保留预定视场角", () => {
  for (const aspect of [0.48, 1.24, 1.72]) {
    for (const count of [1, 6, 28]) {
      const layout = arrange(agents.slice(0, count));
      for (const mode of [1, 2, 3, 4]) {
        const seat = layout.seats.at(-1);
        const f = frame(mode, aspect, layout, seat.island, seat);
        assert.equal(f.fov, shots[mode - 1][0]);
        const camera = new PerspectiveCamera(f.fov, aspect, 0.035, 2200);
        camera.position.set(...f.position);
        camera.lookAt(...f.target);
        camera.updateMatrixWorld();
        for (const s of layout.seats) {
          if (
            (mode === 2 && s.island !== seat.island) ||
            (mode > 2 && s !== seat)
          )
            continue;
          for (const y of mode === 3 ? [0.8, 1.57] : [0.45, 1.57]) {
            const point = new Vector3(s.x, y, s.z).project(camera);
            assert.ok(
              Math.abs(point.x) < 0.95 && Math.abs(point.y) < 0.98,
              JSON.stringify({ aspect, count, mode, point }),
            );
          }
        }
      }
    }
  }
});
