// Offline fixture for the outdoor microphones. Never opens music sites or a real workspace.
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
    const page = await browser.newPage({
      locale: "en-US",
      viewport: { width: 1280, height: 820 },
    });
    assert.ok(
      (await (await page.request.get(url + "/api/office")).json()).demo,
    );
    page.setDefaultTimeout(8000);
    const errors = [],
      requests = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let offline = false;
    await page.route("https://locus.creacast.com:9443/**", (route) => {
      requests.push(route.request().url());
      if (offline) return route.abort();
      return route.fulfill({
        path: path.resolve(__dirname, "../public/audio/shore.mp3"),
        contentType: "audio/mpeg",
        headers: { "access-control-allow-origin": "*" },
      });
    });
    await page.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (
          this.src.includes("locus.creacast.com") ||
          this.src.startsWith("blob:")
        )
          window.stream = this;
        return play.call(this);
      };
      const delay = window.setTimeout;
      window.setTimeout = (fn, ms, ...args) =>
        delay(fn, ms === 900000 ? 150 : ms, ...args);
    });
    const open = async () => {
      await page.waitForSelector("#summary section");
      await page.click("#audio-settings");
      await page.click("[data-section=radio]");
    };
    const playing = (id) =>
      page.waitForSelector('#radio[data-playing="' + id + '"]');
    const shot = async (name) => {
      if (process.env.SHOTS)
        await page.screenshot({
          path: path.join(process.env.SHOTS, "fm-" + name + ".png"),
        });
    };
    await page.goto(url + "/dashboard.html#v=work");
    await open();
    await page.click("[data-record=cove]");
    await playing("cove");
    await shot("vinyl");
    await page.click("[data-source=live]");
    assert.equal(
      await page.locator("[data-shelf=live] [data-record]:visible").count(),
      4,
    );
    assert.equal(requests.length, 0);
    await page.click("[data-record=marseille_frioul]");
    await playing("marseille_frioul");
    await page.click("[data-record=marseille_frioul]");
    await playing("marseille_frioul");
    await shot("live");
    await page.fill("#musicVolume", "70");
    assert.equal(await page.evaluate(() => window.stream.volume), 0.7);
    await page.click("#fmNext");
    await playing("jasper_ridge_birdcast");
    await page.click("#fmPrev");
    await playing("marseille_frioul");
    await page.click("#listen");
    assert.ok(
      await page.evaluate(
        () => window.stream.paused && !window.stream.hasAttribute("src"),
      ),
    );
    offline = true;
    await page.click("#listen");
    await page.waitForSelector("#listen[aria-pressed=false]");
    assert.ok(await page.innerText("#radioState"));
    offline = false;
    await page.click("#listen");
    await playing("marseille_frioul");
    await page.selectOption("#fmTimer", "15");
    await page.waitForSelector("#listen[aria-pressed=false]");
    assert.equal(await page.inputValue("#fmTimer"), "0");
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("mobile");
    const height = await page
      .locator("#radio")
      .evaluate((el) => el.offsetHeight);
    assert.ok(
      await page
        .locator("#radio")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    await page.click("[data-source=web]");
    assert.equal(
      await page
        .locator(
          '[data-shelf=web] a[target=_blank][href^="https://somafm.com/"]',
        )
        .count(),
      3,
    );
    await shot("web");
    assert.equal(
      await page.locator("#radio").evaluate((el) => el.offsetHeight),
      height,
    );
    const count = requests.length;
    assert.ok(count > 0);
    await page.reload();
    await open();
    assert.equal(await page.inputValue("#station"), "cove");
    assert.equal(requests.length, count);
    assert.deepEqual(errors, []);
    console.log(
      "Radio controls, privacy, retries, timer and mobile layout passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
