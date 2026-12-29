import { createHash, randomUUID } from "node:crypto";
import { readFile, mkdir, writeFile, rename, unlink } from "node:fs/promises";
import { join } from "node:path";
import { founders, validStyle } from "./public/cast.js";

// Only the sandbox launcher enables this local one-time enrollment.
// No names, workspace IDs or agent IDs are stored in the file.
export async function sandboxCast(directory, workspace, agents) {
  const digest = (id) =>
    createHash("sha256")
      .update(JSON.stringify([workspace, id]))
      .digest("hex");
  const file = join(directory, "villa-" + digest(null) + ".json");
  let pins;
  try {
    pins = JSON.parse(await readFile(file, "utf8"));
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
    pins = founders.map(([name]) => {
      const matches = agents.filter((a) => a.name === name);
      return matches.length === 1 ? digest(matches[0].id) : null;
    });
    if (pins.some(Boolean)) {
      await mkdir(directory, { recursive: true });
      try {
        await writeFile(file, JSON.stringify(pins), {
          flag: "wx",
          mode: 0o600,
        });
      } catch (e) {
        if (e.code !== "EEXIST") throw e;
        pins = JSON.parse(await readFile(file, "utf8"));
      }
    }
  }
  return (id) => {
    const i = pins.indexOf(digest(id));
    return i >= 0 && i < founders.length ? i : undefined;
  };
}

export function wardrobeStore(directory, workspace) {
  const pathFor = (id) =>
    join(
      directory,
      "look-" +
        createHash("sha256")
          .update(JSON.stringify([workspace, id]))
          .digest("hex") +
        ".json",
    );
  const saved = new Map();
  return {
    async load(id) {
      if (saved.has(id)) return;
      let value = null;
      try {
        const record = JSON.parse(await readFile(pathFor(id), "utf8"));
        if (validStyle(record)) value = record;
      } catch (err) {
        if (err.code !== "ENOENT") throw err;
      }
      if (!saved.has(id)) saved.set(id, value);
    },
    get(id) {
      return saved.get(id) ?? null;
    },
    async save(id, style) {
      const path = pathFor(id);
      if (style === null) {
        try {
          await unlink(path);
        } catch (err) {
          if (err.code !== "ENOENT") throw err;
        }
      } else {
        if (!validStyle(style)) throw Error("无效形象");
        await mkdir(directory, { recursive: true });
        const tmp = path + "." + randomUUID();
        await writeFile(tmp, JSON.stringify(style), {
          mode: 0o600,
          flag: "wx",
        });
        await rename(tmp, path);
      }
      saved.set(id, style);
    },
  };
}
export async function savePortrait(req, res, store, agents) {
  const finish = (code) =>
    res.writeHead(code, { "Cache-Control": "no-store" }).end();
  if (
    req.headers.origin !== "http://127.0.0.1:" + req.socket.localPort ||
    req.headers["content-type"] !== "application/json"
  )
    return finish(403);
  let body = "";
  req.setEncoding?.("utf8");
  for await (const part of req) {
    body += part;
    if (body.length > 2048) return finish(413);
  }
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    return finish(400);
  }
  if (
    !data ||
    typeof data.id !== "string" ||
    !agents.some((a) => a.id === data.id)
  )
    return finish(404);
  if (data.style !== null && !validStyle(data.style)) return finish(400);
  try {
    await store.save(data.id, data.style);
  } catch {
    return finish(500);
  }
  finish(204);
  return true;
}
