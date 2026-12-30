import test from "node:test";
import assert from "node:assert/strict";
import { resolveLanguage } from "../public/i18n.js";
import { english } from "../public/en.js";
import { readFile, readdir } from "node:fs/promises";

test("follow browser Chinese locales and default to English, including missing or unknown locales", () => {
  for (const code of ["zh", "zh-Hant-TW", "zh_CN", "ZH-cn"])
    assert.equal(resolveLanguage("auto", code), "zh");
  for (const code of [null, "en-US", "de", "ja", "zhx"])
    assert.equal(resolveLanguage("auto", code), "en");
  assert.equal(resolveLanguage("en", "zh"), "en");
  assert.equal(resolveLanguage("zh", "en-US"), "zh");
});
test("all source labels marked for translation have English entries", async () => {
  const root = new URL("../public/", import.meta.url);
  const missing = new Set();
  for (const file of await readdir(root)) {
    if (!file.endsWith(".js")) continue;
    const data = await readFile(new URL(file, root), "utf8");
    for (const [, value] of data.matchAll(/\btr\(\s*("(?:[^"\\]|\\.)*")/g)) {
      const key = JSON.parse(value).trim().replace(/\s+/g, " ");
      if (!english[key]) missing.add(key);
    }
  }
  assert.deepEqual([...missing], []);
});
