// Run against a local demo only. The browser context is discarded after testing.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
(async () => {
  const browser = await chromium.launch({
    headless: true,
    channel: "chromium",
  });
  try {
    const page = await browser.newPage({ locale: "zh-CN", reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(30000);
    const snapshot = await (await page.request.get(url + "/api/office")).json();
    assert.ok(snapshot.demo);
    await page.goto(url);
    await page.waitForSelector("#viewport[data-view=house]");
    await page.click("#studioLink");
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
    await page.click("#fitting");
    await page.click("[data-id=yuki]");
    assert.ok(await page.isDisabled("#applyLook"));
    await page.click("#dress");
    assert.equal(await chosen(), edited);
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
    const preset = await page.inputValue("#characterPreset");
    await page.click("#fitting");
    await page.click("[data-id=jin]");
    await page.click("#applyLook");
    assert.equal(await page.inputValue("#characterPreset"), "jin");
    assert.equal(await chosen(), edited);
    await page.selectOption("#characterPreset", preset);
    await page.click("#reset");
    await page.click("#save");
    assert.equal(await chosen(), start);
    await page.click("#fitting");
    await page.click("[data-id=jin]");
    await page.click("#applyLook");
    const applied = await chosen();
    await page.reload();
    await wait("one", 1);
    assert.equal(await chosen(), applied);
    await page.selectOption("#characterPreset", preset);
    await page.click("button[data-view=team]");
    await wait("team", 6);
    await page.click("button[data-view=house]");
    await wait("house", 8);
    await page.selectOption("#capacity", "20");
    await wait("house", 20);
    await page.click("#expand");
    await page.waitForFunction(
      () => document.fullscreenElement === document.documentElement,
    );
    await page.waitForSelector("#sceneSettings");
    assert.ok(await page.isHidden(".coastalHeader"));
    await page.mouse.move(540, 340);
    await page.mouse.down();
    await page.mouse.move(628, 361, { steps: 5 });
    await page.mouse.up();
    await page.mouse.wheel(0, -64);
    await page.dblclick("canvas", { position: { x: 32, y: 530 } });
    await page.keyboard.press("Escape");
    assert.ok(await page.evaluate(() => !!document.fullscreenElement));
    await page.click("#expand");
    await page.waitForSelector('#expand[aria-pressed="false"]');
    assert.ok(await page.isVisible(".coastalHeader"));
    assert.ok(await page.isHidden("#sceneSettings"));
    await page.click("#add");
    await wait("house", snapshot.agents.length + 1 - 20);
    await page.click("#clear");
    await wait("house", 20);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click("button[data-view=one]");
    await wait("one", 1);
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
    await page.click("header a.studioLink");
    await page.waitForSelector('#viewport[data-view="house"]');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.click('.homeLinks a[href*="work"]');
    await page.locator("tbody button").first().click();
    const selected = (
      await page.locator("#detail p").first().innerText()
    ).replace(/^负责人\s*/, "");
    await page.click("#customize");
    await wait("one", 1);
    assert.equal(await page.innerText("#members option:checked"), selected);
    assert.deepEqual(errors, []);
    console.log("形象设置、刷新、恢复、扩员、窄屏和办公室定位检查通过");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
