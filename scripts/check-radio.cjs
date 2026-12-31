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
    assert.equal(
      await page.locator("[data-source=music], #fmConnect, #macVolume").count(),
      0,
    );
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
    await page.evaluate(() => {
      const first = window.tidePlayer.voice(window);
      window.endSecondVoice = window.tidePlayer.voice(window);
      first();
    });
    assert.equal(await page.evaluate(() => window.stream.volume), 0.175);
    await page.evaluate(() => window.endSecondVoice());
    await page.waitForFunction(() => window.stream.volume === 0.7);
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
    // macOS Music is opt-in, with no access to a real player or library here.
    await page.addInitScript(() => {
      const current = (window.macTrack = {
        title: "Blue Hour",
        artist: "TideNest Quartet",
        album: "By the Pier",
        position: 28,
        duration: 180,
        volume: 64,
        playing: true,
      });
      window.macCalls = [];

      window.denied = true;
      window.webkit ??= { messageHandlers: {} };
      window.webkit.messageHandlers.tideMusic = {
        async postMessage(msg) {
          window.macCalls.push(msg);
          if (window.denied) return { error: "denied" };
          if (msg.action === "library")
            return { items: [{ index: 3, name: "Ocean <Blue>" }] };
          if (msg.action === "recommendations")
            return {
              items: [{ key: "0", name: "New Music", type: "playlist" }],
            };
          if (msg.action === "catalog") return true;
          if (msg.action === "playlist")
            Object.assign(current, { title: msg.name, playing: true });
          if (msg.action === "artwork") {
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 200;
            const c = canvas.getContext("2d");
            const sky = c.createLinearGradient(0, 0, 0, 125);
            sky.addColorStop(0, "#354961");
            sky.addColorStop(1, "#ff9464");
            c.fillStyle = sky;
            c.fillRect(0, 0, 200, 200);
            c.fillStyle = "#ffe3a0";
            c.beginPath();
            c.arc(120, 103, 41, 0, 2 * Math.PI);
            c.fill();
            for (let i = 0; i < 4; i++) {
              c.fillStyle = ["#267575", "#155365", "#143d51", "#10253a"][i];
              c.beginPath();
              for (let x = 0; x <= 200; x++)
                c.lineTo(x, 120 + i * 23 + 9 * Math.sin(i + x / 32));
              c.lineTo(200, 200);
              c.lineTo(0, 200);
              c.fill();
            }
            c.fillStyle = "#fff6cc";
            c.font = "italic 28px Georgia";
            c.fillText("Blue Hour", 15, 40);
            return { artwork: canvas.toDataURL("image/jpeg") };
          }
          if (msg.action === "pause") current.playing = false;
          if (msg.action === "play") current.playing = true;
          if (msg.action === "next") current.title = "Moonrise";
          if (msg.action === "previous") current.title = "Blue Hour";
          if (msg.action === "volume") current.volume = msg.value;
          if (msg.action === "seek") current.position = msg.value;
          if (msg.action === "station")
            Object.assign(current, {
              title: msg.station,
              duration: 0,
              playing: true,
            });
          return { ...current };
        },
      };
    });
    await page.evaluate(() => localStorage.setItem("tidenest.language", "zh"));
    await page.setViewportSize({ width: 1280, height: 820 });
    await page.reload();
    await open();
    assert.equal(await page.getAttribute("#listen", "aria-pressed"), "false");
    assert.equal(
      await page.innerText(".fmTabs button:first-child"),
      "Apple Music",
    );
    assert.equal(await page.locator("[data-source=mix],#fmLayers").count(), 0);
    await page.waitForSelector("[data-source=music][aria-pressed=true]");
    await shot("apple-home");
    await page.click("[data-source=music]");
    assert.deepEqual(await page.evaluate(() => window.macCalls), []);
    await page.click("#fmConnect");
    await page.waitForSelector('[data-shelf=music] small:text("自动化")');
    await page.evaluate(() => {
      window.denied = false;
    });
    await page.click("#fmConnect");
    await playing("music");
    await page.waitForSelector(".fmRecord img");
    assert.equal(await page.innerText("#fmTitle"), "Blue Hour");
    assert.equal(await page.inputValue("#macVolume"), "64");
    assert.equal(await page.inputValue("#fmSeek"), "28");
    await page.evaluate(async () => {
      const {availableSpeech,speakLine,stopLine} = await import("/voice.js");
      const audio = window.webkit.messageHandlers.tideAudio;
      window.webkit.messageHandlers.tideAudio = {
        postMessage: async msg => { window.fakeVoice = msg; return true; }
      };
      availableSpeech([],false);
      const agent = { id:"test", characterId:"aki" };
      await speakLine("test",agent,"wave");
      await speakLine("test",agent,"reply",{detail:{content:"模拟回复"}});
      window.endVoice = () => {
        window.dispatchEvent(new CustomEvent("tidenest-voice-end",{detail:window.fakeVoice.id}));
        stopLine();
        window.webkit.messageHandlers.tideAudio = audio;
      };
    });
    const ducks = () => page.evaluate(() => window.macCalls.map(x=>x.action).filter(x=>["duck","restore"].includes(x)));
    await page.waitForTimeout(950);
    assert.deepEqual(await ducks(),["duck"]);
    await page.evaluate(()=>window.endVoice());
    await page.waitForFunction(()=>window.macCalls.some(x=>x.action==="restore"));
    assert.deepEqual(await ducks(),["duck","restore"]);
    await shot("mac-music");
    if (process.env.SHOTS)
      await page.locator("#radio").screenshot({
        path: path.join(process.env.SHOTS, "mac-music-panel.png"),
      });
    await page.keyboard.press("Escape");
    await page.click("#home");
    const villa = page.frameLocator("#tideView");
    await villa
      .locator('#radio[data-playing="music"]')
      .waitFor({ state: "attached" });
    await villa.locator("#studioMix").click();
    assert.equal(await villa.locator("#fmTitle").innerText(), "Blue Hour");
    const dialog = villa.locator("#mix");
    const tabs = villa.locator(".amCategories button");
    assert.equal(Math.round((await dialog.boundingBox()).width), 640);
    assert.equal(
      await tabs.evaluateAll(
        (nodes) => new Set(nodes.map((b) => b.offsetTop)).size,
      ),
      1,
    );
    if (process.env.SHOTS)
      await dialog.screenshot({
        path: path.join(process.env.SHOTS, "mac-music-zh.png"),
      });
    await page.setViewportSize({ width: 390, height: 710 });
    assert.ok((await dialog.boundingBox()).width <= 390);
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await page.setViewportSize({ width: 1280, height: 820 });
    await page.evaluate(() => localStorage.removeItem("tidenest.language"));
    await villa.locator("#closeMix").click();
    await villa.locator(".homeLinks a[href*=work]").click();
    await page.waitForSelector("#tideView", { state: "detached" });
    await open();
    await playing("music");
    await page.click("#fmNext");
    assert.equal(await page.innerText("#fmTitle"), "Moonrise");
    await page.click("#fmPrev");
    assert.equal(await page.innerText("#fmTitle"), "Blue Hour");
    await page.fill("#fmSeek", "55");
    await page.fill("#macVolume", "37");
    assert.deepEqual(
      await page.evaluate(() => [
        window.macTrack.position,
        window.macTrack.volume,
      ]),
      [55, 37],
    );
    await page.evaluate(() =>
      Object.assign(window.macTrack, {
        title: "Outside <Music>",
        playing: false,
        volume: 56,
      }),
    );
    await page.waitForSelector("#listen[aria-pressed=false]");
    assert.equal(await page.innerText("#fmTitle"), "Outside <Music>");
    assert.equal(await page.inputValue("#macVolume"), "56");
    await page.click("#listen");
    await playing("music");
    await page.selectOption("#fmTimer", "15");
    await page.waitForSelector("#listen[aria-pressed=false]");
    assert.equal(await page.evaluate(() => window.macTrack.playing), false);
    await page.click("[data-am=picks]");
    await page.click(".amItems button:first-child");
    assert.equal(
      await page.evaluate(() =>
        window.macCalls.some((m) => m.key === "coffee"),
      ),
      true,
    );
    await page.click("[data-am=recommendations]");
    await page.waitForSelector('.amItems button:has-text("New Music")');
    await page.evaluate(() =>
      Object.assign(window.macTrack, {
        playing: false,
        title: "",
        artist: "",
        album: "",
        duration: 0,
      }),
    );
    await page.waitForSelector('#fmTitle:text("尚未播放")');
    await page.click("#listen");
    await page.click('.amItems button:has-text("Ocean <Blue>")');
    await playing("music");
    assert.equal(await page.innerText("#fmTitle"), "Ocean <Blue>");
    await page.click("[data-am=radio]");
    await page.click("[data-stream=piano]");
    await playing("music");
    assert.equal(await page.innerText("#fmTitle"), "piano");
    assert.equal(await page.isVisible("#fmSeek"), false);
    await page.click("#fmConnect");
    assert.equal(await page.evaluate(() => window.macTrack.playing), true);
    assert.equal(await page.inputValue("#musicVolume"), "35");
    assert.equal(await page.locator(".fmRecord img").count(), 0);
    await page.click("#fmConnect");
    await playing("music");
    await page.click("[data-source=local]");
    await page.click("[data-record=latte]");
    await playing("latte");
    assert.equal(await page.evaluate(() => window.macTrack.playing), false);
    assert.equal(
      await page.evaluate(() => window.macCalls.at(-1).action),
      "disconnect",
    );
    assert.deepEqual(errors, []);
    console.log(
      "Radio controls, privacy, retries, timer, mobile layout and simulated Music sync passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
