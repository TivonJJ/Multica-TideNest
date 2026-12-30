// Use only a local demo. Exercise entry, navigation and one scene per page.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
(async () => {
  const browser = await chromium.launch({
    headless: true,
    channel: "chromium",
    args: ["--mute-audio"],
  });
  try {
    const p = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    const snap = await (await p.request.get(url + "/api/office")).json();
    assert.ok(snap.demo);
    p.setDefaultTimeout(30000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.on("request", (r) => {
      if (r.url().endsWith("/studio.js") || r.method() !== "GET")
        errors.push(r.method() + " " + r.url());
    });
    const shot = async (name) => {
      if (process.env.SHOTS)
        await p.screenshot({
          path: path.join(process.env.SHOTS, "home-" + name + ".png"),
        });
    };
    const house = async () => {
      await p.waitForSelector('#viewport[data-view="house"] canvas');
      await p.waitForSelector("#names button:visible");
      assert.equal(await p.locator("canvas").count(), 1);
      assert.equal(await p.isVisible("#officePanel"), false);
      assert.equal(await p.isVisible("#editor"), false);
      assert.equal(p.context().pages().length, 1);
    };
    await p.goto(url);
    await house();
    await shot("office");
    await p.click("#settingsButton");
    await p.click('button[data-section="characters"]');
    assert.ok(await p.isVisible("#memberPreferences #members"));
    await shot("settings");
    await p.selectOption("#capacity", "12");
    await p.waitForSelector('#viewport[data-count="12"]');
    await p.selectOption("#members", { index: 16 });
    const other = await p.inputValue("#members");
    await p.click("#closeMix");
    await p.click("#panelToggle");
    await shot("list");
    assert.ok(await p.isHidden("#members"));
    await p.locator("#memberList button").nth(16).click();
    await p.waitForSelector("#talk.drawer[open]");
    assert.equal(await p.inputValue("#recipient"), other);
    await p.click("#talkClose");
    await p.click("#walk");
    await p.keyboard.press("Tab");
    await p.waitForSelector("#viewport.walking");
    assert.ok(await p.isHidden("#villaTools"));
    await p.click("#walkMembers");
    await p.waitForSelector("#memberList button");
    await p.fill("#memberSearch", "Social");
    await shot("walk-members");
    await p.fill("#memberSearch", "");
    await p.locator("#memberList button").nth(16).click();
    await p.waitForSelector("#talk.drawer[open]");
    assert.equal(await p.inputValue("#recipient"), other);
    await p.click("#talkClose");
    assert.ok(await p.isChecked("#showNames"));
    await p.click("#leave");
    await house();
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForFunction(
      () => document.querySelector("canvas").clientWidth === 390,
    );
    await shot("mobile");
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await p.click("#panelToggle");
    await p.waitForSelector("aside:visible");
    await p.keyboard.press("Escape");
    await p.click(".homeLinks a[href*=agenda]");
    await p.waitForSelector("tbody tr");
    await p.click("#home");
    await house();
    await p.goto(url + "/#v=3d&a=" + encodeURIComponent(other));
    await p.waitForSelector("#talk.drawer[open]");
    assert.equal(await p.inputValue("#recipient"), other);
    assert.equal(await p.inputValue("#members"), other);
    assert.deepEqual(errors, []);
    console.log(
      "海滨首页、分组与成员定位、漫游、手机布局、日程往返和旧书签通过，未加载旧场景",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
