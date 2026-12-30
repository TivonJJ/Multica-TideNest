import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { characters } from "../public/characters.js";
import { reactionClip, actionSound, voices } from "../public/reaction-audio.js";
import { renderLine } from "../scripts/azure-reactions.mjs";

test("抱起和轻吻的接触音与人声各一次，八个角色内置音频均可用", () => {
  for (const characterId of Object.keys(characters)) {
    assert.ok(voices[characterId]);
    const agent = { id: "crew-18", characterId };
    for (const [kind, out] of [
      ["hug", ["fabric", "surprise"]],
      ["kiss", ["peck", "shy"]],
      ["stroke", ["shy"]],
      ["slap", ["surprise"]],
      ["wave", ["happy"]],
    ]) {
      const seen = [];
      const tick = actionSound(kind, agent, (name, target, action) => {
        seen.push(name);
        if (!target) return;
        const clip = reactionClip(name, target, action);
        assert.ok(
          existsSync(new URL("../public" + clip.local, import.meta.url)),
        );
        assert.ok(!clip.azure?.includes(agent.id));
      });
      tick(0);
      assert.deepEqual(seen, []);
      tick(0.51);
      tick(2.45);
      tick(2.9);
      assert.deepEqual(seen, out);
    }
  }
});

test("Azure 只合成白名单短句，不向服务发送工作区内容", async () => {
  const env = {
    AZURE_SPEECH_KEY: "test-only",
    AZURE_SPEECH_REGION: "eastasia",
  };
  const fake = async (url, opts) => {
    assert.equal(
      url,
      "https://eastasia.tts.speech.microsoft.com/cognitiveservices/v1",
    );
    assert.equal(opts.redirect, "error");
    assert.match(opts.body, /zh-CN-XiaohanNeural"/);
    assert.match(opts.body, /style="embarrassed"/);
    assert.match(opts.body, /小心，别压到尾巴/);
    assert.ok(!opts.body.includes(env.AZURE_SPEECH_KEY));
    return new Response("ID3" + "0".repeat(512), {
      headers: { "Content-Type": "audio/mpeg" },
    });
  };
  assert.equal((await renderLine("yuki", "hug", env, fake)).length, 515);
  await assert.rejects(
    renderLine("yuki", "任意工作区内容", env, fake),
    /固定短句/,
  );
  await assert.rejects(renderLine("yuki", "hug", {}, fake), /AZURE_SPEECH/);
  await assert.rejects(
    renderLine(
      "yuki",
      "hug",
      env,
      async () => new Response("", { status: 401 }),
    ),
    /401/,
  );
});

test("未启用时保持安静，Azure 文件缺失时退回本地回应，音量和关闭生效", async (t) => {
  const { reactionPlayer } = await import("../public/reaction-audio.js");
  const fields = {
    reactionVolume: { value: "40" },
    reactionSource: { value: "azure" },
    reactions: { checked: false },
    tryReaction: {},
    soundStatus: {},
  };
  const paths = [];
  let current;
  class Clip {
    constructor(src) {
      this.src = src;
      current = this;
    }
    async play() {
      paths.push(this.src);
      if (this.src.includes("/azure/")) throw Error("missing");
    }
    pause() {
      this.paused = true;
    }
  }
  const dom = { getElementById:id=>fields[id], addEventListener() {}, hasFocus: () => true };
  for (const [key, value] of Object.entries({
    window: dom,
    document: dom,
    Audio: Clip,
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else delete globalThis[key];
    });
  }
  const play = reactionPlayer((id) => fields[id]);
  const agent = { id: "local", characterId: "yuki" };
  await play("surprise", agent, "hug");
  assert.deepEqual(paths, []);
  fields.reactions.checked = true;
  await play("surprise", agent, "hug");
  assert.deepEqual(paths, [
    "/audio/azure/yuki-hug.mp3",
    "/audio/reactions/surprise-f.mp3",
  ]);
  assert.equal(current.volume, 0.4);
  fields.reactions.checked = false;
  fields.reactions.onchange();
  assert.ok(current.paused);
});

test("八位角色的落水惊呼均有中英文短句与离线文件", async () => {
  const { lineFor, packFile, speakers } = await import("../public/voice-lines.js");
  for (const lang of ["zh", "en"]) {
    const lines = new Set();
    for (const id of Object.keys(speakers)) {
      const cue = lineFor(id, "toss", lang);
      lines.add(cue.text);
      assert.equal(cue.style, "fearful");
      assert.ok(existsSync(new URL("../public/audio/azure/" + packFile(id, "toss", lang), import.meta.url)));
    }
    assert.equal(lines.size, Object.keys(speakers).length);
  }
});
