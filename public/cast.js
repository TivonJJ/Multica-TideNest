import { preferenceKey } from "./workspace.js";
import { tr } from "./i18n.js";
import { characters, characterProfile, hash } from "./characters.js";
// Version 1. Keep palette order stable so established members keep their looks.
export const founders = [
  [
    tr("乔 · 产品"),
    "part",
    "shirt",
    "glasses",
    0xffc59b,
    0x39232a,
    0xffeed2,
    0xb9895b,
    0x169d94,
  ],
  [
    tr("澄 · 设计"),
    "bob",
    "pinafore",
    "beret",
    0xffc6a1,
    0x8b4125,
    0xffe3be,
    0x68a288,
    0xffaa23,
  ],
  [
    tr("林 · 开发"),
    "wave",
    "hoodie",
    "phones",
    0xffbf89,
    0x272435,
    0x293752,
    0x95866c,
    0x4ecabb,
  ],
  [
    tr("夏 · 测试"),
    "twins",
    "pinafore",
    "bows",
    0xffc39e,
    0x512e29,
    0xff875b,
    0x456989,
    0xffdf94,
  ],
  [
    tr("宁 · 评审"),
    "bob",
    "blazer",
    "glasses",
    0xf8b88d,
    0xd9c8bc,
    0x47404a,
    0x47404a,
    0xe3a550,
  ],
  [
    tr("周 · 运维"),
    "curl",
    "jacket",
    "headset",
    0xc67d4a,
    0x402222,
    0xf47726,
    0x60554e,
    0xff9531,
  ],
];
const portraitFaces = [
  ["heart", "soft"],
  ["peach", "grin"],
  ["peach", "soft"],
  ["heart", "grin"],
  ["oval", "soft"],
  ["peach", "crescent"],
];
export const labels = {
  long: tr("长直发"),
  clip: tr("蝴蝶发夹"),
  headband: tr("白色发带"),
  fox: tr("狐耳花簪"),
  peach: tr("团子脸"),
  heart: tr("心形脸"),
  oval: tr("鹅蛋脸"),
  soft: tr("浅笑"),
  grin: tr("开怀"),
  crescent: tr("月牙笑"),
  part: tr("侧分"),
  bob: tr("短波波"),
  wave: tr("蓬松短发"),
  twins: tr("双马尾"),
  curl: tr("卷发"),
  bun: tr("丸子头"),
  shirt: tr("衬衫"),
  pinafore: tr("背带装"),
  hoodie: tr("连帽衫"),
  robot: tr("巡海机器人"),
  blazer: tr("西装"),
  jacket: tr("工装"),
  glasses: tr("圆框眼镜"),
  beret: tr("贝雷帽"),
  straw: tr("遮阳草帽"),
  phones: tr("耳机"),
  bows: tr("发带"),
  headset: tr("耳麦"),
  studs: tr("耳钉"),
};

export function appearance({ id, portrait }) {
  const seed = hash(id);
  if (Number.isInteger(portrait) && founders[portrait]) {
    const [, cut, outfit, accessory, skin, hair, cloth, pants, accent] =
      founders[portrait];
    const [face, expression] = portraitFaces[portrait];
    return {
      seed,
      face,
      expression,
      cut,
      outfit,
      accessory,
      skin,
      hair,
      cloth,
      pants,
      accent,
    };
  }
  const pick = (slot, pool) => pool[hash(id + "/" + slot) % pool.length];
  const cut = pick("cut", wardrobe.cut);
  const accessory = pick(
    "extra",
    cut === "twins" || cut === "bun"
      ? ["glasses", "studs", "bows"]
      : ["glasses", "beret", "phones", "headset", "studs"],
  );
  return {
    seed,
    face: pick("face", choices.face),
    expression: pick("expression", choices.expression),
    cut,
    accessory,
    outfit: pick("fit", wardrobe.outfit),
    skin: pick("skin", wardrobe.skin),
    hair: pick("hair", wardrobe.hair),
    cloth: pick("top", wardrobe.cloth),
    pants: pick("pants", wardrobe.pants),
    accent: pick("accent", wardrobe.accent),
  };
}
export const wardrobe = {
  cut: ["part", "bob", "wave", "twins", "curl", "bun"],
  outfit: ["shirt", "pinafore", "hoodie", "blazer", "jacket"],
  accessory: ["glasses", "beret", "phones", "bows", "headset", "studs", "none"],
  skin: [0xffc99f, 0xe79e6b, 0xffb990, 0x9b5437, 0xc57c52, 0xf3ae79],
  hair: [0x251c2a, 0x603631, 0x994f2e, 0xd8aa6f, 0x414058, 0xbfc2cb, 0x47221a],
  cloth: [
    0xe67e5c, 0x367982, 0x354875, 0xe7aa34, 0xffe8ce, 0x9073aa, 0x609a6b,
    0xb1433d,
  ],
  pants: [0x415577, 0x4f836e, 0x9a7964, 0x443744, 0x657385],
  accent: [0xffbe45, 0x38b9ab, 0xfe7350, 0xffead9, 0xba93e3],
};
labels.none = tr("无配饰");
const slots = Object.keys(wardrobe);
export const choices = {
  face: ["peach", "heart", "oval"],
  expression: ["soft", "grin", "crescent"],
  ...Object.fromEntries(
    slots.map((slot, i) => [
      slot,
      [
        ...new Set([
          ...wardrobe[slot],
          ...(slot === "outfit" ? ["robot"] : []),
          ...(slot === "accent" ? [0xf3bacc] : []), // Legacy fox pin.
          ...founders.map((p) => p[i + 1]),
          ...Object.values(characters).map((c) => c.style[slot]),
        ]),
      ],
    ]),
  ),
};
export function compatible(cut, item) {
  if (item === "fox") return cut === "twins" || cut === "long";
  if (item === "clip" || item === "headband") return cut === "long";
  if (["bun", "twins"].includes(cut))
    return !["beret", "phones", "headset", "straw"].includes(item);
  return item !== "bows";
}
export function validStyle(style) {
  return (
    !!style &&
    Object.keys(style).every((k) => Object.hasOwn(choices, k)) &&
    (!Object.hasOwn(style, "face") ||
      (choices.face.includes(style.face) &&
        choices.expression.includes(style.expression))) &&
    Object.hasOwn(style, "face") === Object.hasOwn(style, "expression") &&
    slots.every((k) => choices[k].includes(style[k])) &&
    compatible(style.cut, style.accessory)
  );
}
// Local visitor is never included in the stream roster or server wardrobe.
export const visitorProfile = {
  characterId: "lan",
  id: "local:visitor",
  name: tr("我 · 漫游形象"),
  work: [],
  blocked: [],
};
export function defaultStyle(agent) {
  if (agent === visitorProfile)
    return {
      ...defaultStyle({ id: agent.id, portrait: 2 }),
      hair: 0x603631,
      outfit: "jacket",
      cloth: 0xffeed2,
      pants: 0x4f836e,
      accent: 0xff9531,
      accessory: "straw",
    };
  const profile = characterProfile(agent);
  if (profile) return { ...profile.style };
  const { seed, ...style } = appearance(agent);
  return style;
}
export function validVisitorStyle(style) {
  if (style?.accessory !== "straw") return validStyle(style);
  return (
    compatible(style.cut, "straw") &&
    validStyle({ ...style, accessory: "none" })
  );
}
export function styleKey(a) {
  if (a === visitorProfile) return "atm.visitor.v1";
  return preferenceKey("atm.villa.v1.", a.id);
}
export function currentStyle(a) {
  const defaults = defaultStyle(a);
  if (a.localWardrobe)
    return validStyle(a.style) ? { ...defaults, ...a.style } : defaults;
  try {
    const style = JSON.parse(localStorage.getItem(styleKey(a)));
    if (a === visitorProfile ? validVisitorStyle(style) : validStyle(style))
      return { ...defaults, ...style };
  } catch {}
  return defaults;
}
