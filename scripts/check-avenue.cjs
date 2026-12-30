// Only the loopback demo, with a separate headless browser and muted playback.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
(async () => {
  const browser = await chromium.launch({
    headless: true,
    channel: "chromium",
    args: ["--mute-audio"],
  });
  try {
    const p = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 1280, height: 800 },
      reducedMotion: "reduce",
    });
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    assert.ok((await (await p.request.get(url + "/api/office")).json()).demo);
    const errors = [];
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.on("request", (r) => {
      if (r.method() !== "GET" || !r.url().startsWith(url + "/"))
        errors.push(r.url());
    });
    await p.route("**/villa.js", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          `
        window.lens=(x,y,z,a,b,c)=>{
          camera.position.set(x,y,z);
          orbit.target.set(a,b,c);
          orbit.update();
        };
        window.motion=()=>[scene.getObjectByName("lounge-vinyl").rotation.z,scene.getObjectByName("avenue-car").position.x,scene.getObjectByName("lounge-progress").count];
        window.protected=()=>house.children.filter(o=>o.userData.workDisplay && o.visible).length;
        window.record=()=>scene.getObjectByName("lounge-vinyl")?.visible ?? false;`,
      });
    });
    const shot = async (name) => {
      await p.mouse.move(4, 4);
      await p.waitForTimeout(400);
      if (process.env.SHOTS)
        await p.screenshot({
          path: path.join(process.env.SHOTS, "avenue-" + name + ".png"),
        });
    };
    await p.goto(url);
    await p.waitForSelector("#names button");
    await p.evaluate(() => window.lens(0, 50, 29, 0, 0, -3));
    await shot("coast");
    await p.evaluate(() => window.lens(8, 22, -42, 0, 0, -12));
    await shot("sand");
    await p.evaluate(() => window.lens(12, 10, 9, 0, 1.5, 26));
    await shot("street");
    await p.evaluate(() => window.lens(0, 11, 35, 0, 1, 12));
    await shot("garden");
    await p.evaluate(() => window.lens(0, 2, 23, 0, 1.8, 8));
    await shot("privacy");
    assert.equal(await p.evaluate(() => window.protected()), 0);
    assert.ok(await p.isHidden("#names"));
    await p.evaluate(() => window.lens(2.08, 1.7, 8.7, 2.06, 1.74, 20));
    await shot("out");
    await p.keyboard.press("i");
    await p.keyboard.press("Tab");
    await p.waitForSelector("#viewport.walking");
    await p.click("#route");
    await p.click("[data-stop=avenue]");
    await p.waitForSelector("[data-stop=avenue][aria-pressed=true]", {
      state: "attached",
    });
    await p.waitForSelector("[data-stop=avenue][aria-pressed=false]", {
      state: "attached",
    });
    assert.match(await p.innerText("#location"), /椰林大道/);
    assert.ok(!(await p.isVisible("#use")));
    await shot("walk");
    assert.ok(await p.isHidden("#names"));
    await p.click("#leave");
    await p.waitForSelector("#viewport:not(.walking)");
    await p.evaluate(() => window.lens(-10.84, 2.3, 4.32, -10.84, 2.04, 0.45));
    await shot("idle");
    assert.equal(await p.evaluate(() => window.protected()), 3);
    await p.mouse.click(640, 430);
    await p.waitForSelector("#radio:visible", { timeout: 4000 });
    assert.equal(await p.getAttribute("#listen", "aria-pressed"), "true");
    await p.waitForFunction(() => window.record(), null, { timeout: 6000 });
    await shot("select");
    await p.click("#closeMix");
    await shot("latte");
    await p.mouse.click(640, 430);
    await p.click("[data-record=cove]");
    await p.waitForFunction(
      () =>
        window.record() &&
        document.querySelector("#radio").dataset.playing === "cove",
    );
    await p.click("#closeMix");
    await shot("cove");
    const still = await p.evaluate(() => window.motion());
    assert.equal(Math.abs(still[0]), 0);
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await p.waitForFunction(
      ([angle, x]) => {
        const motion = window.motion();
        return (
          motion[0] !== angle &&
          motion[1] !== x &&
          motion[2] > 0 &&
          motion[2] < 27
        );
      },
      still,
      { timeout: 6000 },
    );
    await p.keyboard.press("m");
    await p.click("#listen");
    await p.waitForFunction(() => !window.record());
    await p.click("#closeMix");
    await shot("paused");
    assert.deepEqual(errors, []);
    console.log("大道带路、休息室点选、两张唱片与暂停复位通过");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
