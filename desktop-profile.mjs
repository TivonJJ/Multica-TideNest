import { readFileSync, readdirSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// Only infer the desktop profile when the active server has a unique match.
const home = join(homedir(), ".multica");
const desktop = join(home, "desktop.json");
const profiles = join(home, "profiles");
function config(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw Error("无法读取 Multica 配置，请指定 MULTICA_PROFILE");
  }
}
export function desktopProfile(env) {
  if (env.MULTICA_PROFILE || !existsSync(desktop) || !existsSync(profiles))
    return env.MULTICA_PROFILE;
  const server = config(desktop).apiUrl;
  const matches = readdirSync(profiles, { withFileTypes: true }).filter((d) => {
    const file = join(profiles, d.name, "config.json");
    if (!server || !d.isDirectory() || !existsSync(file)) return false;
    const c = config(file);
    return c.server_url === server && c.workspace_id;
  });
  if (matches.length !== 1)
    throw Error("请用 MULTICA_PROFILE 指定唯一的桌面配置");
  return matches[0].name;
}
