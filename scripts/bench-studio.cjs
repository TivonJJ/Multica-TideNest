// NODE_PATH="$(npm root -g)" node scripts/bench-studio.cjs
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
async function bench() {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "no-preference",
    });
    const base = "http://127.0.0.1:" + (process.env.PORT || 3050);
    const data = await (await p.request.get(base + "/api/office")).json();
    assert.ok(data.demo && data.agents.length === 28);
    await p.goto(base + "/dashboard.html#v=3d");
    await p.waitForSelector('#scene[data-shot="1"]');
    await p.waitForTimeout(10000);
    console.log(
      await p.evaluate(async () => {
        const scene = document.querySelector("#scene");
        const gl = scene.querySelector("canvas").getContext("webgl2");
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        const renderer = ext
          ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
          : "unknown";
        const intervals = [];
        const next = () => new Promise(requestAnimationFrame);
        const start = await next();
        let prev = start;
        while (prev - start < 60000) {
          const t = await next();
          intervals.push(t - prev);
          prev = t;
        }
        intervals.sort((a, b) => a - b);
        return {
          renderer,
          frames: intervals.length,
          medianFPS: 1000 / intervals[Math.floor(intervals.length / 2)],
          seconds: (prev - start) / 1000,
          quality: scene.dataset.quality ?? 0,
        };
      }),
    );
  } finally {
    await b.close();
  }
}
bench().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
