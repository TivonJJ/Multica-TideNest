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
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (this.src.endsWith("/shore.mp3")) window.sea = this;
        return play.call(this);
      };
    });
    // Test-only lens for the poolside wardrobe, never shipped to the player.
    await p.route("**/villa.js", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          `
        window.poolOutfit=()=>house.getObjectByName("pool-outfit").visible;
        window.rackShot=()=>{
          const lens=new T.PerspectiveCamera(44,1.5,0.1,88);
          lens.position.set(6.5,1.55,-8.44);
          lens.lookAt(6.05,1.08,-12.3);
          renderer.render(scene,lens);
          const url=canvas.toDataURL();
          invalidate=true;
          return url;
        };`,
      });
    });
    const vrm = process.env.CHARACTERS === "vrm";
    if (vrm) await p.addInitScript(() => localStorage.setItem("atm.coast.characters", "vrm"));
    await p.goto(url + "/villa.html");
    if (vrm) await p.waitForSelector("#viewport[data-characters=vrm]");
    await p.waitForSelector("#viewport[data-view=one]");
    await p.keyboard.press("i");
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
    const press = (key) => p.keyboard.press(key);
    const ready = async (label) => {
      await p.waitForFunction(
        (text) =>
          document.getElementById("sportStatus").innerText.includes(text),
        label,
        { timeout: 10000 },
      );
      console.log(label);
    };
    const play = async (stop, label) => {
      await go(stop);
      await p.locator("#use").waitFor();
      await press("e");
      await ready(label);
    };
    await press("m");
    await p.click('button[data-section="audio"]');
    await p.check("#ambience");
    await p.click("#closeMix");
    await go("pool");
    await p.waitForFunction(
      () => window.sea && !window.sea.paused && window.sea.volume > 0,
    );
    await shot("pool");
    await press("v");
    await p.click("#use");
    await ready("游动");
    await p.waitForFunction(() => window.poolOutfit());
    if (process.env.SHOTS) {
      const data = await p.evaluate(() => window.rackShot());
      require("node:fs").writeFileSync(
        path.join(process.env.SHOTS, "bay-rack.png"),
        Buffer.from(data.split(",")[1], "base64"),
      );
    }
    await press("f");
    await shot("swim");
    await press("r");
    await p.waitForFunction(() => !window.poolOutfit());
    await play("shower", "冲洗");
    await shot("shower");
    await press("e");
    await play("volley", "陪练");
    await shot("net");
    await press("n");
    await p.waitForSelector("#bayNotice:visible");
    await press("n");
    await p.waitForSelector("#inspection:visible");
    await p.waitForFunction(() => window.sea.paused);
    await p.click("#resume");
    await p.waitForFunction(
      () => !window.sea.paused && window.sea.volume > 0.3,
    );
    await press("f");
    await ready("接球");
    await p.keyboard.down("s");
    await p.waitForTimeout(810);
    await p.keyboard.up("s");
    await ready("现在击球");
    await press("f");
    await ready("过网");
    await press("r");
    await press("v");
    await go("reef");
    await shot("west");
    await press("e");
    await ready("拾获");
    await play("fishing", "浮漂");
    await press("f");
    await ready("等待咬钩");
    await shot("fish");
    await ready("咬钩了");
    await press("f");
    await ready("收线");
    await p.keyboard.down("f");
    await shot("reel");
    for (let i = 0; i < 8; i++) {
      await p.waitForFunction(
        () =>
          document.querySelector("#lineGauge").hidden ||
          document.querySelector("#lineGauge").classList.contains("warning"),
      );
      await p.keyboard.up("f");
      if (await p.isHidden("#lineGauge")) break;
      await p.waitForFunction(
        () => document.querySelectorAll("#lineGauge progress")[1].value < 0.28,
      );
      await p.keyboard.down("f");
    }
    await ready("上鱼");
    await shot("land");
    await press("f");
    await ready("放流");
    await p.click("#table");
    await ready("钓获 1");
    await press("Escape");
    await p.waitForFunction(() => window.sea.paused);
    assert.deepEqual(errors, []);
    console.log("Recreation OK");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
