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
    assert.ok((await (await p.request.get(url + "/api/office")).json()).demo);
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
        window.studioRig=()=>{
          const v=actors[0];
          return {T, model:{
            root:v.body,
            head:v.cast.head,
            pose(mode,t,dt,look){
              v.cast.pose(t-(v.seed%17),{mode,look});
              v.body.updateMatrixWorld(true);
            }
          }};
        };`,
      });
    });
    await p.goto(url + "/cast.html");
    await p.waitForSelector("#viewport[data-characters=vrm][data-count='1']");
    await p.waitForSelector("#fittingRoom:visible");
    assert.equal(new URL(p.url()).pathname, "/villa.html");
    assert.ok(await p.isHidden("#villaTools"));
    const assigned = () =>
      p.evaluate(() =>
        localStorage.getItem(
          "atm.character.v1." + document.querySelector("#members").value,
        ),
      );
    const original = await assigned();
    assert.ok(original);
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
      await p.waitForSelector("#cast [data-id=" + id + "][aria-pressed=true]", {
        timeout: 20000,
      });
      await p.waitForSelector("#viewport[data-characters=vrm]");
      for (const mode of ["one", "face", "desk", "talk"]) {
        await p.click("button[data-view=" + mode + "]");
        assert.equal(await p.isVisible("#lines"), mode === "talk");
        assert.ok(await p.isVisible("#profile"));
        await p.waitForSelector("#viewport[data-view=" + mode + "]");
        assert.equal(
          await p.getAttribute(
            "button[data-view=" + mode + "]",
            "aria-pressed",
          ),
          "true",
        );
        await shot(id + "-" + mode);
        if (id === "yuki" && mode === "one") {
          await p.mouse.move(440, 420);
          await p.mouse.down();
          await p.mouse.move(860, 420);
          await p.mouse.up();
          await shot("yuki-tail");
          await p.click("#resetPose");
        }
        if (id === "jin" && mode === "face") {
          // Include the ear attachment and temple strands in visual reviews.
          await p.mouse.move(660, 400);
          await p.mouse.down();
          await p.mouse.move(765, 400);
          await p.mouse.up();
          await shot("jin-profile");
          await p.click("#resetPose");
        }
      }
      const speaker = await p.textContent("[data-id=" + id + "]");
      assert.ok((await p.textContent("#sampleName")).startsWith(speaker));
      const replies = new Set([await p.textContent("#demoLine")]);
      for (const cue of [1, 2]) {
        await p.click('[data-cue="' + cue + '"]');
        replies.add(await p.textContent("#demoLine"));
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
        // Sample a whole sway, since a pair of frames can coincide.
        const a = sample(1);
        return Math.max(
          ...[1.75, 2.5, 3.25, 4].map((time) => {
            const b = sample(time);
            return Math.max(...a.map((v, i) => v.distanceTo(b[i])));
          }),
        );
      });
      assert.ok(
        travel > 0.002 && travel < 0.14,
        id + " hair displacement " + travel,
      );
      if (id === "yuki") {
        const ears = await p.evaluate(() => {
          const { model, T } = window.studioRig();
          const layers = [];
          model.root.traverseVisible((o) => {
            if (
              o.isSkinnedMesh &&
              (o.material[0] ?? o.material).name.includes("_HAIR_")
            )
              layers.push(o);
          });
          function tips(t) {
            model.pose("talk", t, 0, { x: 0, y: 0 });
            return layers.map((o) => {
              const inv = model.head.matrixWorld
                .clone()
                .invert()
                .multiply(o.matrixWorld);
              const p = o.geometry.attributes.position;
              const ids = Array.from(o.geometry.index.array).filter(
                (i) => i < 273,
              );
              return [-1, 1].map((side) => {
                const tip = ids
                  .filter((i) => p.getX(i) * side > 0)
                  .sort((a, b) => p.getY(b) - p.getY(a))[0];
                return o
                  .getVertexPosition(tip, new T.Vector3())
                  .applyMatrix4(inv);
              });
            });
          }
          const rest = tips(1.45),
            twitch = tips(2.14),
            other = tips(1.98);
          return rest.map((layer, j) =>
            layer.map((p, i) =>
              Math.max(p.distanceTo(twitch[j][i]), p.distanceTo(other[j][i])),
            ),
          );
        });
        assert.equal(ears.length, 2);
        assert.ok(
          ears.flat().every((d) => d > 0.018 && d < 0.06),
          JSON.stringify(ears),
        );
        console.log("ear tips", ears);
      }
      console.log(id, "ok");
    }
    await p.click("button[data-view=team]");
    await p.waitForSelector(
      "#viewport[data-characters=vrm][data-count='8'][data-view=team]",
    );
    await shot("team");
    await p.click("[data-id=lan]");
    await p.waitForSelector("#cast [data-id=lan][aria-pressed=true]");
    assert.equal(
      await p.getAttribute("button[data-view=one]", "aria-pressed"),
      "true",
    );
    await p.click("button[data-view=talk]");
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
    await p.click("#pausePose");
    await p.waitForTimeout(950);
    await shot("live");
    assert.equal(await p.getAttribute("#pausePose", "aria-pressed"), "false");
    await p.click("button[data-view=one]");
    await p.click("#resetPose");
    assert.equal(await p.isVisible("#lines"), false);
    assert.equal(await assigned(), original);
    await p.click("#dress");
    assert.equal(await p.inputValue("#characterPreset"), original);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
