import { desktopAudio, desktopVoice } from "./desktop-audio.js";
import { tr, language } from "./i18n.js";
import { speechText } from "./speech-text.js";
import { hash, characters } from "./characters.js";
import { lineFor, speakers, packFile, lines } from "./voice-lines.js";
import { preferenceKey } from "./workspace.js";

const storageKey = (id) => preferenceKey("atm.voice.v1.", id);
const speakerKey = (id) => preferenceKey("atm.speaker.v1.", id);
const tones = {
  soft: [1.09, 0.93],
  bright: [1.18, 1.07],
  low: [0.85, 0.96],
  calm: [0.99, 0.9],
};
export function voiceProfile(id, storage = () => localStorage) {
  const seed = hash(id);
  let tone = "auto",
    speaker = "auto";
  try {
    const value = storage().getItem(storageKey(id));
    if (Object.hasOwn(tones, value)) tone = value;
    const saved = storage().getItem(speakerKey(id));
    if (Object.hasOwn(speakers, saved)) speaker = saved;
  } catch {}
  const [pitch, rate] = tones[tone] ?? [
    0.97 + (seed % 5) * 0.015,
    0.97 + (seed % 4) * 0.02,
  ];
  return { voiceKey: id, tone, speaker, seed, pitch, rate };
}
export function setTone(id, tone, storage = () => localStorage) {
  if (tone === "auto") storage().removeItem(storageKey(id));
  else if (Object.hasOwn(tones, tone)) storage().setItem(storageKey(id), tone);
  else throw new RangeError("Unknown voice tone");
}
export function setSpeaker(id, speaker, storage = () => localStorage) {
  if (speaker === "auto") storage().removeItem(speakerKey(id));
  else if (Object.hasOwn(speakers, speaker))
    storage().setItem(speakerKey(id), speaker);
  else throw new RangeError("Unknown speaker");
}
export function delivery(agent, kind, lang = "zh", storage) {
  const profile = voiceProfile(agent.id, storage);
  const role = Object.hasOwn(speakers, agent.characterId)
    ? agent.characterId
    : "aki";
  const id = profile.speaker === "auto" ? role : profile.speaker;
  const cue = lineFor(id, kind, lang);
  const [, , label, hint, pitch, rate] = speakers[id];
  return {
    ...cue,
    id,
    label,
    hint,
    gender: characters[id].gender,
    pitch: pitch * profile.pitch * cue.pitch,
    rate: rate * profile.rate * cue.rate,
    speed: Math.max(
      0.77,
      Math.min(
        1.38,
        pitch * profile.pitch * cue.pitch * 0.76 +
          rate * profile.rate * cue.rate * 0.24,
      ),
    ),
    packRate: profile.rate * profile.pitch ** 0.45,
    file: packFile(id, kind, lang),
  };
}
export function localVoice(voices, cue) {
  const options = voices
    .filter(
      (v) =>
        v.localService &&
        v.lang?.toLowerCase().split(/[-_]/)[0] === cue.locale.slice(0, 2),
    )
    .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
  const preferred = options.find((v) => v.name?.startsWith(cue.hint));
  if (preferred) return preferred;
  const names =
    cue.gender === "male"
      ? /Eddy|Reed|Rocko|Daniel|David|Alex|Mark|Kangkang|Yunxi|男/i
      : /Flo|Sandy|Shelley|Meijia|Tingting|Samantha|Zira|Huihui|Yaoyao|晓|女/i;
  const matching = options.filter((v) => names.test(v.name));
  const pool = matching.length ? matching : options;
  return pool[Object.keys(speakers).indexOf(cue.id) % pool.length];
}
const $ = (id) => globalThis.document?.getElementById?.(id);
export const speechLanguage = () =>
  $("speechLanguage")?.value === "en" ? "en" : "zh";
let pack = new Set();
let online = false;
export function availableSpeech(files, enabled) {
  pack = new Set(files ?? []);
  online = enabled === true;
  const badge = $("speechReady");
  if (badge) {
    const label =
      (pack.size ? tr("固定语音 ") + pack.size + tr(" 条 · ") : "") +
      (online
        ? desktopAudio() ? tr("自动模式优先用角色声线，将新回复摘要发送至 Azure 合成。")
          : tr("Azure 已配置，自动模式将任务标题和新回复摘要发送至 Azure 合成。")
        : tr("实时合成未启用，动态内容使用本机语音。"));
    if (badge.textContent !== label) badge.textContent = label;
  }
}
export function responseText(agent, kind) {
  return delivery(agent, kind, language).text;
}

// Keep one speaking channel across previews, gestures and conversation.
// A slow load or error from a previous line must not interrupt a newer one.
let current;
export function stopLine(owner) {
  if (!current || (owner && current.owner !== owner)) return;
  window.tideSpeaking = false;
  const old = current;
  current = undefined;
  old.release?.();
  old.abort?.abort();
  old.clip?.pause();
  if (old.url) URL.revokeObjectURL(old.url);
  if (old.line) window.speechSynthesis?.cancel();
  old.end?.();
}
export function setSpeechVolume(level) {
  if (current?.clip) current.clip.volume = level;
  if (!level) stopLine();
}
export async function speakLine(
  owner,
  agent,
  kind,
  { fallback, start, end, detail, preview = false } = {},
) {
  stopLine();
  if (!Object.hasOwn(lines, kind)) return;
  const volume = Number($("reactionVolume")?.value ?? 100) / 100;
  if (!volume) return;
  const cue = delivery(agent, kind, speechLanguage());
  const dynamic = detail && ["reply", "blocked", "done"].includes(kind);
  if (dynamic) {
    cue.text = speechText(
      kind,
      kind === "reply" ? detail.content : detail.title,
      speechLanguage(),
    );
    if (!cue.text) return;
  }
  const mode = $("reactionSource")?.value ?? "auto";
  const status = $("voiceStatus");
  window.tideSpeaking = true;
  const job = (current = { owner, end });
  function speaking() {
    if (current !== job) return;
    // Only a playing voice owns a duck, never synthesis, a chime or an effect.
    try {
      job.release ??= window.top?.tidePlayer?.voice(window);
    } catch {} // Standalone page embedded by a different origin.
    start?.();
  }
  const finish = () => {
    if (current !== job) return;
    current = undefined;
    job.release?.();
    window.tideSpeaking = false;
    if (job.url) URL.revokeObjectURL(job.url);
    end?.();
  };
  function note(source) {
    if (!status || current !== job) return;
    status.textContent =
      characters[cue.id].name +
      " · " +
      source +
      (preview ? "　" + cue.text : "");
  }
  async function native(options, source) {
    const clip = await desktopVoice({ level: volume, ...options }, finish);
    if (current !== job) {
      clip?.pause();
      return true;
    }
    if (!clip) return false;
    job.clip = clip;
    note(source);
    speaking();
    return true;
  }
  async function audio(url, speed, source) {
    if (desktopAudio() && url.startsWith("/audio/") &&
        await native({ file: url.slice(7), rate: speed }, source)) return true;
    const clip = (job.clip = new Audio(url));
    clip.volume = volume;
    clip.preservesPitch = false;
    clip.playbackRate = speed;
    clip.onended = finish;
    try {
      await clip.play();
      clip.onerror = finish;
      if (current === job) {
        note(source);
        speaking();
      }
      return true;
    } catch {
      if (current !== job) return true;
      job.clip = null;
      return false;
    }
  }
  if (
    !dynamic &&
    (mode === "azure" || (mode === "auto" && pack.has(cue.file)))
  ) {
    if (
      await audio(
        "/audio/azure/" + cue.file,
        cue.packRate,
        "Azure · " + cue.voice,
      )
    )
      return;
    if (current !== job) return;
    if ($("soundStatus"))
      $("soundStatus").textContent = tr("Azure 语音包缺少这句，已切回本机。");
  }
  if (mode === "auto" && online && !detail?.demo && (!desktopAudio() || (dynamic && kind === "reply"))) {
    const request = { speaker: cue.id, kind, lang: speechLanguage() };
    if (dynamic) {
      request.agentId = agent.id;
      if (kind === "reply") request.receipt = detail.receipt;
      else request.issueId = detail.id;
    }
    job.abort = new AbortController();
    const timer = setTimeout(() => job.abort.abort(), 7500);
    try {
      const response = await fetch("/api/speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
        signal: job.abort.signal,
      });
      if (
        response.ok &&
        response.headers.get("content-type")?.startsWith("audio/")
      ) {
        const blob = await response.blob();
        if (current !== job) return;
        if (desktopAudio() && blob.size < 2200000) {
          const bytes = new Uint8Array(await blob.arrayBuffer());
          let binary = "";
          for (let i = 0; i < bytes.length; i += 16384)
            binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
          if (current !== job) return;
          if (await native({ mp3: btoa(binary), rate: cue.packRate }, tr("Azure 实时 · ") + cue.voice))
            return;
        }
        job.url = URL.createObjectURL(blob);
        if (await audio(job.url, cue.packRate, tr("Azure 实时 · ") + cue.voice))
          return;
      }
    } catch {
    } finally {
      clearTimeout(timer);
    }
    if (current !== job) return;
    if ($("soundStatus"))
      $("soundStatus").textContent = tr("实时合成暂不可用，已切回本机。");
  }
  async function sample() {
    if (current !== job) return;
    if (fallback && (await audio(fallback, cue.speed, tr("内置音效")))) return;
    if (
      dynamic &&
      pack.has(cue.file) &&
      mode !== "system" &&
      (await audio("/audio/azure/" + cue.file, cue.packRate, tr("固定提示")))
    )
      return;
    note(tr("暂无可用语音"));
    finish();
  }
  if (mode === "local" && fallback) return sample();
  if (desktopAudio() && await native({
    text: cue.text, lang: cue.locale, pitch: cue.pitch, rate: cue.rate,
    gender: cue.gender, hint: cue.hint,
  }, tr("本机 · ") + "macOS")) return;
  const synth = window.speechSynthesis;
  const voice = localVoice(synth?.getVoices() ?? [], cue);
  if (!voice) return sample();
  const line = (job.line = new SpeechSynthesisUtterance(cue.text));
  Object.assign(line, {
    voice,
    lang: voice.lang,
    pitch: cue.pitch,
    rate: cue.rate,
    volume,
  });
  line.onstart = speaking;
  line.onend = finish;
  line.onerror = () => {
    job.line = null;
    void sample();
  };
  note(tr("本机 · ") + (voice.name ?? voice.lang));
  try {
    synth.speak(line);
  } catch {
    return sample();
  }
}

export function cues(reply, lookup = (id) => ({ id })) {
  const button = $("voice"),
    toggle = $("dialogVoice");
  const owner = {};
  function stop() {
    stopLine(owner);
  }
  function say(id, kind, detail) {
    stop();
    reply(1600, kind);
    if (toggle?.checked === false) return;
    return speakLine(owner, lookup(id) ?? { id }, kind, {
      detail,
      start: () => reply(3200, kind),
      end: () => reply(0),
    });
  }
  function sync() {
    const enabled = toggle?.checked !== false;
    if (!enabled) stop();
    button.setAttribute("aria-pressed", String(enabled));
    button.title = enabled ? tr("关闭语音") : tr("开启语音");
    button.setAttribute("aria-label", button.title);
  }
  if (toggle) toggle.onchange = sync;
  sync();
  button.onclick = () => {
    if (toggle) {
      toggle.checked = !toggle.checked;
      toggle.dispatchEvent(new Event("change"));
    }
    if (toggle?.checked !== false) say($("recipient").value, "test");
  };
  window.addEventListener("pagehide", stop);
  return { say, stop };
}
