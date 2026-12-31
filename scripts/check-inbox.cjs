// Runs against a loopback DEMO. No message or task writes are allowed.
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
      viewport: { width: 1366, height: 820 },
      reducedMotion: "reduce",
    });
    const p = await context.newPage();
    const url = "http://127.0.0.1:" + (process.env.PORT || 3050);
    assert.ok((await (await p.request.get(url + "/api/office")).json()).demo);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.on("request", (r) => {
      if (r.method() !== "GET") errors.push(r.method());
    });
    const shot = async (name) => {
      if (process.env.SHOTS)
        await p.screenshot({
          path: path.join(process.env.SHOTS, "inbox-" + name + ".png"),
        });
    };
    // First verify the actual demo adapter exposes a sample result.
    await p.goto(url);
    await p.waitForSelector("#viewport[data-view=house]");
    await p.click("#briefs");
    await shot("overview");
    await p.click("#closeReports");
    await p.click("#briefs");
    await p.click('[data-kind="done"]');
    await p.locator("#reportList button").first().click();
    await p.waitForSelector(".taskBody b + p");
    assert.doesNotMatch(await p.innerText(".taskBody"), /未提供成果/);
    await p.click("#talkClose");
    // The synthetic clock predates the live demo. Give it a clean baseline.
    await p.addInitScript(() => {
      localStorage.removeItem("tidenest.inbox.v1.demo");
      window.EventSource = class {
        constructor() {
          window.feed = this;
        }
      };
    });
    await p.goto(url);
    await p.waitForFunction(() => window.feed?.onmessage);
    const agents = ["乔", "澄", "林", "宁", "方", "周", "悠", "安", "夏"].map(
      (name, i) => ({
        id: "p" + i,
        name,
        blocked: [],
        work: [],
        portrait: i,
        state: "idle",
      }),
    );
    const at = (n) =>
      new Date(Date.parse("2026-12-10T02:16:00Z") + n * 1000).toISOString();
    const issue = {
      id: "i",
      agentId: "p8",
      identifier: "DEMO-37",
      title: "海滨步道验收",
      updatedAt: at(6),
    };
    const run = {
      id: "r",
      issueId: "i",
      agentId: "p8",
      status: "running",
      createdAt: at(0),
      dispatchedAt: at(1),
      startedAt: at(2),
    };
    const feed = (n, state, stale = false, page = p) => {
      const current = {
        ...issue,
        status: state,
        notes: ["已调整木坡道坡度，现场复核通过。"],
        description: "复核木坡道与泳池间的通行宽度。",
      };
      agents[8].work = state ? [] : [run];
      agents[8].blocked = state === "blocked" ? [current] : [];
      const data = {
        agents,
        schedules: [
          {
            id: "p",
            agentId: "p8",
            title: "晨间巡检",
            status: "active",
            nextRunAt: at(600),
            triggers: [{ cron: "0 8 * * *", tz: "Asia/Shanghai" }],
          },
          {
            id: "q",
            agentId: "p8",
            title: "周末归档",
            status: "paused",
            nextRunAt: at(30),
          },
          { id: "z", agentId: "p1", title: "其他日程", status: "active" },
        ],
        taskStages: ["in_progress", "backlog", "cancelled"].map(
          (status, index) => ({
            id: "extra" + index,
            title: "QA-" + status,
            agentId: "p1",
            status,
          }),
        ),
        todos: [
          { id: "tt", agentId: "p8", title: "步道维护", identifier: "DEMO-98" },
        ],
        updatedAt: at(n),
        stale,
        demo: true,
        issues: state
          ? [
              current,
              {
                id: "review",
                status: "in_review",
                agentId: "p1",
                title: "活动邀请函校对",
                identifier: "DEMO-40",
                updatedAt: at(4),
              },
            ]
          : [],
        recent: state ? [{ ...run, status: "failed", completedAt: at(5) }] : [],
      };
      return page.evaluate(
        (d) => window.feed.onmessage({ data: JSON.stringify(d) }),
        data,
      );
    };
    await feed(3);
    await p.waitForSelector('#viewport[data-count="8"]');
    assert.equal(await p.getAttribute("#briefs", "aria-label"), "任务管理");
    await feed(7, "blocked");
    await p.waitForSelector("#teamPing .noticeFace[data-mood]");
    await shot("toast");
    await p.click("#briefs");
    await p.waitForSelector("#reports[open]");
    assert.equal(await p.getAttribute("#briefs", "data-count"), "3");
    assert.equal(
      await p.locator("[data-kind=unread] + [data-kind=blocked]").count(),
      1,
    );
    for (const status of [
      "backlog",
      "in_progress",
      "todo",
      "in_review",
      "blocked",
      "cancelled",
    ]) {
      await p.click('[data-kind="' + status + '"]');
      assert.equal(
        await p.locator('#reportList [data-status="' + status + '"]').count(),
        1,
      );
    }
    await p.click('[data-kind="all"]');
    await p.fill("#taskFilter", "DEMO-98");
    assert.equal(await p.locator("#reportList button").count(), 1);
    await p.fill("#taskFilter", "");
    await p.click('[data-kind="unread"]');
    assert.equal(await p.locator("#reportList button").count(), 3);
    await shot("list");
    await p.click('#reportList [data-status="blocked"]');
    await p.waitForSelector(".taskCard");
    assert.equal(await p.inputValue("#recipient"), "p8");
    assert.equal(await p.inputValue("#members"), "p8");
    assert.equal(await p.locator(".logStep").count(), 5);
    await shot("blocked");
    await p.click('.taskActions button:text("给出决策")');
    assert.equal(await p.inputValue("#draftMessage"), "我的决定是");
    assert.equal(await p.inputValue("#blockers"), "i");
    await p.click('#memberTabs [data-tab="runs"]');
    await p.click('#memberTabs [data-tab="plans"]');
    const cards = p.locator("#memberInfo .planCard");
    assert.equal(await cards.count(), 2);
    assert.match(await cards.first().innerText(), /晨间巡检/);
    assert.doesNotMatch(await cards.last().innerText(), /下次触发/);
    await cards.first().locator("summary").click();
    await p.waitForSelector("code:has-text('Asia/Shanghai')");
    await shot("plans");
    await p.click('#memberTabs [data-tab="runs"]');
    await p.click(".workTools button");
    const search = p.locator(".workTools input");
    await search.fill("demo-98");
    assert.equal(await p.locator("#memberInfo .workRow").count(), 1);
    await p.click("#memberInfo .workRow");
    await p.waitForSelector(".taskCard:has-text('步道维护')");
    await p.click(".archiveBack");
    assert.equal(await search.inputValue(), "demo-98");
    await search.fill("");
    await p.setViewportSize({ width: 390, height: 800 });
    await shot("tasks");
    assert.ok(
      await p
        .locator("#memberInfo")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    await p.setViewportSize({ width: 1366, height: 820 });
    await p.click(".workTools button");
    await p.click("#memberInfo .workRow.failed");
    await p.click(".taskActions button:first-child");
    assert.match(await p.innerText("#talkStatus"), /保留原草稿/);
    await p.fill("#draftMessage", "");
    await p.click("#talkClose");
    await feed(8, "done");
    await p.click("#briefs");
    await p.click('[data-kind="done"]');
    await p.click("#reportList button");
    await p.waitForSelector('.taskCard:has-text("现场复核通过")');
    await shot("output");
    await feed(9, "done", true);
    assert.equal(await p.isDisabled(".taskActions button"), true);
    await feed(10, "done");
    await p.click(".taskActions button");
    assert.match(await p.inputValue("#draftMessage"), /DEMO-37/);
    assert.equal(await p.inputValue("#blockers"), "");
    await p.click("#talkClose");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click("#briefs");
    await p.click('[data-kind="all"]');
    assert.ok(
      await p.evaluate(() => {
        const list = document.getElementById("reports");
        return list.scrollWidth <= list.clientWidth;
      }),
    );
    await shot("mobile");
    const bounds = await p.locator("#reports").boundingBox();
    await p.click("#markAll");
    await p.click('[data-kind="unread"]');
    assert.equal(await p.locator("#reportList button").count(), 0);
    assert.deepEqual(await p.locator("#reports").boundingBox(), bounds);
    await shot("empty");
    await p.keyboard.press("Escape");
    assert.equal(await p.getAttribute("#briefs", "aria-label"), "任务管理");
    await p.setViewportSize({ width: 1366, height: 820 });
    await feed(11, "blocked");
    assert.equal(await p.getAttribute("#briefs", "data-count"), "1");
    await p.click("#teamPing");
    await p.waitForSelector(".taskCard:has-text('待决策')");
    assert.equal(await p.getAttribute("#briefs", "data-count"), "0");
    assert.equal(await p.locator("#briefs.hasNews").count(), 0);
    assert.equal(await p.inputValue("#recipient"), "p8");
    await feed(12, "done");
    await p.waitForSelector(".taskCard:has-text('已完成')");
    assert.equal(
      await p.locator('.taskActions button:text("给出决策")').count(),
      0,
    );
    // A second view of the same workspace must respect a read from the first.
    await p.click("#talkClose");
    await feed(13, "in_review");
    const other = await context.newPage();
    other.on("pageerror", (e) => errors.push(e.message));
    other.on("request", (r) => {
      if (r.method() !== "GET") errors.push(r.method());
    });
    await other.addInitScript(() => {
      window.EventSource = class {
        constructor() {
          window.feed = this;
        }
      };
    });
    await other.goto(url);
    await other.waitForFunction(() => window.feed?.onmessage);
    await feed(13, "in_review", false, other);
    await other.click("#briefs");
    await other.click('[data-kind="unread"]');
    assert.ok(await other.locator("#reportList button").count());
    await p.click("#briefs");
    await p.click("#markAll");
    await other.waitForFunction(
      () => document.querySelector("#briefs").dataset.count === "0",
    );
    await feed(14, "in_review", false, other);
    assert.equal(await other.locator("#reportList button").count(), 0);
    await other.close();
    await feed(15, "in_review");
    assert.equal(await p.getAttribute("#briefs", "data-count"), "0");
    assert.deepEqual(errors, []);
    console.log(
      "消息角标、筛选、跨组定位、任务日志、草稿保护、成果追问、断线、窄屏、全部已读和跨页同步通过",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
