// Only fixed, reviewed lines may be written to the public pack.
import { existsSync } from "node:fs";
import { mkdir, writeFile, rename } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { lines, speakers, packFile } from "../public/voice-lines.js";

import { ssml, renderLine, speechConfig } from "../azure-speech.mjs";
export { ssml, renderLine };

async function build() {
  const out = new URL("../public/audio/azure/", import.meta.url);
  const args = process.argv.slice(2);
  const lang = args.includes("--en") ? "en" : "zh";
  const dry = args.includes("--dry-run");
  const force = args.includes("--refresh");
  const only = args.find((arg) => arg.startsWith("--only="))?.slice(7);
  if (only !== undefined && !Object.hasOwn(lines, only))
    throw Error("未知短句");
  const ids = args.filter(
    (s) =>
      !s.startsWith("--only=") &&
      !["--en", "--sample", "--dry-run", "--refresh"].includes(s),
  );
  if (!ids.length) ids.push(...Object.keys(speakers));
  if (!ids.every((id) => Object.hasOwn(speakers, id)))
    throw Error("角色或选项不存在");
  const env = dry ? null : await speechConfig();
  if (!dry && !env)
    throw Error("请检查 .env.azure 的 Speech Key、区域和终结点");
  const kinds = only
    ? [only]
    : args.includes("--sample")
      ? ["wave", "slap"]
      : Object.keys(lines);
  let count = 0;
  for (const id of new Set(ids))
    for (const kind of kinds) {
      const file = new URL(packFile(id, kind, lang), out);
      if (!force && existsSync(file)) continue;
      count++;
      if (dry) {
        ssml(id, kind, lang);
        continue;
      }
      const audio = await renderLine(id, kind, env, fetch, lang);
      await mkdir(out, { recursive: true });
      const temp = new URL(file.href + "." + process.pid + ".tmp");
      await writeFile(temp, audio, { flag: "wx" });
      await rename(temp, file);
      console.log(id, kind, audio.length);
    }
  console.log(lang, dry ? "预计生成" : "已生成", count, "条");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  build().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
