// NODE_PATH="$(npm root -g)" node scripts/check-alerts.cjs
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
async function check() {
  const browser = await chromium.launch({
    headless: true,
    args: ["--mute-audio"],
  });
  try {
    const context = await browser.newContext({ locale: "zh-CN" });
    const base = "http://127.0.0.1:" + (process.env.PORT || 3050);
    const snapshot = await (
      await context.request.get(base + "/api/office")
    ).json();
    assert.equal(snapshot.demo, true);
    const errors = [];
    await context.addInitScript(() => {
      window.tones = [];
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        window.tones.push({
          at: performance.timeOrigin + performance.now(),
          frequency: this.frequency.value,
        });
        return start.apply(this, args);
      };
      window.EventSource = class {
        constructor() {
          window.stream = this;
        }
      };
    });
    await context.route("**/api/office", (route) =>
      route.fulfill({ json: snapshot }),
    );
    const pages = [];
    async function open() {
      const page = await context.newPage();
      pages.push(page);
      page.setDefaultTimeout(6000);
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(base + "/#v=work");
      await page.waitForSelector(".need");
      assert.equal(
        await page.getAttribute("#audio-toggle", "aria-pressed"),
        "true",
      );
      assert.equal(await page.locator("#event-note").innerText(), "");
      await page.focus("#audio-settings");
      await page.keyboard.press("Enter");
      await page.waitForSelector('#audio-toggle[aria-pressed="true"]');
      await page.keyboard.press("Escape");
      assert.equal(
        await page.evaluate(() => document.activeElement.id),
        "audio-settings",
      );
      return page;
    }
    const a = await open(),
      b = await open();
    // Different tabs may win the two Web Locks. Compare playback in time order.
    const tones = async () =>
      (await Promise.all(pages.map((p) => p.evaluate(() => window.tones))))
        .flat()
        .sort((a, b) => a.at - b.at)
        .map((tone) => tone.frequency);
    assert.deepEqual(await tones(), []);
    let t = Date.parse(snapshot.updatedAt);
    async function send() {
      snapshot.updatedAt = new Date((t += 1000)).toISOString();
      await Promise.all(
        pages.map((p) =>
          p.evaluate(
            (s) => window.stream.onmessage({ data: JSON.stringify(s) }),
            snapshot,
          ),
        ),
      );
      await b.waitForTimeout(120);
    }
    // Both tabs have lost focus. Keep notification playback and deduplication.
    for (const page of pages)
      await page.evaluate(() => {
        document.hasFocus = () => false;
        window.dispatchEvent(new Event("blur"));
      });
    const person = snapshot.agents[0];
    person.work.push({ id: "synthetic", status: "running" });
    await send();
    assert.deepEqual(await tones(), [640]);
    await send();
    assert.deepEqual(await tones(), [640]);
    person.work.pop();
    snapshot.recent.push({
      id: "synthetic",
      agentId: person.id,
      status: "failed",
      completedAt: new Date(t).toISOString(),
    });
    await send();
    assert.deepEqual(await tones(), [640, 165]);
    await b.bringToFront();
    await b.click("#audio-settings");
    await b.click("#audio-toggle");
    await b.keyboard.press("Escape");
    await a.waitForSelector('#audio-toggle[aria-pressed="false"]', {state:"attached"});
    snapshot.issues.push({ id: "test", status: "blocked", agentId: person.id });
    await send();
    for (const p of pages)
      assert.match(await p.locator("#event-note").innerText(), /新增阻塞/);
    assert.deepEqual(await tones(), [640, 165]);
    assert.deepEqual(errors, []);
    console.log(
      "通过：首次交互解锁声音、键盘弹窗、双标签单次发声、重复去重、失败优先、静音文字提示",
    );
  } finally {
    await browser.close();
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
