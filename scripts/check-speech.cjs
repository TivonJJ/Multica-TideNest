// Entirely synthetic snapshots. Intercept all speech requests before the server.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: "chromium",
    headless: true,
    args: ["--enable-unsafe-swiftshader", "--mute-audio"],
  });
  try {
    const p = await browser.newPage({
      locale: "zh-CN",
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(18000);
    const origin = "http://127.0.0.1:" + (process.env.PORT || 3050);
    const snap = await (await p.request.get(origin + "/api/office")).json();
    assert.equal(snap.demo, true);
    const errors = [],
      requests = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/api/speech", (route) => {
      requests.push(route.request().postDataJSON());
      return route.fulfill({ status: 503 });
    });
    await p.addInitScript(() => {
      window.feed = null;
      window.EventSource = class {
        constructor() {
          window.feed = this;
        }
      };
      window.readings = [];
      Object.defineProperty(window, "speechSynthesis", {
        value: {
          getVoices: () => [
            { name: "Tingting", localService: true, lang: "zh-CN" },
          ],
          speak(line) {
            window.readings.push(line.text);
            line.onstart?.();
            if (window.readings.length === 2) window.heldSpeech = line;
            else line.onend?.();
          },
          cancel() {
            window.cancelled = true;
          },
        },
      });
      window.SpeechSynthesisUtterance = class {
        constructor(text) {
          this.text = text;
        }
      };
    });
    await p.goto(origin + "/");
    await p.waitForFunction(() => !!window.feed?.onmessage);
    const agent = snap.agents[0];
    snap.demo = true;
    snap.speechReady = true;
    snap.historyAvailable = true;
    snap.issues = [];
    snap.recent = [];
    const emit = async () => {
      snap.updatedAt = new Date(
        Date.parse(snap.updatedAt) + 1000,
      ).toISOString();
      await p.evaluate(
        (s) => window.feed.onmessage({ data: JSON.stringify(s) }),
        snap,
      );
    };
    await emit();
    await p.click("#settingsButton");
    await p.click('[data-section="audio"]');
    for (const id of [
      "effects",
      "taskVoice",
      "chimes",
      "dialogVoice",
      "reactions",
      "ambience",
      "rainSound",
    ])
      assert.ok(await p.isChecked("#" + id), id);
    await p.selectOption("#reactionKind", "wave");
    await p.click("#tryReaction");
    await p.waitForSelector('#voiceStatus:text("Azure")');
    assert.equal(requests.length, 0);
    await p.click("#closeMix");
    const item = {
      id: "synthetic",
      title: "检查灯塔",
      agentId: agent.id,
      status: "blocked",
    };
    snap.issues = [item];
    await emit();
    await p.waitForFunction(() => window.readings.length === 1);
    assert.match(await p.evaluate(() => window.readings[0]), /检查灯塔.*阻塞/);
    await emit();
    assert.equal(requests.length, 1);
    assert.equal(requests[0].issueId, item.id);
    assert.ok(!JSON.stringify(requests).includes(item.title));
    snap.speechReady = false;
    item.status = "done";
    await emit();
    await p.waitForFunction(() => window.readings.length === 2);
    assert.match(await p.evaluate(() => window.readings[1]), /检查灯塔.*完成/);
    assert.equal(requests.length, 1);
    await p.click(".homeLinks a[href*=agenda]");
    const child = p.frameLocator("#tideView");
    await child.locator("#audio-settings").waitFor();
    assert.equal(
      await p.evaluate(() => window.tideSpeaking && !window.cancelled),
      true,
    );
    await p.evaluate(() => window.heldSpeech.onend());
    await child.locator("#home").click();
    await p.waitForSelector("#tideView", { state: "detached" });
    assert.equal(await p.evaluate(() => window.tideSpeaking), false);
    assert.deepEqual(errors, []);
    console.log(
      "固定语音优先、默认开启、阻塞请求失败降级、去重和无配置完成播报通过",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
