// Synthetic workspace on a demo page. Never send a write to the service.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = "http://127.0.0.1:" + (process.env.PORT || 3050);
(async () => {
  const browser = await chromium.launch({
    channel: "chromium",
    headless: true,
    args: ["--mute-audio"],
  });
  try {
    const p = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 1200, height: 850 },
    });
    const snapshot = await (await p.request.get(base + "/api/office")).json();
    assert.ok(snapshot.demo);
    const agent = snapshot.agents[0],
      plan = snapshot.schedules[0];
    const binding = { label: "QA Team", scope: "fixture" };
    Object.assign(snapshot, { demo: false, canBind: true, binding });
    const i = {
      id: "issue",
      title: "海岸巡检",
      identifier: "QA-32",
      status: "todo",
      priority: "low",
      assignee: agent.id,
      assigneeType: "agent",
    };
    const sent = [],
      errors = [];
    p.setDefaultTimeout(14000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    await p.addInitScript((data) => {
      window.EventSource = class {
        constructor() {
          setTimeout(
            () => this.onmessage?.({ data: JSON.stringify(data) }),
            50,
          );
        }
        addEventListener() {}
      };
    }, snapshot);
    await p.route("**/api/**", (r) => {
      const req = r.request(),
        url = new URL(req.url());
      if (url.pathname === "/api/workspaces")
        return r.fulfill({ json: [binding] });
      if (url.pathname === "/api/office") return r.fulfill({ json: snapshot });
      if (url.pathname !== "/api/desk") return r.abort();
      const b = req.postDataJSON();
      sent.push(b);
      const replies = {
        archiveAccess: { token: "archive" },
        openPanel: { token: "test" },
        issues: { items: [i] },
        issue: {
          issue: i,
          comments: [],
          runs: [{ id: "run", status: "completed" }],
          timeline: [],
        },
        plan: { title: plan.title, rules: [], runs: [{id:"scheduled",kind:"schedule",status:"completed",at:"2026-12-31T06:01:21Z"}] },
        agent: {
          model: "test",
          instructions: "Instructions",
          skills: [{ id: "s", name: "Design" }],
        },
        history: { messages: [] },
        sessions: { sessions: [{ title: "Chat QA", handle: "fake" }] },
        transcript: { messages: [{ role: "assistant", content: "QA Reply" }] },
        runs: { items: [{ id: "run", title: "QA Run" }] },
        steps: { items: [{ type: "text", text: "QA Step" }] },
      };
      return r.fulfill({ json: replies[b.op] || {} });
    });
    await p.goto(base + "/dashboard.html#v=history");
    await p.click("#workspaceButton");
    await p.waitForSelector("#workspaceChoice option:has-text('QA Team')", {
      state: "attached",
    });
    await p.click("#openDesk");
    const dialog = p.locator("#desk");
    const click = (name) =>
      dialog.getByRole("button", { name, exact: true }).click();

    await dialog.locator(".deskRow").first().click();
    await dialog.getByLabel("优先级").selectOption("high");
    await click("保存任务");
    await dialog.getByText("已提交").waitFor();
    assert.equal(sent.find((x) => x.op === "update").priority, "high");
    await click("日程");
    await dialog.locator(".deskRow").first().click();
    const run = dialog.locator(".deskRun");
    await run.getByText(plan.title,{exact:true}).waitFor();
    assert.match(await run.innerText(),/执行成功/);
    assert.match(await run.innerText(),/定时执行/);
    assert.ok(await run.evaluate(el=>el.querySelector(".runState").getBoundingClientRect().left-el.getBoundingClientRect().left < 16));
    if(process.env.SHOTS)await run.screenshot({path:process.env.SHOTS+"/recent-run.png"});
    await click("立即执行一次");
    await dialog.getByText("已提交").waitFor();
    assert.equal(sent.find((x) => x.op === "trigger").id, plan.id);
    await click("执行");
    await dialog.getByText("QA Run").click();
    await dialog.getByText("QA Step").waitFor();
    await click("对话");
    await dialog.getByText("Chat QA").click();
    await dialog.getByText("QA Reply").waitFor();
    await click("成员");
    await dialog.getByText("Design", { exact: true }).waitFor();
    await p.setViewportSize({ width: 390, height: 810 });
    assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    await click("关闭");
    await p.waitForSelector("#desk", { state: "detached" });
    await p.goto(base);
    await p.waitForSelector("#viewport[data-view=house]");
    await p.click("#panelToggle");
    await p.locator("#memberList button").first().click();
    const before = sent.length;
    await p.click("[data-tab=sessions]");
    await p.locator("#memberInfo .archiveItem").first().click();
    await p.getByText("QA Reply").waitFor();
    assert.equal(await dialog.count(), 0);
    assert.deepEqual(
      sent.slice(before).map((r) => r.op),
      ["archiveAccess", "sessions", "transcript"],
    );
    await p.keyboard.press("Escape");
    await p.locator("#memberInfo .archiveItem").first().waitFor();
    await p.click("#manageMember");
    await p.waitForSelector("#memberInfo #desk[open]");

    await dialog.getByText("Design", { exact: true }).waitFor();
    assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    if (process.env.SHOTS)
      await p.screenshot({ path: process.env.SHOTS + "/task-drawer.png" });
    await p.keyboard.press("Escape");
    await p.locator("#memberInfo .archiveItem").first().waitFor();
    await p.click("#talkClose");
    await p.click("#briefs");
    await p.click("[data-kind=blocked]");
    await p.locator("#reportList button").first().click();
    await p.waitForSelector("#taskEditor #desk .issueFields");
    assert.equal(await p.locator("#desk:modal").count(),0);
    assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
    await p.setViewportSize({width:1440,height:900});
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"/issue-wide.png"});
    await p.keyboard.press("Escape");
    await p.waitForSelector("#desk",{state:"detached"});
    assert.equal(await p.getAttribute("[data-kind=blocked]","aria-pressed"),"true");
    await p.click("[data-kind=all]");
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"/tasks-wide.png"});
    await p.click("#taskCreate");

    await dialog.getByLabel("标题").waitFor();
    await click("返回任务列表");
    await p.waitForSelector("#desk", { state: "detached" });
    await p.click("#closeReports");
    assert.deepEqual(errors, []);
    console.log(
      "Workspace picker, issue edit, run steps, schedule trigger, chat history and skills passed with synthetic responses",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
