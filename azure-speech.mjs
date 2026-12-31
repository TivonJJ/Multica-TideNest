import { readFile } from "node:fs/promises";
import * as util from "node:util";
import { lineFor } from "./public/voice-lines.js";

// The portal's regional resource root and the speech synthesis endpoint
// use different hostnames. Never forward a subscription key to arbitrary URLs.
export function speechURL(env) {
  const region = env.AZURE_SPEECH_REGION?.trim().toLowerCase();
  if (!/^[a-z][a-z0-9]{1,35}$/.test(region ?? "")) return;
  const base = "https://" + region + ".tts.speech.microsoft.com";
  const path = "/cognitiveservices/v1";
  if (env.AZURE_SPEECH_ENDPOINT) {
    let url;
    try {
      url = new URL(env.AZURE_SPEECH_ENDPOINT);
    } catch {
      return;
    }
    if (url.username || url.password || url.search || url.hash) return;
    const root = "https://" + region + ".api.cognitive.microsoft.com";
    if (url.origin === root && url.pathname === "/") return base + path;
    if (url.origin !== base || !["/", path, path + "/"].includes(url.pathname))
      return;
  }
  return base + path;
}

export async function speechConfig(env = process.env) {
  if (env.TIDENEST_SPEECH_DISABLED === "1" || env.ATM_SPEECH_DISABLED === "1") return;
  let file = {};
  try {
    file = util.parseEnv(
      await readFile(env.TIDENEST_SPEECH_FILE || new URL("./.env.azure", import.meta.url), "utf8"),
    );
  } catch (e) {
    if (e.code !== "ENOENT" && !env.AZURE_SPEECH_KEY) return;
  }
  const config = {};
  for (const name of [
    "AZURE_SPEECH_REGION",
    "AZURE_SPEECH_KEY",
    "AZURE_SPEECH_ENDPOINT",
  ])
    config[name] = (env[name] ?? file[name])?.trim();
  if (config.AZURE_SPEECH_KEY && speechURL(config)) return config;
}

// Supported expressive styles vary by voice. Use prosody alone otherwise.
const styles = {
  Xiaoyi: [
    "cheerful",
    "fearful",
    "embarrassed",
    "gentle",
    "sad",
    "serious",
    "disgruntled",
  ],
  Xiaohan: [
    "cheerful",
    "fearful",
    "embarrassed",
    "gentle",
    "sad",
    "serious",
    "disgruntled",
  ],
  Xiaozhen: ["cheerful", "fearful", "sad", "serious", "disgruntled"],
  Xiaorui: ["sad", "fearful"],
  Xiaoxiao: [
    "cheerful",
    "friendly",
    "fearful",
    "gentle",
    "sad",
    "chat",
    "disgruntled",
  ],
  Xiaomeng: ["chat"],
  Yunxi: [
    "chat",
    "cheerful",
    "sad",
    "fearful",
    "embarrassed",
    "serious",
    "disgruntled",
  ],
  Yunjian: ["cheerful", "sad", "serious", "disgruntled"],
  Jenny: ["friendly", "sad", "cheerful", "chat"],
  Aria: ["friendly", "sad", "cheerful", "chat"],
};
export function ssml(id, kind, lang = "zh", message) {
  const { text, voice, locale, pitch, rate, style } = lineFor(id, kind, lang);
  const pct = (n) => (n >= 1 ? "+" : "") + Math.round((n - 1) * 100) + "%";
  const escaped = (message ?? text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  let utterance = `<prosody pitch="${pct(pitch)}" rate="${pct(rate)}">${escaped}</prosody>`;
  if (styles[voice]?.includes(style))
    utterance = `<mstts:express-as style="${style}">${utterance}</mstts:express-as>`;
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="${locale}"><voice name="${locale}-${voice}Neural">${utterance}</voice></speak>`;
}

export async function renderLine(
  id,
  kind,
  env = process.env,
  send = fetch,
  lang = "zh",
) {
  const body = ssml(id, kind, lang);
  return renderAudio(body, env, send);
}
export async function renderAudio(
  body,
  env,
  send = fetch,
  signal = AbortSignal.timeout(15000),
) {
  const key = env.AZURE_SPEECH_KEY;
  const url = speechURL(env);
  if (!key || !url)
    throw Error(
      "需要 AZURE_SPEECH_KEY 和有效的 AZURE_SPEECH_REGION / ENDPOINT",
    );
  const res = await send(url, {
    method: "POST",
    redirect: "error",
    signal,
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      "User-Agent": "TideNest",
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-96kbitrate-mono-mp3",
    },
    body,
  });
  if (!res.ok || !res.headers.get("content-type")?.startsWith("audio/"))
    throw Error("Azure 合成失败，HTTP " + res.status);
  const audio = Buffer.from(await res.arrayBuffer());
  if (
    audio.length < 256 ||
    !(
      audio.toString("ascii", 0, 3) === "ID3" ||
      (audio[0] === 255 && (audio[1] & 224) === 224)
    )
  )
    throw Error("Azure 返回的音频无效");
  return audio;
}
