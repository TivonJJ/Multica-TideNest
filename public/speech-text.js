// Keep the local and server renditions of a report in sync.
export function speechText(kind, value, lang) {
  const clean = String(value ?? "")
    .replace(/```[\s\S]*?(?:```|$)|`[^`]*`/g, " ")
    .replace(
      /https?:\/\/\S+|\[(?:链接|邮箱|电话|已隐藏)\]|[A-Za-z0-9_-]{28,}/gi,
      " ",
    )
    .replace(/[\x00-\x1f#*_~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const excerpt = Array.from(clean)
    .slice(0, kind === "reply" ? 180 : 80)
    .join("");
  if (!excerpt || kind === "reply") return excerpt;
  if (kind === "blocked")
    return lang === "en"
      ? "Task “" + excerpt + "” is blocked. I need your help."
      : "任务《" + excerpt + "》遇到阻塞，需要你确认。";
  if (kind === "done")
    return lang === "en"
      ? "Task “" + excerpt + "” is complete."
      : "任务《" + excerpt + "》已完成。";
  return "";
}
