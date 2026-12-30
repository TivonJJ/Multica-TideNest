// Synthetic event stream + intercepted sandbox requests only.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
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
      viewport: { width: 1280, height: 780 },
      reducedMotion: process.env.ANIMATE ? "no-preference" : "reduce",
    });
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    assert.ok((await (await p.request.get(url + "/api/office")).json()).demo);
    p.setDefaultTimeout(23000);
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
      const data = r.request().postDataJSON();
      if (["create", "send"].includes(data.op)) writes.push(data);
      const active = writes.some(
        (w) => w.op === "send" && w.agentId === data.agentId,
      );
      return r.fulfill({
        json: {
          create: { identifier: "DEMO-2" },
          send: { sent: true, receipt: "mock" },
          history: {
            active,
            replyTo: active ? "mock" : null,
            messages: active
              ? [
                  { role: "user", content: "进度如何？" },
                  { role: "assistant", content: "模拟回复 · 木坡道已验收。" },
                ]
              : [],
          },
          issue: { description: "木坡道距离浅水区太近。" },
          task: {
            status: "done",
            title: "海滨步道验收",
            identifier: "DEMO-1",
            notes: ["木坡道已向西调整，现场验收通过。"],
          },
          output: { notes: ["木坡道已向西调整，现场验收通过。"] },
        }[data.op],
      });
    });
    const shot = async (name) => {
      await p.waitForTimeout(430);
      if (process.env.SHOTS)
        await p.screenshot({
          path: path.join(process.env.SHOTS, "day-" + name + ".png"),
        });
    };
    const vrm = process.env.CHARACTERS === "vrm";
    if (vrm) await p.addInitScript(() => localStorage.setItem("atm.coast.characters", "vrm"));
    await p.goto(url + "/villa.html");
    await p.waitForFunction(() => window.feed?.onmessage);
    const agents = ["乔", "小夏", "周", "桃子", "禾", "黎", "朵"].map(
      (name, i) => ({
        id: "p" + i,
        name,
        state: "idle",
        work: [],
        blocked: [],
        portrait: i < 6 ? i : undefined,
      }),
    );
    const issue = {
      id: "demo",
      identifier: "DEMO-1",
      title: "海滨步道验收",
      agentId: "p0",
    };
    let n = 0;
    const feed = (status, live = false) => {
      const tasks = status ? [{ ...issue, status }] : [];
      agents[0].blocked = status === "blocked" ? tasks : [];
      agents[0].state = status === "blocked" ? "blocked" : "idle";
      return p.evaluate(
        (data) => window.feed.onmessage({ data: JSON.stringify(data) }),
        {
          agents,
          issues: tasks,
          updatedAt: new Date(1e12 + ++n * 1e3).toISOString(),
          demo: !live,
          sandbox: live,
          chatEnabled: live,
          tasksEnabled: live,
        },
      );
    };
    await feed();
    if (vrm) await p.waitForSelector("#viewport[data-characters=vrm]");
    await p.click("button[data-view=house]");
    await p.click("#settingsButton");
    await p.selectOption("#dayTime", "night");
    await p.keyboard.press("Escape");
    await shot("night");
    await p.click("#walk");
    await p.keyboard.press("Tab");
    const go = async (stop) => {
      await p.click("#route");
      await p.click('[data-stop="' + stop + '"]');
    };
    await feed("blocked");
    await p.waitForSelector("#greet:text('当面汇报')");
    await shot("entry");
    await go("beach");
    await shot("approach");
    await p.waitForFunction(
      () => document.querySelector("#location").textContent === "潮汐湾沙滩",
    );
    await shot("moon");
    await p.waitForSelector("#bayNotice .noticeFace[data-mood=worried]");
    if (process.env.ANIMATE)
      await p.waitForSelector("#arrived:visible", { timeout: 36000 });
    await shot("report");
    await p.click("#bayNotice");
    await p.click("#followReport");
    await p.waitForSelector("#talkPlace:text-is('当面汇报')");
    assert.equal(await p.inputValue("#blockers"), "demo");
    await feed("done");
    await p.waitForSelector("#reportText:text('已完成')");
    assert.equal(await p.inputValue("#blockers"), "");
    await p.click("#talkClose");
    await p.click("#route");
    await p.click("#walkSky");
    await p.selectOption("#dayTime", "dusk");
    await p.selectOption("#weather", "storm");
    assert.ok(await p.isHidden("#rainSound"));
    await p.click('button[data-section="audio"]');
    assert.ok(
      await p.locator("fieldset:has(#ambience) #rainSound").isVisible(),
    );
    await p.check("#rainSound");
    await p.keyboard.press("Escape");
    await shot("rain");
    await p.click("#leave");
    await feed("done", true);
    await p.click("#briefs");
    await p.click("#reportList button");
    await p.waitForSelector(".taskCard:has-text('现场验收通过')");
    await p.click(".taskActions button:has-text('追问成果')");
    assert.match(await p.inputValue("#draftMessage"), /DEMO-1/);
    await shot("done");
    await p.click("#talkClose");
    await p.click("#settingsButton");
    await p.selectOption("#weather", "clear");
    await p.keyboard.press("Escape");
    await p.click("#gather");
    await p.fill("#agenda", "潮汐湾开放日\n验收与分工");
    assert.ok(await p.isHidden("#guestSearch"));
    assert.equal(await p.locator("#guestChips button").count(), 3);
    await shot("invite");
    await p.click("#guestPicker summary");
    await p.fill("#guestSearch", "小夏");
    assert.equal(await p.locator("#guests label:visible").count(), 1);
    await p.fill("#guestSearch", "");
    assert.ok(await p.isHidden("#guestEmpty"));
    for (let i = 3; i < 6; i++) await p.locator("#guests input").nth(i).check();
    assert.ok(await p.locator("#guests input").nth(6).isDisabled());
    assert.ok(await p.isEnabled("#begin"));
    await shot("guests");
    await p.click("#guestPicker summary");
    await p.click("#begin");
    await p.waitForSelector("#conferenceStatus:text('已入座 6/6')", {
      timeout: 50000,
    });
    await p.click("#nextTurn");
    assert.equal(await p.innerText("#floorName"), "小夏");
    await p.fill("#remark", "周五前完成入口标识");
    await p.click("#interject");
    await shot("meeting");
    await p.click("#conferenceAsk");
    await p.waitForSelector("#talkPlace:text-is('开会')");
    assert.match(await p.inputValue("#draftMessage"), /潮汐湾开放日/);
    assert.equal(writes.length, 0);
    await p.click("#sendMessage");
    await p.click("#quote");
    await p.click("#talkClose");
    assert.match(await p.inputValue("#minutes"), /木坡道已验收/);
    await p.fill("#remark", "完成入口标识");
    await p.click("#makeAction");
    await p.click("#confirmTask");
    assert.equal(writes.length, 1);
    await p.click("#confirmTask");
    await p.waitForSelector("#taskStatus:text('DEMO-2')");
    await p.click("#closeTask");
    assert.equal(writes[1].agentId, "p1");
    assert.match(await p.inputValue("#minutes"), /DEMO-2/);
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("mobile");
    await p.click("#finish");
    await p.waitForSelector("#viewport:not(.inSession)");
    await p.click("#gather");
    assert.match(await p.innerText("#lastMinutes"), /周五前/);
    assert.deepEqual(errors, []);
    console.log(
      "时间天气、主动汇报、成果、六席会议、插话、追问、纪要、二次确认待办通过。仅模拟请求",
    );
  } finally {
    await browser.close();
  }
})();
