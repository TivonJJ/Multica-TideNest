// Drive a synthetic roster through the actual villa without editing a workspace.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
(async () => {
  const browser = await chromium.launch({
    headless: process.env.HEADED !== "1",
    args: process.env.HEADED === "1" ? [] : ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 1366, height: 820 },
      reducedMotion: "reduce",
    });
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    const snapshot = await (await p.request.get(url + "/api/office")).json();
    assert.ok(snapshot.demo);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await p.addInitScript(() => {
      window.EventSource = class {
        constructor() {
          window.feed = this;
        }
      };
    });
    await p.goto(url + "/villa.html");
    await p.waitForFunction(() => !!window.feed?.onmessage);
    const send = async (n) => {
      const agents = snapshot.agents
        .slice(0, n)
        .map((a, i) => ({ ...a, portrait: i < 6 ? i : undefined }));
      await p.evaluate(
        (data) => window.feed.onmessage({ data: JSON.stringify(data) }),
        { agents, demo: true, meetings: snapshot.meetings },
      );
    };
    await send(6);
    await p.click("button[data-view=house]");
    await send(20);
    await p.waitForSelector('#viewport[data-count="8"]');
    await p.click("#seatGroups button:nth-child(2)");
    assert.equal(
      await p.getAttribute("#seatGroups button:nth-child(2)", "aria-pressed"),
      "true",
    );
    await p.click("#seatGroups button:first-child");
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    if (process.env.SHOTS)
      await p.screenshot({ path: path.join(process.env.SHOTS, "villa-8.png") });
    await p.selectOption("#members", { index: 19 });
    await p.waitForSelector('#viewport[data-count="4"]');
    await p.selectOption("#capacity", "12");
    await p.waitForSelector('#viewport[data-count="8"]');
    await p.selectOption("#capacity", "20");
    await p.click("#expand");
    for (const n of [6, 12, 20, 7, 1, 20]) {
      await send(n);
      await p.waitForSelector(
        '#viewport[data-view="house"][data-count="' + n + '"]',
      );
      await p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      assert.equal(await p.locator("#names button:visible").count(), n);
      if (process.env.SHOTS && [6, 12, 20].includes(n))
        await p.screenshot({
          path: path.join(process.env.SHOTS, "villa-" + n + ".png"),
        });
      console.log("同层", n);
    }
    await p.keyboard.press("Escape");
    await p.selectOption("#members", { index: 19 });
    await p.click("#walk");
    await p.keyboard.press("Tab");
    await p.click("#route");
    await p.click("#visit");
    await p.waitForSelector("#visit[aria-pressed=true]", { state: "attached" });
    await p.waitForSelector("#visit[aria-pressed=false]", {
      state: "attached",
    });
    assert.equal(await p.innerText("#location"), "办公区");
    await send(6);
    await p.click("#route");
    await p.click('[data-stop="entry"]');
    await p.waitForSelector("#location:text-is('别墅入口')");
    await p.click("#leave");
    await p.waitForSelector('#viewport[data-view=house][data-count="6"]');
    assert.deepEqual(errors, []);
    console.log("第 20 席定位和漫游扩缩容通过");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
