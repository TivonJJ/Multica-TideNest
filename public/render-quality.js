// Change the cost of a frame, not the simulation clock or interaction range.
const presets = {
  eco: { pixelRatio: 1, aoWidth: 0, shadowInterval: 600, idleInterval: 65 },
  balanced: {
    pixelRatio: 1.25,
    aoWidth: 0,
    shadowInterval: 300,
    idleInterval: 32,
  },
  high: { pixelRatio: 2, aoWidth: 1600, shadowInterval: 200, idleInterval: 32 },
  ultra: {
    pixelRatio: 2.5,
    aoWidth: 2160,
    shadowInterval: 100,
    idleInterval: 32,
  },
};
export function renderQuality(name) {
  return Object.hasOwn(presets, name) ? presets[name] : presets.high;
}

// Auto uses the same foreground frame cap at every tier, so it can measure
// recovery even at the lowest resolution. Fixed Eco keeps its idle cap.
const tiers = [
  { ...presets.eco, idleInterval: 32 },
  presets.balanced,
  presets.high,
];
export function adaptiveQuality() {
  let tier = 2,
    previous,
    samples = 0,
    slow = 0,
    fast = 0,
    headroom = 0;
  function reset() {
    previous = undefined;
    samples = slow = fast = headroom = 0;
  }
  return {
    restart() {
      reset();
      tier = 2;
      return tiers[tier];
    },
    sample(ms, eligible) {
      if (!eligible) {
        reset();
        return;
      }
      const gap = ms - previous;
      previous = ms;
      // Exclude page transitions, sleeping tabs and isolated loading stalls.
      if (!Number.isFinite(gap) || gap <= 0 || gap > 500) {
        samples = slow = fast = headroom = 0;
        return;
      }
      if (gap > 52) slow++;
      if (gap < 39) fast++;
      if (++samples < 60) return;
      headroom = fast >= 54 ? headroom + 1 : 0;
      const next =
        slow >= 18
          ? Math.max(0, tier - 1)
          : headroom >= 6
            ? Math.min(2, tier + 1)
            : tier;
      samples = slow = fast = 0;
      if (next === tier) return;
      tier = next;
      reset();
      return tiers[tier];
    },
  };
}
