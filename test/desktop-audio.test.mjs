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

test("原生自动模式用绑定角色的 Azure 回复，云端失败后回退系统语音", async (t) => {
  const { speakLine, availableSpeech, stopLine } =
    await import("../public/voice.js");
  const calls = [],
    requests = [],
    original = globalThis.fetch;
  globalThis.window = Object.assign(new EventTarget(), {
    webkit: {
      messageHandlers: {
        tideAudio: {
          postMessage(data) {
            calls.push(data);
            return true;
          },
        },
      },
    },
  });
  t.after(() => {
    stopLine();
    delete globalThis.window;
    globalThis.fetch = original;
    availableSpeech([], false);
  });
  globalThis.fetch = async (url, opts) => {
    assert.equal(url, "/api/speech");
    requests.push(JSON.parse(opts.body));
    return requests.length === 1
      ? new Response("QA audio", { headers: { "Content-Type": "audio/mpeg" } })
      : new Response(null, { status: 503 });
  };
  availableSpeech([], true);
  const speak = () =>
    speakLine("test", { id: "a", characterId: "yuki" }, "reply", {
      detail: { content: "模拟回答", receipt: "test" },
    });
  await speak();
  assert.equal(requests[0].speaker, "yuki");
  assert.equal(requests[0].receipt, "test");
  assert.ok(!JSON.stringify(requests).includes("模拟回答"));
  assert.equal(atob(calls[0].mp3), "QA audio");
  await speak();
  assert.equal(calls.at(-1).text, "模拟回答");
});
