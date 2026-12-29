// A local voice may read fixed cues only. Never speak workspace text.
export function cues(reply) {
  const button = document.getElementById("voice");
  const synth = window.speechSynthesis;
  let enabled = false,
    utterance;
  function stop() {
    if (utterance) {
      utterance = null;
      synth.cancel();
      reply(0);
    }
  }
  function say(id, kind) {
    stop();
    reply();
    if (!enabled || document.hidden || !document.hasFocus()) return;
    const voices = synth
      .getVoices()
      .filter((v) => v.localService && /^zh/i.test(v.lang));
    if (!voices.length) {
      enabled = false;
      button.setAttribute("aria-pressed", "false");
      document.getElementById("talkStatus").textContent = "暂无本机中文语音";
      button.title = "重试开启语音";
      button.setAttribute("aria-label", button.title);
      return;
    }
    const seed = Array.from(id).reduce((s, c) => s + c.codePointAt(0), 0);
    const phrases = {
      test: ["语音已开启。", "你好，语音已开启。"],
      blocked: ["有件事想跟你确认。", "这里需要你的决定。"],
      done: ["任务已经完成了。", "来看看这次的成果吧。"],
      reply: ["我有新的回复。", "请看一下我的回复。"],
    };
    const line = new SpeechSynthesisUtterance(phrases[kind][seed % 2]);
    line.voice = voices[seed % voices.length];
    line.lang = line.voice.lang;
    line.pitch = 0.94 + (seed % 5) * 0.045;
    line.rate = 0.94 + (seed % 4) * 0.035;
    line.onstart = () => {
      if (enabled && utterance === line) reply(3200);
    };
    utterance = line;
    line.onend = line.onerror = () => {
      if (utterance === line) {
        utterance = null;
        reply(0);
      }
    };
    synth.speak(line);
  }
  button.hidden = !synth;
  button.onclick = () => {
    stop();
    enabled = !enabled;
    button.setAttribute("aria-pressed", String(enabled));
    button.title = enabled ? "关闭语音" : "开启语音";
    button.setAttribute("aria-label", button.title);
    if (enabled) say(document.getElementById("recipient").value, "test");
  };
  window.addEventListener("blur", stop);
  return { say, stop };
}
