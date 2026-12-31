const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
(async () => {
  const browser = await chromium.launch({
    channel: "chromium",
    headless: true,
    args: ["--mute-audio"],
  });
  try {
    const p = await browser.newPage({
      locale: "en-US",
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(8500);
    const data = await (await p.request.get(url + "/api/office")).json();
    assert.ok(data.demo);
    const errors = [],
      writes = [];
    p.on("pageerror", (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    await p.addInitScript(() => {
      window.EventSource = class {
        constructor() {
          window.feed = this;
        }
      };
    });
    await p.route("**/api/sandbox-chat", (r) => {
      const d = r.request().postDataJSON();
      writes.push(d);
      return r.fulfill({
        json:
          d.op === "send"
            ? { sent: true, receipt: "sample" }
            : {
                replyTo: writes.length === 2 ? "previous" : "sample",
                messages: [
                  { role: "assistant", content: "Compare two mockups." },
                ],
              },
      });
    });
    async function load(live = false) {
      await p.goto(url);
      await p.waitForFunction(() => window.feed?.onmessage);
      await p.evaluate(
        (d) => window.feed.onmessage({ data: JSON.stringify(d) }),
        { ...data, demo: !live, sandbox: live, chatEnabled: live },
      );
      await p.waitForSelector("#viewport[data-view=house]");
    }
    await load();
    await p.click("#settingsButton");
    await p.selectOption("#graphicsQuality", "eco");
    await p.selectOption("#carpetColor", "mint");
    await p.keyboard.press("Escape");
    await p.keyboard.press("p");
    await p.waitForSelector("#photoPreview[open]");
    const [photo] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#photoFile"),
    ]);
    assert.ok(require("node:fs").statSync(await photo.path()).size > 20000);
    await p.keyboard.press("Escape");
    await p.click("#briefs");
    await p.click("#openDigest");
    assert.equal(await p.locator("#digestNumbers b").count(), 3);
    await p.evaluate(() => window.feed.onerror());
    assert.ok(await p.isDisabled("#digestMeet"));
    assert.match(await p.innerText("#digestDate"), /Offline/);
    assert.equal(await p.locator("#digestItems button:enabled").count(), 0);
    await p.evaluate(
      (d) => window.feed.onmessage({ data: JSON.stringify(d) }),
      data,
    );
    assert.ok(await p.isEnabled("#digestMeet"));
    assert.doesNotMatch(await p.innerText("#digestDate"), /Offline/);
    assert.equal(await p.locator("#digestExport").count(),0);
    await p.evaluate(()=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:{
      writeText:async text=>{window.copied=text}
    }}));
    await p.click("#digestCopy");
    await p.waitForSelector("#copyStatus:text('Copied')");
    assert.match(await p.evaluate(()=>window.copied),/Daily brief/i);
    await p.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error("denied")}});
    await p.click("#digestCopy");
    await p.waitForSelector("#copyBriefText:visible");
    assert.equal(await p.inputValue("#copyBriefText"),await p.evaluate(()=>window.copied));
    await p.click("#digestMeet");
    await p.waitForSelector("#invite[open]");
    assert.ok(await p.inputValue("#agenda"));
    async function start() {
      await p.click("#meetingLab");
      await p.fill("#workTopic", "Beach ramp access");
      for (let index = 0; index < 2; index++)
        await p.locator("#workMembers label").nth(index).click();
      await p.click("#workStart");
    }
    await start();
    for (const text of ["Consider access", "Measure the slope"]) {
      await p.fill("#workTurn", text);
      await p.click("#workNext");
    }
    assert.equal(await p.inputValue("#workSummary"), "Measure the slope");
    await p.click("#workTask");
    assert.equal(await p.inputValue("#actionTitle"), "Measure the slope");
    assert.equal(writes.length, 0);
    for (let i = 0; i < 3; i++) await p.keyboard.press("Escape");
    await p.click("#studioLink");
    await p.waitForFunction(() => window.feed?.onmessage);
    await p.evaluate(
      (d) => window.feed.onmessage({ data: JSON.stringify(d) }),
      data,
    );
    await p.selectOption("#deskDecor", "fox");
    await p.selectOption("#lookSlot", "weekend");
    await p.click("#keepLook");
    await p.click("#wearLook");
    assert.match(await p.innerText("#wardrobeHint"), /save|pending/i);
    await load(true);
    await p.click("#gather");
    await start();
    await p.click("#workNext");
    await p.click("#workNext");
    assert.equal(await p.locator("#workNotes p").count(), 0);
    await p.click("#workNext");
    await p.waitForSelector("#workNotes p");
    assert.match(await p.inputValue("#workTurn"), /Compare two mockups/);
    assert.deepEqual(
      writes.map((d) => d.op),
      ["send", "history", "history"],
    );
    assert.equal(writes[0].fresh, true);
    assert.deepEqual(errors, []);
    console.log(
      "Scene capture, brief, wardrobe, local workshop, matching sandbox replies OK",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
