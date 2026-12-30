// Muted demo only. Observe the actual pixels instead of relying on animation flags.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
(async () => {
  const b = await chromium.launch({
    channel: "chromium",
    headless: true,
    args: ["--mute-audio"],
  });
  try {
    const p = await b.newPage({
      locale: "en-US",
      viewport: { width: 1180, height: 780 },
    });
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    assert.ok((await (await p.request.get(url + "/api/office")).json()).demo);
    const errors = [],
      requests = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (r.url().endsWith(".vrm")) requests.push(r.url());
    });
    await p.route("**/villa.js", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          `
        window.portraitCheck=async(status="done")=>{
          const card=document.getElementById("teamPing");
          card.hidden=false;
          await portrait(card,{agentId:actors[0].agent.id,status});
          const image=card.querySelector(".noticeFace");
          if(!image) throw Error("No portrait");
          window.initialPortrait=image.toDataURL();
          return image.dataset.mood;
        };
        window.frameChanged=()=>document.querySelector("#teamPing .noticeFace")?.toDataURL()!==window.initialPortrait;
      `,
      });
    });
    await p.goto(url);
    await p.waitForSelector("#names button");
    for (const mode of ["q", "vrm"]) {
      await p.click("#settingsButton");
      await p.selectOption("#graphicsQuality", "eco");
      await p.click("[data-section=characters]");
      await p.selectOption("#characterMode", mode);
      await p.waitForSelector("#viewport[data-characters=" + mode + "]");
      await p.keyboard.press("Escape");
      assert.equal(await p.evaluate(() => window.portraitCheck("done")), "joy");
      const el = p.locator("#teamPing .noticeFace");
      if (process.env.SHOTS)
        await el.screenshot({
          path: path.join(process.env.SHOTS, mode + "-joy.png"),
        });
      await p.waitForFunction(() => window.frameChanged(), null, {
        timeout: 4000,
      });
      if (process.env.SHOTS)
        await el.screenshot({
          path: path.join(process.env.SHOTS, mode + "-nod.png"),
        });
      await p.emulateMedia({ reducedMotion: "reduce" });
      assert.equal(
        await p.evaluate(() => window.portraitCheck("failure")),
        "shock",
      );
      await p.waitForTimeout(1250);
      assert.equal(await p.evaluate(() => window.frameChanged()), false);
      await p.emulateMedia({ reducedMotion: "no-preference" });
    }
    assert.equal(requests.length, 5);
    assert.deepEqual(errors, []);
    console.log(
      "Both styles change frames, respect reduced motion and share five VRM files",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
