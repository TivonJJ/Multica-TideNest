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
    const streams = [],
      episodes = [];
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    await page.route(/^https:\/\/www\.nasa\.gov\//, (route) => {
      episodes.push(route.request().url());
      const bytes = require("node:fs").readFileSync(
        path.resolve(__dirname, "../public/audio/shore.mp3"),
      );
      const range = route.request().headers().range;
      const start = Number(range?.match(/bytes=(\d+)/)?.[1] ?? 0);
      return route.fulfill({
        body: bytes.subarray(start),
        status: range ? 206 : 200,
        headers: {
          "accept-ranges": "bytes",
          ...(range
            ? {
                "content-range": `bytes ${start}-${bytes.length - 1}/${bytes.length}`,
              }
            : {}),
        },
        contentType: "audio/mpeg",
      });
    });
    await page.route("https://radio.oldforge.tech/**", async (route) => {
      streams.push(route.request().url());
      await gate;
      return route.fulfill({
        path: path.resolve(__dirname, "../public/audio/shore.mp3"),
        contentType: "audio/mpeg",
        headers: { "access-control-allow-origin": "*" },
      });
    });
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
      7,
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
    assert.equal(await page.locator("#radio a").count(), 0);
    const positions = () =>
      page
        .locator(".fmTransport, .fmMix, .fmTabs")
        .evaluateAll((nodes) =>
          nodes.map((n) => [n.offsetLeft, n.offsetTop, n.offsetHeight]),
        );
    const before = await positions();
    await shot("web");
    assert.equal(streams.length, 0);
    await page.click('[data-record="piano"]');
    await page.waitForSelector(".fmDeck #radioState:not(:empty)");
    assert.deepEqual(await positions(), before);
    await shot("connecting");
    release();
    await playing("piano");
    assert.deepEqual(await positions(), before);
    await page.click("#fmNext");
    await playing("global");
    assert.match(streams.at(-1), /global\/radio.mp3/);
    assert.equal(
      await page.locator("[data-source=books], [data-shelf=books]").count(),
      0,
    );
    assert.equal(episodes.length, 0);
    await page.click("[data-source=space]");
    await page.click("[data-record=orbit-4915-clipped]");
    await playing("orbit-4915-clipped");
    assert.match(episodes.at(-1), /art002a00004915-clipped.mp3/);
    await page.waitForSelector("#fmSeek:visible");
    await page.click("#listen");
    await page.fill("#fmSeek", "2");
    await page.click("#listen");
    await playing("orbit-4915-clipped");
    assert.ok(Number(await page.inputValue("#fmSeek")) >= 1.9);
    await page.click("#fmNext");
    await playing("orbit-52-jeremy-stars-depth");
    assert.deepEqual(await positions(), before);
    await page.click('[data-source="local"]');
    await page.setInputFiles(
      "#audioFiles",
      path.resolve(__dirname, "../public/audio/shore.mp3"),
    );
    await playing("file");
    await page.click("#listen");
    assert.equal(
      await page.locator("#radio").evaluate((el) => el.offsetHeight),
      height,
    );
    await page.setInputFiles(
      "#audioFiles",
      path.resolve(__dirname, "../public/audio/cove.mp3"),
    );
    await playing("file");
    assert.equal(await page.locator(".fmTrack").count(), 2);
    await page.click("#fmQueue > button");
    await page.click("#fmNext");
    assert.equal(await page.innerText("#fmTitle"), "shore.mp3");
    await page.click("#fmQueue > div:first-of-type button:nth-child(2)");
    await page.click("#fmQueue > button:nth-child(2)");
    assert.equal(await page.locator(".fmTrack").count(), 1);
    await page.click("#fmQueue > button:nth-child(2)");
    await page.click("#fmQueue > div:last-child button:last-child");
    assert.equal(await page.locator(".fmTrack").count(), 1);
    await page.click("[data-source=mix]");
    for (const slider of await page.locator("#fmLayers input").all())
      await slider.fill("25");
    await page.waitForSelector("#fmLayers output:text('25%')");
    await page.click("#fmLayers button");
    assert.deepEqual(await page.locator("#fmLayers output").allTextContents(), [
      "0%",
      "0%",
      "0%",
    ]);
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#fmMini").count(), 0);
    await open();
    await playing("file");
    await page.click("[data-source=local]");
    await page.waitForSelector(".fmTrack:visible");
    const count = requests.length;
    assert.ok(count > 0);
    await page.addInitScript(() => {
      window.nativeMessages = [];
      window.webkit = {
        messageHandlers: {
          tideRadio: {
            async postMessage(msg) {
              window.nativeMessages.push(msg);
              if (msg.action === "play")
                window.dispatchEvent(
                  new CustomEvent("tidenest-radio", {
                    detail: {
                      id: msg.id,
                      state: msg.station === "global" ? "failed" : "playing",
                    },
                  }),
                );
              return true;
            },
          },
        },
      };
    });
    await page.reload();
    await open();
    assert.equal(await page.inputValue("#station"), "cove");
    assert.equal(requests.length, count);
    const webRequests = streams.length;
    await page.click("[data-source=web]");
    await page.click("[data-record=piano]");
    await playing("piano");
    assert.equal(streams.length, webRequests);
    await page.fill("#musicVolume", "35");
    await page.click("#fmNext");
    await playing("global");
    assert.ok(streams.length > webRequests);
    const calls = await page.evaluate(() => window.nativeMessages);
    assert.deepEqual(
      calls.map((c) => c.action),
      ["play", "volume", "stop", "play", "stop"],
    );
    assert.equal(calls[1].level, 0.35);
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
