// NODE_PATH="$(npm root -g)" node scripts/check-dashboard.cjs
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

async function check() {
  const browser = await chromium.launch({
    headless: true,
    channel: "chromium",
  });
  try {
    const page = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(30000);
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== url)
        errors.push(r.url());
    });
    const snap = await (await page.request.get(url + "/api/office")).json();
    assert.equal(snap.demo, true, "Only test DEMO=1");
    await page.goto(url + "/#v=2d");
    await page.waitForSelector(".need");
    assert.equal(await page.locator(".need").count(), 3);
    await page.click('[data-filter="blocked"]');
    assert.equal(await page.locator("tbody tr").count(), 2);
    await page.locator("tbody button").first().click();
    const owner = (await page.locator("#detail p").first().innerText()).replace(
      /^负责人\s*/,
      "",
    );
    await page.click("#locate");
    await page.waitForSelector("#viewport[data-view=house] canvas");
    await page.waitForSelector("#talk.drawer[open]");
    assert.equal(await page.innerText("#recipient option:checked"), owner);
    assert.equal(await page.innerText("#talkState"), "有阻塞");
    await page.keyboard.press("Escape");
    await page.goBack();
    await page.waitForSelector(".need");
    assert.equal(await page.locator("tbody tr").count(), 2);
    await page.keyboard.press("Escape");
    for (const tab of ["activity", "output", "history", "agenda", "work"]) {
      await page
        .locator('[data-tab="' + tab + '"]')
        .first()
        .click();
      await page.waitForSelector("tbody tr");
      assert.ok((await page.locator("tbody tr").count()) > 0);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(
      await page.evaluate(
        () => document.body.scrollWidth <= document.documentElement.clientWidth,
      ),
    );
    await page.route("**/api/office", (route) =>
      route.fulfill({ json: { ...snap, partial: true } }),
    );
    await page.route("**/api/events", (route) => route.abort());
    await page.reload();
    await page.getByText(/部分记录/).waitFor();
    await page.getByText(/连接中断/).waitFor();
    assert.equal(await page.locator(".need").count(), 3);
    assert.deepEqual(errors, []);
    console.log(
      "通过：旧链接、筛选、定位与返回、各页签、窄屏、部分记录、断线及本地资源",
    );
  } finally {
    await browser.close();
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
