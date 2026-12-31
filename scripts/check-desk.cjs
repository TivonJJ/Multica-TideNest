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
    snapshot.issues.push({...i, agentId:agent.id, updatedAt:snapshot.updatedAt, status:"done"});
    let waiting = false;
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
      if (b.op === "send") waiting = true;
      const replies = {
        chatAccess: { token: "chat" },
        send: { sent: true, receipt: "turn" },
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
        history: sent.some((r) => r.op === "send" && r.agentId === b.agentId)
          ? { active: true, replyTo: "turn", messages: [
              { role: "user", content: "QA question" },
              { role: "assistant", content: "QA answer" },
            ] }
          : { messages: [] },
        sessions: { sessions: [{ title: "Chat QA", handle: "fake" }] },
        transcript: { messages: [{ role: "assistant", content: "QA Reply" }] },
        runs: { items: [{ id: "run", title: "QA Run" }] },
        progress: { now: "QA action" },
        steps: { items: [{ type: "text", text: "QA Step" }] },
      };
      if (b.op === "history" && waiting) {
        waiting = false;
        return r.fulfill({ json: { active: true, steps:[{type:"tool_use",tool:"Read",text:"QA step"}], messages: [{ role: "user", content: "QA question" }] } });
      }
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

    await p.locator(".teamPerson").first().waitFor();
    await p.locator(".teamSteps").getByText("QA Step").waitFor();
    await p.locator(".teamNow").first().waitFor();
    if(process.env.SHOTS)await dialog.screenshot({path:process.env.SHOTS+"/overview.png"});
    await p.fill(".teamChat textarea","Draft A");
    await p.locator(".teamPerson").nth(1).click();
    assert.equal(await p.inputValue(".teamChat textarea"),"");
    await p.locator(".teamPerson").first().click();
    assert.equal(await p.inputValue(".teamChat textarea"),"Draft A");
    await p.click("[data-filter=needs]");
    await p.locator(".teamEvent").first().click();
    await click("工作动态");
    await p.locator(".teamEvent").first().click();
    await click("成果中心");
    await p.locator(".teamEvent").first().waitFor();
    await click("任务");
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
    const picker = dialog.locator(".memberTrigger");
    const memberSearch = dialog.locator(".memberMenu input");
    const options = dialog.locator(".memberOptions button");
    await picker.click();
    await memberSearch.waitFor();
    assert.equal(await options.count(), snapshot.agents.length);
    assert.equal(await dialog.locator(".memberOptions [aria-current]").count(), 1);
    if (process.env.SHOTS) await dialog.screenshot({path:process.env.SHOTS+"/member-choice.png"});
    await memberSearch.fill("no-such-qa-member");
    await dialog.locator(".memberOptions small").waitFor();
    await p.keyboard.press("Escape");
    assert.equal(await picker.getAttribute("aria-expanded"), "false");
    await picker.click();
    const other = await dialog.locator(".memberOptions button:not([aria-current])").first().getAttribute("title");
    await memberSearch.fill(other);
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    await dialog.getByText("Design", { exact: true }).waitFor();
    assert.equal(await picker.getAttribute("title"), other);
    await p.setViewportSize({ width: 390, height: 810 });
    await picker.click();
    await memberSearch.waitFor();
    assert.ok(await dialog.locator(".memberMenu").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await p.keyboard.press("Escape");
    assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    await click("关闭");
    await p.waitForSelector("#desk", { state: "detached" });
    await p.goto(base);
    await p.waitForSelector("#viewport[data-view=house]");
    await p.click("#panelToggle");
    await p.locator("#memberList button").first().click();
    await p.getByText("发送首条消息时创建会话").waitFor();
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
    await p.click("#toggleView");
    await p.waitForSelector("#viewport.conversing");
    await p.fill("#draftMessage", "QA");
    await p.keyboard.press("Enter");
    assert.equal(await p.inputValue("#draftMessage"),"QA\n");
    await p.fill("#draftMessage", "QA question");
    await p.dispatchEvent("#draftMessage","keydown",{key:"Enter",metaKey:true,isComposing:true});
    assert.ok(!sent.some(r=>r.op==="send"));
    await p.keyboard.press("Meta+Enter");
    await p.getByText("已提交，等待 Multica 回复").waitFor();
    await p.waitForSelector("#talk[data-waiting=working] #turnActivity");
    await p.click("#turnActivity summary");
    await p.locator("#turnActivity [role=log]").getByText(/QA step/).waitFor();
    await p.locator("#transcript .assistant", { hasText: "QA answer" }).waitFor();
    assert.equal(await dialog.count(), 0);
    assert.equal(await p.locator("#viewport.conversing").count(), 1);
    assert.equal(await p.inputValue("#draftMessage"), "");
    assert.equal(await p.innerText("#talkStatus"), "已收到回复");
    assert.equal(await p.getAttribute("#talk","data-waiting"),null);
    const submissions = sent.filter((r) => r.op === "send");
    assert.equal(submissions.length, 1);
    assert.equal(submissions[0].token, "chat");
    assert.equal(submissions[0].confirm, true);
    assert.equal(submissions[0].agentId, await p.inputValue("#recipient"));
    await p.click("#showHistory");
    await p.locator("#transcript .user").waitFor();
    await p.fill("#draftMessage", "Follow up");
    await p.selectOption("#recipient", { index: 1 });
    await p.getByText("发送首条消息时创建会话").waitFor();
    assert.equal(await p.inputValue("#draftMessage"), "");
    await p.selectOption("#recipient", submissions[0].agentId);
    assert.equal(await p.inputValue("#draftMessage"), "Follow up");
    await p.click("#talkClose");
    await p.click("#briefs");
    await p.click("#reportTeam");
    await p.locator(".teamPerson").first().click();
    await p.waitForSelector(".teamSide textarea");
    assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
    await p.click(".sideClose");
    await p.locator(".teamPerson").first().waitFor();
    await p.setViewportSize({width:1440,height:900});
    await p.locator(".teamPerson").first().click();
    await p.waitForSelector(".teamFace canvas");
    await p.locator(".teamSteps").getByText("QA Step").waitFor();
    if(process.env.SHOTS)await dialog.screenshot({path:process.env.SHOTS+"/villa-team.png"});
    await p.fill(".teamChat textarea","QA follow-up");
    await p.click(".teamChat button.primary");
    await p.locator(".teamChat small",{hasText:"已收到回复"}).waitFor();
    assert.equal(sent.filter(r=>r.op==="send").at(-1).text,"QA follow-up");
    assert.equal(await p.inputValue(".teamChat textarea"),"");
    await click("关闭");
    await p.setViewportSize({width:390,height:810});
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
    await p.click("#openDigest");
    await p.locator('#digestItems button[data-status="done"]').filter({ hasText:i.title }).click();
    await p.waitForSelector("#taskEditor #desk .issueFields");
    await click("返回任务列表");
    await p.waitForSelector("#desk", {state:"detached"});
    await p.waitForSelector("#reports[open] #taskFilter");
    await p.locator("#reportList button").filter({hasText:i.title}).waitFor();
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
