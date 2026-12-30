// Synthetic SSE only. No mutations, real messages, or personal browser profile.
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
      viewport: { width: 1100, height: 700 },
      reducedMotion: headed || process.env.ANIMATE ? "no-preference" : "reduce",
    });
    p.setDefaultTimeout(36000);
    const errors = [],
      writes = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.on("request", (r) => {
      if (r.method() !== "GET") writes.push(r.method());
    });
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    assert.ok((await (await p.request.get(url + "/api/office")).json()).demo);
    await p.addInitScript(() => {
      window.clips = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        window.clips.push(this.src.split("/").at(-1));
        this.muted = true;
        return play.call(this);
      };
      window.EventSource = class {
        constructor() {
          window.feed = this;
        }
      };
    });
    const vrm = process.env.CHARACTERS === "vrm";
    if (vrm)
      await p.addInitScript(() =>
        localStorage.setItem("atm.coast.characters", "vrm"),
      );
    if (!vrm)
      await p.addInitScript(() =>
        localStorage.setItem("atm.character.v1.sample-2", "heng"),
      );
    await p.route("**/villa.js", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          `
        window.residentState=()=>{
          const v=actors.find(a=>a.agent.id==="sample-2");
          return {phase:v.motion.phase,returning:v.motion.returning,held:walk.carriedId,
            x:v.motion.x,z:v.motion.z,character:v.agent.characterId,height:walk.position?.height,yaw:walk.position?.yaw};
        };`,
      });
    });
    await p.goto(url + "/villa.html");
    await p.waitForFunction(() => !!window.feed?.onmessage);
    const agents = ["乔", "澄", "林", "夏", "宁", "周"].map((name, i) => ({
      id: "sample-" + i,
      portrait: i,
      name,
      state: "idle",
      work: [],
      blocked: [],
    }));
    const send = async (meetingIds = [], stale = false) =>
      p.evaluate(
        (data) => window.feed.onmessage({ data: JSON.stringify(data) }),
        {
          agents,
          demo: true,
          stale,
          meetings: meetingIds.length
            ? [
                {
                  status: "in_progress",
                  id: "demo",
                  agents: meetingIds,
                  title: "下一版海滨办公室",
                },
              ]
            : [],
        },
      );
    const shot = async (name) => {
      if (process.env.SHOTS)
        await p.screenshot({
          path: path.join(process.env.SHOTS, "life-" + name + ".png"),
        });
    };
    await send();
    if (vrm) await p.waitForSelector("#viewport[data-characters=vrm]");
    await p.selectOption("#members", { index: 2 });
    await p.click("button[data-view=house]");
    await p.click("#walk");
    await p.evaluate(() => {
      document.querySelector("#reactionSource").value = "local";
      document.querySelector("#effects").checked = true;
      document.querySelector("#reactions").checked = true;
    });
    await p.keyboard.press("Tab");
    await p.click("#route");
    await p.click("#visit");
    await p.waitForSelector("#visit[aria-pressed=true]", { state: "attached" });
    await p.waitForSelector("#visit[aria-pressed=false]", {
      state: "attached",
    });
    await p.waitForSelector("#greet:visible");
    assert.match(await p.innerText("#greet"), /林/);
    await p.keyboard.press("v");
    await p.waitForSelector("#perspective[aria-pressed=true]");
    // Rotate the chase camera about 60 degrees away from the seated member.
    // The player is still standing next to them, even at maximum zoom out.
    const orbit = async (x) => {
      await p.mouse.move(550, 355);
      await p.mouse.down();
      await p.mouse.move(550 + x, 355);
      await p.mouse.up();
    };
    await p.mouse.move(550, 355);
    await p.mouse.wheel(0, 1200);
    await orbit(-350);
    await p.waitForFunction(() => Math.abs(window.residentState().yaw) > 1.6);
    await p.keyboard.press("e");
    await p.waitForSelector("#chat:visible", { timeout: 3500 });
    assert.match(await p.innerText("#partner"), /林/);
    await p.keyboard.press("Escape");
    await p.keyboard.press("l");
    await p.waitForFunction(() => !!document.pointerLockElement);
    await p.keyboard.down("e");
    await p.waitForSelector("#chat:visible");
    assert.match(await p.innerText("#partner"), /林/);
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("ArrowRight");
    await p.keyboard.up("e");
    await p.waitForSelector("#reply:visible");
    assert.match(await p.innerText("#reply"), vrm ? /林.*脚步声/ : /林.*嗨/);
    await p.waitForSelector("#greet:visible");
    await p.keyboard.press("Tab");
    await p.waitForFunction(() => !document.pointerLockElement);
    await orbit(350);
    await p.mouse.wheel(0, -907);
    console.log("第三人称侧面近身短按、锁定鼠标长按互动通过");
    await p.keyboard.press("e");
    await p.waitForSelector("#chat:visible");
    await shot("third");
    await p.click("[data-gesture=stroke]");
    await p.waitForSelector("canvas.stunt");
    await p.waitForTimeout(1130);
    await shot("stroke");
    await p.waitForSelector("canvas.stunt", { state: "detached" });
    await p.click("#greet");
    await p.click("[data-gesture=kiss]");
    await p.waitForSelector("canvas.stunt");
    await p.waitForTimeout(1130);
    await shot("kiss");
    await p.waitForSelector("canvas.stunt", { state: "detached" });
    await p.click("#greet");
    await p.click("[data-gesture=hug]");
    await p.waitForSelector("#sportStatus:visible");
    await p.waitForTimeout(700);
    await shot("hug");
    await p.evaluate(() => document.activeElement.blur());
    await p.keyboard.press("Space");
    await p.waitForFunction(() => window.residentState().height > 0.2);
    await p.waitForFunction(() => window.residentState().height === 0);
    assert.equal((await p.evaluate(() => window.residentState())).held, "sample-2");
    const clips = await p.evaluate(() => window.clips);
    assert.equal(clips.filter((c) => c === "peck.mp3").length, 1);
    assert.ok(clips.includes("fabric.mp3"));
    assert.ok(
      clips.includes(vrm ? "surprise-f.mp3" : "surprise-m.mp3"),
      clips.join(),
    );
    await p.keyboard.down("s");
    await p.waitForTimeout(1100);
    await p.keyboard.up("s");
    await p.keyboard.press("r");
    await p.waitForFunction(() => window.residentState().returning);
    const mid = await p.evaluate(() => window.residentState());
    assert.equal(mid.held, null);
    await shot("return");
    await p.waitForFunction(() => window.residentState().phase === "desk");
    assert.equal(await p.getAttribute("#perspective", "aria-pressed"), "true");
    console.log("第三人称亲吻、抱起、步行返岗", mid.character);
    await p.keyboard.press("v");
    await p.click("#route");
    await p.click("#visit");
    await p.waitForSelector("#visit[aria-pressed=true]", { state: "attached" });
    await p.waitForSelector("#visit[aria-pressed=false]", {
      state: "attached",
    });
    await p.waitForSelector("#greet:visible");
    await p.keyboard.press("e");
    await p.waitForSelector("#chat:visible");
    await shot("menu");
    await p.click("[data-gesture=talk]");
    await p.waitForSelector("#talk[open]");
    assert.equal(await p.inputValue("#recipient"), "sample-2");
    await p.waitForSelector('#talkPlace:text-is("工位")');
    await p.waitForTimeout(650);
    await shot("face-to-face");
    await p.keyboard.press("Escape");
    await p.waitForSelector("#talk", { state: "hidden" });
    await p.waitForSelector("#viewport[data-view=walk]");
    await p.keyboard.down("e");
    await p.waitForSelector("#chat:visible");
    await p.hover("[data-gesture=cheer]");
    await shot("wheel");
    await p.keyboard.up("e");
    await p.waitForSelector("#reply:visible");
    assert.match(await p.innerText("#reply"),vrm ? /尾巴/ : /继续往前/);
    await p.waitForSelector("#reply", { state: "hidden" });
    for (const kind of ["wave", "shake", "cheer", "slap", "scold", "slam"]) {
      await p.click("#greet");
      await p.click('[data-gesture="' + kind + '"]');
      await p.waitForSelector("#reply:visible");
      console.log(kind, await p.innerText("#reply"));
      await p.waitForTimeout(kind === "slam" ? 1300 : 760);
      await shot(kind);
      if (kind === "slam") {
        await p.waitForTimeout(1500);
        await shot("mat");
      }
      await p.waitForSelector("#reply", { state: "hidden" });
    }
    await p.click("#greet");
    const extra = async (kind) => {
      await p.click('[data-gesture="' + kind + '"]');
    };
    await extra("slam");
    await p.waitForSelector("canvas.stunt");
    await p.keyboard.press("Escape");
    await p.waitForSelector("canvas.stunt", { state: "detached" });
    await p.click("#greet");
    await extra("duel");
    console.log("擂台 PK");
    await p.waitForSelector("#duel:visible");
    await p.click("#duel [data-start]");
    await p.waitForSelector("#duel [data-move]:enabled");
    await shot("duel-choice");
    await p.keyboard.press("1");
    await p.waitForSelector("#duel [data-move]:disabled");
    await p.waitForTimeout(380);
    await shot("duel");
    await p.keyboard.press("r");
    await p.waitForSelector("#duel", { state: "hidden" });
    await p.click("#greet");
    await extra("carry");
    await p.waitForSelector("#sportStatus:visible");
    await p.waitForTimeout(930);
    await shot("grab");
    assert.ok(await p.isHidden("#drink"));
    await p.keyboard.press("r");
    await p.click("#greet");
    await extra("carry");
    await p.waitForSelector("#sportStatus:visible");
    agents[2].state = "offline";
    await send();
    await p.waitForSelector("#sportStatus", { state: "hidden" });
    agents[2].state = "idle";
    await send();
    await p.click("#greet");
    agents[2].state = "offline";
    await send();
    await p.waitForSelector("#chat", { state: "hidden" });
    await p.waitForSelector("#greet", { state: "hidden" });
    agents[2].state = "idle";
    await send([agents[2].id, agents[3].id]);
    await p.waitForTimeout(400);
    await p.click("#route");
    await p.click("#visit");
    await p.waitForSelector("#visit[aria-pressed=true]", { state: "attached" });
    await p.waitForSelector("#visit[aria-pressed=false]", {
      state: "attached",
    });
    await p.waitForSelector('#location:text-is("会议室")');
    await p.waitForSelector("#greet:visible");
    assert.match(await p.innerText("#greet"), /林.*开会/);
    await p.waitForTimeout(600);
    await shot("meeting");
    await p.click("#greet");
    assert.equal(await p.isDisabled('[data-gesture="shake"]'), true);
    await send([], true);
    await p.waitForSelector("#chat", { state: "hidden" });
    await p.waitForSelector("#greet", { state: "hidden" });
    agents[2].state = "working";
    agents[2].work = [{ status: "running" }];
    await send();
    await p.click("#route");
    await p.click("#visit");
    await p.waitForSelector("#visit[aria-pressed=true]", { state: "attached" });
    await p.waitForSelector("#visit[aria-pressed=false]", {
      state: "attached",
    });
    await p.waitForSelector('#location:text-is("办公区")');
    await p.waitForSelector("#greet:visible");
    assert.match(await p.innerText("#greet"), /林.*工位/);
    await p.click("#greet");
    await extra("hug");
    await p.click("#route");
    await p.click("[data-stop=pool]");
    await p.waitForSelector("[data-stop=pool][aria-pressed=true]", {
      state: "attached",
    });
    await p.waitForSelector("[data-stop=pool][aria-pressed=false]", {
      state: "attached",
    });
    await p.waitForSelector('#drink:text("抛进泳池")');
    await shot("poolside");
    agents[2].state = "idle";
    agents[2].work = [];
    await send([agents[2].id, agents[3].id]);
    await p.waitForSelector('#drink:text("抛进泳池")');
    await p.evaluate(() => {
      document.querySelector("#reactionSource").value = "azure";
      document.querySelector("#speechLanguage").value = "zh";
      window.clips.length = 0;
    });
    await p.keyboard.press("f");
    await p.waitForTimeout(720);
    await shot("toss");
    await p.waitForSelector('#sportStatus:text("哗啦")');
    await p.waitForTimeout(385);
    await shot("splash");
    const poolSounds = await p.evaluate(() => window.clips.filter(c => /-toss\.mp3$|^swim\.mp3$/.test(c)));
    assert.deepEqual(poolSounds, [vrm ? "yuki-toss.mp3" : "heng-toss.mp3", "swim.mp3"]);
    await p.waitForSelector("#sportStatus", { state: "hidden" });
    await p.waitForSelector('#use:text("下水游泳")');
    await p.click("#route");
    await p.click("#visit");
    await p.waitForSelector("#visit[aria-pressed=true]", { state: "attached" });
    await p.waitForSelector("#visit[aria-pressed=false]", {
      state: "attached",
    });
    await p.waitForSelector('#location:text-is("会议室")');
    await p.waitForSelector("#greet:visible");
    assert.match(await p.innerText("#greet"), /林.*开会/);
    await p.click("#leave");
    assert.deepEqual(writes, []);
    assert.deepEqual(errors, []);
    console.log("近距离互动、离线中断、跟随入会及返岗通过");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
