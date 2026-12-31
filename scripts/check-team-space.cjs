// Loopback demo only. All clicks use the same camera and scene as the player.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const base = "http://127.0.0.1:" + (process.env.PORT || 3050);
(async () => {
  const browser = await chromium.launch({
    headless: true,
    ignoreDefaultArgs: ["--hide-scrollbars"],
    channel: "chromium",
    args: ["--mute-audio"],
  });
  try {
    const p = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    const snap = await (await p.request.get(base + "/api/office")).json();
    assert.ok(
      snap.demo && snap.todos?.length,
      "Use the updated local DEMO service",
    );
    const errors = [];
    p.setDefaultTimeout(20000);
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.on("request", (r) => {
      if (r.method() !== "GET" || !r.url().startsWith(base + "/"))
        errors.push(r.method());
    });
    const shot = async (name) => {
      await p.mouse.move(4, 4);
      if (process.env.SHOTS)
        await p.screenshot({
          path: path.join(process.env.SHOTS, "nest-" + name + ".png"),
        });
    };
    // Position the existing orbit camera for the two off-axis screenshot checks.
    await p.route("**/villa.js", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          `
        window.stationCenter = id => {
          let screen;
          scene.traverseVisible(o=>{if(o.userData.station===id)screen=o});
          const p=screen.getWorldPosition(new T.Vector3()).project(camera);
          const rect=canvas.getBoundingClientRect();
          return [rect.left+(1+p.x)*rect.width/2, rect.top+(1-p.y)*rect.height/2];
        };
        window.inspectEntry = (x,y,z,tx,ty,tz) => {
          camera.position.set(x,y,z);
          orbit.target.set(tx,ty,tz);
          orbit.update();
        };`,
      });
    });
    if (process.env.CHARACTERS === "vrm")
      await p.addInitScript(() =>
        localStorage.setItem("atm.coast.characters", "vrm"),
      );
    await p.goto(base);
    if (process.env.CHARACTERS === "vrm")
      await p.waitForSelector("#viewport[data-characters=vrm]");
    await p.waitForSelector("#names button");
    assert.equal((await p.innerText(".wordmark")).trim(), "TideNest");
    assert.ok(
      await p.evaluate(
        () => document.querySelector(".wordmark img").naturalWidth > 0,
      ),
    );
    await shot("home");
    async function clickScreen(id) {
      const [x, y] = await p.evaluate((id) => window.stationCenter(id), id);
      await p.mouse.click(x, y);
    }
    async function station(id) {
      await clickScreen(id);
      await p.waitForSelector('#roomPanel[open][data-room="' + id + '"]', {
        timeout: 5000,
      });
      await shot(id);
    }
    await station("whiteboard");
    for (const view of ["activity", "plans", "ranking", "whiteboard"]) {
      await p.click('[data-room-view="'+view+'"]');
      const fits = await p.locator("#roomPanel").evaluate(panel=>{
        const list=panel.querySelector("#roomList");
        return panel.clientWidth >= 1000 && list.clientHeight > 540 &&
          list.scrollWidth <= list.clientWidth && panel.scrollHeight <= panel.clientHeight + 1;
      });
      assert.ok(fits, view);
    }
    assert.equal(await p.locator("#roomList> *").count(), snap.todos.length);
    await p.locator("#roomList button").first().click();
    await p.waitForSelector("#talk.drawer[open]");
    assert.equal(await p.inputValue("#recipient"), snap.todos[0].agentId);
    await p.click("#talkClose");
    for (const x of [555, 880]) {
      await p.mouse.click(x, 615);
      assert.ok(!(await p.isVisible("#roomPanel")));
    }
    await station("whiteboard");
    await p.click("[data-room-view=plans]");
    assert.equal(await p.locator("#roomList> *").count(), snap.schedules.length);
    await shot("agenda");
    await p.click("[data-room-view=ranking]");
    await shot("ranking");
    const { teamSpace } = await import("../public/team-space.js");
    const { ranking } = teamSpace(snap);
    assert.equal(await p.locator("#roomList i").count(), ranking.length);
    if (!ranking.length)
      assert.match(await p.innerText("#roomList"), /今日暂无已结束的执行/);
    await p.click("#closeRoom");
    await station("ideas");
    await p.selectOption(
      "#ideaMember",
      snap.agents.find((a) => a.blocked.length).id,
    );
    await p.selectOption("#ideaMode", "explore");
    await p.fill("#ideaText", "给第一次来访的小队设计一场欢迎仪式");
    await shot("discuss");
    await p.click("#discuss");
    await p.waitForSelector("#talk.drawer[open]");
    assert.match(await p.inputValue("#draftMessage"), /三种不同的方案/);
    assert.equal(await p.inputValue("#blockers"), "");
    assert.ok(await p.isChecked("#freshChat"));
    assert.ok(await p.isDisabled("#sendMessage"));
    await p.fill("#draftMessage", "保留之前的草稿");
    await p.click("#talkClose");
    await station("ideas");
    await p.click("#discuss");
    assert.equal(await p.inputValue("#draftMessage"), "保留之前的草稿");
    await p.click("#talkClose");
    await p.keyboard.press("i");
    await p.keyboard.press("Tab");
    await p.waitForSelector("#viewport.walking");
    for (const [stop, id] of [
      ["whiteboard", "whiteboard"],
      ["activity", "activity"],
      ["office", "ideas"],
    ]) {
      await p.click("#route");
      await p.click('[data-stop="' + stop + '"]');
      await p.waitForSelector('[data-stop="' + stop + '"][aria-pressed=true]', {
        state: "attached",
      });
      await p.waitForSelector(
        '[data-stop="' + stop + '"][aria-pressed=false]',
        { state: "attached", timeout: 45000 },
      );
      await shot("near-" + stop);
      await p.keyboard.press("e");
      await p.waitForSelector('#roomPanel[open][data-room="' + id + '"]');
      await p.click("#closeRoom");
      console.log(stop, "OK");
    }
    await p.click("#leave");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    await shot("mobile");
    await clickScreen("whiteboard");
    await p.waitForSelector('#roomPanel[open][data-room="whiteboard"]');
    assert.ok(
      await p.evaluate(() => {
        const d = document.getElementById("roomPanel");
        return d.scrollWidth <= d.clientWidth;
      }),
    );
    await shot("tasks-mobile");
    await p.click("[data-room-view=activity]");
    await shot("activity-mobile");
    await p.click("#closeRoom");
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.waitForTimeout(500);
    await p.evaluate(() => window.inspectEntry(1.6, 18, 0.5, 0, 0, 0.5));
    await p.waitForTimeout(350);
    await shot("runner");
    await p.evaluate(() =>
      window.inspectEntry(5.04, 3.9, -12.25, 5.04, 1.68, -6.36),
    );
    await p.waitForTimeout(350);
    await shot("back");
    await station("activity");
    assert.match(
      await p.innerText("#roomStats"),
      /需协助[\s\S]*待评审[\s\S]*已完成/,
    );
    assert.equal(await p.locator("#roomList > *").count(), snap.issues.length);
    await p.locator("#roomList button").first().click();
    await p.waitForSelector("#talk.drawer[open]");
    const recipient = await p.inputValue("#recipient");
    assert.ok(
      snap.issues.some(
        (i) => i.status === "blocked" && i.agentId === recipient,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      "TideNest、双面屏和执行榜、灵感室、草稿保护、漫游交互和窄屏通过",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
