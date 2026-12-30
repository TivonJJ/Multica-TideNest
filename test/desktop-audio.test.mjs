import test from "node:test";
import assert from "node:assert/strict";
import {
  desktopAudio,
  desktopVoice,
  sendAudio,
} from "../public/desktop-audio.js";

test("the browser path stays available without a native host", async () => {
  assert.equal(desktopAudio(), false);
  assert.equal(await sendAudio({ action: "silence" }), false);
  assert.equal(await desktopVoice({}, () => {}), undefined);
});

test("native voice completion and cancellation stay scoped to the current clip", async (t) => {
  const target = new EventTarget();
  const calls = [];
  let finished = 0;
  const finish = (id) =>
    target.dispatchEvent(
      Object.assign(new Event("tidenest-voice-end"), { detail: id }),
    );
  const bridge = {
    postMessage: async (message) => {
      calls.push(message);
      return true;
    },
  };
  globalThis.window = Object.assign(target, {
    webkit: { messageHandlers: { tideAudio: bridge } },
  });
  t.after(() => {
    delete globalThis.window;
  });
  const first = await desktopVoice(
    { file: "azure/aki-cheer.mp3" },
    () => finished++,
  );
  first.volume = 0.4;
  first.pause();
  const second = await desktopVoice(
    { text: "Welcome", lang: "en-US" },
    () => finished++,
  );
  assert.ok(second);
  assert.deepEqual(
    calls.map((c) => c.action),
    ["voice", "volume", "stop", "voice"],
  );
  assert.equal(calls[1].level, 0.4);
  assert.equal(calls[0].id, calls[2].id);
  finish(calls[0].id);
  assert.equal(finished, 0);
  finish(calls[3].id);
  finish(calls[3].id);
  assert.equal(finished, 1);
  bridge.postMessage = async () => {
    throw Error("no playback");
  };
  assert.equal(await desktopVoice({}, () => finished++), undefined);
  finish(calls[3].id + 1);
  assert.equal(finished, 1);
});
