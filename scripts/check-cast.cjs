// Run against a local demo only. The browser context is discarded after testing.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(12000);
    const snapshot = await (await page.request.get(url + "/api/office")).json();
    assert.ok(snapshot.demo);
    await page.goto(url);
    await page.click("#villa");
    const wait = async (view, count) =>
      page.waitForSelector(
        '#viewport[data-view="' + view + '"][data-count="' + count + '"]',
      );
    await wait("one", 1);
    const chosen = () => page.locator("#cut [aria-pressed=true]").innerText();
    const start = await chosen();
    const i = start === "侧分" ? 1 : 0;
    await page.locator("#presets button").nth(i).click();
    await page.click("button[data-view=face]");
    await wait("face", 1);
    await page.click("#face button:text('鹅蛋脸')");
    await page.click("#expression button:text('月牙笑')");
    const edited = await chosen();
    assert.notEqual(edited, start);
    await page.click("#save");
    await page.reload();
    await wait("one", 1);
    assert.equal(await chosen(), edited);
    assert.equal(
      await page.locator("#face [aria-pressed=true]").innerText(),
      "鹅蛋脸",
    );
    assert.equal(
      await page.locator("#expression [aria-pressed=true]").innerText(),
      "月牙笑",
    );
    await page.click("#reset");
    await page.click("#save");
    assert.equal(await chosen(), start);
    await page.click("button[data-view=team]");
    await wait("team", 6);
    await page.click("button[data-view=house]");
    await wait("house", 20);
    await page.click("#expand");
    await page.waitForSelector("#viewport.expanded");
    await page.mouse.move(540, 340);
    await page.mouse.down();
    await page.mouse.move(628, 361, { steps: 5 });
    await page.mouse.up();
    await page.mouse.wheel(0, -64);
    await page.dblclick("canvas");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#viewport:not(.expanded)");
    await page.click("#add");
    await wait("house", 9);
    await page.click("#clear");
    await wait("house", 20);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click("button[data-view=one]");
    await wait("one", 1);
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
    await page.click("header a");
    await page.waitForSelector('#scene[data-shot="1"]');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.selectOption(".shots select[aria-label=选择成员]", { index: 2 });
    const selected = await page.inputValue(
      ".shots select[aria-label=选择成员]",
    );
    await page.click("#customize");
    await wait("one", 1);
    assert.equal(await page.inputValue("#members"), selected);
    assert.deepEqual(errors, []);
    console.log("形象设置、刷新、恢复、扩员、窄屏和办公室定位检查通过");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
