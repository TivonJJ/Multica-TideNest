import { tr } from "./i18n.js";
import { preferenceKey } from "./workspace.js";

// Only the last few local gestures. Never store messages, tasks or sentiment scores.
const greetings = {
  rui: tr("这次也来给我打气吗？"),
  mei: tr("来啦！给你留了个靠窗的位置。"),
  cha: tr("又见面啦，咖啡还是老样子？"),
  aki: tr("谢谢你上次的鼓励。今天也慢慢来吧。"),
  lan: tr("又来找我了？一起去看看海吧。"),
  jin: tr("欢迎回来。我们继续？"),
  yuki: tr("耳朵一动就知道是你。"),
  heng: tr("嘿，今天也一起加油。"),
};
const key = (id) => preferenceKey("tidenest.gestures.v1.", id);
const positive = ["wave", "cheer", "shake", "stroke"];
export function rememberGesture(
  id,
  kind,
  storage = () => localStorage,
  now = Date.now(),
) {
  try {
    const saved = JSON.parse(storage().getItem(key(id)) || "[]");
    const recent = Array.isArray(saved)
      ? saved
          .filter((x) => x && x.at <= now && now - x.at < 7 * 86400000)
          .slice(kind ? -4 : -5)
      : [];
    if (kind) {
      recent.push({ kind, at: now });
      storage().setItem(key(id), JSON.stringify(recent));
    }
    return recent;
  } catch {
    return [];
  }
}
export function welcome(agent, recent) {
  if (
    !recent.length ||
    agent.blocked?.length ||
    agent.state === "offline" ||
    agent.trial
  )
    return null;
  if (!positive.includes(recent.at(-1).kind)) return null;
  if (
    !recent.some((r) => r.kind === "cheer") &&
    recent.filter((r) => positive.includes(r.kind)).length < 2
  )
    return null;
  return greetings[agent.characterId] ?? tr("欢迎回来！");
}
export function encounters(storage) {
  const greeted = new Map();
  let time = 0,
    focus,
    arrived,
    hello;
  return (actor, dt, enabled) => {
    time += dt;
    if (
      !enabled ||
      !actor ||
      actor.motion.phase === "walk" ||
      actor.motion.phase === "report"
    ) {
      focus = hello = null;
      return;
    }
    const agent = actor.agent;
    if (focus !== agent.id) {
      focus = agent.id;
      arrived = time;
      hello =
        time - (greeted.get(focus) ?? -Infinity) > 90 &&
        welcome(agent, rememberGesture(focus, null, storage));
    }
    const age = time - arrived - 0.45;
    if (!hello || age < 0 || age > 1.9 || agent.blocked?.length) return;
    greeted.set(focus, time);
    return { kind: "wave", age, source: actor, line: hello };
  };
}
