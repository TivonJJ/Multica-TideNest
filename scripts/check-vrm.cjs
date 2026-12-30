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
    const p = await browser.newPage({
      viewport: { width: 1320, height: 840 },
      reducedMotion: "reduce",
    });
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (["error", "warning"].includes(m.type()))
        console.log(m.text().slice(0, 380));
      if (m.type() === "error") errors.push(m.text().slice(0, 200));
    });
    p.on("request", (r) => {
      if (
        r.method() !== "GET" ||
        (!r.url().startsWith(url + "/") &&
          !r.url().startsWith("blob:") &&
          !r.url().startsWith("data:"))
      )
        errors.push(r.url());
    });
    await p.route("**/cast-stage.js", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()) + "\nwindow.studioRig=()=>({model,T});",
      });
    });
    await p.goto(url + "/cast.html");
    async function shot(tag) {
      await p.mouse.move(1, 1);
      await p.waitForTimeout(280);
      if (process.env.SHOTS)
        await p.screenshot({
          path: path.join(process.env.SHOTS, tag + ".png"),
        });
    }
    for (const id of [
      "rui",
      "mei",
      "lan",
      "cha",
      "yuki",
      "aki",
      "jin",
      "heng",
    ]) {
      if (id !== "rui") await p.click("[data-id=" + id + "]");
      await p.waitForSelector("#shot[data-ready=" + id + "]", {
        timeout: 20000,
      });
      for (const mode of ["full", "face", "desk", "talk"]) {
        await p.click("[data-view=" + mode + "]");
        assert.equal(await p.isVisible("#lines"), mode === "talk");
        assert.equal(
          await p.isVisible("#profile"),
          ["full", "face"].includes(mode),
        );
        assert.equal(
          await p.getAttribute("[data-view=" + mode + "]", "aria-pressed"),
          "true",
        );
        await shot(id + "-" + mode);
        if (id === "yuki" && mode === "full") {
          await p.mouse.move(440, 420);
          await p.mouse.down();
          await p.mouse.move(860, 420);
          await p.mouse.up();
          await shot("yuki-tail");
          await p.click("#reset");
        }
        if (id === "jin" && mode === "face") {
          // Include the ear attachment and temple strands in visual reviews.
          await p.mouse.move(660, 400);
          await p.mouse.down();
          await p.mouse.move(765, 400);
          await p.mouse.up();
          await shot("jin-profile");
          await p.click("#reset");
        }
      }
      const speaker = await p.textContent("[data-id=" + id + "]");
      assert.ok((await p.textContent("#speaker")).startsWith(speaker));
      const replies = new Set([await p.textContent("#reply")]);
      for (const cue of [1, 2]) {
        await p.click('[data-cue="' + cue + '"]');
        replies.add(await p.textContent("#reply"));
      }
      assert.equal(replies.size, 3);
      await shot(id + "-happy");
      const glance = await p.evaluate(() => {
        const { model } = window.studioRig();
        const eye = model.head.getObjectByName("J_Adj_L_FaceEye");
        function sample(mode, x) {
          model.pose(mode, 1, 0, { x, y: 0 }, 0, 0);
          return eye.quaternion.clone();
        }
        const neutral = sample("face", 0);
        const left = sample("talk", -1);
        const right = sample("talk", 1);
        return [left.angleTo(right), neutral.angleTo(sample("desk", 1))];
      });
      assert.ok(
        glance[0] > 0.1 && glance[0] < 0.3,
        id + " eye tracking " + glance,
      );
      assert.ok(glance[1] < 0.001, id + " resets eye tracking");
      // Check visible hair vertices in head space, excluding rigid head
      // movement, deleted triangles and VRM's spring integration.
      const travel = await p.evaluate(() => {
        const { model, T } = window.studioRig();
        function sample(t) {
          model.pose("full", t, 0, { x: 0, y: 0 }, 0, 0);
          const points = [];
          model.root.traverseVisible((mesh) => {
            if (
              !mesh.isSkinnedMesh ||
              !(mesh.material[0] ?? mesh.material).name.includes("HAIR")
            )
              return;
            const local = model.head.matrixWorld
              .clone()
              .invert()
              .multiply(mesh.matrixWorld);
            const indices = mesh.geometry.index;
            for (let i = 0; i < indices.count; i += 33) {
              if (indices.getX(i) === indices.getX(i + 1)) continue;
              const v = mesh.getVertexPosition(
                indices.getX(i),
                new T.Vector3(),
              );
              points.push(v.applyMatrix4(local));
            }
          });
          return points;
        }
        const a = sample(1),
          b = sample(2.5);
        return Math.max(...a.map((v, i) => v.distanceTo(b[i])));
      });
      assert.ok(
        travel > 0.002 && travel < 0.14,
        id + " hair displacement " + travel,
      );
      console.log(id, "ok");
    }
    await p.click("[data-view=team]");
    await p.waitForSelector("#shot[data-ready=team]");
    await shot("team");
    await p.click("[data-id=lan]");
    await p.waitForSelector("#shot[data-ready=lan]");
    assert.equal(
      await p.getAttribute("[data-view=full]", "aria-pressed"),
      "true",
    );
    await p.click("[data-view=talk]");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click('[data-cue="0"]');
    await shot("mobile");
    for (const width of [320, 390, 430, 768, 900]) {
      await p.setViewportSize({ width, height: 844 });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "layout overflow at " + width,
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click("#pause");
    await p.waitForTimeout(950);
    await shot("live");
    assert.equal(await p.getAttribute("#pause", "aria-pressed"), "false");
    await p.click("[data-view=full]");
    await p.click("#reset");
    assert.equal(await p.isVisible("#lines"), false);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
