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
