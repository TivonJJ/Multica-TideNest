// Local DEMO only. No persistent profile and no Multica writes.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
(async () => {
  const browser = await chromium.launch({
    headless: true,
    channel: "chromium",
    args: ["--mute-audio"],
  });
  try {
    const context = await browser.newContext({
      locale: "zh-CN",
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    const p = await context.newPage();
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    assert.ok((await (await p.request.get(url + "/api/office")).json()).demo);
    const errors = [],
      models = [];
    p.on("request", (r) => {
      if (r.url().endsWith(".vrm")) models.push(r.url());
    });
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.stack?.slice(0, 500));
    });
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 250));
      if (["warning", "error"].includes(m.type()))
        console.log(m.text().slice(0, 320));
    });
    const shot = async (name) => {
      await p.waitForTimeout(220);
      if (process.env.SHOTS)
        await p.screenshot({
          path: path.join(process.env.SHOTS, name + ".png"),
        });
    };
    p.setDefaultTimeout(13000);
    const mode = async (name) => {
      await p.click("#settingsButton");
      await p.click("button[data-section=characters]");
      await p.selectOption("#characterMode", name);
      await p.waitForSelector("#viewport[data-characters=" + name + "]");
      if (name === "vrm") await shot("switch-mode");
      await p.keyboard.press("Escape");
    };
    await p.route("**/villa.js", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          `
          window.previewDuel=async()=>{
            const {stuntStage}=await import("./stunt.js");
            const stage=stuntStage(castPool);
            stage.start(characters.lan.style,characters.yuki.style,null,"yuki");
            try{
              stage.duelFrame({phase:"choose",age:.6,mine:0,theirs:1,point:0},camera.aspect,false);
              stage.render(renderer);
              const veil=stage.scene.getObjectByName("SnowSleeveRight");
              const skirt=stage.scene.getObjectByName("SnowVeil");
              return {fold:veil.morphTargetInfluences[2],bend:skirt.morphTargetInfluences[5],image:canvas.toDataURL()};
            }finally{
              stage.clear();
              invalidate=true;
            }
          };
          window.tryTemporaryActor=()=>{
            const source=actors.find(v=>v.cast.key==="yuki");
            const guest=figure(new T.Group(),source.agent.id,source.style);
            guest.agent=source.agent;
            guest.motion={stand:1,phase:"stand",stride:0,x:0,z:0,yaw:0};
            guest.performer=true;
            const previous=source.cast;
            const original=guest.body.children.filter(o=>o.visible);
            animate(guest,1,0);
            alternative.present(guest,1);
            const identity=guest.cast.model;
            const independent=guest.cast.head!==previous.head;
            const hand=guest.cast.hands[1];
            const before=hand.getWorldPosition(new T.Vector3());
            guest.limbs[1].shoulder.rotation.x=1.1;
            alternative.present(guest,1.1);
            const movement=before.distanceTo(hand.getWorldPosition(new T.Vector3()));
            guest.performer=false;
            guest.motion.phase="meeting";
            guest.motion.stand=0;
            const wrist=(options)=>{
              guest.cast.pose(1.1, options);
              return hand.getWorldPosition(new T.Vector3());
            };
            const speaking=wrist({mode:"present",speech:1});
            const pause=wrist({mode:"present",speech:0});
            const steady=speaking.distanceTo(pause)<1e-5 && pause.distanceTo(wrist())>.05;
            alternative.present(guest,1.2,"sport");
            const sport=guest.cast.key;
            guest.cast.firstPerson(true);
            const hidden=!guest.cast.head.visible;
            guest.cast.firstPerson(false);
            const visible=guest.cast.head.visible;
            alternative.sync(actors);
            guest.cast.dispose();
            return {identity,independent,raised:movement>.25,steady,sport,hidden,visible,
              restored:!guest.cast&&original.every(o=>o.visible)&&source.cast===previous};
          };
          window.hairMatrices = () => actors.map(v => {
            const entries = [];
            v.cast.head.traverse(b => {
              if (b.isBone && b.name.startsWith("HairJoint"))
                entries.push(...b.matrix.elements.slice(0, 12));
            });
            return entries;
          });
          window.identities=()=>actors.map(v=>[v.agent.id,v.agent.characterId,v.style,characterProfile(v.agent).name,characterProfile(v.agent).gender,characterProfile(v.agent).voiceKey]);
          window.foxes=()=>actors.filter(v=>v.cast?.model==='雪');
          window.castScene=()=>({actors,T,camera,scene,renderer});
          window.remoteStyle=()=>closeUp.remote?.cast?.model;window.memberStyles=()=>actors.map(v=>[v.agent.id,v.cast?.model??null]);`,
      });
    });
    await p.goto(url);
    await p.waitForSelector("#names button:visible");
    assert.equal(models.length, 0);
    const q = await p.evaluate(() => window.identities());
    assert.equal(new Set(q.map((v) => v[1])).size, 8);
    assert.equal(q.filter((v) => v[4] === "male").length, 2);
    assert.ok(q.every((v) => v[0] === v[5]));
    await mode("vrm");
    await shot("switch-office");
    const styles = await p.evaluate(() => window.memberStyles());
    assert.deepEqual(
      styles,
      q.map((v) => [v[0], v[3]]),
    );
    assert.ok(styles.every((v) => v[1]));
    assert.deepEqual(await p.evaluate(() => window.tryTemporaryActor()), {
      identity: "雪",
      independent: true,
      raised: true,
      steady: true,
      sport: "sport",
      hidden: true,
      visible: true,
      restored: true,
    });
    const duel = await p.evaluate(() => window.previewDuel());
    assert.ok(duel.fold > 0.75, "Raised sleeves should gather above the wrist");
    assert.ok(duel.bend > 0.95, "The fabric must clear the knees in a crouch");
    if (process.env.SHOTS)
      require("node:fs").writeFileSync(
        path.join(process.env.SHOTS, "duel.png"),
        Buffer.from(duel.image.split(",")[1], "base64"),
      );
    // Jin and Yuki share a file, as do Aki and Mei.
    assert.deepEqual(
      Array.from(new Set(models.map((url) => path.basename(url)))).sort(),
      ["cha.vrm", "lan.vrm", "mei.vrm", "rui.vrm", "yuki.vrm"],
    );
    const badge = p.locator("#names button:visible").first();
    const name = await badge.innerText();
    await badge.dblclick();
    await p.waitForSelector("#viewport.conversing");
    await shot("switch-talk");
    console.log("talk ok", name);
    const remote = await p
      .locator("#recipient option")
      .last()
      .getAttribute("value");
    await p.selectOption("#recipient", remote);
    await p.waitForFunction(() => window.remoteStyle());
    await shot("switch-remote");
    await p.click("#talkClose");
    await p.click("#settingsButton");
    await p.click("button[data-section=characters]");
    await p.selectOption("#capacity", "20");
    await p.waitForSelector('#viewport[data-count="20"]');
    await p.keyboard.press("Escape");
    const many = await p.evaluate(() => window.memberStyles());
    assert.equal(many.length, 20);
    assert.deepEqual(many.slice(0, styles.length), styles);
    assert.ok(many.every((v) => v[1]));
    assert.equal(
      await p.evaluate(() => {
        const foxes = window.foxes();
        const tails = foxes.map((v) => v.body.getObjectByName("SnowTail"));
        const skirts = foxes.flatMap((v) =>
          [
            "SnowSilk",
            "SnowVeil",
            "SnowTrain",
            "SnowSleeveLeft",
            "SnowSleeveRight",
          ].map((name) => ({
            weights: v.body.getObjectByName(name).morphTargetInfluences,
            up: v.motion.stand,
          })),
        );
        return (
          foxes.length >= 2 &&
          tails.every((t) => t?.isBone) &&
          new Set(tails).size === foxes.length &&
          new Set(skirts.map(({ weights }) => weights)).size ===
            skirts.length &&
          skirts.every(({ weights: [sit], up }) => {
            return Math.abs(sit - (1 - up * up * (3 - 2 * up))) < 0.001;
          })
        );
      }),
      true,
      "Each fox has its own tail and a skirt matching its seated pose",
    );
    await shot("switch-20");
    const report = await p.evaluate(checkRender);
    assert.equal(report.skins, 20);
    assert.equal(report.distinctActors, 20);
    assert.equal(report.changedPixels, 0);
    assert.ok(report.culled.triangles < report.all.triangles);
    console.log("20 人对话镜头", report);
    const resting = await p.evaluate(() => window.hairMatrices());
    await p.emulateMedia({ reducedMotion: "no-preference" });
    // Inspect local matrices rather than quaternions. VRM spring bones
    // disable matrixAutoUpdate and the renderer may otherwise see no motion.
    await p.waitForFunction(
      (before) =>
        window
          .hairMatrices()
          .every((bones, i) =>
            bones.some((value, j) => Math.abs(value - before[i][j]) > 0.001),
          ),
      resting,
    );
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.reload();
    await p.waitForSelector("#viewport[data-characters=vrm]");
    await p.waitForSelector("#names button:visible");
    assert.deepEqual(await p.evaluate(() => window.memberStyles()), many);
    const beforeSwitch = await p.evaluate(() => window.identities());
    assert.deepEqual(beforeSwitch.slice(0, q.length), q);
    await mode("q");
    assert.deepEqual(await p.evaluate(() => window.identities()), beforeSwitch);
    assert.ok(
      (await p.evaluate(() => window.memberStyles())).every((v) => !v[1]),
    );
    await p.waitForSelector("#names button:visible");
    assert.equal(
      await p.evaluate(() => localStorage.getItem("atm.coast.characters")),
      "q",
    );
    await shot("switch-q");
    await p.goto(url + "/villa.html?view=house&characters=vrm");
    await p.waitForSelector("#viewport[data-characters=vrm]");
    assert.equal(
      await p.evaluate(() => localStorage.getItem("atm.coast.characters")),
      "q",
    );
    // Explicit changes follow the member across both renderers and reloads.
    await p.goto(url + "/villa.html");
    await p.waitForSelector("#viewport[data-characters=q]");
    assert.equal(await p.locator("#studioMode").count(), 0);
    assert.ok(await p.isHidden("#villaTools"));
    // A settings change on the agenda must reach open tabs and new visits.
    const dashboard = await context.newPage();
    await dashboard.goto(url + "/dashboard.html#v=work");
    await dashboard.click(".mast [data-tab=agenda]");
    await dashboard.click("#audio-settings");
    await dashboard.click("button[data-section=characters]");
    await dashboard.selectOption("#characterMode", "vrm");
    await dashboard.keyboard.press("Escape");
    await p.waitForSelector("#viewport[data-characters=vrm]");
    await dashboard.close();
    const selected = await p.inputValue("#members");
    const previous = await p.inputValue("#characterPreset");
    await p.click("#fitting");
    await p.click("[data-id=yuki]");
    assert.equal(await p.inputValue("#characterPreset"), previous);
    assert.ok(await p.isHidden("#villaTools"));
    await p.click("#applyLook");
    assert.equal(await p.inputValue("#characterPreset"), "yuki");
    await p.selectOption("#memberTone", "calm");
    await shot("studio-yuki");
    await mode("q");
    await p.waitForSelector("#viewport[data-characters=q]");
    assert.equal((await p.evaluate(() => window.identities()))[0][1], "yuki");
    await p.reload();
    await p.waitForSelector("#characterPreset:visible");
    assert.equal(await p.inputValue("#members"), selected);
    assert.equal(await p.inputValue("#memberTone"), "calm");
    assert.equal(await p.inputValue("#characterPreset"), "yuki");
    await p.selectOption("#characterPreset", "jin");
    assert.equal(await p.inputValue("#memberTone"), "calm");
    await mode("vrm");
    await p.waitForSelector("#viewport[data-characters=vrm]");
    assert.equal((await p.evaluate(() => window.memberStyles()))[0][1], "瑾");
    await shot("studio-jin");
    assert.deepEqual(errors, []);
    // A failed download must leave the entire Q cast available.
    await p.route("**/models/cast/*.vrm", (route) => route.abort());
    await p.reload();
    await p.waitForFunction(() =>
      document.getElementById("characterStatus").textContent.includes("失败"),
    );
    assert.ok(
      (await p.evaluate(() => window.memberStyles())).every((v) => !v[1]),
    );
    assert.equal(await p.inputValue("#characterMode"), "q");
    assert.equal(
      await p.evaluate(() => localStorage.getItem("atm.coast.characters")),
      "vrm",
    );
    console.log("Q 版按需加载检查、二次元成员和对话、刷新恢复与切回通过");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

// Compare the same 20-person frame with and without skinned mesh culling.
// Use a second camera and read synchronously before the browser composites.
function checkRender() {
  const { actors, T, camera, scene, renderer } = window.castScene();
  const parts = [],
    owners = new Set();
  for (const actor of actors) {
    const skins = new Set();
    actor.body.traverseVisible((o) => {
      if (o.isSkinnedMesh) {
        parts.push(o);
        skins.add(o.skeleton);
      }
    });
    if (skins.size === 1) owners.add([...skins][0]);
  }
  const hero = window.foxes()[0];
  const lens = camera.clone();
  const center = hero.cast.head.getWorldPosition(new T.Vector3());
  const direction = new T.Vector3(-0.2, 0.06, -1.02);
  direction.applyQuaternion(hero.body.getWorldQuaternion(new T.Quaternion()));
  lens.position.copy(center).add(direction);
  lens.fov = 40;
  lens.near = 0.61;
  lens.lookAt(center);
  lens.setViewOffset(1440, 900, 285, 62, 1440, 900);
  const gl = renderer.getContext();
  const pixels = () => {
    const w = gl.drawingBufferWidth,
      h = gl.drawingBufferHeight;
    const data = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return new Uint32Array(data.buffer);
  };
  const draw = () => {
    renderer.render(scene, lens);
    const { calls, triangles } = renderer.info.render;
    return { calls, triangles };
  };
  const shadow = renderer.shadowMap.enabled;
  try {
    renderer.shadowMap.enabled = false;
    const culled = draw();
    const a = pixels();
    for (const mesh of parts) mesh.frustumCulled = false;
    const all = draw();
    const b = pixels();
    let changedPixels = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) changedPixels++;
    return {
      skins: new Set(parts.map((o) => o.skeleton)).size,
      distinctActors: owners.size,
      changedPixels,
      all,
      culled,
    };
  } finally {
    renderer.shadowMap.enabled = shadow;
    for (const mesh of parts) mesh.frustumCulled = true;
    renderer.render(scene, camera);
  }
}
