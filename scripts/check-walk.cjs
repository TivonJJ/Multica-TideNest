// With a local DEMO=1 server. Never attach to a personal browser profile.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
(async () => {
  const headed = process.env.HEADED === "1";
  const browser = await chromium.launch({
    headless: !headed,
    channel: "chromium",
    args: headed ? [] : ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 960, height: 600 },
      reducedMotion: headed ? "no-preference" : "reduce",
    });
    p.setDefaultTimeout(30000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    assert.ok((await (await p.request.get(url + "/api/office")).json()).demo);
    const vrm = process.env.CHARACTERS === "vrm";
    if (vrm)
      await p.addInitScript(() =>
        localStorage.setItem("atm.coast.characters", "vrm"),
      );
    await p.goto(url + "/villa.html");
    if (vrm) await p.waitForSelector("#viewport[data-characters=vrm]");
    const wait = (view) =>
      p.waitForSelector('#viewport[data-view="' + view + '"]');
    await wait("one");
    await p.selectOption("#members", { index: 2 });
    const member = await p.inputValue("#members");
    await p.focus("#members");
    await p.keyboard.press("i");
    await wait("one");
    await p.click("button[data-view=house]");
    await wait("house");
    await p.click("#walk");
    await wait("walk");
    const pointer = (locked) =>
      p.waitForFunction(
        (value) => !!document.pointerLockElement === value,
        locked,
      );
    await pointer(true);
    await p.keyboard.press("Escape");
    await pointer(false);
    await wait("walk");
    await p.keyboard.press("l");
    await pointer(true);
    await p.keyboard.press("l");
    await pointer(false);
    const shot = async (name) => {
      if (process.env.SHOTS)
        await p.screenshot({
          path: path.join(process.env.SHOTS, "walk-" + name + ".png"),
        });
    };
    await shot("entry");
    assert.ok(await p.isHidden("#directions"));
    await p.evaluate(() =>
      window.addEventListener("keydown", (e) => {
        if (e.code === "KeyX" && e.repeat)
          window.repeatConsumed = e.defaultPrevented;
      }),
    );
    await p.keyboard.down("x");
    await p.waitForSelector("#chat:visible");
    await p.hover("[data-tool=route]");
    await shot("tools");
    await p.keyboard.down("x");
    assert.ok(await p.evaluate(() => window.repeatConsumed));
    await p.keyboard.up("x");
    await p.waitForSelector("#directions:visible");
    await p.keyboard.press("g");
    await p.waitForSelector("#directions", { state: "hidden" });
    await p.keyboard.down("x");
    await p.waitForSelector("#chat:visible");
    await p.keyboard.press("Escape");
    await p.keyboard.up("x");
    assert.ok(await p.isHidden("#chat"));
    await p.keyboard.down("w");
    await p.keyboard.press("Space");
    await p.waitForFunction(
      () => document.querySelector("#location").textContent === "办公区",
    );
    await p.evaluate(() => window.dispatchEvent(new Event("blur")));
    await p.keyboard.up("w");
    for (const [stop, room] of [
      ["desk", "会议室"],
      ["office", "灵感室"],
      ["meeting", "会议室"],
      ["cafe", "咖啡吧"],
      ["lounge", "休息室"],
      ["terrace", "海景露台"],
    ]) {
      const selector = '[data-stop="' + stop + '"]';
      await p.click("#route");
      await p.click(selector);
      await p.waitForSelector(selector + "[aria-pressed=true]", {
        state: "attached",
      });
      await p.waitForSelector(selector + "[aria-pressed=false]", {
        state: "attached",
      });
      assert.equal(await p.innerText("#location"), room);
      await shot(stop);
      console.log(stop, room);
    }
    await p.keyboard.press("Escape");
    await wait("house");
    assert.equal(
      await p.locator("#expand").getAttribute("aria-pressed"),
      "false",
    );
    assert.equal(await p.inputValue("#members"), member);
    await p.click("button[data-view=face]");
    await wait("face");
    await p.keyboard.press("i");
    await wait("walk");
    await p.keyboard.press("Tab");
    await p.mouse.move(350, 260);
    await p.mouse.down();
    await p.mouse.move(445, 275, { steps: 4 });
    await p.mouse.up();
    await p.click("#leave");
    await wait("face");
    assert.equal(await p.inputValue("#members"), member);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click("button[data-view=house]");
    await p.click("#expand");
    await p.click("#walk");
    await wait("walk");
    assert.ok(
      await p.evaluate(() =>
        [...document.querySelectorAll(".tour button")].every((b) => {
          const r = b.getBoundingClientRect();
          return (
            r.left >= 0 &&
            r.right <= innerWidth &&
            r.top >= 0 &&
            r.bottom <= innerHeight
          );
        }),
      ),
    );
    if (headed) {
      await p.bringToFront();
      await p.waitForFunction(() => document.hasFocus());
    }
    await p.mouse.click(190, 400);
    await p.waitForFunction(
      () =>
        document.querySelector("#lookHint").textContent.includes("移动鼠标") ||
        document.querySelector("#lookHint").textContent.includes("未锁定"),
    );
    if (await p.evaluate(() => !!document.pointerLockElement)) {
      await p.keyboard.down("x");
      await p.waitForSelector("#chat:visible");
      await p.mouse.move(190, 307, { steps: 5 });
      await p.waitForSelector("#chat .lit");
      await p.mouse.move(190, 400, { steps: 5 });
      await p.waitForFunction(() => !document.querySelector("#chat .lit"));
      await p.keyboard.up("x");
      assert.ok(await p.evaluate(() => !!document.pointerLockElement));
      await p.evaluate(() => document.exitPointerLock());
      await pointer(false);
      await wait("walk");
      await p.click("#leave");
      console.log("指针锁定及释放检查通过");
    } else {
      console.log("当前环境未锁定指针，验证拖动环视");
      const clip = { x: 100, y: 200, width: 180, height: 250 };
      const before = await p.screenshot({ clip });
      await p.mouse.down();
      await p.mouse.move(350, 350, { steps: 4 });
      await p.mouse.up();
      await p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      assert.ok(!before.equals(await p.screenshot({ clip })));
      await p.click("#leave");
    }
    await wait("house");
    assert.equal(
      await p.locator("#expand").getAttribute("aria-pressed"),
      "true",
    );
    assert.deepEqual(errors, []);
    console.log("漫游、跨室带路和退出恢复检查通过");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
