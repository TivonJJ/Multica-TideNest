import test from "node:test";
import assert from "node:assert/strict";
import { speechURL } from "../azure-speech.mjs";
import { speechService, speechBody } from "../speech-service.mjs";
import { speechText } from "../public/speech-text.js";
import { speakers, lines, packFile } from "../public/voice-lines.js";
import { readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { EventEmitter } from "node:events";

test("Azure 资源地址仅派生同区域的官方 TTS 地址", () => {
  const url = (endpoint) =>
    speechURL({
      AZURE_SPEECH_REGION: "eastasia",
      AZURE_SPEECH_ENDPOINT: endpoint,
    });
  const valid =
    "https://eastasia.tts.speech.microsoft.com/cognitiveservices/v1";
  assert.equal(url(), valid);
  assert.equal(url("https://eastasia.api.cognitive.microsoft.com/"), valid);
  assert.equal(url(valid), valid);
  for (const bad of [
    "https://eastasia.api.cognitive.microsoft.com.invalid",
    "https://other.api.cognitive.microsoft.com/",
    "http://eastasia.tts.speech.microsoft.com",
    valid + "?url=fake",
    "test",
  ])
    assert.equal(url(bad), undefined);
});
test("八套中文固定语音完整且使用不同音色", async () => {
  assert.equal(new Set(Object.values(speakers).map((v) => v[0])).size, 8);
  for (const id of Object.keys(speakers))
    for (const kind of Object.keys(lines)) {
      const mp3 = await readFile(
        new URL(
          "../public/audio/azure/" + packFile(id, kind, "zh"),
          import.meta.url,
        ),
      );
      assert.ok(
        mp3.length > 256 &&
          (mp3[0] === 255 || mp3.toString("ascii", 0, 3) === "ID3"),
      );
    }
});
const snap = {
  agents: [{ id: "a" }],
  issues: [
    {
      id: "i",
      agentId: "a",
      title: "A & B <test> token=secret https://example.invalid",
      status: "blocked",
    },
  ],
};
const data = {
  speaker: "jin",
  lang: "zh",
  kind: "blocked",
  agentId: "a",
  issueId: "i",
};
test("动态播报核对成员、任务状态、会话回执，隐藏敏感文本并转义 SSML", () => {
  const body = speechBody(data, snap);
  assert.match(body, /A &amp; B &lt;test&gt;.*阻塞/);
  assert.doesNotMatch(body, /secret|example.invalid/);
  for (const patch of [
    { text: "raw" },
    { kind: "done" },
    { issueId: "x" },
    { agentId: "b" },
    { speaker: "__proto__" },
    { lang: "ar" },
  ])
    assert.equal(speechBody({ ...data, ...patch }, snap), undefined);
  assert.equal(speechBody(data, { ...snap, stale: true }), undefined);
  const turn = {
    kind: "reply",
    speaker: "yuki",
    lang: "zh",
    agentId: "a",
    receipt: "R",
  };
  const match = (id, key) => (key === "R" ? "回答内容" : null);
  assert.match(speechBody(turn, snap, match), /回答内容/);
  assert.equal(speechBody({ ...turn, receipt: "old" }, snap, match), undefined);
  assert.equal(speechText("reply", "字".repeat(250), "zh").length, 180);
});
test("本机同源限制、无配置、云端失败和限流均不泄露内部错误", async () => {
  let enabled = false,
    count = 0;
  const api = speechService(
    "127.0.0.1",
    null,
    async () => (enabled ? {} : null),
    async () => {
      count++;
      throw Error("internal");
    },
  );
  async function post(origin = "http://127.0.0.1:3050") {
    const req = Readable.from([JSON.stringify(data)]);
    req.socket = { localPort: 3050 };
    req.headers = {
      host: "127.0.0.1:3050",
      origin,
      "content-type": "application/json",
    };
    const res = Object.assign(new EventEmitter(), {
      setHeader() {},
      writeHead(code) {
        this.code = code;
        return this;
      },
      end(body) {
        assert.equal(body, undefined);
      },
    });
    await api.handle(req, res, snap);
    return res.code;
  }
  assert.equal(await post(), 503);
  enabled = true;
  assert.equal(await post("https://example.invalid"), 403);
  for (let i = 0; i < 20; i++) assert.equal(await post(), 502);
  assert.equal(await post(), 429);
  assert.equal(count, 20);
});

test("原生实时合成仅接受当前角色回执，不发送工具记录、固定台词或任务标题",async ()=>{
  const calls=[];
  const server=speechService("127.0.0.1",{
    repliesOnly:true,
    speechReply:(id,key)=>id==="a"&&key==="current"?"模拟回复":null
  },async()=>({}),async body=>{calls.push(body);return Buffer.from("test")});
  async function post(message){
    const req=Readable.from([JSON.stringify(message)]);
    req.socket={localPort:3050};
    req.headers={host:"127.0.0.1:3050",origin:"http://127.0.0.1:3050","content-type":"application/json"};
    const res=Object.assign(new EventEmitter(),{setHeader(){},writeHead(code){this.code=code;return this},end(){}});
    await server.handle(req,res,snap);
    return res.code;
  }
  const turn={speaker:"yuki",lang:"zh",kind:"reply",agentId:"a",receipt:"current"};
  assert.equal(await post(data),404);
  assert.equal(await post({...turn,text:"tool result"}),404);
  assert.equal(await post({...turn,receipt:"old"}),404);
  assert.equal(await post(turn),200);
  assert.equal(calls.length,1);
  assert.ok(calls[0].includes(speakers.yuki[0]+"Neural"));
  assert.match(calls[0],/模拟回复/);
});
