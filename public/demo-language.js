// Localize the built-in sample dataset only. Never rewrite a live snapshot.
import { language } from "./i18n.js";
const translations = new Map([
  ["内容", "Content"],
  ["运营", "Operations"],
  ["技术", "Engineering"],
  ["起草每周简报", "Draft weekly newsletter"],
  ["暑期活动轮播图", "Summer campaign carousel"],
  ["广告预算复核", "Review ad budget"],
  ["发布旅游数据新闻", "Publish travel data story"],
  ["清理重复客户记录", "Merge duplicate contacts"],
  ["首页搜索优化检查", "Homepage SEO audit"],
  ["月度入住率报告", "Monthly occupancy report"],
  ["翻译目的地指南", "Translate destination guide"],
  ["修复博客失效链接", "Fix broken blog links"],
  ["准备活动邀请函", "Prepare event invitations"],
  ["每日媒体摘要", "Daily media digest"],
  ["审查合并请求 #42", "Review pull request #42"],
  ["等待登录授权", "Waiting for sign-in approval"],
  ["缺少接口密钥", "Missing API key"],
  ["阅读需求并制定计划", "Reading requirements and planning"],
  ["正在核对报告和摘要", "Checking reports and summaries"],
  ["请确认负责人能否完成登录授权。", "Can the owner authorize sign-in?"],
  [
    "请确认凭据配置负责人，切勿在对话中发送密钥。",
    "Who manages credentials? Never share keys in chat.",
  ],
  [
    "周报初稿已完成，包含团队进度、风险和下周计划。请确认活动日期。",
    "Weekly draft ready with progress, risks and next steps. Please confirm the date.",
  ],
  [
    "已核对两个投放渠道的日预算，待评审调整建议。",
    "Both daily budgets checked. Changes await review.",
  ],
  [
    "已合并重复条目并保留最新联系方式，抽查通过。",
    "Duplicates merged and latest contacts verified.",
  ],
  [
    "报告已按区域拆分，完成数据源和总量交叉核验。",
    "Report grouped by region. Sources and totals verified.",
  ],
  ["已修复失效链接，重新检查未发现错误。", "Broken links fixed and checked."],
  ["已汇总今日报道并按主题分类。", "Today's stories grouped by topic."],
  [
    "已提交审查意见和回归测试清单。",
    "Review comments and regression checklist submitted.",
  ],
]);
const translated = (value) => translations.get(value) ?? value;
export function localizeDemo(data) {
  if (!data.demo || language !== "en") return;
  for (const agent of data.agents ?? []) {
    agent.squad = translated(agent.squad);
    for (const issue of agent.blocked ?? [])
      issue.title = translated(issue.title);
    for (const work of agent.work ?? []) {
      work.now = translated(work.now);
      work.about = translated(work.about);
      if (work.issue) work.issue.title = translated(work.issue.title);
    }
  }
  for (const item of [
    ...(data.schedules ?? []),
    ...(data.issues ?? []),
    ...(data.todos ?? []),
    ...(data.recent ?? []),
  ]) {
    if (item.issue) item.issue.title = translated(item.issue.title);
    if (item.description === "演示任务 · " + item.title)
      item.description = "Demo · " + translated(item.title);
    if (item.description) item.description = translated(item.description);
    if (item.title) item.title = translated(item.title);
    if (item.notes) item.notes = item.notes.map(translated);
  }
}
