// Deliberately no HTTP listener, raw JSON output, or local workspace cache.
import { reader, records, issuePages, taskPages } from "../readonly.mjs";
import { report } from "./workspace-report.mjs";
import { createDemoCli } from "../demo.mjs";

async function check(read) {
  const agents = records(await read(["agent", "list"]), "agents").filter(
    (a) => !a.archived_at,
  );
  const runtimes = records(await read(["runtime", "list"]), "runtimes");
  const counts = { agents: agents.length, runtimes: runtimes.length };
  for (const status of ["blocked", "in_review"]) {
    const page = await issuePages(read, status);
    counts[status] = { count: page.issues.length, partial: page.partial };
  }
  const agent = agents.find((a) => a.status === "working") ?? agents[0];
  if (agent) {
    const { runs, partial } = await taskPages(read, agent.id, 1);
    counts.sample = {
      runs: runs.length,
      partial,
      hasStatus: runs.every((r) => typeof r.status === "string"),
      started: runs.filter((r) => r.started_at).length,
      completed: runs.filter((r) => r.completed_at).length,
    };
  }
  counts.schedules = records(
    await read(["autopilot", "list"]),
    "autopilots",
  ).length;
  return counts;
}
const live = process.argv.includes("--live");
try {
  const summary = {
    mode: live ? "read-only" : "demo",
    ...(await check(live ? reader() : createDemoCli())),
  };
  console.log(
    process.argv.includes("--html")
      ? report(summary)
      : JSON.stringify(summary, null, 2),
  );
} catch (e) {
  const safe = [
    "未找到 Multica CLI",
    "当前 CLI 配置未指定服务器，请检查 MULTICA_PROFILE",
    "Multica 读取超时",
    "Multica 需要登录",
    "Multica 读取失败",
    "Multica 响应格式异常",
    "Multica 列表格式异常",
  ];
  console.error(
    safe.includes(e.message)
      ? e.message
      : "只读检查失败，请检查 CLI 版本或工作区配置",
  );
  process.exitCode = 1;
}
