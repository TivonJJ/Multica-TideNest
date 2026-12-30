// Isolated local DEMO only. Place an existing animal in reach rather than waiting for a random visit.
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
    const p = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 1050, height: 690 },
      reducedMotion: "reduce",
    });
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    assert.ok((await (await p.request.get(url + "/api/office")).json()).demo);
    const errors = [];
    p.on("pageerror", (err) => {
      errors.push(err.message);
      console.error(err.message);
    });
    p.setDefaultTimeout(15000);
    if (process.env.CHARACTERS === "vrm")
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
    window.placePet=kind=>{
      const p=walk.position;
      const o=scene.getObjectByName(kind);
      o.userData.restUntil=performance.now()+90000;
      o.visible=true;o.scale.setScalar(1);o.position.set(p.x,0,p.z-1.23);
      p.yaw=0;p.pitch=-.62;
      invalidate=true;
    };
    window.walkReset=()=>{walk.position.pitch=-.12;invalidate=true};
    window.seatTest=()=>{
      Object.assign(walk.position,{x:-4.59,z:7.8,yaw:0,pitch:-.38});
      invalidate=true;
    };
    window.onLap=()=>!!scene.getObjectByName("cat").userData.lap;
    window.cat=()=>scene.getObjectByName("cat").position.toArray();
   `,
      });
    });
    await p.goto(url + "/villa.html");
    await p.waitForSelector("#viewport[data-view=one]");
    const key = (k) => p.keyboard.press(k);
    const locked = (value) =>
      p
        .waitForFunction(
          (want) =>
            !!document.pointerLockElement === want &&
            (!want ||
              document
                .querySelector("#lookHint")
                .textContent.includes("移动鼠标")),
          value,
        )
        .catch(async (err) => {
          console.log(
            await p.evaluate(() => [
              !!document.pointerLockElement,
              document.activeElement.tagName,
              document.querySelector("#lookHint").textContent,
              document.querySelector("#lockTip").textContent,
            ]),
          );
          throw err;
        });
    const shot = async (name) => {
      if (process.env.SHOTS)
        await p.screenshot({
          path: path.join(process.env.SHOTS, "roam-" + name + ".png"),
        });
    };
    const waitForText = (text) =>
      p.waitForFunction(
        (t) => !animalHint.hidden && animalHint.innerText.includes(t),
        text,
      );
    await p.click("button[data-view=house]");
    await p.click("#walk");
    await locked(true);
    for (const k of ["m", "g", "x"]) {
      await key(k);
      await locked(false);
      if (k === "m") await p.click("#closeMix");
      if (k === "x") await p.click("#dismiss");
      if (k === "g") await key("g");
      await locked(true);
      console.log(k, "resume OK");
    }
    await key("x");
    await p.click("[data-tool=walkMembers]");
    await p.waitForSelector("#memberList button");
    await locked(false);
    await key("Escape");
    await locked(true);
    await key("x");
    await p.click("[data-tool=walkSettings]");
    await p.waitForSelector("#mix[open]");
    await p.click("#closeMix");
    await locked(true);
    await p.keyboard.down("x");
    await p.waitForSelector("#chat:visible");
    assert.ok(await p.evaluate(() => !!document.pointerLockElement));
    await key("Escape");
    await p.keyboard.up("x");
    await locked(true);
    await key("l");
    await locked(false);
    await key("m");
    await p.click("#closeMix");
    await p.waitForTimeout(250);
    assert.equal(await p.evaluate(() => !!document.pointerLockElement), false);
    // Simulate a transient browser denial and check the explicit retry path.
    await p.evaluate(() => {
      const canvas = document.querySelector("#viewport canvas");
      canvas.requestPointerLock = () => {
        delete canvas.requestPointerLock;
        return Promise.reject(new DOMException("Busy", "NotAllowedError"));
      };
    });
    await key("l");
    await p.waitForSelector("#restoreLook:visible");
    await p.click("#restoreLook");
    await locked(true);
    await p.waitForSelector("#restoreLook", { state: "hidden" });
    for (let i = 0; i < 2; i++) {
      await key("i");
      await locked(false);
      await key("i");
      await locked(true);
    }
    console.log("manual & re-entry OK");
    // Rapid lock/unlock stress above can exhaust Chromium's short-term
    // pointer lock budget. Start the pet interaction at a human cadence.
    await p.waitForTimeout(3200);
    await p.evaluate(() => window.placePet("cat"));
    await waitForText("橘猫");
    await p.keyboard.down("e");
    await p.waitForSelector("[data-tool=pet]");
    await shot("wheel");
    await key("1");
    await p.keyboard.up("e");
    await waitForText("好舒服");
    await key("e");
    await p.click("[data-tool=feed]");
    await locked(true);
    await waitForText("好吃");
    await key("e");
    await p.click("[data-tool=lift]");
    await locked(true);
    await waitForText("抱着走");
    await p.waitForTimeout(600);
    await shot("hold");
    await key("v");
    const before = await p.evaluate(() => window.cat());
    await p.keyboard.down("w");
    await p.waitForTimeout(1450);
    await p.keyboard.up("w");
    await p.waitForTimeout(480);
    await shot("walk");
    const after = await p.evaluate(() => window.cat());
    assert.ok(
      after[1] > 0.3 && after[2] < before[2] - 0.2,
      JSON.stringify({ before, after }),
    );
    await p.evaluate(() => window.seatTest());
    const action = (text) =>
      p.waitForFunction(
        (label) => !use.hidden && use.innerText.includes(label),
        text,
      );
    await action("抱着坐下");
    await key("e");
    await p.waitForFunction(() => window.onLap());
    await action("抱着起身");
    await shot("lap");
    await key("f");
    await waitForText("好舒服");
    await p.waitForTimeout(550);
    await shot("stroke");
    await key("v");
    await p.waitForTimeout(260);
    await shot("lap-first");
    await key("v");
    await key("e");
    await p.waitForFunction(() => !window.onLap());
    await action("抱着坐下");
    await p.waitForTimeout(510);
    assert.ok((await p.evaluate(() => window.cat()))[1] > 0.3);
    await key("e");
    await p.waitForFunction(() => window.onLap());
    await key("r");
    await p.waitForFunction(() => window.cat()[1] === 0);
    await action("起身");
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await p.waitForTimeout(360);
    await shot("seated");
    await key("e");
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.evaluate(() => window.walkReset());
    await p.keyboard.down("w");
    await p.waitForTimeout(760);
    await shot("stride");
    await p.keyboard.up("w");
    await key("i");
    await locked(false);
    assert.deepEqual(errors, []);
    console.log("animal wheel, pet, feed, lift, carry, drop OK");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
