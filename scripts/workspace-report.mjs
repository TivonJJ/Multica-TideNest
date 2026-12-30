// Render only fixed labels and aggregate numbers. Never embed source JSON.
export function report(summary, at = new Date()) {
  const number = (value) =>
    Number.isSafeInteger(value) && value >= 0 ? String(value) : "—";
  const issue = (page) => number(page.count) + (page.partial ? "⁺" : "");
  const metrics = [
    ["阻塞任务", issue(summary.blocked)],
    ["待评审", issue(summary.in_review)],
    ["成员", number(summary.agents)],
    ["运行环境", number(summary.runtimes)],
    ["日程", number(summary.schedules)],
  ];
  const sample = summary.sample;
  const coverage = (name, n) =>
    `<div class="line"><span>${name}</span><meter min="0" max="${number(sample.runs)}" value="${number(n)}"></meter><b>${number(n)} / ${number(sample.runs)}</b></div>`;
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'">
<title>TideNest · 工作区只读检查</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0a1120;color:#e8eef8;font:15px/1.6 system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{width:min(94%,1060px);margin:7vh auto}header,section,article{border:1px solid #253850;border-radius:16px;padding:24px;background:#101c2d}
header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:14px 24px}strong{color:#51d1be;letter-spacing:2px}h1{font-size:32px;margin:36px 0 16px}h2{margin:0 0 8px;font-size:20px}
.grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));margin-bottom:22px}article:first-child b{color:#ff8585}article:nth-child(2) b{color:#f6c469}
article b{display:block;font-size:38px;color:#e8eef8}p,small,article{color:#a4b6c8}small{font-size:14px}.line{display:grid;grid-template-columns:88px 1fr 74px;gap:12px;align-items:center;margin:15px 0}
meter{width:100%;height:20px}meter::-webkit-meter-bar{background:#243951;border:none}meter::-webkit-meter-optimum-value{background:#51d1be}.line b{text-align:right}
</style>
<main><header><strong>TideNest　/　${summary.mode === "read-only" ? "真实工作区" : "演示数据"}</strong><small>只读快照生成于　${at.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false })} · 上海时间</small></header>
<h1>工作区概览</h1><div class="grid">${metrics.map(([label, n]) => `<article>${label}<b>${n}</b></article>`).join("")}</div>
${summary.blocked.partial || summary.in_review.partial ? "<p>⁺ 表示仅读取了部分任务。</p>" : ""}
<section><h2>执行记录的字段覆盖率</h2>${
    sample?.runs
      ? `<p>抽查一名成员的最近 ${number(sample.runs)} 条记录，仅统计字段是否存在。</p>
${sample.hasStatus ? coverage("状态", sample.runs) : "<p>部分记录缺少状态。</p>"}${coverage("开始时间", sample.started)}${coverage("完成时间", sample.completed)}
${sample.started < sample.runs ? "<small>缺少开始时间的记录无法计算准确时长。</small>" : ""}`
      : "<p>没有可供抽查的执行记录。</p>"
  }</section>
<p>本页为一次性检查结果，不自动刷新。仅显示汇总，未包含成员姓名、任务正文或凭据。</p></main></html>`;
}
