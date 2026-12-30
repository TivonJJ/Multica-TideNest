import { tr } from "./i18n.js";
import { preferenceKey } from "./workspace.js";
export function hash(text) {
  let n = 2166136261;
  for (const c of text) n = Math.imul(n ^ c.codePointAt(0), 16777619);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) >>> 0;
}

// A character is a visual preset. Multiple agents can share its appearance,
// but speech preferences belong to the agent, never to a model or a seat.
export const characters = {
  rui: {
    name: tr("澜"),
    gender: "female",
    style: look(
      "heart",
      "soft",
      "long",
      "shirt",
      "clip",
      0x242034,
      0xfffaf6,
      0x252435,
      0x8b3149,
    ),
  },
  mei: {
    name: tr("莓"),
    gender: "female",
    style: look(
      "peach",
      "grin",
      "twins",
      "pinafore",
      "bows",
      0x8b4051,
      0xffd9df,
      0xee91ae,
      0xf04c76,
    ),
  },
  lan: {
    name: tr("岚"),
    gender: "male",
    style: look(
      "heart",
      "soft",
      "wave",
      "hoodie",
      "none",
      0x252239,
      0x29456a,
      0x2c2937,
      0x4ecabb,
    ),
  },
  cha: {
    name: tr("茶"),
    gender: "female",
    style: look(
      "peach",
      "crescent",
      "bob",
      "pinafore",
      "beret",
      0x70433a,
      0xfdf1d6,
      0x79ab74,
      0xeeb454,
    ),
  },
  yuki: {
    name: tr("雪"),
    gender: "female",
    style: look(
      "heart",
      "soft",
      "long",
      "pinafore",
      "fox",
      0xece4ed,
      0xfffcf8,
      0xdde6fc,
      0xad1c3a,
    ),
  },
  aki: {
    name: tr("秋"),
    gender: "female",
    style: look(
      "oval",
      "soft",
      "long",
      "pinafore",
      "headband",
      0x995633,
      0xfff7ee,
      0x6a9fae,
      0xfff9ef,
    ),
  },
  jin: {
    name: tr("瑾"),
    gender: "female",
    style: look(
      "oval",
      "soft",
      "bun",
      "blazer",
      "glasses",
      0x2d2137,
      0x302c44,
      0x302c44,
      0xe8b561,
    ),
  },
  heng: {
    name: tr("珩"),
    gender: "male",
    style: look(
      "oval",
      "grin",
      "part",
      "hoodie",
      "glasses",
      0xb7b1aa,
      0xffeed2,
      0x43555c,
      0x36645d,
    ),
  },
};
function look(
  face,
  expression,
  cut,
  outfit,
  accessory,
  hair,
  cloth,
  pants,
  accent,
) {
  return {
    face,
    expression,
    cut,
    outfit,
    accessory,
    skin: 0xffc6a1,
    hair,
    cloth,
    pants,
    accent,
  };
}
const ids = Object.keys(characters);
export function characterProfile(agent) {
  if (!Object.hasOwn(characters, agent.characterId)) return null;
  return {
    ...characters[agent.characterId],
    id: agent.characterId,
    voiceKey: agent.id,
  };
}

// Restore existing assignments before filling the least-used roles.
// Keep a session copy for browsers where local storage is unavailable.
export function characterRegistry(storage = () => localStorage) {
  const assigned = new Map();
  const key = (a) => preferenceKey("atm.character.v1.",a.id);
  function assign(a, id, save = true) {
    if (!Object.hasOwn(characters, id))
      throw new RangeError("Unknown character");
    assigned.set(key(a), id);
    a.characterId = id;
    if (save && !a.trial)
      try {
        storage().setItem(key(a), id);
        return true;
      } catch {}
    return false;
  }
  function bind(roster) {
    const usage = new Map(ids.map((id) => [id, 0]));
    for (const a of roster) {
      if (!assigned.has(key(a)) && !a.trial) {
        try {
          const saved = storage().getItem(key(a));
          if (usage.has(saved)) assigned.set(key(a), saved);
        } catch {}
      }
      const id = assigned.get(key(a));
      if (id) usage.set(id, usage.get(id) + 1);
    }
    for (const a of roster) {
      if (!assigned.has(key(a))) {
        const min = Math.min(...usage.values());
        // Prefer the same starting slot as the previous six-model roster.
        let i = hash(a.id) % 6;
        while (usage.get(ids[i]) !== min) i = (i + 1) % ids.length;
        const selected = ids[i];
        assign(a, selected);
        usage.set(selected, min + 1);
      }
      a.characterId = assigned.get(key(a));
    }
  }
  bind.assign = assign;
  return bind;
}
