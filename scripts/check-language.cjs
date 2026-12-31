// Run against a local demo only. No personal Chrome profile or real messages.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
(async () => {
  const b = await chromium.launch({
    headless: true,
    channel: "chromium",
    args: ["--mute-audio", "--enable-unsafe-swiftshader"],
  });
  try {
    const errors = [];
    const p = await b.newPage({
      locale: "en-US",
      reducedMotion: "reduce",
      viewport: { width: 1320, height: 840 },
    });
    assert.ok((await (await p.request.get(url + "/api/office")).json()).demo);
    p.setDefaultTimeout(20000);
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    const shot = async (name) => {
      if (process.env.SHOTS)
        await p.screenshot({
          path: path.join(process.env.SHOTS, "lang-" + name + ".png"),
        });
    };
    const inspect = async (name) => {
      const labels = await p.evaluate(() =>
        [
          ...new Set(
            document.body.innerText
              .split("\n")
              .filter((x) => /[一-龥]/.test(x)),
          ),
        ].slice(0, 10),
      );
      assert.deepEqual(
        labels.filter((label) => label !== "简体中文"),
        [],
        name,
      );
      await shot(name);
    };
    async function checkTabs() {
      const tabs = p.locator("dialog[open] .settingTabs");
      assert.equal(await tabs.locator("button").count(), 5);
      assert.ok(await tabs.evaluate(bar => {
        const rect = bar.getBoundingClientRect();
        return bar.scrollWidth <= bar.clientWidth + 1 && [...bar.children].every(button => {
          const r = button.getBoundingClientRect();
          return r.left >= rect.left - 1 && r.right <= rect.right + 1 &&
            button.scrollWidth <= button.clientWidth + 1;
        });
      }));
    }
    await p.goto(url);
    await p.waitForSelector("#names button");
    assert.equal(await p.getAttribute("html", "lang"), "en-US");
    assert.equal(await p.innerText("#studioLink"), "Avatar Studio");
    await inspect("home");
    await p.evaluate(async () => {
      const { localizeDemo } = await import("/demo-language.js");
      const live = {
        demo: false,
        agents: [{ name: "雪", squad: "内容" }],
        issues: [{ title: "广告预算复核" }],
      };
      const previous = JSON.stringify(live);
      localizeDemo(live);
      if (JSON.stringify(live) !== previous)
        throw Error("Real workspace data was translated");
    });
    await p.click("#settingsButton");
    assert.equal(await p.inputValue("#uiLanguage"), "auto");
    await checkTabs();
    for (const name of ["sky", "characters", "audio", "radio"]) {
      await p.click('[data-section="' + name + '"]');
      await inspect(name);
    }
    await p.setViewportSize({ width: 390, height: 844 });
    for (const width of [320,390,430,510,581,640,390]) {
      await p.setViewportSize({width,height:844});
      await checkTabs();
    }
    await inspect("mobile");
    await p.selectOption("#uiLanguage", "zh");
    await p.waitForSelector('html[lang="zh-CN"] #names button');
    assert.equal(await p.innerText("#studioLink"), "形象工作室");
    await p.goto(url + "/dashboard.html#v=work");
    await p.waitForSelector("#summary section");
    assert.equal(await p.innerText("#boardTitle"), "团队看板");
    await p.click("#audio-settings");
    await checkTabs();
    assert.equal(await p.inputValue("#uiLanguage"), "zh");
    await p.selectOption("#uiLanguage", "auto");
    await p.waitForSelector('html[lang="en-US"] #summary section');
    await p.setViewportSize({ width: 1320, height: 840 });
    await inspect("board");
    await p.click('[data-tab="agenda"]');
    await p.waitForSelector('#boardTitle:text("Team schedule")');
    await inspect("agenda");
    await p.goto(url + "/villa.html");
    await p.waitForSelector("#members");
    await inspect("studio");
    const cn = await b.newPage({ locale: "zh-CN", reducedMotion: "reduce" });
    await cn.goto(url + "/dashboard.html#v=agenda");
    await cn.waitForSelector("#summary section");
    assert.equal(await cn.innerText("#boardTitle"), "团队日程");
    await cn.click("#audio-settings");
    await cn.selectOption("#uiLanguage", "en");
    await cn.waitForSelector('html[lang="en-US"] #summary section');
    assert.equal(await cn.innerText("#boardTitle"), "Team schedule");
    assert.deepEqual(errors, []);
    console.log("Browser language, manual overrides and page changes passed.");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
