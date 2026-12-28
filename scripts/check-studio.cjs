// Run against the local DEMO=1 server with Playwright on NODE_PATH.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
async function check() {
  const browser = await chromium.launch({
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(25000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const snapshot = await (await page.request.get(url + "/api/office")).json();
    assert.equal(snapshot.demo, true);
    const shot = async (mode, name) => {
      await page.waitForSelector('#scene[data-shot="' + mode + '"]');
      if (name && process.env.SHOTS)
        await page.screenshot({
          path: path.join(process.env.SHOTS, name + ".png"),
        });
    };
    await page.goto(url + "/#v=3d");
    await shot(1, "overview");
    await page.keyboard.press("3");
    await page.getByText("请先选择成员").waitFor();
    await page.keyboard.press("2");
    await shot(2, "group");
    await page.click('[data-step="1"]');
    assert.equal(await page.locator(".shots span").textContent(), "岛 2 / 5");
    await page.selectOption(".shots select", { index: 2 });
    await shot(3, "desk");
    assert.ok(await page.isVisible("#detail"));
    await page.keyboard.press("4");
    await shot(4, "follow");
    await page.mouse.move(400, 420);
    await page.mouse.down();
    await page.mouse.move(480, 460);
    await page.mouse.up();
    await shot("free");
    await page.keyboard.press("Escape");
    await page.waitForSelector(".need");
    await page.route("**/api/office", (route) =>
      route.fulfill({
        json: { ...snapshot, agents: snapshot.agents.slice(0, 6) },
      }),
    );
    await page.route("**/api/events", (route) =>
      route.fulfill({
        contentType: "text/event-stream",
        body: "retry: 60000\n\n",
      }),
    );
    await page.reload();
    await page.click('[data-tab="3d"]');
    await shot(1, "six");
    for (let i = 1; i <= 6; i++) {
      await page.selectOption(".shots select", { index: i });
      await shot(3);
      assert.equal(
        await page.locator("#detail h2").textContent(),
        await page.locator(".shots option:checked").textContent(),
      );
    }
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.click('[data-mode="1"]');
    await page.keyboard.press("2");
    await shot(2);
    assert.equal(await page.locator(".shots option").count(), 7);
    assert.equal(await page.locator(".shots span").textContent(), "岛 1 / 1");
    assert.deepEqual(errors, []);
    console.log(
      "通过：28 人、6 人、四镜头、未选择提示、切岛、拖动退出和 Esc 返回",
    );
  } finally {
    await browser.close();
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
