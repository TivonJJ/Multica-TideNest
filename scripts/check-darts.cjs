// Isolated local demo only. Exercise the actual boardwalk, not a standalone game.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");

(async () => {
  const browser = await chromium.launch({
    headless: true,
    channel: "chromium",
    args: ["--mute-audio", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 1200, height: 750 },
      reducedMotion: "reduce",
    });
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    assert.ok(
      (await (await page.request.get(url + "/api/office")).json()).demo,
    );
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    page.on("request", (r) => {
      if (r.method() !== "GET") errors.push(r.method());
    });
    const shot = async (name) => {
      if (process.env.SHOTS)
        await page.screenshot({
          path: path.join(process.env.SHOTS, "darts-" + name + ".png"),
        });
    };
    if (process.env.CHARACTERS === "vrm")
      await page.addInitScript(() =>
        localStorage.setItem("atm.coast.characters", "vrm"),
      );
    await page.goto(url);
    if (process.env.CHARACTERS === "vrm")
      await page.waitForSelector("#viewport[data-characters=vrm]");
    await page.waitForSelector("#names button:visible");
    await page.click("#walk");
    await page.keyboard.press("Tab");
    await page.click("#walkExpand");
    await page.waitForSelector('#walkExpand[aria-pressed="true"]');
    await page.click("#openWheel");
    await page.click("[data-tool=walkExpand]");
    await page.waitForSelector('#walkExpand[aria-pressed="false"]');
    await page.click("#route");
    await page.click('[data-stop="darts"]');
    await page.waitForFunction(
      () =>
        document.querySelector("#use").innerText.includes("飞镖") &&
        !document.querySelector("#use").hidden,
    );
    await shot("wall");
    if (process.env.CHARACTERS === "vrm")
      await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.keyboard.press("e");
    const board = page.locator("#darts .dartField");
    await board.waitFor();
    await page.waitForTimeout(450);
    await shot("aim");
    await page.keyboard.down("Space");
    await page.waitForTimeout(694);
    await page.keyboard.up("Space");
    assert.equal(await page.innerText("#darts strong"), "0");
    await page.waitForTimeout(474);
    await shot("flight");
    await page.waitForSelector("#darts[data-phase=hit]");
    await shot("game");
    assert.ok(Number(await page.innerText("#darts strong")) > 0);
    for (let i = 1; i < 9; i++) {
      await page.waitForSelector("#darts[data-phase=aim]");
      if (i === 1) await board.click({ delay: 690 });
      else await page.keyboard.press("Space");
    }
    await page.waitForSelector(".dartReplay:visible");
    assert.match(await page.innerText("#darts output"), /本局/);
    await page.click(".dartReplay");
    assert.equal(await page.innerText("#darts strong"), "0");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#darts", { state: "detached" });
    await page.locator("#viewport canvas").click();
    await page.waitForSelector("#darts[open]");
    await page.click(".dartClose");
    await page.waitForSelector("#darts", { state: "detached" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.click("#route");
    await page.click('[data-stop="beach"]');
    await page.waitForFunction(
      () =>
        document.querySelector("#use").innerText.includes("躺下") &&
        !document.querySelector("#use").hidden,
    );
    await page.keyboard.press("v");
    await page.keyboard.press("e");
    await page.waitForFunction(() =>
      document.querySelector("#drink").innerText.includes("坐起"),
    );
    await shot("rest");
    await page.keyboard.press("f");
    await page.waitForFunction(() =>
      document.querySelector("#drink").innerText.includes("躺下"),
    );
    await page.keyboard.press("e");
    await page.waitForFunction(() =>
      document.querySelector("#use").innerText.includes("躺下"),
    );
    await page.click("#leave");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.click("#panelToggle");
    await page.fill("#memberSearch", "Social Media");
    await page.locator("#memberList button").first().click();
    await page.click("#toggleView");
    await page.waitForSelector("#viewport.conversing");
    await page.waitForTimeout(650);
    await page.click("#talkClose");
    await page.waitForSelector("#viewport.departing", { state: "attached" });
    await page.waitForSelector("#viewport.conversing", { state: "detached" });
    assert.deepEqual(errors, []);
    console.log("漫游全屏、带路、飞镖计分与重开、躺椅和对话退场通过");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
