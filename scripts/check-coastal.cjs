const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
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
    const snap = await (await p.request.get(url + "/api/office")).json();
    assert.equal(snap.demo, true);
    // Keep the same roster and schedule boundaries while checking row counts.
    await p.route("**/api/office", (route) => route.fulfill({ json: snap }));
    await p.route("**/api/events", (route) => route.fulfill({ status: 204 }));
    const errors = [];
    p.setDefaultTimeout(16000);
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.on("request", (r) => {
      if (
        r.method() !== "GET" ||
        (/^https?:/.test(r.url()) && new URL(r.url()).origin !== url)
      )
        errors.push(r.url());
    });
    const shot = async (name) => {
      await p.mouse.move(2, 2);
      if (name.startsWith("board")) {
        assert.ok(
          await p.evaluate(() => {
            const panel = document
              .querySelector(".distribution")
              .getBoundingClientRect();
            const legend = document
              .querySelector(".stateLegend")
              .getBoundingClientRect();
            return (
              legend.left >= panel.left &&
              legend.right <= panel.right + 1 &&
              legend.top >= panel.top - 1 &&
              legend.bottom <= panel.bottom + 1
            );
          }),
          "图例应与圆环并排留在成员状态卡片内",
        );
      }
      if (process.env.SHOTS)
        await p.screenshot({
          path: path.join(process.env.SHOTS, "coastal-" + name + ".png"),
        });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " viewport",
      );
    };
    const tab = (name) => p.click('button[data-section="' + name + '"]');
    const check = async (selector, count) => {
      await p.click(selector);
      assert.equal(await p.locator("tbody tr").count(), count, selector);
      await p.click(".meta button");
    };
    await p.goto(url + "/dashboard.html#v=work");
    await p.waitForSelector(".donut");
    await shot("board");
    await check(
      '[data-filter="people:idle"]',
      snap.agents.filter((a) => a.state === "idle").length,
    );
    const group = await p
      .locator(".squads button")
      .first()
      .getAttribute("data-filter");
    await check(
      ".squads button",
      snap.agents.filter((a) => (a.squad || "") === group.slice(6)).length,
    );
    await p.click('[data-tab="agenda"]');
    await p.waitForSelector(".agenda");
    await shot("agenda");
    await check(
      '[data-filter="paused"]',
      snap.schedules.filter((a) => a.status === "paused").length,
    );
    const total = await p.locator(".queue button").count();
    await check('[data-filter="upcoming"]', total);
    const idx = await p
      .locator(".bars button")
      .evaluateAll((bs) =>
        bs.findIndex((b) => Number(b.firstElementChild.textContent) > 0),
      );
    if (idx >= 0) {
      const selector = '[data-filter="slot:' + idx + '"]';
      await check(
        selector,
        Number(
          await p
            .locator(selector + " small")
            .first()
            .textContent(),
        ),
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("agenda-mobile");
    await p.click(".mast [data-tab=work]");
    await p.waitForSelector(".donut");
    await shot("board-mobile");
    await p.click("#audio-settings");
    await shot("alerts-mobile");
    async function checkScroll() {
      const result = await p.evaluate(() => {
        const dialog = document.querySelector("dialog[open]");
        const area = dialog.querySelector(".settingContent");
        const tabs = dialog.querySelector(".settingTabs");
        const top = tabs.getBoundingClientRect().top;
        area.scrollTop = area.scrollHeight;
        return {
          themed:
            getComputedStyle(area, "::-webkit-scrollbar-thumb").borderRadius ===
            "999px",
          scrolls: area.scrollTop > 0,
          fits:
            area.scrollWidth <= area.clientWidth &&
            dialog.scrollHeight <= dialog.clientHeight + 1,
          fixed: tabs.getBoundingClientRect().top === top,
          locked:
            getComputedStyle(document.documentElement).overflowY === "hidden",
        };
      });
      assert.deepEqual(result, {
        themed: true,
        scrolls: true,
        fits: true,
        fixed: true,
        locked: true,
      });
    }
    await checkScroll();
    await tab("sky");
    assert.equal(
      await p.locator(".settingContent").evaluate((el) => el.scrollTop),
      0,
    );
    assert.equal(await p.inputValue("#lookSensitivity"), "100");
    await p.fill("#lookSensitivity", "175");
    assert.equal(await p.innerText("#lookValue"), "175%");
    await checkScroll();
    await p.selectOption("#dayTime", "dusk");
    await p.selectOption("#weather", "rain");
    await p.click("#closeSettings");
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.unroute("**/api/office");
    await p.unroute("**/api/events");
    await p.click("#home");
    await p.waitForSelector("#names button");
    await p.click("#settingsButton");
    assert.equal(await p.inputValue("#dayTime"), "dusk");
    assert.equal(await p.inputValue("#weather"), "rain");
    assert.equal(await p.inputValue("#lookSensitivity"), "175");
    assert.equal(await p.innerText("#lookValue"), "175%");
    await p.click("#resetLookSpeed");
    assert.equal(await p.inputValue("#lookSensitivity"), "100");
    await shot("settings");
    await tab("audio");
    await shot("audio");
    await p.click("#closeMix");
    await p.keyboard.press("m");
    await p.waitForSelector("#radio:visible");
    await p.click("[data-record=cove]");
    await shot("radio");
    await p.click("#closeMix");
    const checkFullscreen = async (on) => {
      await p.waitForSelector(`#expand[aria-pressed="${on}"]`);
      assert.equal(await p.isVisible(".coastalHeader"), !on);
      assert.equal(await p.isVisible("#sceneSettings"), on);
      if (!on) return;
      assert.ok(
        await p.locator("#viewport").evaluate((host) => {
          const rect = host.getBoundingClientRect();
          return (
            rect.top === 0 &&
            rect.width === innerWidth &&
            rect.height === innerHeight
          );
        }),
      );
      await p.click("#sceneSettings");
      await p.waitForSelector("#weather:visible");
      await p.click("#closeMix");
    };
    await checkFullscreen(false);
    await p.click("#expand");
    await p.waitForFunction(
      () => document.fullscreenElement === document.documentElement,
    );
    await checkFullscreen(true);
    await shot("fullscreen");
    await p.click("#sceneSettings");
    await p.keyboard.press("Escape");
    await p.waitForSelector("#mix", { state: "hidden" });
    await p.click("#panelToggle");
    await p.waitForSelector("#memberSearch");
    await p.keyboard.press("Escape");
    await p.waitForSelector("#memberSearch", { state: "hidden" });
    await p.keyboard.press("Escape");
    await checkFullscreen(true);
    assert.ok(await p.evaluate(() => !!document.fullscreenElement));
    await p.click("#walk");
    await p.keyboard.press("Tab");
    await p.waitForSelector("#walkSettings");
    await p.click("#walkMembers");
    await p.waitForSelector("#memberSearch");
    await p.keyboard.press("Escape");
    await p.waitForSelector("#memberSearch", { state: "hidden" });
    await p.keyboard.press("Escape");
    assert.ok(await p.isVisible("#viewport.walking"));
    assert.ok(await p.evaluate(() => !!document.fullscreenElement));
    await p.click("#leave");
    await checkFullscreen(true);
    await p.click("#expand");
    await p.waitForFunction(() => !document.fullscreenElement);
    await checkFullscreen(false);
    // Simulate refusal after native entry. Escape must still leave the
    // viewport layout intact and no subsequent automatic entry is allowed.
    await p.evaluate(() => {
      navigator.keyboard.lock = async (keys) => {
        window.lockAttempt = keys;
        throw new DOMException("denied", "NotAllowedError");
      };
    });
    await p.click("#expand");
    await p.waitForFunction(
      () => window.lockAttempt && !document.fullscreenElement,
    );
    assert.deepEqual(await p.evaluate(() => window.lockAttempt), ["Escape"]);
    await p.keyboard.press("Escape");
    await checkFullscreen(true);
    await p.click("#expand");
    await checkFullscreen(false);
    await p.evaluate(() => {
      delete navigator.keyboard.lock;
      document.documentElement.requestFullscreen = () =>
        Promise.reject(new Error("unsupported"));
    });
    await p.click("#expand");
    await checkFullscreen(true);
    await p.keyboard.press("Escape");
    await checkFullscreen(true);
    await p.click("#expand");
    await checkFullscreen(false);
    await p.keyboard.press("5");
    assert.equal(await p.isVisible("#viewport.walking"), false);
    await p.keyboard.press("i");
    await p.waitForSelector("#viewport.walking");
    await p.keyboard.press("Tab");
    await shot("walk");
    await p.click("#walkSettings");
    await p.waitForSelector("#weather:visible");
    await p.click("#closeMix");
    await p.keyboard.press("i");
    await p.waitForSelector("#viewport:not(.walking)");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click("#expand");
    await checkFullscreen(true);
    await p.click("#expand");
    await checkFullscreen(false);
    await p.click("#studioMix");
    await shot("radio-mobile");
    await tab("audio");
    await shot("audio-mobile");
    await p.setViewportSize({ width: 390, height: 520 });
    await checkScroll();
    await shot("audio-scrolled");
    await p.click("#closeMix");
    await p.evaluate(() => {
      window.originalRadio = document.getElementById("radio");
    });
    await p.click(".homeLinks a[href*=work]");
    const board = p.frameLocator("#tideView");
    await board.locator("#audio-settings").waitFor();
    assert.equal(await board.locator("#fmMini").count(), 0);
    await board.locator("#audio-settings").click();
    await board.locator('[data-section="radio"]').click();
    assert.equal(await board.locator("#station").inputValue(), "cove");
    assert.equal(
      await board.locator("#listen").getAttribute("aria-pressed"),
      "true",
    );
    assert.ok(
      await p.evaluate(
        () =>
          window.originalRadio ===
          document
            .querySelector("#tideView")
            .contentDocument.getElementById("radio"),
      ),
    );
    await board.locator("#closeSettings").click();
    await board.locator("#home").click();
    await p.waitForSelector("#tideView", { state: "detached" });
    assert.ok(
      await p.evaluate(
        () => window.originalRadio === document.getElementById("radio"),
      ),
    );
    // Observe the real walk camera state in this isolated demo only.
    await p.route("**/walk.js", async route => {
      const response = await route.fetch();
      const body = (await response.text()).replace("const position = { ...stops.entry", "const position = window.testView = { ...stops.entry");
      await route.fulfill({response,body});
    });
    // Simulate the AppKit bridge without taking over the tester's cursor.
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.addInitScript(() => {
      window.webkit = {
        messageHandlers: {
          tideWindow: {
            async postMessage(msg) {
              if (msg.action === "fullscreen") {
                window.tideFullscreen = !window.tideFullscreen;
                window.dispatchEvent(new Event("tidenest-window"));
              }
              if (msg.action === "look") window.captured = msg.capture;
              return true;
            },
          },
        },
      };
    });
    await p.goto(url);
    await p.waitForSelector("#viewport[data-view=house]");
    await p.click("#expand");
    await p.waitForSelector('#expand[aria-pressed="true"]');
    assert.equal(await p.evaluate(() => document.fullscreenElement), null);
    await p.keyboard.press("i");
    await p.waitForFunction(
      () =>
        window.captured &&
        document.documentElement.hasAttribute("data-native-look"),
    );
    const expectedYaw = await p.evaluate(() => {
      const before = window.testView.yaw;
      for(let i=0;i<40;i++) window.dispatchEvent(new CustomEvent("tidenest-motion",{detail:[32,0]}));
      return before - 1280 * 0.003;
    });
    const checkYaw = async () => assert.ok(Math.abs(await p.evaluate(()=>window.testView.yaw) - expectedYaw) < 1e-6);
    await checkYaw();
    await p.evaluate(() => {
      const slider = document.getElementById("lookSensitivity");
      window.beforeLook = {...window.testView};
      slider.value = 50;
      slider.dispatchEvent(new Event("input"));
      window.dispatchEvent(new CustomEvent("tidenest-motion", {detail:[80,40]}));
    });
    assert.ok(await p.evaluate(() =>
      Math.abs(window.testView.yaw - window.beforeLook.yaw + 0.12) < 1e-6 &&
      Math.abs(window.testView.pitch - window.beforeLook.pitch + 0.06) < 1e-6));
    await p.evaluate(() => {
      document.getElementById("resetLookSpeed").click();
      window.dispatchEvent(new CustomEvent("tidenest-motion", {detail:[-40,-20]}));
    });
    await checkYaw();
    await p.keyboard.down("x");
    await p.waitForSelector("#chat:visible");
    await p.evaluate(() =>
      window.dispatchEvent(
        new CustomEvent("tidenest-motion", { detail: [75, 0] }),
      ),
    );
    await p.waitForSelector("#chat .lit");
    await p.keyboard.press("Escape");
    await p.keyboard.up("x");
    await p.keyboard.press("Tab");
    await p.waitForFunction(() => window.captured === false);
    await p.keyboard.press("l");
    await p.waitForFunction(() => window.captured);
    await checkYaw();
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => !window.captured);
    await p.click("#leave");
    await p.click("#briefs");
    await p.evaluate(() => window.tideEscape());
    assert.equal(await p.isVisible("#reports"), false);
    await p.click("#sceneSettings");
    await p.evaluate(() => window.tideEscape());
    assert.equal(await p.isVisible("#mix"), false);
    assert.equal(await p.evaluate(() => window.tideFullscreen), true);
    await p.click("#expand");
    await p.waitForSelector('#expand[aria-pressed="false"]');
    assert.deepEqual(errors, []);
    console.log(
      "看板、日程图表筛选、设置跨页、放大、I / M、默认开启声音、手机布局和只读检查通过",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
