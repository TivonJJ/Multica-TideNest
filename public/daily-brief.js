import { tr, locale } from "./i18n.js";
import { kinds } from "./inbox.js";

export function briefData(rows, now, since, zone) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const date = fmt.format(now);
  const today = rows.filter(
    (r) =>
      Number.isFinite(Date.parse(r.at)) &&
      fmt.format(Date.parse(r.at)) === date,
  );
  const group = (list, status) => list.filter((i) => i.status === status);
  const goals = group(rows, "blocked").concat(group(rows, "in_review"));
  const done = group(today, "done"),
    failed = group(today, "failure");
  const changed = rows.filter(
    (i) => Date.parse(i.at) > since && Date.parse(i.at) <= now,
  );
  return { date, goals, done, failed, changed };
}
export function downloadText(filename, text) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function dailyBrief(messages, available, visit) {
  const $ = (id) => document.getElementById(id);
  const panel = $("digest");
  let snapshot, report, signature;
  function draw() {
    if (!panel.open || !snapshot) return;
    const now = Date.parse(snapshot.updatedAt);
    if (!Number.isFinite(now)) return;
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const { date, goals, done, failed, changed } = briefData(
      messages.list(),
      now,
      messages.awaySince,
      zone,
    );
    const morning = new Date(now).getHours() < 12;
    $("digestTitle").textContent = morning
      ? tr("早安，来看看小队")
      : tr("今日小结");
    $("digestMeet").textContent = morning ? tr("发起晨会") : tr("召集小队");
    $("digestMeet").disabled = !available();
    const limited = snapshot.historyAvailable === false || snapshot.partial;
    const stamp =
      new Date(now).toLocaleString(locale) +
      " · " +
      (limited ? tr("部分记录") : tr("仅当前快照")) +
      (available() ? "" : " · " + tr("连接中断或快照过期，暂停定位"));
    $("digestDate").textContent = stamp;
    const next = JSON.stringify([
      date,
      limited,
      available(),
      goals,
      failed,
      done,
      changed,
    ]);
    if (next === signature) {
      report.text = [
        tr("每日简报") + " · " + stamp,
        ...report.text.split("\n").slice(1),
      ].join("\n");
      return;
    }
    signature = next;
    const lines = [tr("每日简报") + " · " + stamp];
    const stats = $("digestNumbers");
    stats.replaceChildren();
    for (const [label, count] of [
      [tr("待你决定"), goals.length],
      [tr("今天完成"), done.length],
      [tr("今天失败"), failed.length],
    ]) {
      const tile = document.createElement("div"),
        value = document.createElement("b");
      value.textContent =
        limited && label !== tr("待你决定") && !count ? "—" : String(count);
      tile.append(value, label);
      stats.append(tile);
      lines.push(label + "  " + value.textContent);
    }
    const list = $("digestItems"),
      scroll = list.scrollTop;
    list.replaceChildren();
    if (!goals.length) list.append(tr("当前快照未见阻塞或评审"));
    if (changed.length) {
      const hint = document.createElement("p");
      hint.textContent = tr("上次离开后有变化") + " · " + changed.length;
      list.append(hint);
      lines.push(hint.textContent);
    }
    for (const row of new Set([...goals, ...failed, ...done, ...changed])) {
      const b = document.createElement("button");
      b.textContent = [kinds[row.status], row.name, row.identifier, row.title]
        .filter(Boolean)
        .join(" · ");
      b.disabled = !available();
      b.dataset.status = row.status;
      b.onclick = () => {
        if (available()) {
          panel.close();
          visit(row);
        }
      };
      list.append(b);
      lines.push(b.textContent);
    }
    list.scrollTop = scroll;
    report = { date, text: lines.join("\n") };
  }
  $("openDigest").onclick = () => {
    $("reports").close();
    panel.showModal();
    draw();
  };
  const fallback = $("copyBriefText");
  panel.addEventListener("close", () => {
    fallback.hidden = true;
    fallback.value = $("copyStatus").textContent = "";
  });
  $("digestCopy").onclick = async () => {
    if (!report) return;
    const text = report.text;
    try {
      await navigator.clipboard.writeText(text);
      if (!panel.open) return;
      fallback.hidden = true;
      $("copyStatus").textContent = tr("已复制");
    } catch {
      if (!panel.open) return;
      fallback.value = text;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
      $("copyStatus").textContent = tr("已选中全文，请手动复制");
    }
  };
  $("digestMeet").onclick = () => {
    if (!available()) return;
    panel.close();
    if (!$("agenda").value.trim())
      $("agenda").value = tr("先处理阻塞和评审，再看今天的成果");
    $("gather").click();
  };
  return (data) => {
    if (data && (!data.stale || !snapshot)) snapshot = data;
    draw();
  };
}
