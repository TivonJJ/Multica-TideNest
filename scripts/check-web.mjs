// One disposable demo for all browser checks. Never target a running workspace.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

createRequire(import.meta.url).resolve("playwright");
const cwd = fileURLToPath(new URL("..", import.meta.url));
const checks = [
  "home",
  "studio-loading",
  "character-mode",
  "portraits",
  "coastal",
  "language",
  "speech",
  "alerts",
  "inbox",
  "desk",
  "companion",
  "day",
  "team-space",
  "contact",
  "weather",
  "radio",
  "roam-input",
  "darts",
  "recreation",
  "render-cost",
];
const dir = await mkdtemp(join(tmpdir(), "tidenest-web-"));
const demo = spawn(process.execPath, ["scripts/demo.mjs"], {
  cwd,
  env: {
    PATH: process.env.PATH,
    PORT: "0",
    LOOK_FILE: join(dir, "looks.json"),
    MEETING_FILE: join(dir, "meetings.json"),
    ACK_FILE: join(dir, "acks.json"),
  },
  stdio: ["ignore", "pipe", "inherit"],
});
const closed = once(demo, "close");
const timeout = setTimeout(() => demo.kill(), 20000);
const failed = [];
try {
  const lines = createInterface({ input: demo.stdout });
  let port;
  for await (const line of lines) {
    port = /http:\/\/127\.0\.0\.1:(\d+)/.exec(line)?.[1];
    if (port) break;
  }
  clearTimeout(timeout);
  if (
    !port ||
    !(await (await fetch(`http://127.0.0.1:${port}/api/office`)).json()).demo
  )
    throw Error("Expected an isolated TideNest demo");
  for (const name of checks) {
    if (demo.exitCode !== null || demo.signalCode) throw Error("Demo exited");
    console.log(`\n[web] ${name}`);
    const child = spawn(process.execPath, [`scripts/check-${name}.cjs`], {
      cwd,
      env: { ...process.env, PORT: port, HEADED: "0" },
      stdio: "inherit",
      timeout: 180000,
    });
    const [code] = await once(child, "close");
    if (code !== 0) failed.push(name);
  }
  if (failed.length) throw Error(`Failed checks: ${failed.join(", ")}`);
  console.log(`Passed ${checks.length} Web checks`);
} finally {
  clearTimeout(timeout);
  demo.kill();
  await closed;
  await rm(dir, { recursive: true, force: true });
}
