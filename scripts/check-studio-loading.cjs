// Local DEMO, isolated browser storage. Hold individual VRMs at the network
// boundary so even a fast machine exercises slow loading and obsolete replies.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
(async () => {
  const browser = await chromium.launch({
    headless: true,
    channel: "chromium",
    args: ["--mute-audio"],
  });
  try {
    const p = await browser.newPage({ locale: "zh-CN", viewport: { width: 1280, height: 800 } });
    p.setDefaultTimeout(12000);
    assert.ok((await (await p.request.get(url + "/api/office")).json()).demo);
    const errors = [],
      models = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (r.url().endsWith(".vrm")) models.push(r.url().split("/").pop());
      if (r.method() !== "GET") errors.push(r.method());
    });
    await p.addInitScript(() =>
      localStorage.setItem("atm.coast.characters", "vrm"),
    );
    await p.route("**/villa.js", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          `
        window.studioFrames = new Set();
        const draw=renderer.render.bind(renderer);
        renderer.render=(world,...args)=>{
          if(world===studio) for(const v of actors) window.studioFrames.add(v.cast?.key??"q");
          return draw(world,...args);
        };
        window.studioCheck=()=>({built:!!villa,frames:[...window.studioFrames],
          actor:actors[0]?.body.uuid, key:actors[0]?.cast?.key});
      `,
      });
    });
    function hold(file) {
      let release;
      const blocked = new Promise((done) => (release = done));
      const ready = p.route(
        "**/models/cast/" + file,
        async (route) => {
          const fail = await blocked;
          if (fail) await route.abort();
          else await route.continue();
        },
        { times: 1 },
      );
      return { release, ready };
    }
    const snow = hold("yuki.vrm");
    await snow.ready;
    const loading = '#viewport[data-characters=loading][data-count="1"]';
    const ready = '#viewport[data-characters=vrm][data-count="1"]';
    const state = () => p.evaluate(() => window.studioCheck());
    const first = p.waitForRequest("**/models/cast/yuki.vrm");
    await p.goto(url + "/villa.html?try=yuki&view=talk");
    await first;
    await p.waitForSelector(loading);
    await p.click("button[data-view=face]");
    await p.click("button[data-view=one]");
    assert.ok(await p.isVisible("#castLoading"));
    assert.deepEqual((await state()).frames, []);
    assert.deepEqual(models, ["yuki.vrm"]);
    snow.release();
    await p.waitForSelector(ready);
    await p.waitForFunction(() => window.studioFrames.has("yuki"));
    const initial = await state();
    assert.equal(initial.built, false);
    assert.deepEqual(initial.frames, ["yuki"]);
    await p.click("button[data-view=face]");
    assert.equal((await state()).actor, initial.actor);

    // A late failure for another role must not switch the active lens to Q.
    const old = hold("mei.vrm");
    await old.ready;
    const oldRequest = p.waitForRequest("**/models/cast/mei.vrm");
    await p.click("[data-id=mei]");
    await oldRequest;
    await p.click("[data-id=yuki]");
    await p.waitForSelector(ready);
    const failed = p.waitForEvent("requestfailed", {
      predicate: (r) => r.url().endsWith("/mei.vrm"),
    });
    old.release(true);
    await failed;
    await p.click("button[data-view=talk]");
    await p.waitForSelector(ready);
    assert.deepEqual((await state()).frames, ["yuki"]);
    assert.equal((await state()).key, "yuki");
    assert.equal(await p.inputValue("#characterMode"), "vrm");

    // Leaving the studio must not depend on completion of the model fetch.
    const leaving = hold("cha.vrm");
    await leaving.ready;
    const last = p.waitForRequest("**/models/cast/cha.vrm");
    await p.click("[data-id=cha]");
    await last;
    await p.click('.homeLinks a[href*="v=work"]');
    await p.waitForSelector("#results tbody");
    leaving.release(true);
    await p.click(".mast [data-tab=agenda]");
    await p.waitForSelector(".panels.agenda");
    await p.goBack();
    await p.waitForSelector(".mast [data-tab=work][aria-pressed=true]");
    assert.deepEqual(models, ["yuki.vrm", "mei.vrm", "cha.vrm"]);
    assert.deepEqual(errors, []);
    console.log(
      "成人首帧、单人按需加载、镜头复用、过期请求、加载中切页和历史返回通过",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
