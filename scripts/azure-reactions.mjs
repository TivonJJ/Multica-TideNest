// Explicit, local build only. The runtime never sees credentials or talks to Azure.
import { existsSync } from "node:fs";
import { mkdir, writeFile, rename } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { phrases, voices } from "../public/reaction-audio.js";

export async function renderLine(id, kind, env = process.env, send = fetch) {
  if (!Object.hasOwn(voices, id) || !Object.hasOwn(phrases, kind))
    throw Error("只支持预设角色及固定短句");
  const { AZURE_SPEECH_KEY: key, AZURE_SPEECH_REGION: region } = env;
  if (!key || !/^[a-z][a-z0-9]{1,35}$/.test(region ?? ""))
    throw Error("需要 AZURE_SPEECH_KEY 和 AZURE_SPEECH_REGION");
  const res = await send(
    "https://" + region + ".tts.speech.microsoft.com/cognitiveservices/v1",
    {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "User-Agent": "TideNest",
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-96kbitrate-mono-mp3",
      },
      body:
        '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="zh-CN"><voice name="zh-CN-' +
        voices[id] +
        'Neural">' +
        phrases[kind] +
        "</voice></speak>",
    },
  );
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
async function build() {
  const out = new URL("../public/audio/azure/", import.meta.url);
  const ids =
    process.argv.length > 2 ? process.argv.slice(2) : Object.keys(voices);
  if (!ids.every((id) => Object.hasOwn(voices, id))) throw Error("角色不存在");
  for (const id of ids)
    for (const kind of Object.keys(phrases)) {
      const file = new URL(id + "-" + kind + ".mp3", out);
      if (existsSync(file)) continue;
      const audio = await renderLine(id, kind);
      await mkdir(out, { recursive: true });
      const temp = new URL(file.href + "." + process.pid + ".tmp");
      await writeFile(temp, audio, { flag: "wx" });
      await rename(temp, file);
      console.log(id, kind, audio.length);
    }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  build().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
