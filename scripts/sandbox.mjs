// Local development only. The browser context and password live for this session.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { hashPassword } from "../actions.mjs";
import { reader, sandboxId } from "../readonly.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require(
  require.resolve("playwright", {
    paths: [
      process.cwd(),
      execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim() + "/..",
    ],
  }),
);
const env = { ...process.env, MULTICA_WORKSPACE_ID: "" };
// Only infer the desktop profile when the active server has a unique match.
const home = join(homedir(), ".multica");
const desktop = join(home, "desktop.json");
const profiles = join(home, "profiles");
function config(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw Error("无法读取 Multica 配置，请指定 MULTICA_PROFILE");
  }
}
if (!env.MULTICA_PROFILE && existsSync(desktop) && existsSync(profiles)) {
  const server = config(desktop).apiUrl;
  const matches = readdirSync(profiles, { withFileTypes: true }).filter((d) => {
    const file = join(profiles, d.name, "config.json");
    if (!server || !d.isDirectory() || !existsSync(file)) return false;
    const c = config(file);
    return c.server_url === server && c.workspace_id;
  });
  if (matches.length !== 1)
    throw Error("请用 MULTICA_PROFILE 指定唯一的桌面配置");
  env.MULTICA_PROFILE = matches[0].name;
}
const chat = process.argv.includes("--chat");
const check = process.argv.includes("--check");
const workspace = sandboxId(await reader(env)(["workspace", "list"]));
const password = randomBytes(32).toString("hex");
const child = spawn(process.execPath, ["server.mjs"], {
  env: {
    ...env,
    HOST: "127.0.0.1",
    PORT: "0",
    DEMO: "0",
    ATM_SANDBOX: "1",
    ATM_TASKS: chat && process.argv.includes("--tasks") ? "1" : "0",
    ATM_CHAT: chat ? "1" : "0",
    ATM_VILLA_PRESETS: "1",
    MULTICA_WORKSPACE_ID: workspace,
    ADMIN_PASSWORD_HASH: hashPassword(password),
    SESSION_SECRET: randomBytes(32).toString("hex"),
    POLL_SECONDS: "25",
    FAST_SECONDS: "5",
    COOKIE_SECURE: "0",
    BRAND_NAME: "",
    BRAND_LOGO: "",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
let browser;
const exited = once(child, "exit");
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => child.kill());
try {
  const startup = await Promise.race([once(child.stdout, "data"), exited]);
  const url = String(startup[0]).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
  if (!url) throw Error("未能启动沙盒服务");
  browser = await chromium.launch({ channel: "chrome", headless: check });
  const context = await browser.newContext({ viewport: null });
  const login = await context.request.post(url + "/api/login", {
    data: { password },
  });
  if (!login.ok()) throw Error("本地登录失败");
  const villa = await context.newPage();
  await villa.goto(url);
  await villa.waitForSelector("#viewport[data-view=house] canvas", {
    timeout: 45000,
  });
  if (
    context.pages().length !== 1 ||
    !(await villa.textContent("#connection")).includes("atm-sandbox")
  )
    throw Error("别墅入口异常");
  const snapshot = await (
    await context.request.get(url + "/api/office")
  ).json();
  if (check) {
    if (!Array.isArray(snapshot.todos)) throw Error("未能加载待办快照");
    console.log("已验证待办快照，只检查数据格式");
  }
  if (chat && !snapshot.chatEnabled) throw Error("对话入口未启用");
  if (!!snapshot.tasksEnabled !== (chat && process.argv.includes("--tasks")))
    throw Error("待办模式不匹配");
  if (!snapshot.sandbox || snapshot.demo) throw Error("工作区标识异常");
  console.log("atm-sandbox 已连接", snapshot.agents.length, "位成员", url);
  if (snapshot.agents.length && chat && check) {
    await villa.waitForSelector("#names button:visible");
    const response = villa.waitForResponse(
      (r) =>
        r.url() === url + "/api/sandbox-chat" &&
        r.request().postDataJSON()?.op === "history",
    );
    await villa.click("#panelToggle");
    await villa.click("#contact");
    if (!(await response).ok() || !(await villa.isDisabled("#sendMessage")))
      throw Error("会话预检失败");
    await villa.waitForSelector("#talk.drawer[open]");
    const sessions = villa.waitForResponse(
      (r) =>
        r.url() === url + "/api/sandbox-chat" &&
        r.request().postDataJSON()?.op === "sessions",
    );
    await villa.click('#memberTabs [data-tab="sessions"]');
    if (!(await sessions).ok()) throw Error("历史会话预检失败");
    await villa.waitForSelector("#memberInfo small");
    await villa.click("#talkClose");
    console.log("已验证登录、当前会话入口和成员会话列表，没有发送消息");
    await villa.click("#briefs");
    const item = villa
      .locator(
        "#reportList button:is([data-status=blocked],[data-status=in_review],[data-status=done])",
      )
      .first();
    if (await item.count()) {
      const detail = villa.waitForResponse(
        (r) =>
          r.url() === url + "/api/sandbox-chat" &&
          r.request().postDataJSON()?.op === "task",
      );
      await item.click();
      if (!(await detail).ok()) throw Error("任务详情只读预检失败");
      await villa.waitForSelector(".taskCard");
      console.log("已验证任务详情只读访问");
    } else console.log("暂无可检查的任务，跳过详情请求");
  }
  console.log(
    "海滨别墅已加载，预设成员",
    snapshot.agents.filter((a) => Number.isInteger(a.portrait)).length,
  );
  if (check) console.log("3D 检查通过");
  else {
    console.log("3D 已加载，关闭此浏览器窗口将结束本次调试。");
    await Promise.race([once(browser, "disconnected"), exited]);
  }
} finally {
  child.kill();
  await browser?.close();
}
