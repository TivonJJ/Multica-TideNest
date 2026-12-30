import test from "node:test";
import assert from "node:assert/strict";
import { inbox } from "../public/inbox.js";
import { briefData } from "../public/daily-brief.js";
import { renderQuality } from "../public/render-quality.js";
import { rememberGesture, welcome, encounters } from "../public/personality.js";
import { promptFor, replyFor } from "../public/workshop.js";
function store() {
  const saved = new Map();
  return () => ({
    getItem: (key) => saved.get(key),
    setItem: (key, v) => saved.set(key, v),
  });
}
test("restore only this workspace's unread identities, without replaying offline events", () => {
  const storage = store();
  const state = {
    agents: [{ id: "a", name: "private" }],
    binding: { scope: "A" },
    updatedAt: "2026-12-01T08:00Z",
    issues: [],
  };
  inbox(storage).sync(state, []);
  const date = "2026-12-02T08:00Z";
  const next = {
    ...state,
    updatedAt: date,
    issues: [
      {
        id: "x",
        agentId: "a",
        status: "blocked",
        title: "secret",
        updatedAt: date,
      },
    ],
  };
  const first = inbox(storage);
  assert.deepEqual(first.sync(next, []), []);
  assert.equal(first.count, 1);
  assert.doesNotMatch(
    storage().getItem("tidenest.inbox.v1.A"),
    /private|secret/,
  );
  const other = inbox(storage);
  other.sync({ ...next, binding: { scope: "B" } }, []);
  assert.equal(other.count, 0);
  const second = inbox(storage);
  second.sync(next, []);
  assert.equal(second.count, 1);
  second.mark();
  const third = inbox(storage);
  third.sync(next, []);
  assert.equal(third.count, 0);
});
test("brief separates today's work from unresolved blockers across local midnight", () => {
  const at = "2026-12-01T15:59Z",
    after = "2026-12-01T16:01Z";
  const rows = [
    { at, status: "done" },
    { at, status: "blocked" },
    { at: after, status: "failure" },
    { at: after, status: "success" },
    { at: after, status: "done" },
  ];
  const result = briefData(
    rows,
    Date.parse(after),
    Date.parse(at),
    "Asia/Shanghai",
  );
  assert.deepEqual(result.done, [rows[4]]);
  assert.deepEqual(result.goals, [rows[1]]);
  assert.deepEqual(result.changed, rows.slice(2));
  assert.deepEqual(result.failed, [rows[2]]);
});
test("friendly visits are bounded, expire and never take priority over a blocker", () => {
  const storage = store(),
    agent = { id: "x", characterId: "jin" };
  for (let i = 0; i < 8; i++) rememberGesture("x", "wave", storage, i);
  const recent = rememberGesture("x", null, storage, 10);
  assert.equal(recent.length, 5);
  assert.ok(welcome(agent, recent));
  assert.equal(welcome({ ...agent, blocked: [{}] }, recent), null);
  assert.equal(welcome(agent, rememberGesture("x", "slap", storage, 12)), null);
  assert.deepEqual(rememberGesture("x", null, storage, 8 * 86400000), []);
  const actor = { agent, motion: { phase: "idle" } };
  const visit = encounters(storage);
  rememberGesture("x", "cheer", storage);
  assert.equal(visit(actor, 0.1, true), undefined);
  assert.equal(visit(actor, 0.5, true).kind, "wave");
  visit(null, 2, false);
  visit(actor, 1, true);
  assert.equal(visit(actor, 1, true), undefined);
});
test("unrecognized graphics preferences fall back to high", () => {
  assert.equal(renderQuality("constructor"), renderQuality("high"));
  assert.equal(renderQuality("eco").aoWidth, 0);
  assert.ok(
    renderQuality("eco").idleInterval > renderQuality("high").idleInterval,
  );
});
test("workshop limits the material shared and checks receipt and speaker", () => {
  const note = { name: "Ada", text: "A".repeat(320) + "private tail" };
  const prompt = promptFor("Topic", [note, note, note], 4);
  assert.ok(prompt.length <= 2000);
  assert.doesNotMatch(prompt, /private tail/);
  const reply = {
    replyTo: "new",
    messages: [{ role: "assistant", content: "Take notes" }],
  };
  assert.equal(replyFor(reply, "old"), "");
  assert.equal(replyFor(reply, "new"), "Take notes");
  assert.equal(
    replyFor({ ...reply, messages: [{ role: "user", content: "no" }] }, "new"),
    "",
  );
});

test("another tab cannot revive read items or overwrite a more recent snapshot", () => {
  const storage = store();
  const snap = (n, scope = "A") => ({
    binding: { scope },
    agents: [{ id: "a" }],
    updatedAt: new Date(1e12 + n * 1000).toISOString(),
    issues: Array.from({ length: n }, (_, i) => ({
      id: String(i),
      agentId: "a",
      status: "in_review",
      updatedAt: new Date(1e12 + (i + 1) * 1000).toISOString(),
    })),
  });
  const a = inbox(storage),
    b = inbox(storage);
  for (const tab of [a, b]) tab.sync(snap(0), []);
  for (const tab of [a, b]) tab.sync(snap(1), []);
  assert.equal(a.count, 1);
  a.mark();
  b.sync(snap(2), []);
  assert.deepEqual(
    b.list("unread").map((r) => r.id),
    ["1"],
  );
  a.mark();
  const c = inbox(storage);
  c.sync(snap(2), []);
  assert.equal(c.count, 1);
  b.mark();
  assert.equal(c.refreshRead("tidenest.inbox.v1.B"), false);
  assert.equal(c.refreshRead("tidenest.inbox.v1.A"), true);
  assert.equal(c.count, 0);
  a.sync(snap(2, "B"), []);
  assert.equal(a.count, 0);
  assert.ok(storage().getItem("tidenest.inbox.v1.B"));
});
