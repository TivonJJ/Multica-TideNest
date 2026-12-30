// Compare submitted work for a still overview. These are not frame-time or VRAM measurements.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: "chromium",
    headless: true,
    args: ["--mute-audio"],
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
    });
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    assert.equal(
      (await (await p.request.get(url + "/api/office")).json()).demo,
      true,
    );
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      localStorage.setItem("atm.coast.weather", "clear");
      localStorage.setItem("atm.coast.time", "day");
    });
    // Instrument only this isolated client. Aggregate the main pass and all
    // postprocessing passes, excluding periodic shadow refreshes.
    await p.route("**/villa.js", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          `
       window.overviewLens = (offset = 0) => {
         camera.position.x += offset;
         orbit.update();
         return [...camera.position.toArray(), ...orbit.target.toArray(), camera.zoom];
       };
       window.measureVilla = () => {
         const info = renderer.info;
         const reset = info.autoReset, update = renderer.shadowMap.needsUpdate;
         try {
           info.autoReset = false;
           renderer.shadowMap.needsUpdate = false;
           info.reset();
           renderView(scene);
           return {members:actors.length, style:host.dataset.characters,
             quality:$("graphicsQuality").value, ao:!!(ao && quality.aoWidth && window.tideWindowMode !== "mini"),
             calls:info.render.calls, triangles:info.render.triangles};
         } finally {
           info.reset();
           info.autoReset = reset;
           renderer.shadowMap.needsUpdate = update;
         }
       };
     `,
      });
    });
    await p.goto(url);
    await p.waitForSelector("#names button");
    const results = [];
    for (const style of ["q", "vrm"]) {
      for (const n of [8, 20]) {
        await p.click("#settingsButton");
        await p.click("button[data-section=characters]");
        await p.selectOption("#capacity", String(n));
        await p.selectOption("#characterMode", style);
        await p.waitForSelector(
          '#viewport[data-characters="' + style + '"][data-count="' + n + '"]',
        );
        await p.click("button[data-section=sky]");
        for (const level of ["balanced", "high"]) {
          await p.selectOption("#graphicsQuality", level);
          await p.evaluate(
            () =>
              new Promise((done) =>
                requestAnimationFrame(() =>
                  requestAnimationFrame(() => done()),
                ),
              ),
          );
          const row = await p.evaluate(() => window.measureVilla());
          assert.equal(row.style, style);
          assert.equal(row.members, n);
          assert.equal(row.quality, level);
          assert.ok(row.calls > 0 && row.triangles > 0);
          results.push(row);
        }
        await p.keyboard.press("Escape");
      }
    }
    // A quality change should keep a non-default viewpoint and survive
    // a page reload as a saved preference.
    await p.click("#settingsButton");
    await p.click("button[data-section=sky]");
    const before = await p.evaluate(() => window.overviewLens(2));
    for (const level of ["eco", "ultra", "auto"]) {
      await p.selectOption("#graphicsQuality", level);
      const after = await p.evaluate(() => window.overviewLens());
      assert.ok(after.every((v, i) => Math.abs(v - before[i]) < 1e-6));
    }
    const mode = (value) => p.evaluate((value) => {
      window.tideWindowMode = value;
      window.dispatchEvent(new Event("tidenest-window"));
    }, value);
    await mode("mini");
    await p.setViewportSize({ width: 468, height: 490 });
    await p.waitForFunction(() => document.querySelector("#viewport canvas").width <= 468);
    const mini = await p.evaluate(() => window.measureVilla());
    assert.equal(mini.ao, false);
    assert.equal(mini.quality, "auto");
    await mode("hidden");
    await mode("main");
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.waitForFunction(() => document.querySelector("#viewport canvas").width > 468);
    const restored = await p.evaluate(() => window.overviewLens());
    assert.ok(restored.every((v, i) => Math.abs(v - before[i]) < 1e-6));
    const full = await p.evaluate(() => window.measureVilla());
    assert.equal(full.quality, "auto");
    console.log("Mini / restored overview submissions", mini.calls, full.calls);
    await p.reload();
    await p.waitForSelector("#names button");
    assert.equal(await p.inputValue("#graphicsQuality"), "auto");
    assert.deepEqual(errors, []);
    console.table(results);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
