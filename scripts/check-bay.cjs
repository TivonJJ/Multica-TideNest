// Local demo only, new browser profile, no business writes.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
(async () => {
  const headed = process.env.HEADED === "1";
  const browser = await chromium.launch({
    headless: !headed,
    channel: "chromium",
    args: ["--mute-audio", ...(headed ? [] : ["--enable-unsafe-swiftshader"])],
  });
  try {
    const p = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 1200, height: 750 },
      reducedMotion: headed ? "no-preference" : "reduce",
    });
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    p.setDefaultTimeout(46000);
    assert.ok((await (await p.request.get(url + "/api/office")).json()).demo);
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    p.on("request", (r) => {
      if (r.method() !== "GET" || new URL(r.url()).origin !== url)
        errors.push(r.method() + r.url());
    });
    await p.addInitScript(() => {
      window.played = [];
      window.tones = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = async function () {
        await play.call(this);
        window.played.push(this.src.split("/").pop());
        if (this.loop && /\/(latte|cove)\.mp3$/.test(this.src)) window.song = this;
      };
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...a) {
        window.tones.push(this.frequency.value);
        return start.apply(this, a);
      };
    });
    const vrm = process.env.CHARACTERS === "vrm";
    if (vrm)
      await p.addInitScript(() =>
        localStorage.setItem("atm.coast.characters", "vrm"),
      );
    await p.goto(url + "/villa.html");
    if (vrm) await p.waitForSelector("#viewport[data-characters=vrm]");
    await p.waitForSelector("#viewport[data-view=one]");
    await p.click("#myLook");
    await p.waitForFunction(
      () => document.querySelector("#members").value === "local:visitor",
    );
    if (vrm) {
      assert.equal(await p.inputValue("#characterPreset"), "lan");
      assert.ok(await p.isDisabled("#characterPreset"));
    } else {
      await p.click("#accessory button:text('无配饰')");
      await p.click("#accessory button:text('遮阳草帽')");
      await p.click("#expression button:text('开怀')");
      await p.click("#save");
      assert.ok(
        await p.evaluate(() => !!localStorage.getItem("atm.visitor.v1")),
      );
      await p.reload();
      await p.waitForSelector("#viewport[data-view=one]");
      await p.click("#myLook");
      assert.equal(
        await p.innerText("#expression [aria-pressed=true]"),
        "开怀",
      );
      assert.equal(
        await p.innerText("#accessory [aria-pressed=true]"),
        "遮阳草帽",
      );
    }
    await p.click("[data-view=house]");
    assert.equal(await p.getAttribute("#viewport", "data-count"), "8");
    await p.selectOption("#capacity", "20");
    assert.equal(await p.getAttribute("#viewport", "data-count"), "20");
    await p.click("#walk");
    await p.keyboard.press("Tab");
    const shot = async (name) => {
      await p.waitForTimeout(420);
      if (process.env.SHOTS)
        await p.screenshot({
          path: path.join(process.env.SHOTS, "bay-" + name + ".png"),
        });
    };
    const go = async (stop) => {
      const button = "[data-stop=" + stop + "]";
      await p.click("#route");
      await p.click(button);
      await p.waitForSelector(button + "[aria-pressed=true]", {
        state: "attached",
      });
      await p.waitForSelector(button + "[aria-pressed=false]", {
        state: "attached",
      });
      console.log(stop, await p.innerText("#location"));
    };
    await p.keyboard.press("m");
    await p.waitForSelector("#mix[open]");
    assert.equal(await p.getAttribute("#listen", "aria-pressed"), "true");
    await p.waitForFunction(() => window.played.includes("latte.mp3"));
    await p.click("[data-record=cove]");
    await p.waitForFunction(() => window.played.includes("cove.mp3"));
    await p.click('button[data-section="audio"]');
    await p.selectOption("#reactionSource","local");
    await p.click("#tryReaction");
    await p.waitForFunction(() =>
      window.played.some((name) => /^surprise-[fm]\.mp3$/.test(name)),
    );
    assert.equal(await p.isChecked("#reactions"), true);
    await p.check("#reactions");
    for (const id of ["swim", "reel", "peck"]) {
      await p.selectOption("#audition", id);
      await p.click("#tryFx");
      await p.waitForFunction(
        (name) => window.played.includes(name + ".mp3"),
        id,
      );
    }
    const time = await p.evaluate(() => {
      window.dispatchEvent(new Event("blur"));
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
      return window.song.currentTime;
    });
    await p.waitForFunction(
      (t) => !window.song.paused && window.song.currentTime > t,
      time,
      { timeout: 3500 },
    );
    await p.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await p.check("#chimes");
    await p.check("#effects");
    await shot("radio");
    await p.click("#closeMix");
    await p.mouse.move(550, 70);
    await p.mouse.down();
    await p.mouse.move(550, 665, { steps: 5 });
    await p.mouse.up();
    await shot("feet");
    await go("cafe");
    await shot("cafe");
    await p.keyboard.press("e");
    await p.waitForSelector("#drink:visible");
    await shot("coffee");
    await p.keyboard.press("f");
    await p.waitForFunction(() => window.played.includes("sip.mp3"));
    await p.waitForSelector("#drink:enabled");
    await p.keyboard.press("v");
    await shot("third");
    await go("beach");
    await shot("beach");
    await p.click("#use");
    await p.waitForSelector("#bayNotice:visible");
    await p.waitForFunction(
      () => window.tones.includes(340) && window.song.volume < 0.2,
    );
    await shot("rest");
    await p.keyboard.press("v");
    await shot("first");
    await p.keyboard.press("r");
    await p.waitForFunction(() =>
      document.querySelector("#drink").textContent.includes("坐起"),
    );
    await p.keyboard.press("n");
    await p.waitForSelector("#inspection:visible");
    await shot("office");
    await p.click("#resume");
    assert.equal(await p.innerText("#location"), "伞下躺椅");
    assert.match(await p.innerText("#table"), /拿起/);
    await p.click("#table");
    await p.waitForSelector("#drink:visible");
    await p.keyboard.press("n");
    await p.click("#bayNotice");
    await p.keyboard.press("Escape");
    await p.waitForSelector("#drink:visible");
    await shot("return");
    await p.keyboard.press("e");
    await p.waitForFunction(
      () => document.querySelector("#location").textContent === "潮汐湾沙滩",
    );
    await p.waitForFunction(() => window.song.volume === 0.45);
    const result = await p.evaluate(() => ({
      played: window.played,
      tones: window.tones,
      volume: window.song.volume,
      paused: window.song.paused,
    }));
    console.log(result);
    assert.ok(
      result.played.includes("cup.mp3") && result.played.includes("fabric.mp3"),
    );
    assert.equal(result.paused, false);
    await p.click("#leave");
    await p.waitForSelector("#viewport[data-view=house]");
    await p.click("#studioMix");
    await p.click("#listen");
    assert.equal(await p.evaluate(() => window.song.paused), true);
    await p.keyboard.press("Escape");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
