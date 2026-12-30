import { affection } from "./affection.js";

// Each row is a voice preset, independent of the model's skeleton and outfit.
// The name hints are used only for voices installed on the device.
export const speakers = {
  rui: ["Xiaoyi", "Jenny", "清亮", "Sandy", 1.1, 1.02],
  mei: ["Xiaomeng", "Ashley", "活泼", "Shelley", 1.24, 1.14],
  lan: ["Yunxi", "Guy", "爽朗", "Eddy", 0.96, 1.06],
  cha: ["Xiaozhen", "Sara", "元气", "Flo", 1.16, 1.09],
  yuki: ["Xiaohan", "Aria", "轻灵", "Tingting", 1.05, 0.91],
  aki: ["Xiaoxiao", "Michelle", "温柔", "Meijia", 1.01, 0.95],
  jin: ["Xiaorui", "Jane", "沉静", "Sinji", 0.89, 0.91],
  heng: ["Yunjian", "Davis", "沉稳", "Reed", 0.81, 0.93],
};
const greetings = {
  rui: [
    "嗨，刚想去找你！",
    "有你这句话，我就放心了。",
    "Hi! I was just looking for you.",
    "That makes me feel better.",
  ],
  mei: [
    "嘿，你来啦！",
    "好耶！我会加油的！",
    "Hey, you're here!",
    "Yes! I can do this!",
  ],
  lan: [
    "嘿，来得正好！",
    "好，交给我吧！",
    "Hey, perfect timing!",
    "I've got this!",
  ],
  cha: [
    "嗨，喝杯咖啡吗？",
    "谢谢！又有干劲啦！",
    "Hi! Coffee?",
    "Thanks! I'm ready to go!",
  ],
  yuki: [
    "听见你的脚步声了。",
    "嘻，尾巴都翘起来了。",
    "I heard your footsteps.",
    "You made my tail wag!",
  ],
  aki: [
    "今天过得还好吗？",
    "谢谢你，心里暖暖的。",
    "How's your day going?",
    "That's so kind of you.",
  ],
  jin: [
    "来了？坐吧。",
    "嗯，没让你失望就好。",
    "Good to see you. Have a seat.",
    "I'm glad to hear that.",
  ],
  heng: [
    "嗨，最近还顺利吗？",
    "谢谢，继续往前走。",
    "Hey, how's it going?",
    "Thanks. Let's keep going.",
  ],
};
// Keep these within the short flight between release and splash.
const poolReactions = {
  rui: ["呀！别扔！", "Wait, no!"],
  mei: ["哇啊！", "Whoa!"],
  lan: ["欸？等等！", "Hey, wait!"],
  cha: ["哎呀！", "Oh no!"],
  yuki: ["啊！尾巴！", "My tail!"],
  aki: ["呀！好高！", "So high!"],
  jin: ["啊！眼镜！", "My glasses!"],
  heng: ["喂！别！", "Whoa, easy!"],
};
// Text, English text, emotional style, pitch and rate multipliers.
export const lines = {
  wave: ["你好！", "Hello!", "cheerful", 1.04, 1.04],
  shake: ["合作愉快！", "Great to work with you!", "friendly", 1, 1],
  cheer: [
    "谢谢鼓励！",
    "Thanks for the encouragement!",
    "cheerful",
    1.08,
    1.07,
  ],
  hug: ["呀！", "Oh! Easy there!", "embarrassed", 1.12, 1.08],
  carry: ["哇！慢一点！", "Whoa! Slow down!", "fearful", 1.14, 1.11],
  toss: ["啊！", "Whoa!", "fearful", 1.16, 1.18],
  stroke: ["嘿嘿，有点痒！", "That tickles!", "gentle", 1.06, 0.96],
  kiss: ["嗯……", "Oh, you surprised me!", "embarrassed", 1.02, 0.89],
  slap: ["呜……好疼。", "Ow... that hurt.", "sad", 0.92, 0.81],
  scold: ["我听到了……", "I hear you.", "sad", 0.89, 0.86],
  slam: [
    "哎哟，先让我缓缓。",
    "Ouch. Give me a minute.",
    "disgruntled",
    0.93,
    0.91,
  ],
  test: ["你好，我在。", "Hi, I'm here.", "friendly", 1, 1],
  blocked: [
    "有件事需要你决定。",
    "I need your decision on something.",
    "serious",
    0.95,
    0.93,
  ],
  done: ["任务完成啦！", "All done!", "cheerful", 1.06, 1.06],
  reply: ["我有新的回复。", "I've sent a reply.", "chat", 1, 1],
};
export function lineFor(id, kind, lang = "zh") {
  if (
    !Object.hasOwn(speakers, id) ||
    !Object.hasOwn(lines, kind) ||
    !["zh", "en"].includes(lang)
  )
    throw new RangeError("只支持预设角色及固定短句");
  const [zh, en, style, pitch, rate] = lines[kind];
  let text = lang === "en" ? en : zh;
  if (kind === "toss") text = poolReactions[id][lang === "en" ? 1 : 0];
  if (kind === "wave" || kind === "cheer")
    text = greetings[id][(lang === "en" ? 2 : 0) + Number(kind === "cheer")];
  if (lang === "zh" && (kind === "hug" || kind === "kiss"))
    text = affection(id)[kind];
  return {
    text,
    style,
    pitch,
    rate,
    voice: speakers[id][lang === "en" ? 1 : 0],
    locale: lang === "en" ? "en-US" : "zh-CN",
  };
}
export const packFile = (id, kind, lang) =>
  (lang === "en" ? "en-" : "") + id + "-" + kind + ".mp3";
