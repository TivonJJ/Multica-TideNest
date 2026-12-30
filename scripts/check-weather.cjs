const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: "chromium",
    headless: true,
    args: ["--mute-audio", "--enable-unsafe-swiftshader"],
  });
  try {
    const p = await browser.newPage({
      locale: "zh-CN",
      permissions: ["geolocation"],
      geolocation: { latitude: 34.567, longitude: 123.456 },
      reducedMotion: "reduce",
    });
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    assert.ok((await (await p.request.get(url + "/api/office")).json()).demo);
    const errors = [],
      queries = [];
    p.on("pageerror", (e) => errors.push(e.message));
    let code = 95;
    await p.route("https://api.open-meteo.com/**", async (r) => {
      queries.push(r.request().url());
      await r.fulfill({ json: { current: { weather_code: code } } });
    });
    await p.goto(url);
    await p.waitForSelector("#names button");
    await p.click("#settingsButton");
    await p.waitForSelector('#weather[data-resolved="storm"]', {
      timeout: 9000,
    });
    assert.equal(await p.inputValue("#dayTime"), "auto");
    assert.equal(await p.inputValue("#weather"), "auto");
    assert.equal(queries.length, 1);
    assert.equal(
      queries[0],
      "https://api.open-meteo.com/v1/forecast?latitude=34.6&longitude=123.5&current=weather_code",
    );
    code = 73;
    await p.click("#weatherSync");
    await p.waitForSelector('#weather[data-resolved="snow"]');
    if (process.env.SHOTS)
      await p.screenshot({ path: process.env.SHOTS + "/local-sky.png" });
    await p.selectOption("#weather", "rain");
    await p.selectOption("#dayTime", "night");
    await p.reload();
    await p.waitForSelector("#names button");
    assert.equal(await p.inputValue("#dayTime"), "night");
    assert.equal(await p.inputValue("#weather"), "rain");
    assert.equal(queries.length, 2);
    assert.deepEqual(errors, []);
    console.log("模拟授权定位、低精度天气请求、雷雨转雪、手动偏好保持通过");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
