import { tr } from "./i18n.js";

// Independent ambient beds. No network request or audio context until use.
export function mixer(panel) {
  let context;
  const layers = new Map();
  function noise(kind) {
    context ??= new AudioContext();
    const buffer = context.createBuffer(
      1,
      context.sampleRate * 10,
      context.sampleRate,
    );
    const samples = buffer.getChannelData(0);
    let low = 0,
      ember = 0;
    for (let i = 0; i < samples.length; i++) {
      const white = Math.random() * 2 - 1;
      low += (white - low) * 0.035;
      if (Math.random() < 4 / context.sampleRate) ember = Math.random();
      ember *= 0.997;
      samples[i] =
        kind === "rain"
          ? white * 0.12 + low * 0.35
          : low * 0.45 + white * ember * 0.35;
    }
    const source = context.createBufferSource(),
      gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain).connect(context.destination);
    source.start();
    return {
      ready: context.resume(),
      volume: (value) =>
        gain.gain.setTargetAtTime(value, context.currentTime, 0.03),
      stop: () => {
        source.stop();
        gain.disconnect();
      },
    };
  }
  function sea() {
    const audio = new Audio("/audio/shore.mp3");
    audio.loop = true;
    return {
      ready: audio.play(),
      volume: (value) => (audio.volume = value),
      stop: () => audio.pause(),
    };
  }
  const message = document.createElement("small");
  message.setAttribute("role", "status");
  for (const [id, label] of [
    ["sea", tr("海浪")],
    ["rain", tr("雨声")],
    ["fire", tr("炉火")],
  ]) {
    const row = document.createElement("label");
    row.innerHTML =
      '<span></span><input type="range" min="0" max="100" value="0"><output>0%</output>';
    row.firstChild.textContent = label;
    const slider = row.querySelector("input");
    slider.setAttribute("aria-label", label);
    function off() {
      layers.get(id)?.stop();
      layers.delete(id);
      slider.value = 0;
      row.lastChild.textContent = "0%";
    }
    slider.oninput = async () => {
      message.textContent = "";
      const value = +slider.value;
      if (!value) return off();
      let layer = layers.get(id);
      try {
        if (!layer) {
          layer = id === "sea" ? sea() : noise(id);
          layers.set(id, layer);
        }
        layer.volume(value / 100);
        row.lastChild.textContent = value + "%";
        await layer.ready;
      } catch {
        if (layers.get(id) === layer) {
          off();
          message.textContent = tr("播放失败，请重试");
        }
      }
    };
    panel.append(row);
  }
  function stop() {
    for (const slider of panel.querySelectorAll("input")) {
      slider.value = 0;
      slider.oninput();
    }
    context?.close();
    context = undefined;
  }
  const reset = document.createElement("button");
  reset.type = "button";
  reset.textContent = tr("关闭所有氛围声");
  reset.onclick = stop;
  panel.append(reset, message);
  return { stop, active: () => layers.size > 0 };
}
