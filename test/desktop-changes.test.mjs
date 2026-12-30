import test from "node:test";
import assert from "node:assert/strict";
import { desktopChanges } from "../desktop-changes.mjs";
import { renderLoop } from "../public/render-loop.js";

test("desktop sends only a category, once per batch, and suppresses stale/replayed events", () => {
  const notices = [];
  const push = desktopChanges((...args) => notices.push(args));
  let now = Date.now();
  function snapshot(status, extra = {}) {
    push({
      updatedAt: new Date(now += 1000).toISOString(),
      binding: { scope: "offline-fixture" },
      agents: [{ id: "a", name: "Private" }],
      issues: status.map((value, i) => ({
        id: String(i), status: value, title: "Private", agentId: "a",
      })),
      ...extra,
    });
  }
  snapshot(["blocked"]);
  snapshot(["blocked"]);
  snapshot(["done", "in_review", "blocked"]);
  snapshot(["done", "in_review", "blocked"]);
  snapshot(["done", "done", "blocked"]);
  snapshot([], { stale: true });
  snapshot(["blocked"]);
  snapshot(["in_review"]);
  snapshot([], { demo: true });
  snapshot(["blocked"], { demo: true });
  assert.deepEqual(notices, [["blocked"], ["done"], ["in_review"]]);
});

test("a failed run needs an observed start and a fresh completion", () => {
  const notices = [];
  const push = desktopChanges((kind) => notices.push(kind));
  const now = new Date().toISOString();
  const data = { updatedAt: now, agents: [{ id: "a", work: [{id: "job", status: "running"}] }] };
  push(data);
  const finished = { ...data, recent: [{id:"job", status:"failed", agentId:"a", completedAt:now}] };
  push(finished);
  push(finished);
  assert.deepEqual(notices, ["failure"]);
});

test("minimize, occlusion and page visibility suspend and resume one renderer exactly once", () => {
  const page = new EventTarget(), host = new EventTarget(), frames = [];
  const draw = () => {};
  let resumed = 0;
  renderLoop({ setAnimationLoop: (f) => frames.push(f) }, draw, () => resumed++, page, host);
  for (const [hidden, mode] of [[false,"mini"],[false,"hidden"],[true,"hidden"],[true,"main"],[false,"main"]]) {
    page.hidden = hidden;
    host.tideWindowMode = mode;
    page.dispatchEvent(new Event("visibilitychange"));
    host.dispatchEvent(new Event("tidenest-window"));
  }
  assert.deepEqual(frames, [draw, null, draw]);
  assert.equal(resumed, 1);
});
