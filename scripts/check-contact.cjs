// Exercise the live composer with a synthetic server only. Never send a message.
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
      viewport: { width: 1366, height: 820 },
      reducedMotion: "reduce",
    });
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    assert.ok((await (await p.request.get(url + "/api/office")).json()).demo);
    p.setDefaultTimeout(10500);
    const errors = [],
      sent = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await p.addInitScript(() => {
      window.EventSource = class {
        constructor() {
          window.feed = this;
        }
      };
      // Start muted for the cat, then test re-enabling effects for other pets.
      localStorage.setItem("atm.sound.effects", "off");
      window.sounds = [];
      HTMLMediaElement.prototype.play = async function () {
        window.sounds.push(this.src.split("/").pop());
      };
    });
    await p.route("**/api/sandbox-chat", async (r) => {
      const body = r.request().postDataJSON();
      if (body.op === "sessions")
        return r.fulfill({
          json: {
            sessions: [
              {
                handle: "one",
                title: "潮汐湾 · 入口尺寸",
                at: "2026-10-12T02:00:00Z",
              },
              {
                handle: "two",
                title: "海景办公室宣传海报",
                archived: true,
                at: "2026-09-10T03:14:00Z",
              },
            ],
          },
        });
      if (body.op === "transcript")
        return r.fulfill({
          json: {
            messages: body.before
              ? [{ role: "user", content: "上次验收的结果如何？" }]
              : [{ role: "assistant", content: "已记录，等待周五复核。" }],
            before: body.before ? null : "prev",
          },
        });
      if (body.op === "send") sent.push(body);
      const active = sent.some((m) => m.agentId === body.agentId);
      await r.fulfill({
        json:
          body.op === "issue"
            ? { description: "海报需要确认交付规格，等待负责人决定。" }
            : body.op === "history"
              ? {
                  active,
                  replyTo: active ? "mock" : null,
                  messages: active
                    ? [
                        { role: "user", content: "请说明阻塞原因" },
                        { role: "assistant", content: "模拟回复 · 收到" },
                      ]
                    : [],
                }
              : { sent: true, receipt: "mock" },
      });
    });
    // Use real meshes with deterministic locations in the DEMO page only.
    await p.route("**/villa.js", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          `
window.fixture = {
  lens(){return [...camera.position.toArray(),...camera.quaternion.toArray(),...orbit.target.toArray()]},
  animal(kind){
    for(const name of ["cat","dog","lizard"])scene.getObjectByName(name).visible=false;
    const root=scene.getObjectByName(kind);
    root.visible=true;
    root.scale.setScalar(1);
    root.position.set(0,0,5);
    root.updateMatrixWorld(true);
    const p=root.children[0].getWorldPosition(new T.Vector3()).project(camera);
    const box=canvas.getBoundingClientRect();
    return [box.left+(1+p.x)*box.width/2,box.top+(1-p.y)*box.height/2];
  },
  talkOnSofa(){
    talk.open("test-3");
    closeUp.draw(performance.now());
  },
  async sofa(){
    const {breaks}=await import("./villa-life.js");
    const v=actors.find(a=>a.agent.id==="test-3"),seat=breaks[1];
    Object.assign(v.motion,{...seat,at:seat,goal:seat,stand:0});
    animate(v,1,0);
    v.cast?.pose(1);
    camera.position.set(-9.24,1.58,6.62);
    camera.lookAt(-12,1,4.89);
    renderer.setAnimationLoop(null);
    renderer.shadowMap.needsUpdate=true;
    renderView(scene);
  }
};`,
      });
    });
    const vrm = process.env.CHARACTERS === "vrm";
    if (vrm)
      await p.addInitScript(() =>
        localStorage.setItem("atm.coast.characters", "vrm"),
      );
    await p.goto(url + "/villa.html");
    await p.waitForFunction(() => window.feed?.onmessage);
    const agents = ["乔", "澄", "林", "夏", "宁", "周", "悠", "安", "苏"].map(
      (name, i) => ({
        name,
        id: "test-" + i,
        portrait: i % 6,
        state: i === 3 ? "blocked" : "idle",
        blocked:
          i === 3
            ? [{ id: "issue3", identifier: "DEMO-3", title: "确认宣传海报尺寸" }]
            : [],
        work: [],
      }),
    );
    const feed = (chatEnabled) =>
      p.evaluate(
        (data) => window.feed.onmessage({ data: JSON.stringify(data) }),
        {
          agents,
          chatEnabled,
          demo: !chatEnabled,
          sandbox: chatEnabled,
          recent: [
            {
              agentId: "test-3",
              id: "r",
              status: "completed",
              completedAt: "2026-09-11T06:00:00Z",
              issueId: "i",
            },
          ],
          issues: [
            {
              id: "i",
              agentId: "test-3",
              title: "海湾开放日邀请函",
              identifier: "DEMO-1",
              status: "done",
            },
          ],
        },
      );
    const shot = async (name) => {
      if (process.env.SHOTS)
        await p.screenshot({
          path: path.join(process.env.SHOTS, "contact-" + name + ".png"),
        });
    };
    await feed(false);
    if (vrm) await p.waitForSelector("#viewport[data-characters=vrm]");
    await p.click("[data-view=house]");
    await p.waitForSelector("#names button.blocked");
    await shot("office");
    const badge = p.locator("#names button.blocked"),
      box = await badge.boundingBox();
    const before = await p.evaluate(() => window.fixture.lens());
    await badge.click();
    await p.waitForSelector("#talk.drawer[open]");
    assert.equal(await p.isVisible("#viewport.conversing"), false);
    assert.match(await p.innerText("#memberNow"), /确认宣传海报尺寸/);
    await p.click('[data-tab="runs"]');
    await p.waitForSelector("#memberInfo:has-text('海湾开放日邀请函')");
    await shot("runs");
    await p.keyboard.press("Escape");
    await p.click("#toggleView");
    await p.waitForSelector('#talkPlace:text-is("工位")');
    await p.click("#askWhy");
    assert.ok(await p.isDisabled("#sendMessage"));
    assert.match(await p.inputValue("#draftMessage"), /阻塞/);
    await shot("preview");
    await p.click("#talkClose");
    await p.waitForSelector("#viewport:not(.conversing)");
    assert.deepEqual(await p.evaluate(() => window.fixture.lens()), before);
    const names = async (enabled, settings = "#settingsButton") => {
      await p.click(settings);
      await p.click('button[data-section="characters"]');
      await p.setChecked("#showNames", enabled);
      await p.click("#closeMix");
    };
    await names(false);
    await p.waitForSelector("#names", { state: "hidden" });
    await p.mouse.click(box.x + box.width / 2, box.y + box.height + 18);
    await p.waitForSelector("#talk.drawer[open]");
    assert.equal(await p.inputValue("#recipient"), "test-3");
    await p.click("#talkClose");
    await p.mouse.dblclick(box.x + box.width / 2, box.y + box.height + 18);
    await p.waitForSelector("#viewport.conversing");
    await p.click("#talkClose");
    await p.waitForSelector("#viewport:not(.conversing)");
    assert.deepEqual(await p.evaluate(() => window.fixture.lens()), before);
    await names(true);
    await feed(true);
    await badge.click();
    await p.waitForSelector('#issueInfo:text("交付规格")');
    await p.waitForSelector("#talk.drawer[open]");
    await shot("drawer");
    await p.click('[data-tab="sessions"]');
    await p.waitForSelector(".archiveItem");
    await shot("sessions");
    await p.click(".archiveItem");
    await p.click(".older");
    await p.waitForSelector("#memberInfo:has-text('上次验收')");
    await p.keyboard.press("Escape");
    await p.click('[data-tab="chat"]');
    assert.match(await p.inputValue("#draftMessage"), /阻塞/);
    await p.click("#talkClose");
    await badge.dblclick();
    await p.waitForSelector("#viewport.conversing");
    await p.click("#askWhy");
    assert.equal(sent.length, 0);
    await p.emulateMedia({ reducedMotion: "no-preference" });
    assert.equal((await p.innerText("#sendMessage")).trim(), "");
    assert.equal(
      await p.getAttribute("#sendMessage", "aria-label"),
      "发送到 Multica",
    );
    assert.ok(await p.isVisible("#sendMessage svg"));
    await p.check("#freshChat");
    assert.ok(await p.isChecked("#freshChat"));
    await p.uncheck("#freshChat");
    await shot("send");
    await p.click("#sendMessage");
    await p.waitForSelector('#transcript .assistant:has-text("模拟回复")');
    await p.waitForTimeout(700);
    await shot("reply");
    await p.emulateMedia({ reducedMotion: "reduce" });
    assert.ok(await p.isHidden("#transcript .user"));
    await p.click("#toggleView");
    await p.waitForSelector("#talk.drawer #transcript .user");
    assert.ok(await p.isVisible("#transcript .assistant"));
    await shot("drawer-reply");
    await p.click("#toggleView");
    await p.waitForSelector("#viewport.conversing");
    assert.ok(await p.isHidden("#transcript .user"));
    await p.click("#showHistory");
    await p.waitForSelector("#transcript .user");
    await p.keyboard.press("Escape");
    assert.ok(await p.isVisible("#talk[open]"));
    assert.ok(await p.isHidden("#transcript .user"));
    assert.equal(sent.length, 1);
    assert.equal(sent[0].agentId, "test-3");
    assert.equal(sent[0].issueId, "issue3");
    await p.selectOption("#recipient", "test-5");
    await p.waitForSelector('#talkPlace:text-is("远程连线")');
    assert.equal(await p.locator("#transcript .assistant").count(), 0);
    await p.click("#askProgress");
    assert.equal(sent.length, 1);
    await shot("remote");
    await p.selectOption("#recipient", "test-0");
    await p.waitForSelector('#talkPlace:text-is("工位")');
    await p.waitForSelector("#issueInfo", { state: "hidden" });
    assert.equal(await p.inputValue("#draftMessage"), "");
    await p.click("#talkClose");
    const drag = async (button, y, dx) => {
      await p.mouse.move(260, y);
      await p.mouse.down({ button });
      await p.mouse.move(260 + dx, y, { steps: 7 });
      await p.mouse.up({ button });
      await p.waitForTimeout(550);
    };
    await drag("left", 610, 360);
    const positions = () =>
      p
        .locator("#names button")
        .evaluateAll((rows) => rows.map((b) => b.getBoundingClientRect().x));
    const a = await positions();
    await drag("left", 610, 240);
    const b = await positions();
    assert.ok(
      a.some((x, i) => Math.abs(x - b[i]) > 25),
      JSON.stringify([a, b]),
    );
    await drag("right", 610, 64);
    const c = await positions();
    assert.ok(
      c.some((x, i) => Math.abs(x - b[i]) > 25),
      JSON.stringify([b, c]),
    );
    assert.ok(!(await p.isVisible("#talk")));
    await p.mouse.dblclick(260, 610);
    await p.click("#walk");
    await p.keyboard.press("Tab");
    await p.click("#walkMembers");
    await p.waitForSelector("#memberList button");
    await p.keyboard.press("Escape");
    await p.waitForSelector("#directory", { state: "hidden" });
    assert.ok(await p.isChecked("#showNames"));
    await names(false, "#walkSettings");
    await p.waitForSelector("#names", { state: "hidden" });
    await p.click("#leave");
    await p.reload();
    await p.waitForFunction(() => window.feed?.onmessage);
    await feed(false);
    if (vrm) await p.waitForSelector("#viewport[data-characters=vrm]");
    assert.equal(await p.isChecked("#showNames"), false);
    await p.click("[data-view=house]");
    // The studio resolved only the selected actor. Wait for the villa cast
    // before projecting and clicking individual animals on the canvas.
    await p.waitForSelector(
      `#viewport[data-view=house][data-count="8"][data-characters=${vrm ? "vrm" : "q"}]`,
    );
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
    );
    for (const [kind, cry] of Object.entries({
      cat: "喵",
      dog: "汪",
      lizard: "咔嗒",
    })) {
      const [x, y] = await p.evaluate((k) => window.fixture.animal(k), kind);
      await p.mouse.click(x, y);
      await p.waitForFunction(
        (cry) => document.querySelector("#chirp").innerText.includes(cry),
        cry,
      );
      if (kind === "cat") {
        assert.equal(await p.evaluate(() => window.sounds.includes("cat.mp3")), false);
        await p.click("#chirp");
        assert.match(await p.innerText("#chirp"), /♥/);
        await p.click("#studioMix");
        await p.click('[data-section="audio"]:is(button)');
        await p.check("#effects");
        await p.click("#closeMix");
      } else
        assert.equal(
          await p.evaluate(() => window.sounds.at(-1)),
          kind + ".mp3",
        );
    }
    await p.waitForSelector("#chirp", { state: "hidden" });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.selectOption("#members", "test-3");
    await p.click("#contact");
    await p.waitForSelector('#talkPlace:text-is("工位")');
    await p.click("#askWhy");
    await shot("mobile");
    await p.click("#toggleView");
    await p.waitForSelector("#talk.drawer[open]");
    assert.match(await p.inputValue("#draftMessage"), /阻塞/);
    assert.ok(
      await p.evaluate(() => {
        const box = document.querySelector("#talk .exchange");
        return box.scrollWidth <= box.clientWidth;
      }),
    );
    await shot("drawer-mobile");
    assert.ok(
      await p.evaluate(
        () => document.querySelector("#talk").scrollWidth <= innerWidth,
      ),
    );
    await p.keyboard.press("Escape");
    await p.waitForSelector("#viewport:not(.conversing)");
    await p.setViewportSize({ width: 1366, height: 820 });
    await p.waitForFunction(
      () => document.querySelector("#viewport canvas").clientWidth > 900,
    );
    await p.evaluate(() => window.fixture.sofa());
    await shot("sofa");
    await p.evaluate(() => window.fixture.talkOnSofa());
    await p.waitForSelector('#talkPlace:text-is("休息")');
    assert.equal(await p.inputValue("#recipient"), "test-3");
    await shot("lounge-talk");
    assert.deepEqual(errors, []);
    console.log(
      "单击抽屉、双击近景、执行、历史分页、只读草稿、模拟对话、全周旋转、平移及姓名偏好通过",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
