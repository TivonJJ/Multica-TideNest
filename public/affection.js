import { characters } from "./characters.js";

// Replies belong to the selected persona, never the agent's name or work state.
const reactions = {
  rui: ["哎呀，慢一点呀。", "欸？我的脸是不是红了？", "smile", 0.14],
  mei: ["再转一圈吧！", "嘿嘿，今天运气不错！", "joy", 0.19],
  lan: ["稳住，我抓好啦！", "哈哈，差点没反应过来！", "wink", -0.11],
  cha: ["那就搭个顺风车。", "好啦，给你留块小饼干。", "joy", -0.18],
  yuki: ["小心，别压到尾巴。", "嘘，耳朵都听见心跳了。", "wink", 0.2],
  aki: ["谢谢，靠一下就好。", "嗯……今天也辛苦啦。", "smile", -0.13],
  jin: ["走稳一点，我可穿着高跟鞋。", "咳，眼镜都歪了。", "smile", 0.08],
  heng: ["好，下一程换我来。", "这招出乎意料啊。", "joy", 0.12],
};
export function affection(id) {
  const [hug, kiss, mood, tilt] = Object.hasOwn(reactions, id)
    ? reactions[id]
    : ["走吧！", "谢谢你。", "smile", 0.1];
  const nod = characters[id]?.gender === "male";
  return { hug, kiss, mood, tilt, nod, delay: nod ? 0.28 : 0.42 };
}
